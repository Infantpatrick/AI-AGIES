"""Isolated tests for application settings validation and source precedence."""

from __future__ import annotations

import os

import pytest
from pydantic import ValidationError

from app.config import Settings

_PRODUCTION_TEST_KEY = "0123456789abcdef" * 2


_PLACEHOLDER_KEY = "change-me-in-production-use-a-long-random-string"
_LOCAL_TEST_KEY = "local-test-signing-key-only"


def _clear_environment(monkeypatch: pytest.MonkeyPatch, *setting_names: str) -> None:
    normalized_names = {name.casefold() for name in setting_names}
    for name in tuple(os.environ):
        if name.casefold() in normalized_names:
            monkeypatch.delenv(name, raising=False)


def test_production_rejects_placeholder_signing_key() -> None:
    with pytest.raises(ValidationError, match="placeholder"):
        Settings(
            app_env="production",
            secret_key=_PLACEHOLDER_KEY,
            _env_file=None,
        )


@pytest.mark.parametrize("app_env", ["development", "testing"])
def test_nonproduction_environments_accept_nonproduction_keys(
    app_env: str,
) -> None:
    settings = Settings(
        app_env=app_env,
        debug=True,
        secret_key=f"{app_env}-{_LOCAL_TEST_KEY}",
        _env_file=None,
    )

    assert settings.app_env == app_env
    assert settings.debug is True
    assert settings.secure_cookies is False


def test_production_forces_debug_off() -> None:
    settings = Settings(
        app_env="production",
        debug=True,
        secret_key="production-test-signing-key-only",
        _env_file=None,
    )

    assert settings.debug is False
    assert settings.secure_cookies is True


def test_app_env_defaults_to_development_when_unset(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    _clear_environment(monkeypatch, "APP_ENV", "DEBUG", "SECRET_KEY")
    monkeypatch.setenv("SECRET_KEY", _LOCAL_TEST_KEY)

    settings = Settings(_env_file=None)

    assert settings.app_env == "development"
    assert settings.debug is True


def test_missing_required_secret_key_is_rejected(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    _clear_environment(monkeypatch, "APP_ENV", "SECRET_KEY")

    with pytest.raises(ValidationError):
        Settings(_env_file=None)


def test_environment_loading_and_precedence(
    monkeypatch: pytest.MonkeyPatch,
    tmp_path,
) -> None:
    _clear_environment(monkeypatch, "APP_ENV", "SECRET_KEY", "APP_NAME", "DEBUG")
    settings_file = tmp_path / "settings.env"
    settings_file.write_text(
        "APP_ENV=production\n"
        f"SECRET_KEY={_PRODUCTION_TEST_KEY}\n"
        "APP_NAME=from-dotenv\n",
        encoding="utf-8",
    )

    from_dotenv = Settings(_env_file=settings_file)
    assert from_dotenv.app_env == "production"
    assert from_dotenv.debug is False
    assert from_dotenv.app_name == "from-dotenv"

    monkeypatch.setenv("APP_ENV", "testing")
    monkeypatch.setenv("SECRET_KEY", "environment-test-signing-key-only")
    from_environment = Settings(_env_file=settings_file)
    assert from_environment.app_env == "testing"
    assert from_environment.secret_key == "environment-test-signing-key-only"
    assert from_environment.app_name == "from-dotenv"

    from_constructor = Settings(
        app_env="development",
        secret_key="constructor-test-signing-key-only",
        _env_file=settings_file,
    )
    assert from_constructor.app_env == "development"
    assert from_constructor.secret_key == "constructor-test-signing-key-only"
    assert from_constructor.app_name == "from-dotenv"

def _production_settings(**overrides: object) -> Settings:
    values: dict[str, object] = {
        "app_env": "production",
        "secret_key": _PRODUCTION_TEST_KEY,
        "_env_file": None,
    }
    values.update(overrides)
    return Settings(**values)


@pytest.mark.parametrize(
    "secret_key",
    ["", " \t\r\n", "k" * 31],
    ids=["empty", "whitespace-only", "31-bytes"],
)
def test_production_rejects_empty_whitespace_and_short_signing_keys(
    secret_key: str,
) -> None:
    with pytest.raises(ValidationError) as exc_info:
        _production_settings(secret_key=secret_key)

    if secret_key and secret_key in str(exc_info.value):
        pytest.fail("Validation errors must not expose signing-key values")


def test_production_accepts_a_32_byte_signing_key() -> None:
    settings = _production_settings(secret_key=_PRODUCTION_TEST_KEY)

    assert settings.app_env == "production"
    assert settings.debug is False
    assert settings.secure_cookies is True


@pytest.mark.parametrize("app_env", ["development", "testing"])
def test_nonproduction_environments_accept_short_signing_keys(
    app_env: str,
) -> None:
    settings = Settings(
        app_env=app_env,
        secret_key="local",
        _env_file=None,
    )

    assert settings.app_env == app_env
    assert settings.secure_cookies is False


def test_production_accepts_minimum_argon2_values() -> None:
    settings = _production_settings(
        argon2_memory_cost=19456,
        argon2_time_cost=2,
        argon2_parallelism=1,
    )

    assert (
        settings.argon2_memory_cost,
        settings.argon2_time_cost,
        settings.argon2_parallelism,
    ) == (19456, 2, 1)


def test_production_accepts_existing_default_argon2_values() -> None:
    settings = _production_settings()

    assert (
        settings.argon2_memory_cost,
        settings.argon2_time_cost,
        settings.argon2_parallelism,
    ) == (65536, 3, 1)


def test_production_accepts_maximum_argon2_values() -> None:
    settings = _production_settings(
        argon2_memory_cost=65536,
        argon2_time_cost=6,
        argon2_parallelism=4,
    )

    assert (
        settings.argon2_memory_cost,
        settings.argon2_time_cost,
        settings.argon2_parallelism,
    ) == (65536, 6, 4)


@pytest.mark.parametrize(
    ("setting_name", "invalid_value"),
    [
        pytest.param("argon2_memory_cost", 19455, id="memory-below-minimum"),
        pytest.param("argon2_memory_cost", 65537, id="memory-above-maximum"),
        pytest.param("argon2_time_cost", 1, id="time-below-minimum"),
        pytest.param("argon2_time_cost", 7, id="time-above-maximum"),
        pytest.param("argon2_parallelism", 0, id="parallelism-below-minimum"),
        pytest.param("argon2_parallelism", 5, id="parallelism-above-maximum"),
    ],
)
def test_production_rejects_argon2_values_outside_bounds(
    setting_name: str,
    invalid_value: int,
) -> None:
    with pytest.raises(ValidationError):
        _production_settings(**{setting_name: invalid_value})


@pytest.mark.parametrize("app_env", ["testing", "development"])
def test_nonproduction_preserves_reduced_argon2_values(app_env: str) -> None:
    settings = Settings(
        app_env=app_env,
        secret_key="local",
        argon2_time_cost=1,
        argon2_memory_cost=8,
        argon2_parallelism=1,
        _env_file=None,
    )

    assert (
        settings.argon2_time_cost,
        settings.argon2_memory_cost,
        settings.argon2_parallelism,
    ) == (1, 8, 1)

