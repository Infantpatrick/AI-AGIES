"""Phase 4 — AI Chat API tests.

Covers:
- Conversation CRUD (create, list, get, rename, delete)
- SSE streaming chat
- Cross-user isolation
- 404 on unknown conversations
"""

from __future__ import annotations

import pytest
from httpx import AsyncClient

_CSRF = {"x-csrf-token": "ageis"}
_USER_A = {"email": "chat_alice@example.com", "password": "AliceChat1"}
_USER_B = {"email": "chat_bob@example.com", "password": "BobChat123"}


async def _register_and_get_cookies(client: AsyncClient, creds: dict[str, str]) -> dict[str, str]:
    resp = await client.post("/auth/register", json=creds, headers=_CSRF)
    assert resp.status_code == 201, resp.text
    return dict(resp.cookies)


# ---------------------------------------------------------------------------
# Conversation lifecycle
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_list_conversations_empty(client: AsyncClient) -> None:
    """New user has no conversations."""
    cookies = await _register_and_get_cookies(client, _USER_A)
    resp = await client.get("/chat/conversations", cookies=cookies)
    assert resp.status_code == 200
    assert resp.json() == []


@pytest.mark.asyncio
async def test_chat_stream_creates_conversation(client: AsyncClient) -> None:
    """POST /chat/stream with no conversation_id creates one and streams tokens."""
    cookies = await _register_and_get_cookies(
        client, {"email": "chat_new@example.com", "password": "NewChat123"}
    )
    resp = await client.post(
        "/chat/stream",
        json={"message": "Hello, AGEIS!"},
        cookies=cookies,
        headers=_CSRF,
    )
    assert resp.status_code == 200
    assert "text/event-stream" in resp.headers.get("content-type", "")

    # Read all the SSE body and verify 'done' event appears
    body = resp.text
    assert "event: done" in body or "done" in body

    # Conversation should now exist
    list_resp = await client.get("/chat/conversations", cookies=cookies)
    assert list_resp.status_code == 200
    convs = list_resp.json()
    assert len(convs) == 1
    assert convs[0]["title"].startswith("Hello")


@pytest.mark.asyncio
async def test_chat_stream_continues_conversation(client: AsyncClient) -> None:
    """POST /chat/stream with an existing conversation_id appends messages."""
    cookies = await _register_and_get_cookies(
        client, {"email": "chat_cont@example.com", "password": "ContChat123"}
    )
    # First turn — creates conversation
    r1 = await client.post(
        "/chat/stream",
        json={"message": "Who are you?"},
        cookies=cookies,
        headers=_CSRF,
    )
    assert r1.status_code == 200

    # Extract conversation_id from done event
    conv_id: str | None = None
    for line in r1.text.splitlines():
        if line.startswith("data:") and "conversation_id" in line:
            import json

            data = json.loads(line[5:].strip())
            conv_id = data.get("conversation_id")
            break

    assert conv_id is not None, "No conversation_id in done event"

    # Second turn — continues same conversation
    r2 = await client.post(
        "/chat/stream",
        json={"message": "What can you do?", "conversation_id": conv_id},
        cookies=cookies,
        headers=_CSRF,
    )
    assert r2.status_code == 200

    # Conversation should have messages from both turns
    detail_resp = await client.get(f"/chat/conversations/{conv_id}", cookies=cookies)
    assert detail_resp.status_code == 200
    detail = detail_resp.json()
    # At least user + assistant from first turn, user + assistant from second
    assert len(detail["messages"]) >= 4


@pytest.mark.asyncio
async def test_get_conversation_detail(client: AsyncClient) -> None:
    """GET /chat/conversations/{id} returns conversation with messages."""
    cookies = await _register_and_get_cookies(
        client, {"email": "chat_det@example.com", "password": "DetChat1234"}
    )
    # Create conversation via streaming
    await client.post(
        "/chat/stream",
        json={"message": "What is 2+2?"},
        cookies=cookies,
        headers=_CSRF,
    )
    list_resp = await client.get("/chat/conversations", cookies=cookies)
    conv_id = list_resp.json()[0]["id"]

    resp = await client.get(f"/chat/conversations/{conv_id}", cookies=cookies)
    assert resp.status_code == 200
    data = resp.json()
    assert data["id"] == conv_id
    assert len(data["messages"]) >= 2  # user + assistant
    assert data["messages"][0]["role"] == "user"
    assert data["messages"][1]["role"] == "assistant"


@pytest.mark.asyncio
async def test_rename_conversation(client: AsyncClient) -> None:
    """PATCH /chat/conversations/{id} renames a conversation."""
    cookies = await _register_and_get_cookies(
        client, {"email": "chat_ren@example.com", "password": "RenChat1234"}
    )
    await client.post(
        "/chat/stream",
        json={"message": "Rename me!"},
        cookies=cookies,
        headers=_CSRF,
    )
    list_resp = await client.get("/chat/conversations", cookies=cookies)
    conv_id = list_resp.json()[0]["id"]

    resp = await client.patch(
        f"/chat/conversations/{conv_id}",
        json={"title": "My renamed chat"},
        cookies=cookies,
        headers=_CSRF,
    )
    assert resp.status_code == 200
    assert resp.json()["title"] == "My renamed chat"


@pytest.mark.asyncio
async def test_delete_conversation(client: AsyncClient) -> None:
    """DELETE /chat/conversations/{id} removes the conversation."""
    cookies = await _register_and_get_cookies(
        client, {"email": "chat_del@example.com", "password": "DelChat1234"}
    )
    await client.post(
        "/chat/stream",
        json={"message": "Delete me"},
        cookies=cookies,
        headers=_CSRF,
    )
    list_resp = await client.get("/chat/conversations", cookies=cookies)
    conv_id = list_resp.json()[0]["id"]

    del_resp = await client.delete(
        f"/chat/conversations/{conv_id}",
        cookies=cookies,
        headers=_CSRF,
    )
    assert del_resp.status_code == 204

    # Should be gone
    list2 = await client.get("/chat/conversations", cookies=cookies)
    assert list2.json() == []


# ---------------------------------------------------------------------------
# Error cases
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_get_unknown_conversation_returns_404(client: AsyncClient) -> None:
    cookies = await _register_and_get_cookies(
        client, {"email": "chat_404@example.com", "password": "NotFound123"}
    )
    resp = await client.get("/chat/conversations/nonexistent-id", cookies=cookies)
    assert resp.status_code == 404


@pytest.mark.asyncio
async def test_chat_stream_unknown_conversation_returns_404(client: AsyncClient) -> None:
    cookies = await _register_and_get_cookies(
        client, {"email": "chat_404b@example.com", "password": "NotFound456"}
    )
    resp = await client.post(
        "/chat/stream",
        json={"message": "Hello", "conversation_id": "00000000-0000-0000-0000-000000000000"},
        cookies=cookies,
        headers=_CSRF,
    )
    assert resp.status_code == 404


@pytest.mark.asyncio
async def test_chat_requires_csrf(client: AsyncClient) -> None:
    cookies = await _register_and_get_cookies(
        client, {"email": "chat_csrf@example.com", "password": "CsrfChat123"}
    )
    resp = await client.post(
        "/chat/stream",
        json={"message": "No CSRF"},
        cookies=cookies,
        # No CSRF header
    )
    assert resp.status_code == 403


# ---------------------------------------------------------------------------
# Cross-user isolation
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_cross_user_isolation(client: AsyncClient) -> None:
    """User B cannot access User A's conversations."""
    cookies_a = await _register_and_get_cookies(client, _USER_A)
    cookies_b = await _register_and_get_cookies(client, _USER_B)

    # Alice creates a conversation
    await client.post(
        "/chat/stream",
        json={"message": "Alice's secret"},
        cookies=cookies_a,
        headers=_CSRF,
    )
    list_a = await client.get("/chat/conversations", cookies=cookies_a)
    conv_id = list_a.json()[0]["id"]

    # Bob cannot see it in his list
    list_b = await client.get("/chat/conversations", cookies=cookies_b)
    bob_ids = [c["id"] for c in list_b.json()]
    assert conv_id not in bob_ids

    # Bob cannot fetch it directly
    resp = await client.get(f"/chat/conversations/{conv_id}", cookies=cookies_b)
    assert resp.status_code == 404

    # Bob cannot delete it
    del_resp = await client.delete(
        f"/chat/conversations/{conv_id}",
        cookies=cookies_b,
        headers=_CSRF,
    )
    assert del_resp.status_code == 404

    # Bob cannot rename it
    patch_resp = await client.patch(
        f"/chat/conversations/{conv_id}",
        json={"title": "Bob's takeover"},
        cookies=cookies_b,
        headers=_CSRF,
    )
    assert patch_resp.status_code == 404

    # Bob cannot stream into Alice's conversation
    stream_resp = await client.post(
        "/chat/stream",
        json={"message": "Bob sneaking in", "conversation_id": conv_id},
        cookies=cookies_b,
        headers=_CSRF,
    )
    assert stream_resp.status_code == 404
