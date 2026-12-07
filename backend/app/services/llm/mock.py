"""Mock LLM provider for development and testing."""

from __future__ import annotations

import asyncio
from typing import TYPE_CHECKING

from app.services.llm.base import ChatMessage, LLMProvider, LLMResponse

if TYPE_CHECKING:
    from collections.abc import AsyncIterator

_MOCK_RESPONSES: dict[str, str] = {
    "default": (
        "I'm NOVA, your personal AI assistant. I can help you with tasks, notes, "
        "and planning. This is a mock response for development and testing."
    ),
    "task": (
        "Based on your request, I suggest creating a task with the following details:\n"
        "- **Title**: Review project milestones\n"
        "- **Priority**: High\n"
        "- **Due**: Tomorrow\n\n"
        "Would you like me to create this task?"
    ),
    "summary": (
        "Here's a summary of the document:\n\n"
        "**Key Points:**\n"
        "1. The document discusses project planning strategies\n"
        "2. It outlines best practices for task management\n"
        "3. Several recommendations are provided for team collaboration\n\n"
        "Would you like me to extract any specific information?"
    ),
}


class MockLLMProvider(LLMProvider):
    """Mock LLM provider that returns canned responses.

    Useful for development, testing, and running without API keys.
    """

    provider_name = "mock"
    model_name = "mock-v1"

    async def complete(
        self,
        messages: list[ChatMessage],
        *,
        temperature: float = 0.7,
        max_tokens: int = 1024,
    ) -> LLMResponse:
        """Return a mock completion response."""
        response_text = self._select_response(messages)
        return LLMResponse(
            content=response_text,
            model="mock-v1",
            usage={
                "prompt_tokens": sum(len(m.content.split()) for m in messages),
                "completion_tokens": len(response_text.split()),
                "total_tokens": (
                    sum(len(m.content.split()) for m in messages) + len(response_text.split())
                ),
            },
        )

    async def stream(
        self,
        messages: list[ChatMessage],
        *,
        temperature: float = 0.7,
        max_tokens: int = 1024,
    ) -> AsyncIterator[str]:
        """Stream a mock response word by word."""
        response_text = self._select_response(messages)
        words = response_text.split()
        for i, word in enumerate(words):
            prefix = " " if i > 0 else ""
            yield prefix + word
            await asyncio.sleep(0.02)  # Simulate streaming delay

    async def health_check(self) -> bool:
        """Mock provider is always healthy."""
        return True

    @staticmethod
    def _select_response(messages: list[ChatMessage]) -> str:
        """Select a response based on the last user message content."""
        if not messages:
            return _MOCK_RESPONSES["default"]

        last_msg = messages[-1].content.lower()
        if any(kw in last_msg for kw in ("task", "todo", "deadline", "due")):
            return _MOCK_RESPONSES["task"]
        if any(kw in last_msg for kw in ("summary", "summarize", "document")):
            return _MOCK_RESPONSES["summary"]
        return _MOCK_RESPONSES["default"]
