"""Pytest fixtures for the AGEIS backend test suite.

Design:
1. `init_engine(_TEST_SETTINGS)` configures the app database engine with in-memory SQLite.
2. Creates schema before test, drops schema and closes engine at teardown.
3. Cheap Argon2 parameters (time_cost=1, memory_cost=8) via test Settings so hashes take ~1ms.
4. `asyncio_default_fixture_loop_scope = "function"` is set in pyproject.toml.
"""

from __future__ import annotations

from collections.abc import AsyncIterator

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.config import Settings
from app.database import close_engine, init_engine
from app.main import create_app
from app.models import Base

TEST_DB = "sqlite+aiosqlite:///./test_ageis_pytest.db"

_TEST_SETTINGS = Settings(
    app_name="AGEIS-Test",
    app_env="testing",
    debug=True,
    secret_key="test-secret-key-not-for-production-32c",
    database_url=TEST_DB,
    log_level="WARNING",
    log_format="console",
    argon2_time_cost=1,
    argon2_memory_cost=8,
    argon2_parallelism=1,
)


@pytest.fixture()
def test_settings() -> Settings:
    return _TEST_SETTINGS


@pytest.fixture()
async def client() -> AsyncIterator[AsyncClient]:
    """Full-stack async HTTP test client."""
    app = create_app(settings=_TEST_SETTINGS)
    engine = init_engine(_TEST_SETTINGS)

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    transport = ASGITransport(app=app)  # type: ignore[arg-type]
    async with AsyncClient(
        transport=transport,
        base_url="http://test",
        follow_redirects=True,
    ) as ac:
        yield ac

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
    await close_engine()


@pytest.fixture()
async def db_session() -> AsyncIterator[AsyncSession]:
    """Bare async DB session with schema — for repository-level tests."""
    engine = create_async_engine(TEST_DB, connect_args={"check_same_thread": False})
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    factory = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    async with factory() as session:
        yield session

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
    await engine.dispose()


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
    resp_a = await client.post("/auth/register", json=_USER_A, headers=_CSRF)
    assert resp_a.status_code == 201
    cookies_a = dict(resp_a.cookies)

    resp_b = await client.post("/auth/register", json=_USER_B, headers=_CSRF)
    assert resp_b.status_code == 201
    cookies_b = dict(resp_b.cookies)

    return client, cookies_a, cookies_b
