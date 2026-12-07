"""Updated deps.py with real LLM provider factory."""

from __future__ import annotations

from typing import Annotated

from fastapi import Cookie, Depends, HTTPException, status
from jose import JWTError
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import Settings, get_settings
from app.database import get_session
from app.models.user import User
from app.repositories.auth import UserRepository
from app.services.auth.security import decode_access_token
from app.services.llm.base import LLMProvider


async def get_current_user(
    access_token: Annotated[str | None, Cookie()] = None,
    session: AsyncSession = Depends(get_session),
    settings: Settings = Depends(get_settings),
) -> User:
    """Extract and validate the current user from the access_token cookie.

    Raises:
        HTTPException 401: If token is missing, invalid, or user not found.
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Authentication required",
        headers={"WWW-Authenticate": "Bearer"},
    )
    if access_token is None:
        raise credentials_exception

    try:
        payload = decode_access_token(access_token, settings.secret_key)
        user_id: str | None = payload.get("sub")
        if user_id is None:
            raise credentials_exception
    except JWTError as err:
        raise credentials_exception from err

    repo = UserRepository(session)
    user = await repo.get_by_id(user_id)
    if user is None or not user.is_active:
        raise credentials_exception

    return user


# Convenience type alias for use in route handlers
CurrentUser = Annotated[User, Depends(get_current_user)]


def get_llm_provider(settings: Settings = Depends(get_settings)) -> LLMProvider:
    """Return configured LLM provider based on settings.llm_provider."""
    if settings.llm_provider == "groq":
        from app.services.llm.groq_provider import GroqProvider

        return GroqProvider(settings)
    if settings.llm_provider == "gemini":
        from app.services.llm.gemini_provider import GeminiProvider

        return GeminiProvider(settings)
    if settings.llm_provider == "openai":
        from app.services.llm.openai_provider import OpenAIProvider

        return OpenAIProvider(settings)
    if settings.llm_provider == "ollama":
        from app.services.llm.ollama_provider import OllamaProvider

        return OllamaProvider(settings)
    # Default: mock (works offline, no API key needed)
    from app.services.llm.mock import MockLLMProvider

    return MockLLMProvider()


def get_gemini_provider(settings: Settings = Depends(get_settings)) -> LLMProvider:
    """Return the dedicated reusable Gemini service instance."""
    from app.services.llm.gemini_provider import GeminiProvider

    return GeminiProvider(settings)
