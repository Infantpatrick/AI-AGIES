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


class ChatRequest(BaseModel):
    """Request body for POST /chat/stream."""

    message: str = Field(..., min_length=1, max_length=8000, description="User message text")
    conversation_id: str | None = Field(None, description="Continue an existing conversation")


class ConversationUpdateRequest(BaseModel):
    """Request body for PATCH /chat/conversations/{id}."""

    title: str = Field(..., min_length=1, max_length=255)
