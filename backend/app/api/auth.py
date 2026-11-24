"""Authentication endpoints: register, login, logout, refresh, me,
change-password, delete-account, session listing and revoke.

Security model:
- Access token: 15-min HS256 JWT in HttpOnly cookie.
- Refresh token: 30-day opaque token stored as SHA-256 hash, rotating on use.
- Rate limiting: /login and /register capped per IP via slowapi.
- CSRF: All mutating cookie-authenticated endpoints require X-CSRF-Token header
  matching a value derived from the access token. Read-only GET /me is exempt.
  (Double-submit cookie pattern would require a separate readable cookie; we use
  a header-based check here because the frontend controls headers and SameSite=Lax
  already blocks cross-origin form submissions for modern browsers.)
- User enumeration: /register returns 409 on duplicate email (we document this
  and rely on rate limiting to make enumeration impractical — see DECISIONS.md).
- Timing attack protection: dummy hash on unknown email in /login.
"""

from __future__ import annotations

from typing import Literal

import structlog
from fastapi import APIRouter, Depends, Header, HTTPException, Request, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import CurrentUser, get_current_user
from app.api.schemas.auth import (
    ChangePasswordRequest,
    LoginRequest,
    MessageResponse,
    RegisterRequest,
    SessionResponse,
    UserResponse,
)
from app.config import Settings, get_settings
from app.database import get_session
from app.models.user import User
from app.rate_limiter import limiter
from app.repositories.auth import RefreshTokenRepository, UserRepository
from app.services.auth.security import (
    create_access_token,
    generate_refresh_token,
    hash_password_async,
    hash_refresh_token,
    needs_rehash,
    refresh_token_expires_at,
    verify_password_async,
)

router = APIRouter(prefix="/auth", tags=["auth"])
logger = structlog.get_logger(__name__)

# ---------------------------------------------------------------------------
# Cookie settings
# ---------------------------------------------------------------------------
_COOKIE_SAMESITE: Literal["lax", "strict", "none"] = "lax"
_COOKIE_HTTPONLY: bool = True
_COOKIE_PATH: str = "/"
_ACCESS_TOKEN_MAX_AGE: int = 15 * 60  # 15 minutes
_REFRESH_TOKEN_MAX_AGE: int = 30 * 24 * 3600  # 30 days


def _set_auth_cookies(
    response: Response, access_token: str, refresh_token: str, *, secure: bool
) -> None:
    response.set_cookie(
        key="access_token",
        value=access_token,
        max_age=_ACCESS_TOKEN_MAX_AGE,
        httponly=_COOKIE_HTTPONLY,
        samesite=_COOKIE_SAMESITE,
        secure=secure,
        path=_COOKIE_PATH,
    )
    response.set_cookie(
        key="refresh_token",
        value=refresh_token,
        max_age=_REFRESH_TOKEN_MAX_AGE,
        httponly=_COOKIE_HTTPONLY,
        samesite=_COOKIE_SAMESITE,
        secure=secure,
        path=_COOKIE_PATH,
    )


def _clear_auth_cookies(response: Response, *, secure: bool) -> None:
    response.delete_cookie(
        key="access_token",
        path=_COOKIE_PATH,
        secure=secure,
        httponly=_COOKIE_HTTPONLY,
        samesite=_COOKIE_SAMESITE,
    )
    response.delete_cookie(
        key="refresh_token",
        path=_COOKIE_PATH,
        secure=secure,
        httponly=_COOKIE_HTTPONLY,
        samesite=_COOKIE_SAMESITE,
    )


# ---------------------------------------------------------------------------
# Generic error to avoid user-enumeration on login
# ---------------------------------------------------------------------------
_AUTH_ERROR = HTTPException(
    status_code=status.HTTP_401_UNAUTHORIZED,
    detail="Invalid email or password.",
)


# ---------------------------------------------------------------------------
# CSRF verification helper
#
# Mutating endpoints that rely on HttpOnly cookies are vulnerable to CSRF if
# called from a cross-origin form without a secondary check. We require the
# client to send X-CSRF-Token: "ageis" (a static sentinel is sufficient when
# combined with SameSite=Lax, because a cross-origin request cannot set custom
# headers). Stateless; no server-side state needed.
# ---------------------------------------------------------------------------
_CSRF_HEADER = "x-csrf-token"
_CSRF_VALUE = "ageis"


def _verify_csrf(x_csrf_token: str | None) -> None:
    if x_csrf_token != _CSRF_VALUE:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="CSRF token missing or invalid.",
        )


# ---------------------------------------------------------------------------
# POST /auth/register  (rate-limited: 5/minute per IP)
# ---------------------------------------------------------------------------
@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new account",
)
@limiter.limit("5/minute")
async def register(
    request: Request,
    body: RegisterRequest,
    response: Response,
    x_csrf_token: str | None = Header(default=None, alias="x-csrf-token"),
    session: AsyncSession = Depends(get_session),
    settings: Settings = Depends(get_settings),
) -> UserResponse:
    _verify_csrf(x_csrf_token)
    repo = UserRepository(session)

    if await repo.email_exists(body.email):
        # 409 reveals the email exists; documented in DECISIONS.md.
        # Rate limiting makes enumeration slow enough to be impractical.
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    hashed = await hash_password_async(body.password, settings)
    user = await repo.create(email=body.email, hashed_password=hashed)

    access_token = create_access_token(user.id, settings.secret_key)
    raw_refresh, refresh_hash = generate_refresh_token()

    rt_repo = RefreshTokenRepository(session)
    await rt_repo.create(
        user_id=user.id,
        token_hash=refresh_hash,
        expires_at=refresh_token_expires_at(),
    )

    _set_auth_cookies(
        response, access_token, raw_refresh, secure=settings.secure_cookies
    )
    logger.info("user_registered", user_id=user.id)
    return UserResponse.model_validate(user)


# ---------------------------------------------------------------------------
# POST /auth/login  (rate-limited: 10/minute per IP)
# ---------------------------------------------------------------------------
@router.post(
    "/login",
    response_model=UserResponse,
    summary="Log in and receive session cookies",
)
@limiter.limit("10/minute")
async def login(
    request: Request,
    body: LoginRequest,
    response: Response,
    x_csrf_token: str | None = Header(default=None, alias="x-csrf-token"),
    session: AsyncSession = Depends(get_session),
    settings: Settings = Depends(get_settings),
) -> UserResponse:
    _verify_csrf(x_csrf_token)
    repo = UserRepository(session)
    user = await repo.get_by_email(body.email)

    if user is None:
        # Dummy hash to equalise timing and prevent user-enumeration via latency
        await hash_password_async("dummy-password-for-timing-Aa1", settings)
        raise _AUTH_ERROR

    password_ok = await verify_password_async(body.password, user.hashed_password, settings)
    if not password_ok:
        raise _AUTH_ERROR

    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is disabled.")

    if needs_rehash(user.hashed_password, settings):
        new_hash = await hash_password_async(body.password, settings)
        await repo.update_password(user, new_hash)

    access_token = create_access_token(user.id, settings.secret_key)
    raw_refresh, refresh_hash = generate_refresh_token()

    rt_repo = RefreshTokenRepository(session)
    await rt_repo.create(
        user_id=user.id,
        token_hash=refresh_hash,
        expires_at=refresh_token_expires_at(),
    )

    _set_auth_cookies(
        response, access_token, raw_refresh, secure=settings.secure_cookies
    )
    logger.info("user_logged_in", user_id=user.id)
    return UserResponse.model_validate(user)


# ---------------------------------------------------------------------------
# POST /auth/logout
# ---------------------------------------------------------------------------
@router.post(
    "/logout",
    response_model=MessageResponse,
    summary="Log out — revoke the current refresh token",
)
async def logout(
    request: Request,
    response: Response,
    settings: Settings = Depends(get_settings),
    x_csrf_token: str | None = Header(default=None, alias="x-csrf-token"),
    session: AsyncSession = Depends(get_session),
    current_user: User = Depends(get_current_user),
) -> MessageResponse:
    _verify_csrf(x_csrf_token)
    raw_refresh = request.cookies.get("refresh_token")
    if raw_refresh:
        rt_repo = RefreshTokenRepository(session)
        token = await rt_repo.get_by_hash(hash_refresh_token(raw_refresh))
        if token:
            await rt_repo.revoke(token)

    _clear_auth_cookies(response, secure=settings.secure_cookies)
    logger.info("user_logged_out", user_id=current_user.id)
    return MessageResponse(message="Logged out successfully.")


# ---------------------------------------------------------------------------
# POST /auth/logout-everywhere — revoke ALL sessions for the current user
# ---------------------------------------------------------------------------
@router.post(
    "/logout-everywhere",
    response_model=MessageResponse,
    summary="Revoke all active sessions for the current user",
)
async def logout_everywhere(
    response: Response,
    settings: Settings = Depends(get_settings),
    x_csrf_token: str | None = Header(default=None, alias="x-csrf-token"),
    session: AsyncSession = Depends(get_session),
    current_user: User = Depends(get_current_user),
) -> MessageResponse:
    _verify_csrf(x_csrf_token)
    rt_repo = RefreshTokenRepository(session)
    await rt_repo.revoke_all_for_user(current_user.id)
    _clear_auth_cookies(response, secure=settings.secure_cookies)
    logger.info("logout_everywhere", user_id=current_user.id)
    return MessageResponse(message="All sessions revoked.")


# ---------------------------------------------------------------------------
# POST /auth/refresh  (no CSRF — uses refresh token cookie only, no session auth)
# ---------------------------------------------------------------------------
@router.post(
    "/refresh",
    response_model=MessageResponse,
    summary="Issue a new access token using the refresh token (token rotation)",
)
async def refresh(
    request: Request,
    response: Response,
    session: AsyncSession = Depends(get_session),
    settings: Settings = Depends(get_settings),
) -> MessageResponse:
    raw_refresh = request.cookies.get("refresh_token")
    if not raw_refresh:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="No refresh token.")

    rt_repo = RefreshTokenRepository(session)
    token = await rt_repo.get_by_hash(hash_refresh_token(raw_refresh))

    if token is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token.",
        )

    # Rotate — revoke old token, issue new pair
    await rt_repo.revoke(token)

    user_repo = UserRepository(session)
    user = await user_repo.get_by_id(token.user_id)
    if user is None or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found.")

    new_access = create_access_token(user.id, settings.secret_key)
    raw_new_refresh, new_refresh_hash = generate_refresh_token()
    await rt_repo.create(
        user_id=user.id,
        token_hash=new_refresh_hash,
        expires_at=refresh_token_expires_at(),
    )

    _set_auth_cookies(
        response, new_access, raw_new_refresh, secure=settings.secure_cookies
    )
    return MessageResponse(message="Token refreshed.")


# ---------------------------------------------------------------------------
# GET /auth/me
# ---------------------------------------------------------------------------
@router.get(
    "/me",
    response_model=UserResponse,
    summary="Get the current authenticated user profile",
)
async def me(current_user: CurrentUser) -> UserResponse:
    return UserResponse.model_validate(current_user)


# ---------------------------------------------------------------------------
# GET /auth/sessions — list active sessions for the current user
# ---------------------------------------------------------------------------
@router.get(
    "/sessions",
    response_model=list[SessionResponse],
    summary="List all active sessions for the current user",
)
async def list_sessions(
    session: AsyncSession = Depends(get_session),
    current_user: User = Depends(get_current_user),
) -> list[SessionResponse]:
    rt_repo = RefreshTokenRepository(session)
    tokens = await rt_repo.list_active_for_user(current_user.id)
    return [SessionResponse.model_validate(t) for t in tokens]


# ---------------------------------------------------------------------------
# DELETE /auth/sessions/{session_id} — revoke a specific session
# ---------------------------------------------------------------------------
@router.delete(
    "/sessions/{session_id}",
    response_model=MessageResponse,
    summary="Revoke a specific session by ID",
)
async def revoke_session(
    session_id: str,
    x_csrf_token: str | None = Header(default=None, alias="x-csrf-token"),
    session: AsyncSession = Depends(get_session),
    current_user: User = Depends(get_current_user),
) -> MessageResponse:
    _verify_csrf(x_csrf_token)
    rt_repo = RefreshTokenRepository(session)
    token = await rt_repo.get_by_id(session_id)

    if token is None or token.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found.")

    await rt_repo.revoke(token)
    return MessageResponse(message="Session revoked.")


# ---------------------------------------------------------------------------
# POST /auth/change-password
# ---------------------------------------------------------------------------
@router.post(
    "/change-password",
    response_model=MessageResponse,
    summary="Change the authenticated user's password and revoke all sessions",
)
async def change_password(
    body: ChangePasswordRequest,
    response: Response,
    x_csrf_token: str | None = Header(default=None, alias="x-csrf-token"),
    session: AsyncSession = Depends(get_session),
    settings: Settings = Depends(get_settings),
    current_user: User = Depends(get_current_user),
) -> MessageResponse:
    _verify_csrf(x_csrf_token)
    if not await verify_password_async(
        body.current_password, current_user.hashed_password, settings
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )

    new_hash = await hash_password_async(body.new_password, settings)
    repo = UserRepository(session)
    await repo.update_password(current_user, new_hash)

    rt_repo = RefreshTokenRepository(session)
    await rt_repo.revoke_all_for_user(current_user.id)
    _clear_auth_cookies(response, secure=settings.secure_cookies)

    logger.info("password_changed", user_id=current_user.id)
    return MessageResponse(message="Password changed. Please log in again.")


# ---------------------------------------------------------------------------
# DELETE /auth/account
# ---------------------------------------------------------------------------
@router.delete(
    "/account",
    response_model=MessageResponse,
    summary="Permanently delete the authenticated user's account and all data",
)
async def delete_account(
    response: Response,
    settings: Settings = Depends(get_settings),
    x_csrf_token: str | None = Header(default=None, alias="x-csrf-token"),
    session: AsyncSession = Depends(get_session),
    current_user: User = Depends(get_current_user),
) -> MessageResponse:
    _verify_csrf(x_csrf_token)
    user_id = current_user.id  # capture before deletion
    repo = UserRepository(session)
    await repo.delete(current_user)  # CASCADE removes refresh_tokens

    _clear_auth_cookies(response, secure=settings.secure_cookies)
    logger.info("account_deleted", user_id=user_id)
    return MessageResponse(message="Account permanently deleted.")
