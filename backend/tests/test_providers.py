"""Tests for LLM and Embedder mock providers."""

from __future__ import annotations

import pytest

from app.services.embedder.mock import MockEmbedder
from app.services.llm.base import ChatMessage
from app.services.llm.mock import MockLLMProvider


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
