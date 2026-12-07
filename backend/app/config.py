"""Application configuration with fail-fast validation."""

from __future__ import annotations

from typing import Literal

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_INSECURE_SECRET_KEY_PLACEHOLDER = "change-me-in-production-use-a-long-random-string"


class Settings(BaseSettings):
    """Application settings loaded from environment variables.

    Fails fast on missing required values via Pydantic validation.
    """

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
        hide_input_in_errors=True,
    )

    # Application
    app_name: str = "AGEIS"
    app_env: Literal["development", "testing", "production"] = "development"
    debug: bool = True
    secret_key: str  # Required — no default, fails fast if missing

    # Server
    host: str = "0.0.0.0"
    port: int = 8000

    # Database
    database_url: str = "sqlite+aiosqlite:///./ageis.db"

    # CORS
    cors_origins: list[str] = ["http://localhost:3000", "http://127.0.0.1:3000"]

    # LLM
    llm_provider: Literal["mock", "groq", "gemini", "openai", "ollama"] = "mock"

    # Embedder
    embedder_provider: Literal["mock"] = "mock"

    # Provider keys (optional — only required for non-mock providers)
    groq_api_key: str | None = None
    gemini_api_key: str | None = None
    openai_api_key: str | None = None

    # LLM model names
    groq_model: str = "llama-3.3-70b-versatile"
    gemini_model: str = "gemini-3.5-flash-lite"
    gemini_timeout_seconds: float = 30.0
    openai_model: str = "gpt-4o-mini"
    openai_timeout_seconds: float = 30.0
    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "llama3.2:latest"

    # Chat settings
    chat_max_tokens: int = 1024
    chat_temperature: float = 0.7
    chat_context_messages: int = 20  # max messages kept in context window

    # Logging
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"] = "INFO"
    log_format: Literal["json", "console"] = "json"

    # Security & Rate Limiting
    rate_limit_enabled: bool = True
    # OWASP-recommended prod values: time_cost=3, memory_cost=65536, parallelism=1
    # Test values: time_cost=1, memory_cost=8, parallelism=1 (~1 ms vs ~200 ms)
    argon2_time_cost: int = 3
    argon2_memory_cost: int = 65536
    argon2_parallelism: int = 1

    @field_validator("secret_key")
    @classmethod
    def secret_key_not_default(cls, v: str) -> str:
        if v.strip() == _INSECURE_SECRET_KEY_PLACEHOLDER:
            import warnings

            warnings.warn(
                "Using default SECRET_KEY — change this in production!",
                UserWarning,
                stacklevel=2,
            )
        return v

    @model_validator(mode="after")
    def validate_production_settings(self) -> Settings:
        """Reject the placeholder signing key and disable debug in production."""
        if self.app_env == "production":
            if self.secret_key.strip() == _INSECURE_SECRET_KEY_PLACEHOLDER:
                raise ValueError(
                    "The configured SECRET_KEY placeholder is not permitted in production."
                )
            if not self.secret_key.strip():
                raise ValueError("SECRET_KEY must not be empty in production")
            if len(self.secret_key.encode("utf-8")) < 32:
                raise ValueError("SECRET_KEY must be at least 32 UTF-8 bytes in production")

            for name, value, minimum, maximum in (
                ("argon2_memory_cost", self.argon2_memory_cost, 19456, 65536),
                ("argon2_time_cost", self.argon2_time_cost, 2, 6),
                ("argon2_parallelism", self.argon2_parallelism, 1, 4),
            ):
                if not minimum <= value <= maximum:
                    raise ValueError(
                        f"{name} must be between {minimum} and {maximum} when APP_ENV is production"
                    )

            self.debug = False
        return self

    @property
    def secure_cookies(self) -> bool:
        """Use Secure cookies in production while retaining local HTTP support."""
        return self.app_env == "production"

    @property
    def is_sqlite(self) -> bool:
        return self.database_url.startswith("sqlite")

    @property
    def is_testing(self) -> bool:
        return self.app_env == "testing"


def get_settings() -> Settings:
    """Create and return a validated Settings instance.

    Raises ValidationError if required env vars are missing.
    """
    return Settings()
