"""Pytest fixtures with per-test isolated SQLite databases."""

from __future__ import annotations

from collections.abc import AsyncIterator, Iterator
from pathlib import Path

import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from sqlalchemy.engine import URL, make_url
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker
from sse_starlette.sse import AppStatus

from app.config import Settings, get_settings
from app.database import close_engine, init_engine
from app.main import create_app
from app.models import Base
from app.rate_limiter import limiter


def _temporary_database_url(tmp_path: Path) -> str:
    database_path = (tmp_path / "ageis-test.db").resolve()
    database_url = URL.create(
        "sqlite+aiosqlite",
        database=database_path.as_posix(),
    ).render_as_string(hide_password=False)

    parsed_url = make_url(database_url)
    if parsed_url.drivername != "sqlite+aiosqlite" or parsed_url.database is None:
        raise RuntimeError("Test settings must use a file-backed SQLite database.")

    resolved_path = Path(parsed_url.database).resolve()
    if not resolved_path.is_relative_to(tmp_path.resolve()):
        raise RuntimeError("The test database must reside inside pytest's tmp_path.")

    return database_url


@pytest.fixture(autouse=True)
def reset_sse_app_status() -> Iterator[None]:
    """Reset sse-starlette global exit event between function-scoped event loops."""
    AppStatus.should_exit_event = None
    yield
    AppStatus.should_exit_event = None


@pytest.fixture()
def test_settings(tmp_path: Path) -> Settings:
    """Return deterministic test settings with dotenv loading disabled."""
    return Settings(
        app_name="AGEIS-Test",
        app_env="testing",
        debug=True,
        secret_key="ageis-isolated-test-signing-key-01",
        host="127.0.0.1",
        port=8000,
        database_url=_temporary_database_url(tmp_path),
        cors_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
        llm_provider="mock",
        embedder_provider="mock",
        groq_api_key=None,
        gemini_api_key=None,
        groq_model="llama-3.3-70b-versatile",
        gemini_model="gemini-1.5-flash",
        ollama_base_url="http://localhost:11434",
        ollama_model="llama3.2:latest",
        chat_max_tokens=1024,
        chat_temperature=0.7,
        chat_context_messages=20,
        log_level="WARNING",
        log_format="console",
        rate_limit_enabled=True,
        argon2_time_cost=1,
        argon2_memory_cost=8,
        argon2_parallelism=1,
        _env_file=None,
    )


@pytest.fixture()
def app(test_settings: Settings) -> Iterator[FastAPI]:
    """Create an app whose settings dependency is explicitly test-scoped."""
    previous_limiter_enabled = limiter.enabled
    try:
        application = create_app(settings=test_settings)
        application.dependency_overrides[get_settings] = lambda: test_settings
        yield application
    finally:
        limiter.enabled = previous_limiter_enabled


@pytest.fixture()
async def db_engine(test_settings: Settings) -> AsyncIterator[AsyncEngine]:
    """Initialize and reliably dispose the per-test database engine."""
    engine = init_engine(test_settings)
    try:
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)
        yield engine
    finally:
        try:
            async with engine.begin() as connection:
                await connection.run_sync(Base.metadata.drop_all)
        finally:
            try:
                await engine.dispose()
            finally:
                await close_engine()


@pytest.fixture()
async def client(
    app: FastAPI,
    db_engine: AsyncEngine,
) -> AsyncIterator[AsyncClient]:
    """Full-stack async HTTP client using the same settings and isolated engine."""
    app_database_url = make_url(app.state.settings.database_url)
    if db_engine.url != app_database_url:
        raise RuntimeError("The test app and database engine settings do not match.")

    transport = ASGITransport(app=app)  # type: ignore[arg-type]
    async with AsyncClient(
        transport=transport,
        base_url="http://test",
        follow_redirects=True,
    ) as async_client:
        yield async_client


@pytest.fixture()
async def db_session(db_engine: AsyncEngine) -> AsyncIterator[AsyncSession]:
    """Yield a session from the same isolated engine used by the client fixture."""
    factory = async_sessionmaker(
        bind=db_engine,
        class_=AsyncSession,
        expire_on_commit=False,
    )
    async with factory() as session:
        yield session


# ---------------------------------------------------------------------------
# Shared test constants & fixtures
# ---------------------------------------------------------------------------
_CSRF = {"x-csrf-token": "ageis"}
_USER_A = {"email": "alice@example.com", "password": "AlicePass1"}
_USER_B = {"email": "bob@example.com", "password": "BobPassw1"}


@pytest.fixture()
async def two_users(
    client: AsyncClient,
) -> tuple[AsyncClient, dict[str, str], dict[str, str]]:
    """Register Alice and Bob; return (client, alice_cookies, bob_cookies)."""
    response_a = await client.post("/auth/register", json=_USER_A, headers=_CSRF)
    assert response_a.status_code == 201
    cookies_a = dict(response_a.cookies)

    response_b = await client.post("/auth/register", json=_USER_B, headers=_CSRF)
    assert response_b.status_code == 201
    cookies_b = dict(response_b.cookies)

    return client, cookies_a, cookies_b
