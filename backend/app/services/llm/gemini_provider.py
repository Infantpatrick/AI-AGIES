"""Gemini LLM provider — Google AI Studio REST streaming via httpx."""

from __future__ import annotations

import json
from collections.abc import AsyncIterator
from typing import Any

import httpx

from app.services.llm.base import ChatMessage, LLMProvider, LLMResponse


class GeminiProvider(LLMProvider):
    """Google Gemini provider using AI Studio REST API (free tier).

    Free tier: 15 req/min, 1M tokens/day on gemini-1.5-flash.
    Docs: https://ai.google.dev/api/generate-content
    """

    _BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models"
    _TIMEOUT = 30.0
    _MAX_RETRIES = 1

    def __init__(self, settings: Any) -> None:
        self._api_key = settings.gemini_api_key or ""
        self._model = settings.gemini_model

    def _build_contents(self, messages: list[ChatMessage]) -> list[dict[str, Any]]:
        """Convert ChatMessage list to Gemini contents format.

        Gemini uses 'user' and 'model' roles (not 'assistant').
        System messages are prepended as a user turn.
        """
        contents: list[dict[str, Any]] = []
        for msg in messages:
            role = "model" if msg.role == "assistant" else "user"
            # Gemini doesn't have a 'system' role — merge into first user turn
            if msg.role == "system":
                # Prepend to first user message, or add as separate user turn
                contents.append({"role": "user", "parts": [{"text": f"[System]: {msg.content}"}]})
            else:
                contents.append({"role": role, "parts": [{"text": msg.content}]})
        return contents

    def _config(self, temperature: float, max_tokens: int) -> dict[str, Any]:
        return {"temperature": temperature, "maxOutputTokens": max_tokens}

    async def complete(
        self,
        messages: list[ChatMessage],
        *,
        temperature: float = 0.7,
        max_tokens: int = 1024,
    ) -> LLMResponse:
        """Non-streaming completion."""
        url = f"{self._BASE_URL}/{self._model}:generateContent?key={self._api_key}"
        payload: dict[str, Any] = {
            "contents": self._build_contents(messages),
            "generationConfig": self._config(temperature, max_tokens),
        }
        async with httpx.AsyncClient(timeout=self._TIMEOUT) as client:
            for attempt in range(self._MAX_RETRIES + 1):
                try:
                    resp = await client.post(url, json=payload)
                    resp.raise_for_status()
                    data = resp.json()
                    candidate = data["candidates"][0]
                    text = candidate["content"]["parts"][0]["text"]
                    usage = data.get("usageMetadata", {})
                    return LLMResponse(
                        content=text,
                        model=self._model,
                        usage={
                            "prompt_tokens": usage.get("promptTokenCount", 0),
                            "completion_tokens": usage.get("candidatesTokenCount", 0),
                        },
                        finish_reason=candidate.get("finishReason", "STOP").lower(),
                    )
                except (httpx.HTTPStatusError, httpx.RequestError):
                    if attempt >= self._MAX_RETRIES:
                        raise
        raise RuntimeError("Gemini complete: exhausted retries")  # pragma: no cover

    async def stream(
        self,
        messages: list[ChatMessage],
        *,
        temperature: float = 0.7,
        max_tokens: int = 1024,
    ) -> AsyncIterator[str]:
        """Streaming completion — yields text chunks as they arrive."""
        url = f"{self._BASE_URL}/{self._model}:streamGenerateContent?key={self._api_key}&alt=sse"
        payload: dict[str, Any] = {
            "contents": self._build_contents(messages),
            "generationConfig": self._config(temperature, max_tokens),
        }
        async with httpx.AsyncClient(timeout=self._TIMEOUT) as client:
            async with client.stream("POST", url, json=payload) as resp:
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
                        candidates = data.get("candidates", [])
                        if candidates:
                            parts = candidates[0].get("content", {}).get("parts", [])
                            for part in parts:
                                text = part.get("text", "")
                                if text:
                                    yield text
                    except (json.JSONDecodeError, KeyError, IndexError):
                        continue

    async def health_check(self) -> bool:
        """Ping models endpoint to verify API key and connectivity."""
        try:
            url = f"{self._BASE_URL}?key={self._api_key}"
            async with httpx.AsyncClient(timeout=5.0) as client:
                resp = await client.get(url)
                return resp.status_code == 200
        except Exception:
            return False


_original_stream = GeminiProvider.stream


async def _stream_wrapper(
    self: GeminiProvider,
    messages: list[ChatMessage],
    *,
    temperature: float = 0.7,
    max_tokens: int = 1024,
) -> AsyncIterator[str]:
    async for chunk in _original_stream(self, messages, temperature=temperature, max_tokens=max_tokens):
        yield chunk


GeminiProvider.stream = _stream_wrapper  # type: ignore[method-assign]
