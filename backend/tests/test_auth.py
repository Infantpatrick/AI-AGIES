"""Integration tests for authentication endpoints.

All mutating endpoints require the X-CSRF-Token: ageis header.
Tests use cheap Argon2 parameters (configured in conftest.py) so they run fast.
"""

from __future__ import annotations

from typing import Literal

import pytest
from fastapi import FastAPI
from httpx import AsyncClient, Response

from app.config import Settings, get_settings

# ---------------------------------------------------------------------------
# Shared constants
# ---------------------------------------------------------------------------
_CSRF = {"x-csrf-token": "ageis"}
_ALICE = {"email": "alice@example.com", "password": "AlicePass1"}
_BOB = {"email": "bob@example.com", "password": "BobPassw1"}


def _settings_for_env(
    app_env: Literal["development", "testing", "production"],
    base_settings: Settings,
) -> Settings:
    values = base_settings.model_dump()
    values.update(app_env=app_env, debug=True)
    if app_env == "production":
        values.update(
            argon2_time_cost=2,
            argon2_memory_cost=19456,
            argon2_parallelism=1,
        )
    return Settings(**values, _env_file=None)


def _override_settings(app: FastAPI, settings: Settings) -> None:
    app.dependency_overrides[get_settings] = lambda: settings


def _assert_auth_cookie_flags(response: Response, *, secure: bool) -> None:
    set_cookie_headers = response.headers.get_list("set-cookie")
    for cookie_name in ("access_token", "refresh_token"):
        header = next(
            (value for value in set_cookie_headers if value.split("=", 1)[0] == cookie_name),
            None,
        )
        assert header is not None
        flags = {part.strip().lower() for part in header.split(";")[1:]}
        assert ("secure" in flags) is secure
        assert "httponly" in flags
        assert "samesite=lax" in flags


def _assert_auth_cookies_deleted(response: Response, *, secure: bool) -> None:
    set_cookie_headers = response.headers.get_list("set-cookie")
    expected_names = {"access_token", "refresh_token"}
    matched_headers = {
        header.split("=", 1)[0]: header
        for header in set_cookie_headers
        if header.split("=", 1)[0] in expected_names
    }

    assert set(matched_headers) == expected_names
    for cookie_name, header in matched_headers.items():
        cookie_pair, *parts = (part.strip() for part in header.split(";"))
        attributes: dict[str, str | None] = {}
        for part in parts:
            name, separator, value = part.partition("=")
            attributes[name.lower()] = value.strip() if separator else None

        flags = {part.lower() for part in parts if "=" not in part}
        assert cookie_pair == f'{cookie_name}=""'
        assert attributes.get("path") == "/"
        assert attributes.get("samesite", "").lower() == "lax"
        assert attributes.get("max-age") == "0"
        assert "expires" in attributes
        assert ("secure" in flags) is secure
        assert "httponly" in flags


@pytest.mark.parametrize("app_env", ["development", "testing"])
async def test_nonproduction_auth_cookies_remain_compatible_with_http(
    client: AsyncClient,
    app: FastAPI,
    test_settings: Settings,
    app_env: Literal["development", "testing"],
) -> None:
    settings = _settings_for_env(app_env, test_settings)
    assert settings.debug is True
    assert settings.secure_cookies is False
    _override_settings(app, settings)

    registered = await client.post("/auth/register", json=_ALICE, headers=_CSRF)
    assert registered.status_code == 201
    _assert_auth_cookie_flags(registered, secure=False)

    logged_in = await client.post("/auth/login", json=_ALICE, headers=_CSRF)
    assert logged_in.status_code == 200
    _assert_auth_cookie_flags(logged_in, secure=False)

    refreshed = await client.post("/auth/refresh")
    assert refreshed.status_code == 200
    _assert_auth_cookie_flags(refreshed, secure=False)


async def test_production_auth_cookies_are_secure_on_register_login_and_refresh(
    client: AsyncClient,
    app: FastAPI,
    test_settings: Settings,
) -> None:
    settings = _settings_for_env("production", test_settings)
    assert settings.debug is False
    assert settings.secure_cookies is True
    _override_settings(app, settings)

    registered = await client.post("https://test/auth/register", json=_ALICE, headers=_CSRF)
    assert registered.status_code == 201
    _assert_auth_cookie_flags(registered, secure=True)

    logged_in = await client.post("https://test/auth/login", json=_ALICE, headers=_CSRF)
    assert logged_in.status_code == 200
    _assert_auth_cookie_flags(logged_in, secure=True)

    refreshed = await client.post("https://test/auth/refresh")
    assert refreshed.status_code == 200
    _assert_auth_cookie_flags(refreshed, secure=True)


@pytest.mark.parametrize("app_env", ["development", "testing", "production"])
@pytest.mark.parametrize(
    "action", ["logout", "logout-everywhere", "change-password", "delete-account"]
)
async def test_auth_cookie_deletion_matches_issuance_attributes(
    client: AsyncClient,
    app: FastAPI,
    test_settings: Settings,
    app_env: Literal["development", "testing", "production"],
    action: Literal["logout", "logout-everywhere", "change-password", "delete-account"],
) -> None:
    settings = _settings_for_env(app_env, test_settings)
    _override_settings(app, settings)
    secure = settings.secure_cookies
    base_url = "https://test" if secure else "http://test"

    registered = await client.post(f"{base_url}/auth/register", json=_ALICE, headers=_CSRF)
    assert registered.status_code == 201
    _assert_auth_cookie_flags(registered, secure=secure)

    if action == "logout":
        response = await client.post(f"{base_url}/auth/logout", headers=_CSRF)
    elif action == "logout-everywhere":
        response = await client.post(f"{base_url}/auth/logout-everywhere", headers=_CSRF)
    elif action == "change-password":
        response = await client.post(
            f"{base_url}/auth/change-password",
            json={"current_password": _ALICE["password"], "new_password": "NewSecure1"},
            headers=_CSRF,
        )
    else:
        response = await client.delete(f"{base_url}/auth/account", headers=_CSRF)

    assert response.status_code == 200
    _assert_auth_cookies_deleted(response, secure=secure)


async def _register(client: AsyncClient, creds: dict = _ALICE) -> AsyncClient:
    resp = await client.post("/auth/register", json=creds, headers=_CSRF)
    assert resp.status_code == 201, resp.text
    return client


# ---------------------------------------------------------------------------
# CSRF guard tests
# ---------------------------------------------------------------------------
class TestCSRF:
    async def test_register_without_csrf_header_returns_403(self, client: AsyncClient) -> None:
        resp = await client.post("/auth/register", json=_ALICE)
        assert resp.status_code == 403

    async def test_login_without_csrf_header_returns_403(self, client: AsyncClient) -> None:
        resp = await client.post("/auth/login", json=_ALICE)
        assert resp.status_code == 403

    async def test_wrong_csrf_value_returns_403(self, client: AsyncClient) -> None:
        resp = await client.post("/auth/register", json=_ALICE, headers={"x-csrf-token": "bad"})
        assert resp.status_code == 403


# ---------------------------------------------------------------------------
# Registration
# ---------------------------------------------------------------------------
class TestRegister:
    async def test_register_success_201(self, client: AsyncClient) -> None:
        resp = await client.post("/auth/register", json=_ALICE, headers=_CSRF)
        assert resp.status_code == 201
        data = resp.json()
        assert data["email"] == _ALICE["email"]
        assert "id" in data
        assert "access_token" in resp.cookies
        assert "refresh_token" in resp.cookies

    async def test_register_duplicate_email_409(self, client: AsyncClient) -> None:
        await _register(client)
        resp = await client.post("/auth/register", json=_ALICE, headers=_CSRF)
        assert resp.status_code == 409

    async def test_register_weak_password_422(self, client: AsyncClient) -> None:
        resp = await client.post(
            "/auth/register",
            json={"email": "x@x.com", "password": "weak"},
            headers=_CSRF,
        )
        assert resp.status_code == 422

    async def test_register_invalid_email_422(self, client: AsyncClient) -> None:
        resp = await client.post(
            "/auth/register",
            json={"email": "not-an-email", "password": _ALICE["password"]},
            headers=_CSRF,
        )
        assert resp.status_code == 422


# ---------------------------------------------------------------------------
# Login
# ---------------------------------------------------------------------------
class TestLogin:
    async def test_login_success_sets_cookies(self, client: AsyncClient) -> None:
        await _register(client)
        resp = await client.post("/auth/login", json=_ALICE, headers=_CSRF)
        assert resp.status_code == 200
        assert "access_token" in resp.cookies
        assert "refresh_token" in resp.cookies

    async def test_login_wrong_password_401(self, client: AsyncClient) -> None:
        await _register(client)
        resp = await client.post(
            "/auth/login",
            json={"email": _ALICE["email"], "password": "WrongPass1"},
            headers=_CSRF,
        )
        assert resp.status_code == 401

    async def test_login_nonexistent_email_401(self, client: AsyncClient) -> None:
        resp = await client.post(
            "/auth/login",
            json={"email": "ghost@example.com", "password": _ALICE["password"]},
            headers=_CSRF,
        )
        assert resp.status_code == 401

    async def test_login_error_message_does_not_reveal_email_existence(
        self, client: AsyncClient
    ) -> None:
        resp = await client.post(
            "/auth/login",
            json={"email": "nobody@example.com", "password": "AnyPass1"},
            headers=_CSRF,
        )
        assert resp.json()["detail"] == "Invalid email or password."


# ---------------------------------------------------------------------------
# /auth/me
# ---------------------------------------------------------------------------
class TestMe:
    async def test_me_returns_profile_when_authenticated(self, client: AsyncClient) -> None:
        await _register(client)
        resp = await client.get("/auth/me")
        assert resp.status_code == 200
        assert resp.json()["email"] == _ALICE["email"]

    async def test_me_returns_401_when_unauthenticated(self, client: AsyncClient) -> None:
        resp = await client.get("/auth/me")
        assert resp.status_code == 401


# ---------------------------------------------------------------------------
# Token refresh (rotation)
# ---------------------------------------------------------------------------
class TestRefresh:
    async def test_refresh_issues_new_tokens(self, client: AsyncClient) -> None:
        await _register(client)
        old_access = client.cookies.get("access_token")
        old_refresh = client.cookies.get("refresh_token")

        resp = await client.post("/auth/refresh")
        assert resp.status_code == 200

        new_access = client.cookies.get("access_token")
        new_refresh = client.cookies.get("refresh_token")
        assert new_access != old_access
        assert new_refresh != old_refresh

    async def test_old_refresh_token_rejected_after_rotation(self, client: AsyncClient) -> None:
        """Core security: a rotated refresh token must not work again."""
        await _register(client)
        old_refresh = client.cookies.get("refresh_token")

        # First refresh — rotates the token
        await client.post("/auth/refresh")

        # Force old token back
        client.cookies.set("refresh_token", old_refresh or "")
        resp = await client.post("/auth/refresh")
        assert resp.status_code == 401

    async def test_refresh_without_cookie_returns_401(self, client: AsyncClient) -> None:
        resp = await client.post("/auth/refresh")
        assert resp.status_code == 401


# ---------------------------------------------------------------------------
# Logout
# ---------------------------------------------------------------------------
class TestLogout:
    async def test_logout_clears_cookies_and_blocks_me(self, client: AsyncClient) -> None:
        await _register(client)
        resp = await client.post("/auth/logout", headers=_CSRF)
        assert resp.status_code == 200
        # After logout the access cookie is cleared so /me returns 401
        resp2 = await client.get("/auth/me")
        assert resp2.status_code == 401

    async def test_logout_everywhere_revokes_all_sessions(self, client: AsyncClient) -> None:
        await _register(client)
        # Create a second session
        await client.post("/auth/refresh")

        resp = await client.post("/auth/logout-everywhere", headers=_CSRF)
        assert resp.status_code == 200
        resp2 = await client.get("/auth/me")
        assert resp2.status_code == 401


# ---------------------------------------------------------------------------
# Session listing and individual revoke
# ---------------------------------------------------------------------------
class TestSessions:
    async def test_list_sessions_returns_active_tokens(self, client: AsyncClient) -> None:
        await _register(client)
        resp = await client.get("/auth/sessions")
        assert resp.status_code == 200
        sessions = resp.json()
        assert len(sessions) >= 1
        assert "id" in sessions[0]
        assert "expires_at" in sessions[0]

    async def test_revoke_specific_session(self, client: AsyncClient) -> None:
        await _register(client)
        sessions_resp = await client.get("/auth/sessions")
        session_id = sessions_resp.json()[0]["id"]

        revoke_resp = await client.delete(f"/auth/sessions/{session_id}", headers=_CSRF)
        assert revoke_resp.status_code == 200

    async def test_revoke_other_users_session_returns_404(self, client: AsyncClient) -> None:
        """User B must not be able to revoke User A's session by ID."""
        await _register(client, _ALICE)
        sessions_a = await client.get("/auth/sessions")
        session_id_a = sessions_a.json()[0]["id"]

        # Register Bob and set his cookies
        resp_b = await client.post("/auth/register", json=_BOB, headers=_CSRF)
        assert resp_b.status_code == 201

        # Now Bob tries to revoke Alice's session
        revoke_resp = await client.delete(f"/auth/sessions/{session_id_a}", headers=_CSRF)
        assert revoke_resp.status_code == 404


# ---------------------------------------------------------------------------
# Change password
# ---------------------------------------------------------------------------
class TestChangePassword:
    async def test_change_password_success(self, client: AsyncClient) -> None:
        await _register(client)
        resp = await client.post(
            "/auth/change-password",
            json={"current_password": _ALICE["password"], "new_password": "NewSecure1"},
            headers=_CSRF,
        )
        assert resp.status_code == 200

    async def test_change_password_wrong_current_returns_400(self, client: AsyncClient) -> None:
        await _register(client)
        resp = await client.post(
            "/auth/change-password",
            json={"current_password": "WrongOld1", "new_password": "NewSecure1"},
            headers=_CSRF,
        )
        assert resp.status_code == 400

    async def test_change_password_revokes_all_sessions(self, client: AsyncClient) -> None:
        """After password change, the old refresh token must be revoked."""
        await _register(client)
        old_refresh = client.cookies.get("refresh_token")

        await client.post(
            "/auth/change-password",
            json={"current_password": _ALICE["password"], "new_password": "NewSecure1"},
            headers=_CSRF,
        )

        # Re-set old refresh token and try to refresh — must fail
        client.cookies.set("refresh_token", old_refresh or "")
        resp = await client.post("/auth/refresh")
        assert resp.status_code == 401

    async def test_change_password_requires_auth(self, client: AsyncClient) -> None:
        resp = await client.post(
            "/auth/change-password",
            json={"current_password": _ALICE["password"], "new_password": "NewSecure1"},
            headers=_CSRF,
        )
        assert resp.status_code == 401


# ---------------------------------------------------------------------------
# Account deletion + cascade
# ---------------------------------------------------------------------------
class TestDeleteAccount:
    async def test_delete_account_clears_session(self, client: AsyncClient) -> None:
        await _register(client)
        resp = await client.delete("/auth/account", headers=_CSRF)
        assert resp.status_code == 200
        resp2 = await client.get("/auth/me")
        assert resp2.status_code == 401

    async def test_delete_account_removes_refresh_tokens(self, client: AsyncClient) -> None:
        """After account deletion, the old refresh token must not work."""
        await _register(client)
        old_refresh = client.cookies.get("refresh_token")

        await client.delete("/auth/account", headers=_CSRF)

        client.cookies.set("refresh_token", old_refresh or "")
        resp = await client.post("/auth/refresh")
        assert resp.status_code == 401

    async def test_delete_requires_auth(self, client: AsyncClient) -> None:
        resp = await client.delete("/auth/account", headers=_CSRF)
        assert resp.status_code == 401


# ---------------------------------------------------------------------------
# Cross-user isolation
# ---------------------------------------------------------------------------
class TestCrossUserIsolation:
    async def test_alice_token_returns_alice_profile(self, client: AsyncClient) -> None:
        """Alice's token must return Alice's data — not Bob's."""
        await _register(client, _ALICE)
        alice_access = client.cookies.get("access_token")

        # Register Bob — this replaces cookies in the shared client jar
        await client.post("/auth/register", json=_BOB, headers=_CSRF)
        assert client.cookies.get("access_token") != alice_access

        # Restore Alice's token
        client.cookies.set("access_token", alice_access or "")
        resp = await client.get("/auth/me")
        assert resp.status_code == 200
        assert resp.json()["email"] == _ALICE["email"]

    async def test_bob_cannot_revoke_alice_session(self, client: AsyncClient) -> None:
        """Revoke-session endpoint enforces user_id check — already tested above,
        confirming at isolation level here."""
        await _register(client, _ALICE)
        sessions = await client.get("/auth/sessions")
        alice_session_id = sessions.json()[0]["id"]

        # Switch to Bob
        await client.post("/auth/register", json=_BOB, headers=_CSRF)

        resp = await client.delete(f"/auth/sessions/{alice_session_id}", headers=_CSRF)
        assert resp.status_code == 404
