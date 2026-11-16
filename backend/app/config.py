"""Application configuration with fail-fast validation."""

from __future__ import annotations

from typing import Literal

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables.

    Fails fast on missing required values via Pydantic validation.
    """

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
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
    llm_provider: Literal["mock", "groq", "gemini", "ollama"] = "mock"

    # Embedder
    embedder_provider: Literal["mock"] = "mock"

    # Provider keys (optional — only required for non-mock providers)
    groq_api_key: str | None = None
    gemini_api_key: str | None = None

    # LLM model names
    groq_model: str = "llama-3.3-70b-versatile"
    gemini_model: str = "gemini-1.5-flash"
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
        if v == "change-me-in-production-use-a-long-random-string":
            import warnings

            warnings.warn(
                "Using default SECRET_KEY — change this in production!",
                UserWarning,
                stacklevel=2,
            )
        return v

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
