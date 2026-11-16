"""Ollama LLM provider — local model streaming via httpx."""

from __future__ import annotations

import json
from collections.abc import AsyncIterator
from typing import Any

import httpx

from app.services.llm.base import ChatMessage, LLMProvider, LLMResponse


class OllamaProvider(LLMProvider):
    """Ollama local model provider.

    Runs fully offline — no API key required.
    Docs: https://github.com/ollama/ollama/blob/main/docs/api.md
    """

    _TIMEOUT = 60.0  # local models can be slower on first token
    _MAX_RETRIES = 1

    def __init__(self, settings: Any) -> None:
        self._base_url = settings.ollama_base_url.rstrip("/")
        self._model = settings.ollama_model

    def _build_messages(self, messages: list[ChatMessage]) -> list[dict[str, str]]:
        return [{"role": m.role, "content": m.content} for m in messages]

    async def complete(
        self,
        messages: list[ChatMessage],
        *,
        temperature: float = 0.7,
        max_tokens: int = 1024,
    ) -> LLMResponse:
        """Non-streaming completion via /api/chat."""
        url = f"{self._base_url}/api/chat"
        payload: dict[str, Any] = {
            "model": self._model,
            "messages": self._build_messages(messages),
            "stream": False,
            "options": {"temperature": temperature, "num_predict": max_tokens},
        }
        async with httpx.AsyncClient(timeout=self._TIMEOUT) as client:
            for attempt in range(self._MAX_RETRIES + 1):
                try:
                    resp = await client.post(url, json=payload)
                    resp.raise_for_status()
                    data = resp.json()
                    content = data.get("message", {}).get("content", "")
                    prompt_eval = data.get("prompt_eval_count", 0)
                    eval_count = data.get("eval_count", 0)
                    return LLMResponse(
                        content=content,
                        model=self._model,
                        usage={
                            "prompt_tokens": prompt_eval,
                            "completion_tokens": eval_count,
                        },
                        finish_reason="stop",
                    )
                except (httpx.HTTPStatusError, httpx.RequestError):
                    if attempt >= self._MAX_RETRIES:
                        raise
        raise RuntimeError("Ollama complete: exhausted retries")  # pragma: no cover

    async def stream(
        self,
        messages: list[ChatMessage],
        *,
        temperature: float = 0.7,
        max_tokens: int = 1024,
    ) -> AsyncIterator[str]:
        """Streaming completion — yields text chunks as they arrive."""
        url = f"{self._base_url}/api/chat"
        payload: dict[str, Any] = {
            "model": self._model,
            "messages": self._build_messages(messages),
            "stream": True,
            "options": {"temperature": temperature, "num_predict": max_tokens},
        }
        async with httpx.AsyncClient(timeout=self._TIMEOUT) as client:
            async with client.stream("POST", url, json=payload) as resp:
                resp.raise_for_status()
                async for line in resp.aiter_lines():
                    line = line.strip()
                    if not line:
                        continue
                    try:
                        data = json.loads(line)
                        chunk = data.get("message", {}).get("content", "")
                        if chunk:
                            yield chunk
                        if data.get("done"):
                            break
                    except (json.JSONDecodeError, KeyError):
                        continue

    async def health_check(self) -> bool:
        """Check if Ollama server is running."""
        try:
            async with httpx.AsyncClient(timeout=3.0) as client:
                resp = await client.get(f"{self._base_url}/api/tags")
                return resp.status_code == 200
        except Exception:
            return False


_original_stream = OllamaProvider.stream


async def _stream_wrapper(
    self: OllamaProvider,
    messages: list[ChatMessage],
    *,
    temperature: float = 0.7,
    max_tokens: int = 1024,
) -> AsyncIterator[str]:
    async for chunk in _original_stream(self, messages, temperature=temperature, max_tokens=max_tokens):
        yield chunk


OllamaProvider.stream = _stream_wrapper  # type: ignore[method-assign]
