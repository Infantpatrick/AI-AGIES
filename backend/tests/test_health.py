"""Tests for health check endpoints."""

from __future__ import annotations

from typing import TYPE_CHECKING

import pytest

if TYPE_CHECKING:
    from httpx import AsyncClient


@pytest.mark.asyncio
async def test_healthz_returns_ok(client: AsyncClient) -> None:
    """GET /healthz should return 200 with status ok."""
    response = await client.get("/healthz")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"


@pytest.mark.asyncio
async def test_healthz_has_request_id(client: AsyncClient) -> None:
    """GET /healthz should include X-Request-ID in response headers."""
    response = await client.get("/healthz")
    assert "x-request-id" in response.headers


@pytest.mark.asyncio
async def test_healthz_uses_provided_request_id(client: AsyncClient) -> None:
    """If X-Request-ID is provided in the request, it should be echoed back."""
    custom_id = "test-request-123"
    response = await client.get("/healthz", headers={"X-Request-ID": custom_id})
    assert response.headers["x-request-id"] == custom_id


@pytest.mark.asyncio
async def test_readyz_returns_ok(client: AsyncClient) -> None:
    """GET /readyz should return 200 with status ok when DB is connected."""
    response = await client.get("/readyz")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["checks"]["database"] == "ok"
