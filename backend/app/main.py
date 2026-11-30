from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Annotated
from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import Settings, get_settings
from app.database import get_db
from routers import ai, analytics, auth, devices, gamification, notifications, sessions, users


# CORS origins are read once at startup, not at import time, so test overrides work.
@asynccontextmanager
async def lifespan(application: FastAPI):
    # Any startup actions (future: warm-up connections, ML model load) go here.
    yield
    # Any shutdown actions (future: flush buffers, close pools) go here.


app = FastAPI(
    title="FocusLamp API",
    description="Unified FastAPI backend for FocusLamp Android Native & Web platforms.",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS — allow_origins resolved lazily via Depends(get_settings) is not how
# CORSMiddleware works; it must be passed at middleware add time. We use a wide
# default for dev; production should set CORS_ORIGINS env var explicitly.
_default_cors = get_settings().cors_origin_list
app.add_middleware(
    CORSMiddleware,
    allow_origins=_default_cors,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Versioned v1 routes
app.include_router(auth.router, prefix="/api/v1/auth", tags=["auth"])
app.include_router(users.router, prefix="/api/v1/users", tags=["users"])
app.include_router(sessions.router, prefix="/api/v1/sessions", tags=["sessions"])
app.include_router(analytics.router, prefix="/api/v1/analytics", tags=["analytics"])
app.include_router(gamification.router, prefix="/api/v1/gamification", tags=["gamification"])
app.include_router(devices.router, prefix="/api/v1/devices", tags=["devices"])
app.include_router(ai.router, prefix="/api/v1/ai", tags=["ai"])
app.include_router(notifications.router, prefix="/api/v1/notifications", tags=["notifications"])

# Legacy compatibility prefixes
app.include_router(sessions.router, prefix="/api/sessions", tags=["sessions-compat"], include_in_schema=False)
app.include_router(analytics.router, prefix="/api/analytics", tags=["analytics-compat"], include_in_schema=False)
app.include_router(ai.router, prefix="/api/ai", tags=["ai-compat"], include_in_schema=False)


@app.get("/api/health")
async def health_check(
    db: Annotated[AsyncSession, Depends(get_db)],
    cfg: Annotated[Settings, Depends(get_settings)],
) -> dict[str, object]:
    db_ok = False
    try:
        await db.execute(text("SELECT 1"))
        db_ok = True
    except Exception:
        db_ok = False

    ai_configured = bool(
        cfg.gemini_api_key.strip() and cfg.gemini_api_key.strip() != "MY_GEMINI_API_KEY"
    )
    return {
        "ok": True,
        "service": "focuslamp-api",
        "env": cfg.focuslamp_env,
        "dbConnected": db_ok,
        "aiConfigured": ai_configured,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
