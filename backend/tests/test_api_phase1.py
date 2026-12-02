import asyncio
from datetime import datetime, timezone
from pathlib import Path
import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.config import Settings, get_settings
from app.database import Base, get_db
from app.main import app
from services.mqtt_service import build_mqtt_config


@pytest_asyncio.fixture()
async def api_client(tmp_path: Path):
    db_file = tmp_path / "test_focuslamp.db"
    engine = create_async_engine(f"sqlite+aiosqlite:///{db_file}", echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    session_factory = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)

    async def override_get_db():
        async with session_factory() as session:
            yield session

    test_settings = Settings(
        focuslamp_env="testing",
        database_url=f"sqlite+aiosqlite:///{db_file}",
        jwt_secret="test-secret-at-least-32-characters-long",
        gemini_api_key="",
        email_provider="console",
        mqtt_broker_host="emqx.test.local",
        mqtt_broker_port=8883,
        mqtt_use_tls=True,
        mqtt_topic_prefix="focuslamp-test",
    )

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_settings] = lambda: test_settings

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        yield client, test_settings

    app.dependency_overrides.clear()
    await engine.dispose()


@pytest.mark.asyncio
async def test_health_and_mqtt_config(api_client) -> None:
    client, settings = api_client
    resp = await client.get("/api/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["ok"] is True
    assert body["aiConfigured"] is False

    mqtt_cfg = build_mqtt_config(settings)
    assert mqtt_cfg.broker_host == "emqx.test.local"
    assert mqtt_cfg.broker_port == 8883
    assert mqtt_cfg.use_tls is True
    assert mqtt_cfg.command_topic("FL01-ABC") == "focuslamp-test/FL01-ABC/command"


@pytest.mark.asyncio
async def test_auth_register_login_refresh_logout(api_client) -> None:
    client, _ = api_client
    reg = await client.post(
        "/api/v1/auth/register",
        json={
            "name": "Nadia Putri",
            "email": "nadia@example.com",
            "password": "password123",
            "language": "id",
        },
    )
    assert reg.status_code == 201
    reg_data = reg.json()
    assert reg_data["user"]["email"] == "nadia@example.com"
    assert reg_data["user"]["preferences"]["language"] == "id"
    access_token = reg_data["tokens"]["access_token"]
    refresh_token = reg_data["tokens"]["refresh_token"]

    # Duplicate email rejected
    dup = await client.post(
        "/api/v1/auth/register",
        json={
            "name": "Nadia 2",
            "email": "nadia@example.com",
            "password": "password123",
            "language": "en",
        },
    )
    assert dup.status_code == 409

    # Login succeeds
    login = await client.post(
        "/api/v1/auth/login",
        json={"email": "nadia@example.com", "password": "password123"},
    )
    assert login.status_code == 200

    # Wrong password rejected
    bad_login = await client.post(
        "/api/v1/auth/login",
        json={"email": "nadia@example.com", "password": "wrongpassword1"},
    )
    assert bad_login.status_code == 401

    # Refresh token rotation
    ref = await client.post("/api/v1/auth/refresh", json={"refresh_token": refresh_token})
    assert ref.status_code == 200
    new_refresh = ref.json()["refresh_token"]
    assert new_refresh != refresh_token

    # Logout revokes refresh token
    out = await client.post(
        "/api/v1/auth/logout",
        json={"refresh_token": new_refresh},
        headers={"Authorization": f"Bearer {access_token}"},
    )
    assert out.status_code == 200

    reuse = await client.post("/api/v1/auth/refresh", json={"refresh_token": new_refresh})
    assert reuse.status_code == 401


@pytest.mark.asyncio
async def test_device_pairing_ownership_and_unpair(api_client) -> None:
    client, _ = api_client
    u1 = await client.post(
        "/api/v1/auth/register",
        json={"name": "Device Owner", "email": "owner@example.com", "password": "password123", "language": "en"},
    )
    u2 = await client.post(
        "/api/v1/auth/register",
        json={"name": "Other User", "email": "other@example.com", "password": "password123", "language": "en"},
    )
    h1 = {"Authorization": f"Bearer {u1.json()['tokens']['access_token']}"}
    h2 = {"Authorization": f"Bearer {u2.json()['tokens']['access_token']}"}

    pair = await client.post(
        "/api/v1/devices/pair",
        json={
            "hardware_id": "FL01-ABC-123",
            "device_name": "FocusLamp FL-01",
            "firmware_version": "",
            "setup_id": "SETUP-ABC-123",
            "pairing_token": "secure-device-token-123456",
        },
        headers=h1,
    )
    assert pair.status_code == 201
    assert pair.json()["hardware_id"] == "FL01-ABC-123"
    assert pair.json()["connected"] is False

    conflict = await client.post(
        "/api/v1/devices/pair",
        json={
            "hardware_id": "FL01-ABC-123",
            "device_name": "FocusLamp FL-01",
            "setup_id": "SETUP-ABC-123",
            "pairing_token": "secure-device-token-123456",
        },
        headers=h2,
    )
    assert conflict.status_code == 403

    own_list = await client.get("/api/v1/devices", headers=h1)
    assert own_list.status_code == 200
    assert len(own_list.json()) == 1

    remove = await client.delete(
        f"/api/v1/devices/{own_list.json()[0]['id']}",
        headers=h1,
    )
    assert remove.status_code == 200
    assert remove.json()["ok"] is True


@pytest.mark.asyncio
async def test_session_over_60_minutes_recovery_and_user_isolation(api_client) -> None:
    client, _ = api_client
    u1 = await client.post(
        "/api/v1/auth/register",
        json={"name": "User One", "email": "u1@example.com", "password": "password123", "language": "en"},
    )
    u2 = await client.post(
        "/api/v1/auth/register",
        json={"name": "User Two", "email": "u2@example.com", "password": "password123", "language": "en"},
    )
    t1 = u1.json()["tokens"]["access_token"]
    t2 = u2.json()["tokens"]["access_token"]
    h1 = {"Authorization": f"Bearer {t1}"}
    h2 = {"Authorization": f"Bearer {t2}"}

    # 120-minute session allowed (no 60-min cap)
    start_resp = await client.post(
        "/api/v1/sessions/start",
        json={"planned_minutes": 120, "subject_tag": "Algorithms"},
        headers=h1,
    )
    assert start_resp.status_code == 201
    active = start_resp.json()
    assert active["planned_minutes"] == 120
    sess_id = active["id"]

    # Invalid duration rejected
    bad_dur = await client.post(
        "/api/v1/sessions/start",
        json={"planned_minutes": 0, "subject_tag": "Math"},
        headers=h1,
    )
    assert bad_dur.status_code == 422

    # User 1 can recover active session; User 2 sees None
    rec1 = await client.get("/api/v1/sessions/active", headers=h1)
    assert rec1.status_code == 200
    assert rec1.json()["id"] == sess_id

    rec2 = await client.get("/api/v1/sessions/active", headers=h2)
    assert rec2.status_code == 200
    assert rec2.json() is None

    # Phone lifted state does NOT auto-end session; User 2 cannot mutate User 1's session
    lift_other = await client.patch(
        f"/api/v1/sessions/{sess_id}/state",
        json={"state": "PHONE_LIFTED", "phone_lift_events": 1},
        headers=h2,
    )
    assert lift_other.status_code == 404

    lift_own = await client.patch(
        f"/api/v1/sessions/{sess_id}/state",
        json={"state": "PHONE_LIFTED", "phone_lift_events": 1},
        headers=h1,
    )
    assert lift_own.status_code == 200
    assert lift_own.json()["state"] == "PHONE_LIFTED"

    # Pause and Resume
    pause_own = await client.patch(
        f"/api/v1/sessions/{sess_id}/state",
        json={"state": "PAUSED", "phone_lift_events": 1},
        headers=h1,
    )
    assert pause_own.status_code == 200
    assert pause_own.json()["state"] == "PAUSED"

    # Complete session
    today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    comp = await client.post(
        f"/api/v1/sessions/{sess_id}/complete",
        json={
            "status": "Completed",
            "actual_focus_seconds": 90 * 60,
            "away_seconds": 0,
            "away_events": 0,
            "phone_lift_events": 1,
            "disconnect_events": 0,
            "local_date": today_str,
            "start_time": "10:00",
        },
        headers=h1,
    )
    assert comp.status_code == 200
    assert comp.json()["xp_earned"] == 95  # 90 min + 5 completion bonus

    # Verify isolation on list_sessions & gamification
    list1 = await client.get("/api/v1/sessions", headers=h1)
    list2 = await client.get("/api/v1/sessions", headers=h2)
    assert len(list1.json()) == 1
    assert len(list2.json()) == 0

    gam1 = await client.get("/api/v1/gamification/summary", headers=h1)
    assert gam1.status_code == 200
    assert gam1.json()["total_xp"] == 95
    assert len(gam1.json()["achievements"]) == 26


@pytest.mark.asyncio
async def test_ai_unavailable_honest_response(api_client) -> None:
    client, _ = api_client
    u = await client.post(
        "/api/v1/auth/register",
        json={"name": "AI Tester", "email": "ai@example.com", "password": "password123", "language": "id"},
    )
    token = u.json()["tokens"]["access_token"]
    resp = await client.post(
        "/api/v1/ai/chat",
        json={"message": "Tips fokus malam hari?", "language": "id"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 503
    body = resp.json()
    assert body["ok"] is False
    assert body["code"] == "AI_UNAVAILABLE"
