"""AI Chat API — SSE streaming chat with conversation management."""

from __future__ import annotations

import asyncio
import json
import time
from collections.abc import AsyncIterator

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession
from sse_starlette.sse import EventSourceResponse

from app.api.deps import CurrentUser, get_gemini_provider, get_llm_provider
from app.api.schemas.chat import (
    ChatRequest,
    ChatSyncMetadata,
    ChatSyncResponse,
    ConversationDetailResponse,
    ConversationResponse,
    ConversationUpdateRequest,
    MessageResponse,
)
from app.config import Settings, get_settings
from app.database import get_session
from app.models.chat import MessageRole
from app.rate_limiter import limiter
from app.repositories.chat import ChatRepository
from app.services.chat.context_builder import build_context
from app.services.llm.base import LLMProvider
from app.services.llm.gemini_provider import GeminiServiceError

router = APIRouter(prefix="/chat", tags=["chat"])
api_router = APIRouter(prefix="/api", tags=["chat"])

_CSRF_VALUE = "ageis"


def _verify_csrf(x_csrf_token: str | None) -> None:
    if x_csrf_token != _CSRF_VALUE:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="CSRF token missing or invalid.",
        )


# --------------------------------------------------------------------------- #
# Streaming chat endpoint                                                      #
# --------------------------------------------------------------------------- #


@router.post("/stream", summary="Stream a chat response (SSE)")
@limiter.limit("20/minute")
async def stream_chat(
    request: Request,
    body: ChatRequest,
    current_user: CurrentUser,
    llm: LLMProvider = Depends(get_llm_provider),
    settings: Settings = Depends(get_settings),
    x_csrf_token: str | None = Header(default=None, alias="x-csrf-token"),
    session: AsyncSession = Depends(get_session),
) -> EventSourceResponse:
    """Stream an AI response for a user message.

    - Creates a new conversation if conversation_id is not provided (only once output begins).
    - Persists both user and assistant messages after streaming completes.
    - Sends SSE events: ``token`` (text chunks), ``done`` (final metadata),
      ``error`` (on failure).
    """
    _verify_csrf(x_csrf_token)

    clean_message = body.message.strip()
    if not clean_message:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Message must not be empty.",
        )

    repo = ChatRepository(session)

    conv = None
    if body.conversation_id:
        conv = await repo.get_conversation(body.conversation_id, str(current_user.id))
        if conv is None:
            raise HTTPException(status_code=404, detail="Conversation not found.")
        history = await repo.get_messages(
            str(conv.id),
            str(current_user.id),
            limit=settings.chat_context_messages,
        )
    else:
        history = []

    attachments_payload = [att.model_dump() for att in (body.attachments or [])]
    llm_messages = build_context(
        history,
        clean_message,
        max_messages=settings.chat_context_messages,
        memory_context=body.memory_context,
        attachments=attachments_payload,
    )

    async def persist_turn(assistant_text: str, latency_ms: int | None = None) -> str:
        target_conv = conv
        if target_conv is None:
            title = clean_message[:60] + ("…" if len(clean_message) > 60 else "")
            target_conv = await repo.create_conversation(str(current_user.id), title)
        target_conv_id = str(target_conv.id)
        await repo.add_message(target_conv_id, MessageRole.USER, clean_message)
        await repo.add_message(
            target_conv_id,
            MessageRole.ASSISTANT,
            assistant_text,
            model=getattr(llm, "model_name", None),
            latency_ms=latency_ms,
        )
        await session.commit()
        return target_conv_id

    async def event_generator() -> AsyncIterator[dict[str, str]]:
        """Generate SSE events from the LLM stream."""
        full_response: list[str] = []
        start_ms = int(time.monotonic() * 1000)

        try:
            async for chunk in llm.stream(
                llm_messages,
                temperature=settings.chat_temperature,
                max_tokens=settings.chat_max_tokens,
            ):
                full_response.append(chunk)
                yield {
                    "event": "token",
                    "data": json.dumps({"text": chunk}),
                }

            elapsed = max(0, int(time.monotonic() * 1000) - start_ms)
            assistant_content = "".join(full_response)
            conv_id = await persist_turn(assistant_content, latency_ms=elapsed)

            yield {
                "event": "done",
                "data": json.dumps(
                    {
                        "conversation_id": conv_id,
                        "latency_ms": elapsed,
                    }
                ),
            }

        except asyncio.CancelledError:
            if full_response:
                try:
                    assistant_content = "".join(full_response)
                    await persist_turn(assistant_content + " [interrupted]")
                except Exception:
                    await session.rollback()
            raise

        except GeminiServiceError as exc:
            await session.rollback()
            yield {
                "event": "error",
                "data": json.dumps({"detail": exc.detail}),
            }
            return

        except Exception as exc:
            await session.rollback()
            yield {
                "event": "error",
                "data": json.dumps({"detail": "AI provider error. Please try again."}),
            }
            raise exc

    return EventSourceResponse(event_generator())


# --------------------------------------------------------------------------- #
# Synchronous Gemini chat endpoint                                             #
# --------------------------------------------------------------------------- #


@api_router.post(
    "/chat",
    response_model=ChatSyncResponse,
    summary="Send a message to Gemini and return the generated response",
)
@limiter.limit("20/minute")
async def create_chat_completion(
    request: Request,
    body: ChatRequest,
    current_user: CurrentUser,
    gemini: LLMProvider = Depends(get_gemini_provider),
    settings: Settings = Depends(get_settings),
    x_csrf_token: str | None = Header(default=None, alias="x-csrf-token"),
    session: AsyncSession = Depends(get_session),
) -> ChatSyncResponse:
    """Send a user message to Gemini, persist conversation turns, and return response metadata."""
    _verify_csrf(x_csrf_token)

    clean_message = body.message.strip()
    if not clean_message:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Message must not be empty.",
        )

    repo = ChatRepository(session)

    if body.conversation_id:
        conv = await repo.get_conversation(body.conversation_id, str(current_user.id))
        if conv is None:
            raise HTTPException(status_code=404, detail="Conversation not found.")
        created_new_conv = False
    else:
        title = clean_message[:60] + ("…" if len(clean_message) > 60 else "")
        conv = await repo.create_conversation(str(current_user.id), title)
        await session.flush()
        created_new_conv = True

    conv_id = str(conv.id)
    history = (
        []
        if created_new_conv
        else await repo.get_messages(
            conv_id,
            str(current_user.id),
            limit=settings.chat_context_messages,
        )
    )
    attachments_payload = [att.model_dump() for att in (body.attachments or [])]
    llm_messages = build_context(
        history,
        clean_message,
        max_messages=settings.chat_context_messages,
        memory_context=body.memory_context,
        attachments=attachments_payload,
    )

    start_ms = int(time.monotonic() * 1000)
    try:
        llm_response = await gemini.complete(
            llm_messages,
            temperature=settings.chat_temperature,
            max_tokens=settings.chat_max_tokens,
        )
    except GeminiServiceError as exc:
        await session.rollback()
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    latency_ms = max(0, int(time.monotonic() * 1000) - start_ms)
    prompt_tokens = int(llm_response.usage.get("prompt_tokens", 0))
    completion_tokens = int(llm_response.usage.get("completion_tokens", 0))
    total_tokens = int(llm_response.usage.get("total_tokens", prompt_tokens + completion_tokens))

    await repo.add_message(conv_id, MessageRole.USER, clean_message)
    await repo.add_message(
        conv_id,
        MessageRole.ASSISTANT,
        llm_response.content,
        model=llm_response.model,
        tokens_prompt=prompt_tokens,
        tokens_completion=completion_tokens,
        latency_ms=latency_ms,
    )
    await session.commit()

    return ChatSyncResponse(
        conversation_id=conv_id,
        user_message=clean_message,
        response=llm_response.content,
        metadata=ChatSyncMetadata(
            model=llm_response.model,
            provider="gemini",
            tokens_prompt=prompt_tokens,
            tokens_completion=completion_tokens,
            total_tokens=total_tokens,
            finish_reason=llm_response.finish_reason,
            latency_ms=latency_ms,
        ),
    )


# --------------------------------------------------------------------------- #
# Conversation management                                                      #
# --------------------------------------------------------------------------- #


@router.get(
    "/conversations",
    response_model=list[ConversationResponse],
    summary="List user's conversations",
)
@limiter.limit("60/minute")
async def list_conversations(
    request: Request,
    current_user: CurrentUser,
    limit: int = 50,
    offset: int = 0,
    session: AsyncSession = Depends(get_session),
) -> list[ConversationResponse]:
    """Return all conversations for the current user, newest first."""
    repo = ChatRepository(session)
    convs = await repo.list_conversations(str(current_user.id), limit=limit, offset=offset)
    return [
        ConversationResponse(
            id=str(c.id),
            user_id=str(c.user_id),
            title=c.title,
            created_at=c.created_at,
            updated_at=c.updated_at,
            message_count=len(c.messages) if c.messages else 0,
        )
        for c in convs
    ]


@router.get(
    "/conversations/{conversation_id}",
    response_model=ConversationDetailResponse,
    summary="Get conversation with messages",
)
@limiter.limit("60/minute")
async def get_conversation(
    request: Request,
    conversation_id: str,
    current_user: CurrentUser,
    session: AsyncSession = Depends(get_session),
) -> ConversationDetailResponse:
    """Return a single conversation with all its messages."""
    repo = ChatRepository(session)
    conv = await repo.get_conversation(conversation_id, str(current_user.id))
    if conv is None:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    return ConversationDetailResponse(
        id=str(conv.id),
        user_id=str(conv.user_id),
        title=conv.title,
        created_at=conv.created_at,
        updated_at=conv.updated_at,
        messages=[
            MessageResponse(
                id=str(m.id),
                conversation_id=str(m.conversation_id),
                role=m.role.value if hasattr(m.role, "value") else str(m.role),
                content=m.content,
                model=m.model,
                tokens_prompt=m.tokens_prompt,
                tokens_completion=m.tokens_completion,
                latency_ms=m.latency_ms,
                created_at=m.created_at,
            )
            for m in (conv.messages or [])
        ],
    )


@router.patch(
    "/conversations/{conversation_id}",
    response_model=ConversationResponse,
    summary="Rename a conversation",
)
@limiter.limit("30/minute")
async def update_conversation(
    request: Request,
    conversation_id: str,
    body: ConversationUpdateRequest,
    current_user: CurrentUser,
    x_csrf_token: str | None = Header(default=None, alias="x-csrf-token"),
    session: AsyncSession = Depends(get_session),
) -> ConversationResponse:
    """Rename a conversation title."""
    _verify_csrf(x_csrf_token)
    repo = ChatRepository(session)
    conv = await repo.update_conversation_title(conversation_id, str(current_user.id), body.title)
    if conv is None:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    await session.commit()
    return ConversationResponse(
        id=str(conv.id),
        user_id=str(conv.user_id),
        title=conv.title,
        created_at=conv.created_at,
        updated_at=conv.updated_at,
        message_count=len(conv.messages) if conv.messages else 0,
    )


@router.delete(
    "/conversations/{conversation_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a conversation",
)
@limiter.limit("30/minute")
async def delete_conversation(
    request: Request,
    conversation_id: str,
    current_user: CurrentUser,
    x_csrf_token: str | None = Header(default=None, alias="x-csrf-token"),
    session: AsyncSession = Depends(get_session),
) -> None:
    """Permanently delete a conversation and all its messages."""
    _verify_csrf(x_csrf_token)
    repo = ChatRepository(session)
    deleted = await repo.delete_conversation(conversation_id, str(current_user.id))
    if not deleted:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    await session.commit()
