"""Pydantic schemas for the Chat API."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field


class ConversationResponse(BaseModel):
    """Public representation of a Conversation."""

    id: str
    user_id: str
    title: str
    created_at: datetime
    updated_at: datetime
    message_count: int = 0

    model_config = {"from_attributes": True}


class MessageResponse(BaseModel):
    """Public representation of a Message."""

    id: str
    conversation_id: str
    role: str
    content: str
    model: str | None = None
    tokens_prompt: int | None = None
    tokens_completion: int | None = None
    latency_ms: int | None = None
    created_at: datetime

    model_config = {"from_attributes": True}


class ConversationDetailResponse(BaseModel):
    """Conversation with its messages."""

    id: str
    user_id: str
    title: str
    created_at: datetime
    updated_at: datetime
    messages: list[MessageResponse] = Field(default_factory=list)

    model_config = {"from_attributes": True}


class ChatAttachmentInput(BaseModel):
    """Optional uploaded file context attached to a chat turn."""

    name: str = Field(..., min_length=1, max_length=255)
    content: str = Field(default="", max_length=20000)
    mime_type: str | None = Field(default=None, max_length=100)
    data_base64: str | None = Field(default=None, max_length=6_000_000)


class ChatRequest(BaseModel):
    """Request body for POST /chat/stream and POST /api/chat."""

    message: str = Field(..., min_length=1, max_length=20000, description="User message text")
    conversation_id: str | None = Field(None, description="Continue an existing conversation")
    memory_context: list[str] | None = Field(
        default=None,
        max_length=20,
        description="User-approved memory snippets injected into internal system context only",
    )
    attachments: list[ChatAttachmentInput] | None = Field(
        default=None,
        max_length=5,
        description="Optional uploaded document snippets or PDFs for the current turn",
    )


class ChatSyncMetadata(BaseModel):
    """Metadata returned with a synchronous AI chat response."""

    model: str
    provider: str = "gemini"
    tokens_prompt: int = 0
    tokens_completion: int = 0
    total_tokens: int = 0
    finish_reason: str = "stop"
    latency_ms: int


class ChatSyncResponse(BaseModel):
    """Response body for POST /api/chat."""

    conversation_id: str
    user_message: str
    response: str
    metadata: ChatSyncMetadata


class ConversationUpdateRequest(BaseModel):
    """Request body for PATCH /chat/conversations/{id}."""

    title: str = Field(..., min_length=1, max_length=255)
