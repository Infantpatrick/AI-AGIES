"""Chat context builder — assembles the LLM message window."""

from __future__ import annotations

from pathlib import Path

from app.models.chat import Message, MessageRole
from app.services.llm.base import ChatMessage

_SYSTEM_PROMPT_PATH = Path(__file__).parent.parent.parent / "ai" / "prompts" / "system.txt"

_DEFAULT_SYSTEM_PROMPT = (
    "You are AGEIS, an AI-guided executive intelligence system. "
    "Help the user think clearly, plan effectively, and act decisively."
)


def _load_system_prompt() -> str:
    """Load system prompt from disk, falling back to default."""
    try:
        return _SYSTEM_PROMPT_PATH.read_text(encoding="utf-8").strip()
    except OSError:
        return _DEFAULT_SYSTEM_PROMPT


def build_context(
    history: list[Message],
    user_message: str,
    max_messages: int = 20,
    tasks_summary: str | None = None,
) -> list[ChatMessage]:
    """Build the LLM message list for a chat turn.

    Args:
        history: Prior messages in the conversation (oldest first).
        user_message: The new user message being sent.
        max_messages: Maximum number of history messages to include.
        tasks_summary: Optional short summary of user's upcoming tasks.

    Returns:
        Ordered list of ChatMessage ready to send to any LLMProvider.
    """
    system_text = _load_system_prompt()

    # Optionally append due-soon tasks to system prompt
    if tasks_summary:
        system_text += f"\n\n## User's upcoming tasks\n{tasks_summary}"

    messages: list[ChatMessage] = [ChatMessage(role="system", content=system_text)]

    # Trim history to rolling window (keep most recent N messages)
    recent = history[-max_messages:] if len(history) > max_messages else history
    for msg in recent:
        role = msg.role.value if hasattr(msg.role, "value") else str(msg.role)
        messages.append(ChatMessage(role=role, content=msg.content))

    # Append the new user message
    messages.append(ChatMessage(role="user", content=user_message))
    return messages
