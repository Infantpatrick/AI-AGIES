"""Task business logic service layer."""

from __future__ import annotations

from datetime import UTC, datetime, time, tzinfo
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.schemas.tasks import (
    GoalPlanRequest,
    GoalPlanResponse,
    QuickAddDraft,
    QuickAddParseRequest,
    ReplanResponse,
    TaskCreateRequest,
    TaskResponse,
    TaskUpdateRequest,
)
from app.models.task import Task, TaskPriority, TaskStatus
from app.models.user import User
from app.repositories.tasks import TaskRepository
from app.services.llm.base import LLMProvider
from app.services.tasks.planner import calculate_replanned_due_dates, generate_goal_plan
from app.services.tasks.quick_add import parse_quick_add
from app.services.tasks.recurrence import compute_next_due_date
from app.services.tasks.tz_utils import get_safe_timezone


class TaskService:
    """Service orchestrating task operations, recurrence, planning, and timezone rules."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session
        self._repo = TaskRepository(session)

    async def create_task(
        self,
        user: User,
        data: TaskCreateRequest,
    ) -> Task:
        """Create a new task or subtask with validation."""
        # Validate parent task ownership and nesting limit
        if data.parent_task_id:
            parent = await self._repo.get_by_id(data.parent_task_id, user.id)
            if not parent:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Parent task not found.",
                )
            if parent.parent_task_id is not None:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Nested subtasks (depth > 1) are not supported.",
                )

        create_dict = data.model_dump()
        if data.status == TaskStatus.DONE:
            create_dict["completed_at"] = datetime.now(UTC)

        return await self._repo.create(user.id, create_dict)

    async def get_task(self, task_id: str, user_id: str) -> Task:
        """Retrieve a task by ID or raise 404."""
        task = await self._repo.get_by_id(task_id, user_id)
        if not task:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Task not found.",
            )
        return task

    async def update_task(
        self,
        task_id: str,
        user: User,
        data: TaskUpdateRequest,
    ) -> Task:
        """Update task and handle recurrence triggers on completion."""
        task = await self.get_task(task_id, user.id)

        updates: dict[str, Any] = data.model_dump(exclude_unset=True)

        # Status transition handling
        if "status" in updates and updates["status"] != task.status:
            new_status = updates["status"]
            if new_status == TaskStatus.DONE:
                updates["completed_at"] = datetime.now(UTC)
                # Handle recurring task spawn
                await self._handle_recurring_spawn(task, user.id)
            else:
                updates["completed_at"] = None

        updated_task = await self._repo.update(task_id, user.id, updates)
        if not updated_task:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Task not found.",
            )
        return updated_task

    async def _handle_recurring_spawn(self, task: Task, user_id: str) -> None:
        """If task is recurring, create the next scheduled occurrence."""
        if not task.recurrence_rule:
            return

        next_due = compute_next_due_date(task.due_at, task.recurrence_rule)
        if next_due:
            await self._repo.create(
                user_id=user_id,
                data={
                    "title": task.title,
                    "description": task.description,
                    "priority": task.priority,
                    "due_at": next_due,
                    "estimate_minutes": task.estimate_minutes,
                    "recurrence_rule": task.recurrence_rule,
                    "source": task.source,
                    "status": TaskStatus.TODO,
                },
            )

    async def delete_task(self, task_id: str, user_id: str) -> bool:
        """Delete task and any children."""
        deleted = await self._repo.delete(task_id, user_id)
        if not deleted:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Task not found.",
            )
        return True

    async def bulk_complete(self, task_ids: list[str], user_id: str) -> list[str]:
        """Mark multiple tasks completed and handle recurring tasks."""
        completed_ids = await self._repo.bulk_complete(task_ids, user_id)
        for t_id in completed_ids:
            task = await self._repo.get_by_id(t_id, user_id)
            if task and task.recurrence_rule:
                await self._handle_recurring_spawn(task, user_id)
        return completed_ids

    def get_user_timezone(self, user: User) -> tzinfo:
        """Parse user's configured timezone safely."""
        tz_str = getattr(user, "timezone", "UTC") or "UTC"
        return get_safe_timezone(tz_str)

    async def list_tasks_filtered(
        self,
        user: User,
        view: str | None = None,
        status_filter: TaskStatus | None = None,
        priority: TaskPriority | None = None,
        search: str | None = None,
        parent_task_id: str | None = None,
        root_only: bool = True,
        limit: int = 100,
        offset: int = 0,
    ) -> list[Task]:
        """List tasks with specific view filters (today, upcoming, overdue, all)."""
        user_tz = self.get_user_timezone(user)
        now_utc = datetime.now(UTC)
        now_local = now_utc.astimezone(user_tz)

        if view == "today":
            # Localized start and end of day in UTC
            start_local = datetime.combine(now_local.date(), time.min, tzinfo=user_tz)
            end_local = datetime.combine(now_local.date(), time.max, tzinfo=user_tz)
            return await self._repo.get_due_today(
                user_id=user.id,
                start_of_day_utc=start_local.astimezone(UTC),
                end_of_day_utc=end_local.astimezone(UTC),
            )

        if view == "overdue":
            return await self._repo.get_overdue(user_id=user.id, reference_dt=now_utc)

        if view == "upcoming":
            end_local = datetime.combine(now_local.date(), time.max, tzinfo=user_tz)
            return await self._repo.get_upcoming(
                user_id=user.id,
                after_utc=end_local.astimezone(UTC),
            )

        return await self._repo.list_tasks(
            user_id=user.id,
            status=status_filter,
            priority=priority,
            search=search,
            parent_task_id=parent_task_id,
            root_only=root_only,
            limit=limit,
            offset=offset,
        )

    async def parse_quick_add_draft(
        self,
        user: User,
        req: QuickAddParseRequest,
        llm: LLMProvider,
    ) -> QuickAddDraft:
        """Parse natural language quick add into a draft."""
        tz_str = getattr(user, "timezone", "UTC") or "UTC"
        return await parse_quick_add(req.text, llm, user_tz_name=tz_str)

    async def plan_goal(
        self,
        user: User,
        req: GoalPlanRequest,
        llm: LLMProvider,
    ) -> GoalPlanResponse:
        """Generate goal breakdown suggestions."""
        tz_str = getattr(user, "timezone", "UTC") or "UTC"
        return await generate_goal_plan(
            goal=req.goal,
            deadline=req.deadline,
            total_estimate_minutes=req.total_estimate_minutes,
            llm=llm,
            user_tz_name=tz_str,
        )

    async def replan_overdue(
        self,
        user: User,
        task_ids: list[str] | None,
    ) -> ReplanResponse:
        """Reschedule overdue tasks realistically based on priority."""
        now_utc = datetime.now(UTC)
        if task_ids:
            tasks: list[Task] = []
            for tid in task_ids:
                t = await self._repo.get_by_id(tid, user.id)
                if t and t.due_at and t.due_at < now_utc and t.status != TaskStatus.DONE:
                    tasks.append(t)
        else:
            tasks = await self._repo.get_overdue(user.id, now_utc)

        if not tasks:
            return ReplanResponse(replanned_count=0, replanned_tasks=[])

        tz_str = getattr(user, "timezone", "UTC") or "UTC"
        new_slots = calculate_replanned_due_dates(tasks, user_tz_name=tz_str)

        replanned_tasks = []
        for task in tasks:
            if task.id in new_slots:
                updated = await self._repo.update(
                    task.id,
                    user.id,
                    {"due_at": new_slots[task.id]},
                )
                if updated:
                    replanned_tasks.append(TaskResponse.model_validate(updated))

        return ReplanResponse(
            replanned_count=len(replanned_tasks),
            replanned_tasks=replanned_tasks,
        )
