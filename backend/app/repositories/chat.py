"""Chat repository — CRUD for Conversation and Message models."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.chat import Conversation, Message, MessageRole


class ChatRepository:
    """Data access layer for Conversation and Message records.

    Every query is scoped to a user_id to enforce strict isolation.
    """

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    # ------------------------------------------------------------------ #
    # Conversations                                                        #
    # ------------------------------------------------------------------ #

    async def create_conversation(
        self, user_id: str, title: str = "New Conversation"
    ) -> Conversation:
        """Create a new conversation for a user."""
        conv = Conversation(user_id=user_id, title=title)
        self._session.add(conv)
        await self._session.flush()
        await self._session.refresh(conv)
        return conv

    async def get_conversation(self, conv_id: str, user_id: str) -> Conversation | None:
        """Fetch a conversation that belongs to user_id."""
        result = await self._session.execute(
            select(Conversation).where(
                Conversation.id == conv_id,
                Conversation.user_id == user_id,
            )
        )
        return result.scalar_one_or_none()

    async def list_conversations(
        self,
        user_id: str,
        limit: int = 50,
        offset: int = 0,
    ) -> list[Conversation]:
        """List conversations for a user, most recently updated first."""
        result = await self._session.execute(
            select(Conversation)
            .where(Conversation.user_id == user_id)
            .order_by(Conversation.updated_at.desc())
            .limit(limit)
            .offset(offset)
        )
        return list(result.scalars().all())

    async def update_conversation_title(
        self,
        conv_id: str,
        user_id: str,
        title: str,
    ) -> Conversation | None:
        """Rename a conversation. Returns None if not found or not owned by user."""
        conv = await self.get_conversation(conv_id, user_id)
        if conv is None:
            return None
        conv.title = title
        await self._session.flush()
        await self._session.refresh(conv)
        return conv

    async def delete_conversation(self, conv_id: str, user_id: str) -> bool:
        """Delete a conversation. Returns True if deleted, False if not found."""
        conv = await self.get_conversation(conv_id, user_id)
        if conv is None:
            return False
        await self._session.delete(conv)
        await self._session.flush()
        return True

    # ------------------------------------------------------------------ #
    # Messages                                                             #
    # ------------------------------------------------------------------ #

    async def add_message(
        self,
        conversation_id: str,
        role: MessageRole,
        content: str,
        model: str | None = None,
        tokens_prompt: int | None = None,
        tokens_completion: int | None = None,
        latency_ms: int | None = None,
    ) -> Message:
        """Append a message to a conversation."""
        msg = Message(
            conversation_id=conversation_id,
            role=role,
            content=content,
            model=model,
            tokens_prompt=tokens_prompt,
            tokens_completion=tokens_completion,
            latency_ms=latency_ms,
        )
        self._session.add(msg)
        await self._session.flush()
        await self._session.refresh(msg)
        return msg

    async def get_messages(
        self,
        conversation_id: str,
        user_id: str,
        limit: int = 100,
    ) -> list[Message]:
        """Get messages for a conversation, oldest first. Verifies user ownership."""
        # First confirm ownership
        conv = await self.get_conversation(conversation_id, user_id)
        if conv is None:
            return []
        result = await self._session.execute(
            select(Message)
            .where(Message.conversation_id == conversation_id)
            .order_by(Message.created_at.asc())
            .limit(limit)
        )
        return list(result.scalars().all())
