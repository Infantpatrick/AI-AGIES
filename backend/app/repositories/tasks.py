"""Task repository providing database access with strict user isolation."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from sqlalchemy import delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.task import Task, TaskPriority, TaskStatus


class TaskRepository:
    """Repository handling all CRUD and query operations for tasks.

    Crucial: Every query strictly filters by `user_id` to enforce cross-user isolation.
    """

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def create(self, user_id: str, data: dict[str, Any]) -> Task:
        """Create a new task for the given user."""
        task = Task(user_id=user_id, **data)
        self._session.add(task)
        await self._session.flush()
        await self._session.refresh(task)
        return task

    async def get_by_id(self, task_id: str, user_id: str) -> Task | None:
        """Retrieve a task by ID ensuring it belongs to user_id."""
        stmt = (
            select(Task)
            .where(Task.id == task_id, Task.user_id == user_id)
            .options(selectinload(Task.subtasks))
        )
        result = await self._session.execute(stmt)
        return result.scalars().first()

    async def update(self, task_id: str, user_id: str, updates: dict[str, Any]) -> Task | None:
        """Update a task's fields if it belongs to user_id."""
        task = await self.get_by_id(task_id, user_id)
        if not task:
            return None

        for k, v in updates.items():
            if hasattr(task, k):
                setattr(task, k, v)

        await self._session.flush()
        await self._session.refresh(task)
        return task

    async def delete(self, task_id: str, user_id: str) -> bool:
        """Delete a task belonging to user_id (cascades to subtasks)."""
        stmt = delete(Task).where(Task.id == task_id, Task.user_id == user_id)
        result = await self._session.execute(stmt)
        await self._session.flush()
        rowcount = getattr(result, "rowcount", 0)
        return bool(rowcount and rowcount > 0)

    async def bulk_complete(
        self,
        task_ids: list[str],
        user_id: str,
        completed_at: datetime | None = None,
    ) -> list[str]:
        """Mark multiple tasks as done for user_id.

        Returns the list of IDs that were successfully updated.
        """
        now = completed_at or datetime.now(UTC)
        stmt = (
            update(Task)
            .where(
                Task.id.in_(task_ids),
                Task.user_id == user_id,
                Task.status != TaskStatus.DONE,
            )
            .values(status=TaskStatus.DONE, completed_at=now)
            .returning(Task.id)
        )
        result = await self._session.execute(stmt)
        await self._session.flush()
        return list(result.scalars().all())

    async def list_tasks(
        self,
        user_id: str,
        status: TaskStatus | None = None,
        priority: TaskPriority | None = None,
        search: str | None = None,
        parent_task_id: str | None = None,
        root_only: bool = True,
        due_before: datetime | None = None,
        due_after: datetime | None = None,
        limit: int = 100,
        offset: int = 0,
    ) -> list[Task]:
        """List tasks for a user with comprehensive filtering."""
        stmt = (
            select(Task)
            .where(Task.user_id == user_id)
            .options(selectinload(Task.subtasks))
        )

        if root_only and parent_task_id is None:
            stmt = stmt.where(Task.parent_task_id.is_(None))
        elif parent_task_id is not None:
            stmt = stmt.where(Task.parent_task_id == parent_task_id)

        if status is not None:
            stmt = stmt.where(Task.status == status)

        if priority is not None:
            stmt = stmt.where(Task.priority == priority)

        if search:
            query = f"%{search.strip().lower()}%"
            stmt = stmt.where(
                func.lower(Task.title).like(query)
                | func.lower(Task.description).like(query)
            )

        if due_before is not None:
            stmt = stmt.where(Task.due_at <= due_before)

        if due_after is not None:
            stmt = stmt.where(Task.due_at >= due_after)

        stmt = stmt.order_by(
            Task.due_at.is_(None),
            Task.due_at.asc(),
            Task.created_at.desc(),
        ).offset(offset).limit(limit)

        result = await self._session.execute(stmt)
        return list(result.scalars().all())

    async def get_overdue(self, user_id: str, reference_dt: datetime) -> list[Task]:
        """Get all overdue tasks for a user."""
        stmt = (
            select(Task)
            .where(
                Task.user_id == user_id,
                Task.status.notin_([TaskStatus.DONE, TaskStatus.CANCELLED]),
                Task.due_at < reference_dt,
            )
            .options(selectinload(Task.subtasks))
            .order_by(Task.due_at.asc())
        )
        result = await self._session.execute(stmt)
        return list(result.scalars().all())

    async def get_due_today(
        self,
        user_id: str,
        start_of_day_utc: datetime,
        end_of_day_utc: datetime,
    ) -> list[Task]:
        """Get tasks due today within the user's localized day boundaries."""
        stmt = (
            select(Task)
            .where(
                Task.user_id == user_id,
                Task.status.notin_([TaskStatus.DONE, TaskStatus.CANCELLED]),
                Task.due_at >= start_of_day_utc,
                Task.due_at <= end_of_day_utc,
            )
            .options(selectinload(Task.subtasks))
            .order_by(Task.due_at.asc())
        )
        result = await self._session.execute(stmt)
        return list(result.scalars().all())

    async def get_upcoming(
        self,
        user_id: str,
        after_utc: datetime,
        before_utc: datetime | None = None,
    ) -> list[Task]:
        """Get tasks scheduled for future dates."""
        stmt = (
            select(Task)
            .where(
                Task.user_id == user_id,
                Task.status.notin_([TaskStatus.DONE, TaskStatus.CANCELLED]),
                Task.due_at > after_utc,
            )
        )
        if before_utc:
            stmt = stmt.where(Task.due_at <= before_utc)

        stmt = stmt.options(selectinload(Task.subtasks)).order_by(Task.due_at.asc())
        result = await self._session.execute(stmt)
        return list(result.scalars().all())
