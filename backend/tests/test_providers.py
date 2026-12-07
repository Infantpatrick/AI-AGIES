"""Tests for LLM and Embedder mock providers."""

from __future__ import annotations

from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import pytest

from app.config import Settings
from app.services.embedder.mock import MockEmbedder
from app.services.llm.base import ChatMessage
from app.services.llm.mock import MockLLMProvider
from app.services.llm.openai_provider import OpenAIProvider, OpenAIServiceError


class TestMockLLMProvider:
    """Tests for MockLLMProvider."""

    @pytest.mark.asyncio
    async def test_complete_returns_response(self) -> None:
        provider = MockLLMProvider()
        messages = [ChatMessage(role="user", content="Hello")]
        response = await provider.complete(messages)
        assert response.content
        assert response.model == "mock-v1"
        assert response.usage["total_tokens"] > 0

    @pytest.mark.asyncio
    async def test_complete_task_keyword(self) -> None:
        provider = MockLLMProvider()
        messages = [ChatMessage(role="user", content="Create a task for me")]
        response = await provider.complete(messages)
        assert "task" in response.content.lower()

    @pytest.mark.asyncio
    async def test_stream_yields_tokens(self) -> None:
        provider = MockLLMProvider()
        messages = [ChatMessage(role="user", content="Hello")]
        tokens: list[str] = []
        async for token in provider.stream(messages):
            tokens.append(token)
        assert len(tokens) > 0
        full_text = "".join(tokens)
        assert len(full_text) > 0

    @pytest.mark.asyncio
    async def test_health_check(self) -> None:
        provider = MockLLMProvider()
        assert await provider.health_check() is True


class TestMockEmbedder:
    """Tests for MockEmbedder."""

    @pytest.mark.asyncio
    async def test_embed_returns_correct_dimensions(self) -> None:
        embedder = MockEmbedder()
        result = await embedder.embed(["Hello world"])
        assert len(result.embeddings) == 1
        assert len(result.embeddings[0]) == embedder.get_dimensions()

    @pytest.mark.asyncio
    async def test_embed_deterministic(self) -> None:
        embedder = MockEmbedder()
        result1 = await embedder.embed(["Hello world"])
        result2 = await embedder.embed(["Hello world"])
        assert result1.embeddings[0] == result2.embeddings[0]

    @pytest.mark.asyncio
    async def test_embed_query(self) -> None:
        embedder = MockEmbedder()
        vec = await embedder.embed_query("test query")
        assert len(vec) == embedder.get_dimensions()

    @pytest.mark.asyncio
    async def test_different_texts_different_embeddings(self) -> None:
        embedder = MockEmbedder()
        result = await embedder.embed(["hello", "world"])
        assert result.embeddings[0] != result.embeddings[1]

    @pytest.mark.asyncio
    async def test_health_check(self) -> None:
        embedder = MockEmbedder()
        assert await embedder.health_check() is True


class TestOpenAIProvider:
    """Isolated unit tests for OpenAIProvider (no real network calls)."""

    def _settings(self, api_key: str | None = "sk-test-fake") -> Settings:
        return Settings(
            secret_key="test-secret-key",
            llm_provider="openai",
            openai_api_key=api_key,
            openai_model="gpt-4o-mini",
            _env_file=None,
        )

    @pytest.mark.asyncio
    async def test_missing_api_key_raises_503(self) -> None:
        provider = OpenAIProvider(self._settings(api_key=""))
        with pytest.raises(OpenAIServiceError) as exc_info:
            await provider.complete([ChatMessage(role="user", content="Hi")])
        assert exc_info.value.status_code == 503
        assert await provider.health_check() is False

    @pytest.mark.asyncio
    async def test_complete_returns_response_and_usage(self) -> None:
        provider = OpenAIProvider(self._settings())
        fake_resp = SimpleNamespace(
            model="gpt-4o-mini",
            choices=[
                SimpleNamespace(
                    message=SimpleNamespace(content="Hello from OpenAI!"),
                    finish_reason="stop",
                )
            ],
            usage=SimpleNamespace(prompt_tokens=10, completion_tokens=5, total_tokens=15),
        )
        fake_client = MagicMock()
        fake_client.chat.completions.create = AsyncMock(return_value=fake_resp)
        provider._client = fake_client

        result = await provider.complete(
            [
                ChatMessage(role="system", content="You are NOVA."),
                ChatMessage(
                    role="user",
                    content="Summarize",
                    attachments=[{"name": "notes.txt", "content": "OOP uses classes."}],
                ),
            ]
        )
        assert result.content == "Hello from OpenAI!"
        assert result.model == "gpt-4o-mini"
        assert result.usage["total_tokens"] == 15

    @pytest.mark.asyncio
    async def test_stream_yields_chunks(self) -> None:
        provider = OpenAIProvider(self._settings())

        async def _fake_stream():
            for piece in ("Hello", " NOVA"):
                yield SimpleNamespace(
                    choices=[SimpleNamespace(delta=SimpleNamespace(content=piece))]
                )

        fake_client = MagicMock()
        fake_client.chat.completions.create = AsyncMock(return_value=_fake_stream())
        provider._client = fake_client

        chunks = [
            chunk async for chunk in provider.stream([ChatMessage(role="user", content="Hi")])
        ]
        assert "".join(chunks) == "Hello NOVA"

    def test_map_quota_error_message(self) -> None:
        import httpx
        from openai import RateLimitError

        provider = OpenAIProvider(self._settings())
        req = httpx.Request("POST", "https://api.openai.com/v1/chat/completions")
        resp = httpx.Response(429, request=req)
        exc = RateLimitError(
            "You have no credits remaining.",
            response=resp,
            body={"code": "credit_balance_exhausted", "type": "insufficient_quota"},
        )
        mapped = provider._map_api_error(exc)
        assert mapped.status_code == 429
        assert "credits exhausted" in mapped.detail.lower()


class TestGeminiProviderFallback:
    """Isolated tests for GeminiProvider transient 503 fallback."""

    @pytest.mark.asyncio
    async def test_stream_falls_back_on_503(self) -> None:
        from google.genai import errors as genai_errors

        from app.services.llm.gemini_provider import GeminiProvider

        settings = Settings(
            secret_key="test-secret-key",
            llm_provider="gemini",
            gemini_api_key="fake-gemini-key",
            gemini_model="gemini-3.5-flash-lite",
            _env_file=None,
        )
        provider = GeminiProvider(settings)
        calls: list[str] = []

        async def _fake_stream_call(*, model: str, **_kwargs: object):
            calls.append(model)
            if len(calls) == 1:
                raise genai_errors.APIError(
                    503,
                    {"error": {"code": 503, "message": "high demand"}},
                    None,
                )

            async def _gen():
                yield SimpleNamespace(text="Fallback works!")

            return _gen()

        fake_client = MagicMock()
        fake_client.aio.models.generate_content_stream = _fake_stream_call
        provider._client = fake_client

        chunks = [
            chunk async for chunk in provider.stream([ChatMessage(role="user", content="Hi")])
        ]
        assert "".join(chunks) == "Fallback works!"
        assert len(calls) == 2
        assert provider.model_name == calls[1]
