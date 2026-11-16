"""Groq LLM provider — OpenAI-compatible streaming via httpx."""

from __future__ import annotations

import json
import time
from collections.abc import AsyncIterator
from typing import Any

import httpx

from app.services.llm.base import ChatMessage, LLMProvider, LLMResponse


class GroqProvider(LLMProvider):
    """Groq Cloud provider using OpenAI-compatible chat completions API.

    Free tier: 30 req/min, 14,400 req/day on llama-3.3-70b-versatile.
    Docs: https://console.groq.com/docs/openai
    """

    _BASE_URL = "https://api.groq.com/openai/v1"
    _TIMEOUT = 30.0
    _MAX_RETRIES = 1

    def __init__(self, settings: Any) -> None:
        self._api_key = settings.groq_api_key or ""
        self._model = settings.groq_model
        self._headers = {
            "Authorization": f"Bearer {self._api_key}",
            "Content-Type": "application/json",
        }

    def _build_messages(self, messages: list[ChatMessage]) -> list[dict[str, str]]:
        return [{"role": m.role, "content": m.content} for m in messages]

    async def complete(
        self,
        messages: list[ChatMessage],
        *,
        temperature: float = 0.7,
        max_tokens: int = 1024,
    ) -> LLMResponse:
        """Non-streaming completion."""
        payload = {
            "model": self._model,
            "messages": self._build_messages(messages),
            "temperature": temperature,
            "max_tokens": max_tokens,
            "stream": False,
        }
        async with httpx.AsyncClient(timeout=self._TIMEOUT) as client:
            for attempt in range(self._MAX_RETRIES + 1):
                try:
                    resp = await client.post(
                        f"{self._BASE_URL}/chat/completions",
                        headers=self._headers,
                        json=payload,
                    )
                    resp.raise_for_status()
                    data = resp.json()
                    choice = data["choices"][0]
                    usage = data.get("usage", {})
                    return LLMResponse(
                        content=choice["message"]["content"],
                        model=data.get("model", self._model),
                        usage={
                            "prompt_tokens": usage.get("prompt_tokens", 0),
                            "completion_tokens": usage.get("completion_tokens", 0),
                        },
                        finish_reason=choice.get("finish_reason", "stop"),
                    )
                except (httpx.HTTPStatusError, httpx.RequestError):
                    if attempt >= self._MAX_RETRIES:
                        raise
        # unreachable but satisfies mypy
        raise RuntimeError("Groq complete: exhausted retries")  # pragma: no cover

    async def stream(
        self,
        messages: list[ChatMessage],
        *,
        temperature: float = 0.7,
        max_tokens: int = 1024,
    ) -> AsyncIterator[str]:
        """Streaming completion — yields text chunks as they arrive."""
        payload = {
            "model": self._model,
            "messages": self._build_messages(messages),
            "temperature": temperature,
            "max_tokens": max_tokens,
            "stream": True,
        }
        async with httpx.AsyncClient(timeout=self._TIMEOUT) as client:
            async with client.stream(
                "POST",
                f"{self._BASE_URL}/chat/completions",
                headers=self._headers,
                json=payload,
            ) as resp:
                resp.raise_for_status()
                async for line in resp.aiter_lines():
                    line = line.strip()
                    if not line or not line.startswith("data: "):
                        continue
                    data_str = line[6:]
                    if data_str == "[DONE]":
                        break
                    try:
                        data = json.loads(data_str)
                        delta = data["choices"][0].get("delta", {})
                        chunk = delta.get("content") or ""
                        if chunk:
                            yield chunk
                    except (json.JSONDecodeError, KeyError, IndexError):
                        continue

    async def health_check(self) -> bool:
        """Ping Groq models endpoint to verify connectivity."""
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                resp = await client.get(
                    f"{self._BASE_URL}/models",
                    headers=self._headers,
                )
                return resp.status_code == 200
        except Exception:
            return False

    # Make stream() a proper async generator
    stream.__doc__ = stream.__doc__  # type: ignore[method-assign]


# Ensure stream is typed correctly as async generator
_original_stream = GroqProvider.stream


async def _stream_wrapper(
    self: GroqProvider,
    messages: list[ChatMessage],
    *,
    temperature: float = 0.7,
    max_tokens: int = 1024,
) -> AsyncIterator[str]:
    async for chunk in _original_stream(self, messages, temperature=temperature, max_tokens=max_tokens):
        yield chunk


GroqProvider.stream = _stream_wrapper  # type: ignore[method-assign]
