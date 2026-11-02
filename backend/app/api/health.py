"""Health check endpoints — /healthz (liveness) and /readyz (readiness)."""

from __future__ import annotations

from typing import Any

import structlog
from fastapi import APIRouter, status
from sqlalchemy import text

from app.database import get_engine

router = APIRouter(tags=["health"])
logger = structlog.get_logger(__name__)


@router.get(
    "/healthz",
    status_code=status.HTTP_200_OK,
    summary="Liveness probe",
    response_description="Service is alive",
)
async def healthz() -> dict[str, str]:
    """Liveness check — always returns OK if the process is running."""
    return {"status": "ok"}


@router.get(
    "/readyz",
    status_code=status.HTTP_200_OK,
    summary="Readiness probe",
    response_description="Service is ready to handle requests",
)
async def readyz() -> dict[str, Any]:
    """Readiness check — verifies database connectivity."""
    checks: dict[str, str] = {}

    try:
        engine = get_engine()
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        checks["database"] = "ok"
    except Exception as exc:
        logger.error("readiness_check_failed", component="database", error=str(exc))
        checks["database"] = "unavailable"
        return {
            "status": "unavailable",
            "checks": checks,
        }

    return {
        "status": "ok",
        "checks": checks,
    }
