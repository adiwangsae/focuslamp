from datetime import datetime, timezone
from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import Settings, get_settings
from app.database import get_db
from app.security import get_current_user, hash_token
from models.db_models import Device, DeviceTelemetry, User
from schemas.models import (
    DeviceCommandRequest,
    DevicePairRequest,
    DeviceResponse,
    DeviceTelemetryIn,
)
from services.mqtt_service import build_mqtt_config

router = APIRouter()


def _to_device_response(row: Device) -> DeviceResponse:
    return DeviceResponse(
        id=row.id,
        user_id=row.user_id,
        hardware_id=row.hardware_id,
        device_name=row.device_name,
        firmware_version=row.firmware_version,
        connected=row.connected,
        connection_status=row.connection_status,
        lamp_on=row.lamp_on,
        lamp_brightness=row.lamp_brightness,
        lamp_color_temp_k=row.lamp_color_temp_k,
        phone_docked=row.phone_docked,
        user_present=row.user_present,
        ambient_light_lux=row.ambient_light_lux,
        signal_strength_dbm=row.signal_strength_dbm,
        dnd_active=row.dnd_active,
        wifi_connected=row.wifi_connected,
        last_sync_at=row.last_sync_at,
        is_simulated=row.is_simulated,
    )


@router.get("", response_model=list[DeviceResponse])
async def list_devices(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> list[DeviceResponse]:
    res = await db.execute(select(Device).where(Device.user_id == current_user.id))
    return [_to_device_response(d) for d in res.scalars().all()]


@router.post("/pair", response_model=DeviceResponse, status_code=status.HTTP_201_CREATED)
async def pair_device(
    payload: DevicePairRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> DeviceResponse:
    pairing_token_hash = (
        hash_token(payload.pairing_token)
        if payload.pairing_token is not None
        else None
    )
    if payload.setup_id is not None:
        payload.setup_id = payload.setup_id.strip()
        if not payload.setup_id:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Setup ID is invalid.",
            )

    existing_res = await db.execute(select(Device).where(Device.hardware_id == payload.hardware_id))
    existing = existing_res.scalar_one_or_none()
    if existing is not None:
        if existing.user_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This hardware device is already paired to another account.",
            )
        existing.device_name = payload.device_name
        existing.firmware_version = payload.firmware_version
        existing.setup_id = payload.setup_id
        existing.pairing_token_hash = pairing_token_hash
        await db.commit()
        await db.refresh(existing)
        return _to_device_response(existing)

    dev = Device(
        user_id=current_user.id,
        hardware_id=payload.hardware_id,
        device_name=payload.device_name,
        firmware_version=payload.firmware_version,
        setup_id=payload.setup_id,
        pairing_token_hash=pairing_token_hash,
        connected=False,
        connection_status="Disconnected",
    )
    db.add(dev)
    await db.commit()
    await db.refresh(dev)
    return _to_device_response(dev)


@router.delete("/{device_id}")
async def unpair_device(
    device_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> dict[str, bool]:
    res = await db.execute(select(Device).where(Device.id == device_id, Device.user_id == current_user.id))
    dev = res.scalar_one_or_none()
    if dev is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Device not found.")
    await db.delete(dev)
    await db.commit()
    return {"ok": True}


@router.post("/{device_id}/command", response_model=DeviceResponse)
async def send_device_command(
    device_id: str,
    payload: DeviceCommandRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> DeviceResponse:
    res = await db.execute(select(Device).where(Device.id == device_id, Device.user_id == current_user.id))
    dev = res.scalar_one_or_none()
    if dev is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Device not found.")

    if payload.lamp_on is not None:
        dev.lamp_on = payload.lamp_on
    if payload.lamp_brightness is not None:
        dev.lamp_brightness = payload.lamp_brightness
    if payload.lamp_color_temp_k is not None:
        dev.lamp_color_temp_k = payload.lamp_color_temp_k
    if payload.dnd_active is not None:
        dev.dnd_active = payload.dnd_active

    # EMQX topic is resolved dynamically from env settings; actual MQTT publish wired in Phase 4
    _ = build_mqtt_config(settings).command_topic(dev.hardware_id)
    dev.last_sync_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(dev)
    return _to_device_response(dev)


@router.post("/{device_id}/telemetry")
async def ingest_telemetry(
    device_id: str,
    payload: DeviceTelemetryIn,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> dict[str, bool]:
    res = await db.execute(select(Device).where(Device.id == device_id, Device.user_id == current_user.id))
    dev = res.scalar_one_or_none()
    if dev is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Device not found.")

    now = datetime.now(timezone.utc)
    dev.phone_docked = payload.phone_docked
    dev.user_present = payload.user_present
    dev.ambient_light_lux = payload.ambient_light_lux
    dev.signal_strength_dbm = payload.signal_strength_dbm
    dev.connected = True
    dev.connection_status = "Connected"
    dev.last_sync_at = now

    db.add(
        DeviceTelemetry(
            device_id=dev.id,
            user_id=current_user.id,
            phone_docked=payload.phone_docked,
            user_present=payload.user_present,
            ambient_light_lux=payload.ambient_light_lux,
            signal_strength_dbm=payload.signal_strength_dbm,
            recorded_at=now,
        )
    )
    await db.commit()
    return {"ok": True}
