"""Gemini AI service powered by the official Google Gen AI Python SDK (`google-genai`)."""

from __future__ import annotations

import asyncio
import base64
import binascii
from collections.abc import AsyncIterator
from typing import Any

import httpx
from google import genai
from google.genai import errors as genai_errors
from google.genai import types as genai_types

from app.logging_config import get_logger
from app.services.llm.base import ChatMessage, LLMProvider, LLMResponse, LLMServiceError

logger = get_logger("services.llm.gemini")


class GeminiServiceError(LLMServiceError):
    """Safe, structured error raised by the Gemini service for API consumers."""


class GeminiValidationError(GeminiServiceError):
    """Raised when the input prompt or message list is invalid."""


class GeminiConfigurationError(GeminiServiceError):
    """Raised when GEMINI_API_KEY is missing or misconfigured."""


class GeminiRateLimitError(GeminiServiceError):
    """Raised when Gemini returns HTTP 429 rate limit."""


class GeminiTimeoutError(GeminiServiceError):
    """Raised when a Gemini request exceeds the configured timeout."""


class GeminiUpstreamError(GeminiServiceError):
    """Raised on upstream Gemini API or transport errors."""


_FALLBACK_MODELS: tuple[str, ...] = (
    "gemini-3.6-flash",
    "gemini-3.5-flash-lite",
    "gemini-3.7-flash",
    "gemini-3.8-flash",
    "gemini-3.1-flash-lite",
    "gemini-flash-latest",
)


class GeminiProvider(LLMProvider):
    """Reusable Google Gemini service using the official `google-genai` SDK."""

    provider_name = "gemini"

    def __init__(self, settings: Any) -> None:
        self._api_key = (getattr(settings, "gemini_api_key", None) or "").strip()
        self._model: str = getattr(settings, "gemini_model", "gemini-3.5-flash-lite")
        self._active_model: str = self._model
        self._timeout: float = float(getattr(settings, "gemini_timeout_seconds", 30.0))
        self._client: genai.Client | None = None

    @property
    def model_name(self) -> str:
        """Return the Gemini model name used for the active/last request."""
        return self._active_model

    def _candidate_models(self) -> list[str]:
        """Return ordered primary + fallback models without duplicates."""
        candidates = [self._model, *_FALLBACK_MODELS]
        seen: set[str] = set()
        ordered: list[str] = []
        for model in candidates:
            if model and model not in seen:
                seen.add(model)
                ordered.append(model)
        return ordered

    def _get_client(self) -> genai.Client:
        """Return a configured Gen AI client, failing cleanly if the API key is absent."""
        if not self._api_key:
            raise GeminiConfigurationError(
                503,
                "Gemini API key is not configured on the server.",
            )
        if self._client is None:
            timeout_ms = max(1000, int(self._timeout * 1000))
            self._client = genai.Client(
                api_key=self._api_key,
                http_options=genai_types.HttpOptions(timeout=timeout_ms),
            )
        return self._client

    def _prepare_request(
        self,
        messages: list[ChatMessage],
        *,
        temperature: float,
        max_tokens: int,
    ) -> tuple[list[genai_types.Content], genai_types.GenerateContentConfig]:
        """Validate messages and convert them to `google-genai` Content + Config."""
        if not messages:
            raise GeminiValidationError(400, "Message must not be empty.")

        system_parts: list[str] = []
        contents: list[genai_types.Content] = []

        for msg in messages:
            text = (msg.content or "").strip()
            attachments = getattr(msg, "attachments", None) or []
            if not text and not attachments:
                continue
            if msg.role == "system":
                if text:
                    system_parts.append(text)
            else:
                role = "model" if msg.role == "assistant" else "user"
                parts: list[genai_types.Part] = []
                for att in attachments:
                    att_name = str(att.get("name") or "document")
                    att_content = str(att.get("content") or "").strip()
                    att_mime = str(att.get("mime_type") or "").strip().lower()
                    att_b64 = att.get("data_base64")
                    if att_content:
                        parts.append(
                            genai_types.Part.from_text(
                                text=f"[Attached File: {att_name}]\n{att_content}"
                            )
                        )
                    elif att_b64 and (
                        att_mime == "application/pdf" or att_name.lower().endswith(".pdf")
                    ):
                        try:
                            pdf_bytes = base64.b64decode(str(att_b64), validate=True)
                            parts.append(
                                genai_types.Part.from_bytes(
                                    data=pdf_bytes,
                                    mime_type="application/pdf",
                                )
                            )
                        except (binascii.Error, ValueError):
                            parts.append(
                                genai_types.Part.from_text(text=f"[Attached File: {att_name}]")
                            )
                    else:
                        parts.append(
                            genai_types.Part.from_text(text=f"[Attached File: {att_name}]")
                        )
                if text:
                    parts.append(genai_types.Part.from_text(text=text))
                if not parts:
                    continue
                if contents and contents[-1].role == role:
                    existing_parts = list(contents[-1].parts or [])
                    contents[-1] = genai_types.Content(
                        role=role,
                        parts=[*existing_parts, *parts],
                    )
                else:
                    contents.append(genai_types.Content(role=role, parts=parts))

        if not contents:
            raise GeminiValidationError(400, "Message must not be empty.")

        config = genai_types.GenerateContentConfig(
            system_instruction="\n\n".join(system_parts) if system_parts else None,
            temperature=temperature,
            max_output_tokens=max_tokens,
        )
        return contents, config

    def _map_api_error(self, exc: genai_errors.APIError) -> GeminiServiceError:
        """Convert SDK APIError into a safe domain error without leaking keys."""
        code = getattr(exc, "code", None) or 502
        logger.warning("gemini_api_error", status_code=code, model=self._model)
        if code == 429:
            return GeminiRateLimitError(
                429,
                "Gemini rate limit exceeded. Please wait a moment and try again.",
            )
        if code in (401, 403):
            return GeminiUpstreamError(
                502,
                "Gemini authentication failed. Please verify the server GEMINI_API_KEY.",
            )
        if code in (400, 404):
            return GeminiUpstreamError(
                400,
                "Gemini rejected the request or configured model.",
            )
        return GeminiUpstreamError(
            502,
            "Gemini service is temporarily unavailable. Please try again.",
        )

    async def generate_reply(
        self,
        user_message: str,
        *,
        history: list[ChatMessage] | None = None,
        temperature: float = 0.7,
        max_tokens: int = 1024,
    ) -> LLMResponse:
        """Send a single user message (with optional prior turns) to Gemini."""
        cleaned = (user_message or "").strip()
        if not cleaned:
            raise GeminiValidationError(400, "Message must not be empty.")
        turns = [*(history or []), ChatMessage(role="user", content=cleaned)]
        return await self.complete(turns, temperature=temperature, max_tokens=max_tokens)

    async def complete(
        self,
        messages: list[ChatMessage],
        *,
        temperature: float = 0.7,
        max_tokens: int = 1024,
    ) -> LLMResponse:
        """Generate a complete response from Gemini, falling back on transient 503/404."""
        contents, config = self._prepare_request(
            messages,
            temperature=temperature,
            max_tokens=max_tokens,
        )
        client = self._get_client()
        candidates = self._candidate_models()
        response = None
        used_model = self._model

        for idx, model in enumerate(candidates):
            is_last = idx == len(candidates) - 1
            attempt_timeout = self._timeout if is_last else min(self._timeout, 12.0)
            try:
                response = await asyncio.wait_for(
                    client.aio.models.generate_content(
                        model=model,
                        contents=contents,
                        config=config,
                    ),
                    timeout=attempt_timeout,
                )
                used_model = model
                self._active_model = model
                break
            except (TimeoutError, httpx.TimeoutException) as exc:
                logger.warning("gemini_timeout", model=model, timeout=attempt_timeout)
                if is_last:
                    raise GeminiTimeoutError(
                        504,
                        "Gemini request timed out. Please try again.",
                    ) from exc
            except genai_errors.APIError as exc:
                code = getattr(exc, "code", None) or 502
                if not is_last and code in (404, 500, 503):
                    logger.warning("gemini_model_fallback", model=model, status_code=code)
                    continue
                raise self._map_api_error(exc) from exc
            except httpx.RequestError as exc:
                logger.warning("gemini_network_error", model=model)
                raise GeminiUpstreamError(
                    502,
                    "Unable to reach Gemini service. Please try again.",
                ) from exc

        assert response is not None
        text = (response.text or "").strip()
        if not text:
            raise GeminiUpstreamError(
                502,
                "Gemini returned an empty response. Please try again.",
            )

        usage_meta = getattr(response, "usage_metadata", None)
        prompt_tokens = int(getattr(usage_meta, "prompt_token_count", 0) or 0)
        completion_tokens = int(getattr(usage_meta, "candidates_token_count", 0) or 0)
        total_tokens = int(
            getattr(usage_meta, "total_token_count", 0) or (prompt_tokens + completion_tokens)
        )

        finish_reason = "stop"
        resp_candidates = getattr(response, "candidates", None) or []
        if resp_candidates:
            raw_reason = getattr(resp_candidates[0], "finish_reason", None)
            if raw_reason is not None:
                finish_reason = str(getattr(raw_reason, "value", raw_reason)).lower()

        return LLMResponse(
            content=text,
            model=used_model,
            usage={
                "prompt_tokens": prompt_tokens,
                "completion_tokens": completion_tokens,
                "total_tokens": total_tokens,
            },
            finish_reason=finish_reason,
        )

    async def stream(
        self,
        messages: list[ChatMessage],
        *,
        temperature: float = 0.7,
        max_tokens: int = 1024,
    ) -> AsyncIterator[str]:
        """Stream response text chunks from Gemini, falling back on transient 503/404."""
        contents, config = self._prepare_request(
            messages,
            temperature=temperature,
            max_tokens=max_tokens,
        )
        client = self._get_client()
        candidates = self._candidate_models()

        for idx, model in enumerate(candidates):
            is_last = idx == len(candidates) - 1
            attempt_timeout = self._timeout if is_last else min(self._timeout, 12.0)
            yielded_any = False
            try:
                stream_iter = await asyncio.wait_for(
                    client.aio.models.generate_content_stream(
                        model=model,
                        contents=contents,
                        config=config,
                    ),
                    timeout=attempt_timeout,
                )
                async for chunk in stream_iter:
                    try:
                        chunk_text = getattr(chunk, "text", None)
                    except Exception:
                        chunk_text = None
                    if chunk_text:
                        if not yielded_any:
                            self._active_model = model
                        yielded_any = True
                        yield chunk_text
                if yielded_any:
                    return
                if is_last:
                    raise GeminiUpstreamError(
                        502,
                        "Gemini returned an empty response. Please try again.",
                    )
            except (TimeoutError, httpx.TimeoutException) as exc:
                logger.warning("gemini_stream_timeout", model=model)
                if yielded_any or is_last:
                    raise GeminiTimeoutError(
                        504,
                        "Gemini stream timed out. Please try again.",
                    ) from exc
            except genai_errors.APIError as exc:
                code = getattr(exc, "code", None) or 502
                if not yielded_any and not is_last and code in (404, 500, 503):
                    logger.warning("gemini_stream_fallback", model=model, status_code=code)
                    continue
                raise self._map_api_error(exc) from exc
            except httpx.RequestError as exc:
                logger.warning("gemini_stream_network_error", model=model)
                raise GeminiUpstreamError(
                    502,
                    "Unable to reach Gemini service. Please try again.",
                ) from exc

    async def health_check(self) -> bool:
        """Verify Gemini API key and model reachability."""
        if not self._api_key:
            return False
        try:
            client = self._get_client()
            await asyncio.wait_for(
                client.aio.models.get(model=self._model),
                timeout=5.0,
            )
            return True
        except Exception:
            return False
