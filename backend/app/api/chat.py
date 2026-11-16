"""AI Chat API — SSE streaming chat with conversation management."""

from __future__ import annotations

import asyncio
import json
import time

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession
from sse_starlette.sse import EventSourceResponse

from app.api.deps import CurrentUser, get_llm_provider
from app.api.schemas.chat import (
    ChatRequest,
    ConversationDetailResponse,
    ConversationResponse,
    ConversationUpdateRequest,
    MessageResponse,
)
from app.database import get_session
from app.models.chat import MessageRole
from app.rate_limiter import limiter
from app.repositories.chat import ChatRepository
from app.services.chat.context_builder import build_context
from app.services.llm.base import LLMProvider

router = APIRouter(prefix="/chat", tags=["chat"])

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
    x_csrf_token: str | None = Header(default=None, alias="x-csrf-token"),
    session: AsyncSession = Depends(get_session),
) -> EventSourceResponse:
    """Stream an AI response for a user message.

    - Creates a new conversation if conversation_id is not provided.
    - Persists both user and assistant messages after streaming completes.
    - Sends SSE events: ``token`` (text chunks), ``done`` (final metadata),
      ``error`` (on failure).
    """
    _verify_csrf(x_csrf_token)
    repo = ChatRepository(session)

    # Resolve or create conversation
    if body.conversation_id:
        conv = await repo.get_conversation(body.conversation_id, str(current_user.id))
        if conv is None:
            raise HTTPException(status_code=404, detail="Conversation not found.")
    else:
        # Auto-title: first 60 chars of the user's message
        title = body.message[:60] + ("…" if len(body.message) > 60 else "")
        conv = await repo.create_conversation(str(current_user.id), title)
        await session.commit()

    conv_id = str(conv.id)

    # Load history for context
    history = await repo.get_messages(conv_id, str(current_user.id), limit=50)

    # Build LLM messages
    llm_messages = build_context(history, body.message, max_messages=20)

    async def event_generator() -> object:  # type: ignore[return]
        """Generate SSE events from the LLM stream."""
        full_response: list[str] = []
        start_ms = int(time.monotonic() * 1000)

        try:
            # Persist user message first
            await repo.add_message(conv_id, MessageRole.USER, body.message)
            await session.commit()

            # Stream from LLM
            async for chunk in llm.stream(llm_messages):
                full_response.append(chunk)
                yield {
                    "event": "token",
                    "data": json.dumps({"text": chunk}),
                }

            # Persist assistant message
            elapsed = int(time.monotonic() * 1000) - start_ms
            assistant_content = "".join(full_response)
            await repo.add_message(
                conv_id,
                MessageRole.ASSISTANT,
                assistant_content,
                latency_ms=elapsed,
            )
            await session.commit()

            # Send done event with metadata
            yield {
                "event": "done",
                "data": json.dumps({
                    "conversation_id": conv_id,
                    "latency_ms": elapsed,
                }),
            }

        except asyncio.CancelledError:
            # Client disconnected mid-stream — save whatever we have
            if full_response:
                try:
                    assistant_content = "".join(full_response)
                    await repo.add_message(
                        conv_id,
                        MessageRole.ASSISTANT,
                        assistant_content + " [interrupted]",
                    )
                    await session.commit()
                except Exception:
                    pass
            raise

        except Exception as exc:
            yield {
                "event": "error",
                "data": json.dumps({"detail": "AI provider error. Please try again."}),
            }
            raise exc

    return EventSourceResponse(event_generator())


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
    conv = await repo.update_conversation_title(
        conversation_id, str(current_user.id), body.title
    )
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
