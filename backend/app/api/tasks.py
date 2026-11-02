"""Task and deadline management API endpoints."""

from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import CurrentUser, get_llm_provider
from app.api.schemas.tasks import (
    BulkCompleteRequest,
    BulkCompleteResponse,
    GoalPlanRequest,
    GoalPlanResponse,
    QuickAddDraft,
    QuickAddParseRequest,
    ReplanRequest,
    ReplanResponse,
    TaskCreateRequest,
    TaskResponse,
    TaskUpdateRequest,
)
from app.database import get_session
from app.models.task import TaskPriority, TaskStatus
from app.rate_limiter import limiter
from app.services.llm.base import LLMProvider
from app.services.tasks.service import TaskService

router = APIRouter(prefix="/tasks", tags=["tasks"])

_CSRF_VALUE = "ageis"


def _verify_csrf(x_csrf_token: str | None) -> None:
    if x_csrf_token != _CSRF_VALUE:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="CSRF token missing or invalid.",
        )


@router.post(
    "",
    response_model=TaskResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new task or subtask",
)
@limiter.limit("60/minute")
async def create_task(
    request: Request,
    body: TaskCreateRequest,
    current_user: CurrentUser,
    x_csrf_token: str | None = Header(default=None, alias="x-csrf-token"),
    session: AsyncSession = Depends(get_session),
) -> TaskResponse:
    _verify_csrf(x_csrf_token)
    service = TaskService(session)
    task = await service.create_task(current_user, body)
    return TaskResponse.model_validate(task)


@router.get(
    "",
    response_model=list[TaskResponse],
    summary="List tasks with view, priority, status, and search filters",
)
async def list_tasks(
    current_user: CurrentUser,
    view: Literal["all", "today", "upcoming", "overdue"] = "all",
    task_status: TaskStatus | None = Query(default=None, alias="status"),
    priority: TaskPriority | None = None,
    search: str | None = None,
    parent_task_id: str | None = None,
    root_only: bool = True,
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    session: AsyncSession = Depends(get_session),
) -> list[TaskResponse]:
    service = TaskService(session)
    tasks = await service.list_tasks_filtered(
        user=current_user,
        view=view,
        status_filter=task_status,
        priority=priority,
        search=search,
        parent_task_id=parent_task_id,
        root_only=root_only,
        limit=limit,
        offset=offset,
    )
    return [TaskResponse.model_validate(t) for t in tasks]


@router.get(
    "/{task_id}",
    response_model=TaskResponse,
    summary="Get single task with subtasks",
)
async def get_task(
    task_id: str,
    current_user: CurrentUser,
    session: AsyncSession = Depends(get_session),
) -> TaskResponse:
    service = TaskService(session)
    task = await service.get_task(task_id, current_user.id)
    return TaskResponse.model_validate(task)


@router.patch(
    "/{task_id}",
    response_model=TaskResponse,
    summary="Partially update a task",
)
@limiter.limit("60/minute")
async def update_task(
    request: Request,
    task_id: str,
    body: TaskUpdateRequest,
    current_user: CurrentUser,
    x_csrf_token: str | None = Header(default=None, alias="x-csrf-token"),
    session: AsyncSession = Depends(get_session),
) -> TaskResponse:
    _verify_csrf(x_csrf_token)
    service = TaskService(session)
    task = await service.update_task(task_id, current_user, body)
    return TaskResponse.model_validate(task)


@router.delete(
    "/{task_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a task and its subtasks",
)
@limiter.limit("60/minute")
async def delete_task(
    request: Request,
    task_id: str,
    current_user: CurrentUser,
    x_csrf_token: str | None = Header(default=None, alias="x-csrf-token"),
    session: AsyncSession = Depends(get_session),
) -> Response:
    _verify_csrf(x_csrf_token)
    service = TaskService(session)
    await service.delete_task(task_id, current_user.id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/bulk-complete",
    response_model=BulkCompleteResponse,
    summary="Complete multiple tasks",
)
@limiter.limit("30/minute")
async def bulk_complete(
    request: Request,
    body: BulkCompleteRequest,
    current_user: CurrentUser,
    x_csrf_token: str | None = Header(default=None, alias="x-csrf-token"),
    session: AsyncSession = Depends(get_session),
) -> BulkCompleteResponse:
    _verify_csrf(x_csrf_token)
    service = TaskService(session)
    completed_ids = await service.bulk_complete(body.task_ids, current_user.id)
    return BulkCompleteResponse(
        completed_count=len(completed_ids),
        completed_task_ids=completed_ids,
    )


@router.post(
    "/quick-add/parse",
    response_model=QuickAddDraft,
    summary="Parse natural language input into a task draft for confirmation",
)
@limiter.limit("30/minute")
async def quick_add_parse(
    request: Request,
    body: QuickAddParseRequest,
    current_user: CurrentUser,
    session: AsyncSession = Depends(get_session),
    llm: LLMProvider = Depends(get_llm_provider),
) -> QuickAddDraft:
    service = TaskService(session)
    return await service.parse_quick_add_draft(current_user, body, llm)


@router.post(
    "/plan",
    response_model=GoalPlanResponse,
    summary="Generate a step-by-step goal breakdown",
)
@limiter.limit("20/minute")
async def plan_goal(
    request: Request,
    body: GoalPlanRequest,
    current_user: CurrentUser,
    session: AsyncSession = Depends(get_session),
    llm: LLMProvider = Depends(get_llm_provider),
) -> GoalPlanResponse:
    service = TaskService(session)
    return await service.plan_goal(current_user, body, llm)


@router.post(
    "/replan",
    response_model=ReplanResponse,
    summary="Re-plan and reschedule overdue tasks",
)
@limiter.limit("20/minute")
async def replan_overdue(
    request: Request,
    body: ReplanRequest,
    current_user: CurrentUser,
    x_csrf_token: str | None = Header(default=None, alias="x-csrf-token"),
    session: AsyncSession = Depends(get_session),
) -> ReplanResponse:
    _verify_csrf(x_csrf_token)
    service = TaskService(session)
    return await service.replan_overdue(current_user, body.task_ids)

