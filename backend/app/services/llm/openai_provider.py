"""OpenAI LLM service powered by the official OpenAI Python SDK (`openai`)."""

from __future__ import annotations

from collections.abc import AsyncIterator
from typing import Any, cast

from openai import (
    APIConnectionError,
    APIStatusError,
    APITimeoutError,
    AsyncOpenAI,
    AsyncStream,
    AuthenticationError,
    BadRequestError,
    RateLimitError,
)
from openai.types.chat import ChatCompletionChunk

from app.logging_config import get_logger
from app.services.llm.base import ChatMessage, LLMProvider, LLMResponse, LLMServiceError

logger = get_logger("services.llm.openai")


class OpenAIServiceError(LLMServiceError):
    """Safe, structured error raised by the OpenAI service for API consumers."""


class OpenAIProvider(LLMProvider):
    """Reusable OpenAI service using the official `openai` AsyncOpenAI client."""

    provider_name = "openai"

    def __init__(self, settings: Any) -> None:
        self._api_key = (getattr(settings, "openai_api_key", None) or "").strip()
        self._model: str = getattr(settings, "openai_model", "gpt-4o-mini")
        self._timeout: float = float(getattr(settings, "openai_timeout_seconds", 30.0))
        self._client: AsyncOpenAI | None = None

    @property
    def model_name(self) -> str:
        """Return configured OpenAI model name."""
        return self._model

    def _get_client(self) -> AsyncOpenAI:
        """Return a configured AsyncOpenAI client, failing cleanly if the key is absent."""
        if not self._api_key:
            raise OpenAIServiceError(
                503,
                "OpenAI API key is not configured on the server.",
            )
        if self._client is None:
            self._client = AsyncOpenAI(
                api_key=self._api_key,
                timeout=self._timeout,
            )
        return self._client

    def _prepare_messages(self, messages: list[ChatMessage]) -> list[dict[str, Any]]:
        """Validate and convert ChatMessages into OpenAI chat completion payloads."""
        if not messages:
            raise OpenAIServiceError(400, "Message must not be empty.")

        payload: list[dict[str, Any]] = []
        has_user_or_assistant = False

        for msg in messages:
            text = (msg.content or "").strip()
            attachments = getattr(msg, "attachments", None) or []
            if not text and not attachments:
                continue

            if msg.role == "system":
                if text:
                    payload.append({"role": "system", "content": text})
                continue

            role = "assistant" if msg.role == "assistant" else "user"
            has_user_or_assistant = True

            if role == "user" and attachments:
                parts: list[dict[str, Any]] = []
                for att in attachments:
                    att_name = str(att.get("name") or "document")
                    att_content = str(att.get("content") or "").strip()
                    att_mime = str(att.get("mime_type") or "").strip().lower()
                    att_b64 = att.get("data_base64")
                    if att_content:
                        parts.append(
                            {
                                "type": "text",
                                "text": f"[Attached File: {att_name}]\n{att_content}",
                            }
                        )
                    elif att_b64 and (
                        att_mime == "application/pdf" or att_name.lower().endswith(".pdf")
                    ):
                        parts.append(
                            {
                                "type": "file",
                                "file": {
                                    "filename": att_name,
                                    "file_data": f"data:application/pdf;base64,{att_b64}",
                                },
                            }
                        )
                    else:
                        parts.append(
                            {
                                "type": "text",
                                "text": f"[Attached File: {att_name}]",
                            }
                        )
                if text:
                    parts.append({"type": "text", "text": text})
                payload.append({"role": role, "content": parts})
            elif text:
                payload.append({"role": role, "content": text})

        if not has_user_or_assistant:
            raise OpenAIServiceError(400, "Message must not be empty.")

        return payload

    def _map_api_error(self, exc: Exception) -> OpenAIServiceError:
        """Convert OpenAI SDK exceptions into safe domain errors without leaking keys."""
        if isinstance(exc, RateLimitError):
            err_code = getattr(exc, "code", None)
            logger.warning("openai_rate_limit", model=self._model, code=err_code)
            if err_code in ("insufficient_quota", "credit_balance_exhausted"):
                return OpenAIServiceError(
                    429,
                    "OpenAI API credits exhausted. Add billing credits on OpenAI Platform or use another funded key.",
                )
            return OpenAIServiceError(
                429,
                "OpenAI rate limit exceeded. Please wait a moment and try again.",
            )
        if isinstance(exc, AuthenticationError):
            logger.warning("openai_auth_error", model=self._model)
            return OpenAIServiceError(
                502,
                "OpenAI authentication failed. Please verify the server OPENAI_API_KEY.",
            )
        if isinstance(exc, BadRequestError):
            logger.warning("openai_bad_request", model=self._model)
            return OpenAIServiceError(
                400,
                "OpenAI rejected the request or configured model.",
            )
        if isinstance(exc, APITimeoutError):
            logger.warning("openai_timeout", model=self._model, timeout=self._timeout)
            return OpenAIServiceError(
                504,
                "OpenAI request timed out. Please try again.",
            )
        if isinstance(exc, APIConnectionError):
            logger.warning("openai_connection_error", model=self._model)
            return OpenAIServiceError(
                502,
                "Unable to reach OpenAI service. Please try again.",
            )
        if isinstance(exc, APIStatusError):
            logger.warning("openai_status_error", status_code=exc.status_code, model=self._model)
            return OpenAIServiceError(
                502,
                "OpenAI service is temporarily unavailable. Please try again.",
            )
        logger.warning("openai_unexpected_error", model=self._model)
        return OpenAIServiceError(
            502,
            "OpenAI service error. Please try again.",
        )

    async def complete(
        self,
        messages: list[ChatMessage],
        *,
        temperature: float = 0.7,
        max_tokens: int = 1024,
    ) -> LLMResponse:
        """Generate a complete response from OpenAI."""
        payload = self._prepare_messages(messages)
        client = self._get_client()

        try:
            response = await client.chat.completions.create(
                model=self._model,
                messages=payload,  # type: ignore[arg-type]
                temperature=temperature,
                max_tokens=max_tokens,
            )
        except Exception as exc:
            raise self._map_api_error(exc) from exc

        choices = getattr(response, "choices", None) or []
        content = ""
        finish_reason = "stop"
        if choices:
            content = (choices[0].message.content or "").strip()
            finish_reason = str(choices[0].finish_reason or "stop").lower()

        if not content:
            raise OpenAIServiceError(
                502,
                "OpenAI returned an empty response. Please try again.",
            )

        usage = getattr(response, "usage", None)
        prompt_tokens = int(getattr(usage, "prompt_tokens", 0) or 0)
        completion_tokens = int(getattr(usage, "completion_tokens", 0) or 0)
        total_tokens = int(getattr(usage, "total_tokens", 0) or (prompt_tokens + completion_tokens))

        return LLMResponse(
            content=content,
            model=getattr(response, "model", None) or self._model,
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
        """Stream response text chunks from OpenAI."""
        payload = self._prepare_messages(messages)
        client = self._get_client()

        try:
            stream_resp = cast(
                "AsyncStream[ChatCompletionChunk]",
                await client.chat.completions.create(
                    model=self._model,
                    messages=payload,  # type: ignore[arg-type]
                    temperature=temperature,
                    max_tokens=max_tokens,
                    stream=True,
                ),
            )
            yielded_any = False
            async for chunk in stream_resp:
                choices = getattr(chunk, "choices", None) or []
                if not choices:
                    continue
                delta = choices[0].delta
                text = getattr(delta, "content", None)
                if text:
                    yielded_any = True
                    yield text
            if not yielded_any:
                raise OpenAIServiceError(
                    502,
                    "OpenAI returned an empty response. Please try again.",
                )
        except OpenAIServiceError:
            raise
        except Exception as exc:
            raise self._map_api_error(exc) from exc

    async def health_check(self) -> bool:
        """Verify OpenAI API key and model reachability."""
        if not self._api_key:
            return False
        try:
            client = self._get_client()
            await client.models.retrieve(self._model)
            return True
        except Exception:
            return False
