"""FastAPI application factory."""

from __future__ import annotations

from contextlib import asynccontextmanager
from typing import TYPE_CHECKING

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from app.api.health import router as health_router
from app.config import Settings, get_settings
from app.database import close_engine, init_engine
from app.logging_config import get_logger, setup_logging
from app.middleware import RequestIDMiddleware
from app.rate_limiter import limiter

if TYPE_CHECKING:
    from collections.abc import AsyncIterator


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    """Application lifespan — startup and shutdown logic."""
    logger = get_logger("lifespan")
    settings: Settings = app.state.settings

    logger.info(
        "starting_up",
        app_name=settings.app_name,
        environment=settings.app_env,
        database=settings.database_url.split("@")[-1] if "@" in settings.database_url else "sqlite",
    )
    init_engine(settings)
    logger.info("database_engine_initialized")

    yield

    logger.info("shutting_down")
    await close_engine()
    logger.info("database_engine_closed")


def create_app(settings: Settings | None = None) -> FastAPI:
    """Create and configure the FastAPI application."""
    if settings is None:
        settings = get_settings()

    setup_logging(log_level=settings.log_level, log_format=settings.log_format)

    app = FastAPI(
        title=settings.app_name,
        description="AI-Guided Executive Intelligence System",
        version="0.1.0",
        docs_url="/docs" if settings.debug else None,
        redoc_url="/redoc" if settings.debug else None,
        lifespan=lifespan,
    )

    app.state.settings = settings
    limiter.enabled = settings.rate_limit_enabled and not settings.is_testing
    app.state.limiter = limiter
    app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)  # type: ignore[arg-type]

    app.add_middleware(RequestIDMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    from app.api.auth import router as auth_router
    from app.api.chat import api_router as chat_api_router
    from app.api.chat import router as chat_router
    from app.api.tasks import router as tasks_router

    app.include_router(health_router)
    app.include_router(auth_router)
    app.include_router(tasks_router)
    app.include_router(chat_router)
    app.include_router(chat_api_router)

    return app
