"""Unit tests for security utilities — no DB, no network."""

from __future__ import annotations

from datetime import timedelta

import pytest
from jose import JWTError

from app.services.auth.security import (
    create_access_token,
    decode_access_token,
    generate_refresh_token,
    hash_password,
    hash_refresh_token,
    needs_rehash,
    validate_password_strength,
    verify_password,
)

_SECRET = "unit-test-secret-key-long-enough"

# Use cheap params for unit tests — no settings object needed here
_CHEAP_PARAMS = {"time_cost": 1, "memory_cost": 8, "parallelism": 1}


class _FakeSettings:
    argon2_time_cost = 1
    argon2_memory_cost = 8
    argon2_parallelism = 1


_S = _FakeSettings()


class TestPasswordHashing:
    def test_hash_and_verify(self) -> None:
        hashed = hash_password("SecurePass1", _S)
        assert verify_password("SecurePass1", hashed, _S) is True

    def test_wrong_password(self) -> None:
        hashed = hash_password("SecurePass1", _S)
        assert verify_password("WrongPass1", hashed, _S) is False

    def test_hash_is_not_plaintext(self) -> None:
        hashed = hash_password("SecurePass1", _S)
        assert "SecurePass1" not in hashed

    def test_different_hashes_for_same_password(self) -> None:
        h1 = hash_password("SecurePass1", _S)
        h2 = hash_password("SecurePass1", _S)
        assert h1 != h2  # different salts

    def test_needs_rehash_on_fresh_hash(self) -> None:
        hashed = hash_password("SecurePass1", _S)
        assert needs_rehash(hashed, _S) is False


class TestPasswordValidation:
    def test_valid_password(self) -> None:
        assert validate_password_strength("SecurePass1") == []

    def test_too_short(self) -> None:
        errors = validate_password_strength("Aa1")
        assert any("8 characters" in e for e in errors)

    def test_no_uppercase(self) -> None:
        errors = validate_password_strength("securepass1")
        assert any("uppercase" in e for e in errors)

    def test_no_lowercase(self) -> None:
        errors = validate_password_strength("SECUREPASS1")
        assert any("lowercase" in e for e in errors)

    def test_no_digit(self) -> None:
        errors = validate_password_strength("SecurePassword")
        assert any("digit" in e for e in errors)

    def test_too_long(self) -> None:
        errors = validate_password_strength("Aa1" + "x" * 200)
        assert any("128 characters" in e for e in errors)

    def test_common_password_rejected(self) -> None:
        errors = validate_password_strength("Password1")
        # "password1" is in common list; note case-insensitive check
        assert any("common" in e.lower() for e in errors)

    def test_multiple_errors(self) -> None:
        errors = validate_password_strength("short")
        assert len(errors) >= 2


class TestJWTTokens:
    def test_create_and_decode(self) -> None:
        token = create_access_token("user-123", _SECRET)
        payload = decode_access_token(token, _SECRET)
        assert payload["sub"] == "user-123"
        assert payload["type"] == "access"

    def test_wrong_secret_raises(self) -> None:
        token = create_access_token("user-123", _SECRET)
        with pytest.raises(JWTError):
            decode_access_token(token, "wrong-secret")

    def test_expired_token_raises(self) -> None:
        token = create_access_token("user-123", _SECRET, expires_delta=timedelta(seconds=-1))
        with pytest.raises(JWTError):
            decode_access_token(token, _SECRET)

    def test_extra_claims_preserved(self) -> None:
        token = create_access_token("u1", _SECRET, extra_claims={"role": "admin"})
        payload = decode_access_token(token, _SECRET)
        assert payload["role"] == "admin"


class TestRefreshTokens:
    def test_generate_returns_raw_and_hash(self) -> None:
        raw, hashed = generate_refresh_token()
        assert isinstance(raw, str)
        assert len(hashed) == 64  # SHA-256 hex

    def test_hash_is_consistent(self) -> None:
        raw, hashed = generate_refresh_token()
        assert hash_refresh_token(raw) == hashed

    def test_different_tokens_different_hashes(self) -> None:
        _, h1 = generate_refresh_token()
        _, h2 = generate_refresh_token()
        assert h1 != h2
