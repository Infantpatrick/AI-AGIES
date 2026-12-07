"""Integration and cross-user authorization tests for Tasks API."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

import pytest
from httpx import AsyncClient

_CSRF = {"x-csrf-token": "ageis"}


class TestTaskCreation:
    @pytest.mark.asyncio
    async def test_create_task_success(self, client: AsyncClient) -> None:
        reg = await client.post(
            "/auth/register",
            json={"email": "taskuser1@example.com", "password": "SecurePassword1"},
            headers=_CSRF,
        )
        cookies = dict(reg.cookies)

        payload = {
            "title": "Complete literature review",
            "description": "Read 5 papers on memory-augmented LLMs",
            "priority": "high",
            "estimate_minutes": 120,
        }
        res = await client.post("/tasks", json=payload, cookies=cookies, headers=_CSRF)
        assert res.status_code == 201
        data = res.json()
        assert data["title"] == payload["title"]
        assert data["priority"] == "high"
        assert data["status"] == "todo"
        assert data["parent_task_id"] is None
        assert data["estimate_minutes"] == 120

    @pytest.mark.asyncio
    async def test_create_subtask(self, client: AsyncClient) -> None:
        reg = await client.post(
            "/auth/register",
            json={"email": "subtaskuser@example.com", "password": "SecurePassword1"},
            headers=_CSRF,
        )
        cookies = dict(reg.cookies)

        # 1. Create parent task
        p_res = await client.post(
            "/tasks",
            json={"title": "Master Project"},
            cookies=cookies,
            headers=_CSRF,
        )
        assert p_res.status_code == 201, (
            f"Failed to create parent: {p_res.status_code} {p_res.text}"
        )
        parent_id = p_res.json()["id"]

        # 2. Create subtask
        sub_res = await client.post(
            "/tasks",
            json={"title": "Subtask 1: Setup repo", "parent_task_id": parent_id},
            cookies=cookies,
            headers=_CSRF,
        )
        assert sub_res.status_code == 201
        sub_data = sub_res.json()
        assert sub_data["parent_task_id"] == parent_id

        # 3. Fetch parent with subtasks
        get_p = await client.get(f"/tasks/{parent_id}", cookies=cookies)
        assert get_p.status_code == 200
        p_data = get_p.json()
        assert len(p_data["subtasks"]) == 1
        assert p_data["subtasks"][0]["id"] == sub_data["id"]

    @pytest.mark.asyncio
    async def test_nested_subtasks_depth_rejected(self, client: AsyncClient) -> None:
        reg = await client.post(
            "/auth/register",
            json={"email": "nestuser@example.com", "password": "SecurePassword1"},
            headers=_CSRF,
        )
        cookies = dict(reg.cookies)

        # Parent -> Child
        p1 = (
            await client.post("/tasks", json={"title": "P1"}, cookies=cookies, headers=_CSRF)
        ).json()
        p2 = (
            await client.post(
                "/tasks",
                json={"title": "Subtask", "parent_task_id": p1["id"]},
                cookies=cookies,
                headers=_CSRF,
            )
        ).json()

        # Child -> Sub-child (depth > 1) should be 400
        p3 = await client.post(
            "/tasks",
            json={"title": "Nested Subtask", "parent_task_id": p2["id"]},
            cookies=cookies,
            headers=_CSRF,
        )
        assert p3.status_code == 400
        assert "Nested subtasks" in p3.json()["detail"]

    @pytest.mark.asyncio
    async def test_create_task_requires_csrf(self, client: AsyncClient) -> None:
        reg = await client.post(
            "/auth/register",
            json={"email": "csrfuser@example.com", "password": "SecurePassword1"},
            headers=_CSRF,
        )
        cookies = dict(reg.cookies)

        res = await client.post("/tasks", json={"title": "No CSRF"}, cookies=cookies)
        assert res.status_code == 403


class TestTaskUpdatesAndRecurrence:
    @pytest.mark.asyncio
    async def test_update_task_fields(self, client: AsyncClient) -> None:
        reg = await client.post(
            "/auth/register",
            json={"email": "updateuser@example.com", "password": "SecurePassword1"},
            headers=_CSRF,
        )
        cookies = dict(reg.cookies)

        task = (
            await client.post(
                "/tasks",
                json={"title": "Initial Title", "priority": "low"},
                cookies=cookies,
                headers=_CSRF,
            )
        ).json()

        update_res = await client.patch(
            f"/tasks/{task['id']}",
            json={"title": "Updated Title", "priority": "urgent", "status": "in_progress"},
            cookies=cookies,
            headers=_CSRF,
        )
        assert update_res.status_code == 200
        up_data = update_res.json()
        assert up_data["title"] == "Updated Title"
        assert up_data["priority"] == "urgent"
        assert up_data["status"] == "in_progress"

    @pytest.mark.asyncio
    async def test_completing_task_sets_completed_at(self, client: AsyncClient) -> None:
        reg = await client.post(
            "/auth/register",
            json={"email": "completeuser@example.com", "password": "SecurePassword1"},
            headers=_CSRF,
        )
        cookies = dict(reg.cookies)

        task = (
            await client.post(
                "/tasks",
                json={"title": "To be completed"},
                cookies=cookies,
                headers=_CSRF,
            )
        ).json()
        assert task["completed_at"] is None

        done_res = await client.patch(
            f"/tasks/{task['id']}",
            json={"status": "done"},
            cookies=cookies,
            headers=_CSRF,
        )
        assert done_res.status_code == 200
        assert done_res.json()["completed_at"] is not None

    @pytest.mark.asyncio
    async def test_recurring_task_spawns_next_occurrence(self, client: AsyncClient) -> None:
        reg = await client.post(
            "/auth/register",
            json={"email": "recurringuser@example.com", "password": "SecurePassword1"},
            headers=_CSRF,
        )
        cookies = dict(reg.cookies)

        now = datetime.now(UTC)
        task = (
            await client.post(
                "/tasks",
                json={
                    "title": "Daily Journaling",
                    "recurrence_rule": "FREQ=DAILY;INTERVAL=1",
                    "due_at": now.isoformat(),
                },
                cookies=cookies,
                headers=_CSRF,
            )
        ).json()

        # Complete the task
        await client.patch(
            f"/tasks/{task['id']}",
            json={"status": "done"},
            cookies=cookies,
            headers=_CSRF,
        )

        # Should now have 2 tasks: the completed one and the newly spawned next occurrence
        list_res = await client.get("/tasks?root_only=false", cookies=cookies)
        tasks = list_res.json()
        assert len(tasks) == 2
        new_task = next(t for t in tasks if t["id"] != task["id"])
        assert new_task["title"] == "Daily Journaling"
        assert new_task["status"] == "todo"
        assert new_task["recurrence_rule"] == "FREQ=DAILY;INTERVAL=1"


class TestTaskViewsAndFilters:
    @pytest.mark.asyncio
    async def test_views_today_upcoming_overdue(self, client: AsyncClient) -> None:
        reg = await client.post(
            "/auth/register",
            json={"email": "viewuser@example.com", "password": "SecurePassword1"},
            headers=_CSRF,
        )
        cookies = dict(reg.cookies)

        now = datetime.now(UTC)
        overdue_due = (now - timedelta(days=2)).isoformat()
        today_due = now.isoformat()
        upcoming_due = (now + timedelta(days=3)).isoformat()

        # Create 3 tasks with different due dates
        await client.post(
            "/tasks",
            json={"title": "Overdue task", "due_at": overdue_due},
            cookies=cookies,
            headers=_CSRF,
        )
        await client.post(
            "/tasks",
            json={"title": "Today task", "due_at": today_due},
            cookies=cookies,
            headers=_CSRF,
        )
        await client.post(
            "/tasks",
            json={"title": "Upcoming task", "due_at": upcoming_due},
            cookies=cookies,
            headers=_CSRF,
        )

        # Overdue view
        overdue_res = await client.get("/tasks?view=overdue", cookies=cookies)
        assert overdue_res.status_code == 200
        overdue_titles = [t["title"] for t in overdue_res.json()]
        assert "Overdue task" in overdue_titles
        assert "Upcoming task" not in overdue_titles

        # Upcoming view
        upcoming_res = await client.get("/tasks?view=upcoming", cookies=cookies)
        assert upcoming_res.status_code == 200
        upcoming_titles = [t["title"] for t in upcoming_res.json()]
        assert "Upcoming task" in upcoming_titles
        assert "Overdue task" not in upcoming_titles


class TestCrossUserTaskIsolation:
    """Rigorous authorization verification ensuring User A and User B cannot access each other's data."""

    @pytest.mark.asyncio
    async def test_user_b_cannot_access_user_a_task(
        self,
        two_users: tuple[AsyncClient, dict[str, str], dict[str, str]],
    ) -> None:
        client, alice_cookies, bob_cookies = two_users

        # Alice creates a task
        alice_task = (
            await client.post(
                "/tasks",
                json={"title": "Alice's Private Task", "description": "Top secret"},
                cookies=alice_cookies,
                headers=_CSRF,
            )
        ).json()
        task_id = alice_task["id"]

        # 1. Bob cannot GET Alice's task
        get_res = await client.get(f"/tasks/{task_id}", cookies=bob_cookies)
        assert get_res.status_code == 404

        # 2. Bob cannot UPDATE Alice's task
        patch_res = await client.patch(
            f"/tasks/{task_id}",
            json={"title": "Hacked Title"},
            cookies=bob_cookies,
            headers=_CSRF,
        )
        assert patch_res.status_code == 404

        # 3. Bob cannot DELETE Alice's task
        del_res = await client.delete(
            f"/tasks/{task_id}",
            cookies=bob_cookies,
            headers=_CSRF,
        )
        assert del_res.status_code == 404

        # 4. Bob cannot attach a subtask to Alice's task
        sub_res = await client.post(
            "/tasks",
            json={"title": "Bob's malicious subtask", "parent_task_id": task_id},
            cookies=bob_cookies,
            headers=_CSRF,
        )
        assert sub_res.status_code == 404

        # 5. Bob's task list does NOT include Alice's task
        bob_list = await client.get("/tasks", cookies=bob_cookies)
        assert bob_list.status_code == 200
        assert all(t["id"] != task_id for t in bob_list.json())

        # 6. Alice can still access and delete her own task
        alice_del = await client.delete(
            f"/tasks/{task_id}",
            cookies=alice_cookies,
            headers=_CSRF,
        )
        assert alice_del.status_code == 204
