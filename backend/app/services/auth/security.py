"""Security utilities: password hashing (argon2id) and JWT token handling."""

from __future__ import annotations

import asyncio
import hashlib
import secrets
from datetime import UTC, datetime, timedelta
from typing import Any

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError
from jose import JWTError, jwt

# ---------------------------------------------------------------------------
# Common passwords list (top 50 — expanded via HIBP in production).
# Stored lowercase; we check the lowercased candidate.
# ---------------------------------------------------------------------------
_COMMON_PASSWORDS = frozenset(
    {
        "password",
        "password1",
        "password123",
        "123456",
        "12345678",
        "qwerty",
        "abc123",
        "monkey",
        "1234567",
        "letmein",
        "trustno1",
        "dragon",
        "baseball",
        "iloveyou",
        "master",
        "sunshine",
        "ashley",
        "bailey",
        "passw0rd",
        "shadow",
        "123123",
        "654321",
        "superman",
        "qazwsx",
        "michael",
        "football",
        "hello",
        "charlie",
        "donald",
        "password2",
        "qwerty123",
        "iloveyou1",
        "welcome",
        "admin",
        "login",
        "pass",
        "test",
        "guest",
        "changeme",
        "000000",
        "111111",
        "123456789",
        "1234567890",
        "987654321",
        "qwertyuiop",
        "mypassword",
        "p@ssword",
        "p@ss0rd",
        "passw0rd1",
        "qwerty1",
    }
)

# ---------------------------------------------------------------------------
# Module-level default hasher (production parameters).
# Routes/services should use get_hasher(settings) to get settings-aware one.
# ---------------------------------------------------------------------------
_default_ph: PasswordHasher | None = None


def _make_hasher(
    time_cost: int = 3,
    memory_cost: int = 65536,
    parallelism: int = 1,
) -> PasswordHasher:
    return PasswordHasher(
        time_cost=time_cost,
        memory_cost=memory_cost,
        parallelism=parallelism,
        hash_len=32,
        salt_len=16,
    )


def get_hasher(settings: Any = None) -> PasswordHasher:
    """Return a PasswordHasher configured from settings (or prod defaults)."""
    global _default_ph
    if settings is not None:
        return _make_hasher(
            time_cost=settings.argon2_time_cost,
            memory_cost=settings.argon2_memory_cost,
            parallelism=settings.argon2_parallelism,
        )
    if _default_ph is None:
        _default_ph = _make_hasher()
    return _default_ph


# ---------------------------------------------------------------------------
# Password hashing — sync (use async wrappers below in async contexts)
# ---------------------------------------------------------------------------


def hash_password(password: str, settings: Any = None) -> str:
    """Hash a plaintext password using argon2id.

    WARNING: This is CPU-bound. In async contexts use `hash_password_async`.
    """
    return str(get_hasher(settings).hash(password))


async def hash_password_async(password: str, settings: Any = None) -> str:
    """Hash a password in a thread pool so the event loop is not blocked."""
    return await asyncio.to_thread(hash_password, password, settings)


def verify_password(plain: str, hashed: str, settings: Any = None) -> bool:
    """Verify a plaintext password against a stored hash.

    Returns:
        True if the password matches; False otherwise.
        Never raises — always returns False on any error.
    """
    try:
        return bool(get_hasher(settings).verify(hashed, plain))
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


async def verify_password_async(plain: str, hashed: str, settings: Any = None) -> bool:
    """Verify password in a thread pool so the event loop is not blocked."""
    return await asyncio.to_thread(verify_password, plain, hashed, settings)


def needs_rehash(hashed: str, settings: Any = None) -> bool:
    """Return True if the hash was created with old parameters and should be rehashed."""
    return bool(get_hasher(settings).check_needs_rehash(hashed))


# ---------------------------------------------------------------------------
# Password validation rules
# ---------------------------------------------------------------------------

MIN_PASSWORD_LENGTH = 8
MAX_PASSWORD_LENGTH = 128


def validate_password_strength(password: str) -> list[str]:
    """Return a list of validation error messages (empty = valid).

    Rules:
    - 8-128 characters
    - At least one uppercase letter
    - At least one lowercase letter
    - At least one digit
    - Not a common password
    """
    errors: list[str] = []
    if len(password) < MIN_PASSWORD_LENGTH:
        errors.append(f"Password must be at least {MIN_PASSWORD_LENGTH} characters.")
    if len(password) > MAX_PASSWORD_LENGTH:
        errors.append(f"Password must be at most {MAX_PASSWORD_LENGTH} characters.")
    if not any(c.isupper() for c in password):
        errors.append("Password must contain at least one uppercase letter.")
    if not any(c.islower() for c in password):
        errors.append("Password must contain at least one lowercase letter.")
    if not any(c.isdigit() for c in password):
        errors.append("Password must contain at least one digit.")
    if password.lower() in _COMMON_PASSWORDS:
        errors.append("Password is too common. Please choose a more unique password.")
    return errors


# ---------------------------------------------------------------------------
# JWT access tokens
# ---------------------------------------------------------------------------

ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 15
REFRESH_TOKEN_EXPIRE_DAYS = 30


def create_access_token(
    subject: str,
    secret_key: str,
    expires_delta: timedelta | None = None,
    extra_claims: dict[str, Any] | None = None,
) -> str:
    """Create a signed JWT access token.

    Args:
        subject: User ID (sub claim).
        secret_key: HMAC signing key from settings.
        expires_delta: Override the default expiry window.
        extra_claims: Additional claims to embed in the payload.

    Returns:
        Encoded JWT string.
    """
    now = datetime.now(UTC)
    expire = now + (expires_delta or timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES))
    payload: dict[str, Any] = {
        "sub": subject,
        "jti": secrets.token_hex(16),
        "iat": now,
        "exp": expire,
        "type": "access",
    }
    if extra_claims:
        payload.update(extra_claims)
    return str(jwt.encode(payload, secret_key, algorithm=ALGORITHM))


def decode_access_token(token: str, secret_key: str) -> dict[str, Any]:
    """Decode and validate a JWT access token.

    Args:
        token: JWT string.
        secret_key: HMAC signing key.

    Returns:
        Decoded claims dict.

    Raises:
        JWTError: If the token is invalid, expired, or not an access token.
    """
    payload: dict[str, Any] = jwt.decode(token, secret_key, algorithms=[ALGORITHM])
    if payload.get("type") != "access":
        raise JWTError("Not an access token")
    return payload


# ---------------------------------------------------------------------------
# Refresh tokens (opaque random bytes, stored as SHA-256 hash)
# ---------------------------------------------------------------------------


def generate_refresh_token() -> tuple[str, str]:
    """Generate a cryptographically random refresh token.

    Returns:
        (raw_token, token_hash) — store only the hash, send raw to the client.
    """
    raw = secrets.token_urlsafe(48)
    token_hash = hash_refresh_token(raw)
    return raw, token_hash


def hash_refresh_token(raw: str) -> str:
    """Return the SHA-256 hex digest of the raw refresh token."""
    return hashlib.sha256(raw.encode()).hexdigest()


def refresh_token_expires_at() -> datetime:
    """Return the expiry datetime for a new refresh token."""
    return datetime.now(UTC) + timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS)
