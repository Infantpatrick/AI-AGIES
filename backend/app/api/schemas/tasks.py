"""Pydantic schemas for tasks API."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field

from app.models.task import TaskPriority, TaskSource, TaskStatus


class TaskCreateRequest(BaseModel):
    """Schema for creating a new task or subtask."""

    title: str = Field(..., min_length=1, max_length=255)
    description: str | None = None
    parent_task_id: str | None = None
    status: TaskStatus = TaskStatus.TODO
    priority: TaskPriority = TaskPriority.MEDIUM
    due_at: datetime | None = None
    estimate_minutes: int | None = Field(default=None, ge=1, le=14400)
    recurrence_rule: str | None = Field(default=None, max_length=255)
    source: TaskSource = TaskSource.USER


class TaskUpdateRequest(BaseModel):
    """Schema for partially updating a task."""

    title: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = None
    parent_task_id: str | None = None
    status: TaskStatus | None = None
    priority: TaskPriority | None = None
    due_at: datetime | None = None
    completed_at: datetime | None = None
    estimate_minutes: int | None = Field(default=None, ge=1, le=14400)
    recurrence_rule: str | None = Field(default=None, max_length=255)


class SubtaskResponse(BaseModel):
    """Subtask schema representing leaf items (single nesting level)."""

    id: str
    user_id: str
    parent_task_id: str | None = None
    title: str
    description: str | None = None
    status: TaskStatus
    priority: TaskPriority
    due_at: datetime | None = None
    completed_at: datetime | None = None
    estimate_minutes: int | None = None
    recurrence_rule: str | None = None
    source: TaskSource
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class TaskResponse(BaseModel):
    """Public task schema with nested subtasks."""

    id: str
    user_id: str
    parent_task_id: str | None = None
    title: str
    description: str | None = None
    status: TaskStatus
    priority: TaskPriority
    due_at: datetime | None = None
    completed_at: datetime | None = None
    estimate_minutes: int | None = None
    recurrence_rule: str | None = None
    source: TaskSource
    created_at: datetime
    updated_at: datetime
    subtasks: list[SubtaskResponse] = []

    model_config = {"from_attributes": True}


class BulkCompleteRequest(BaseModel):
    """Schema for bulk-completing tasks."""

    task_ids: list[str] = Field(..., min_length=1)


class BulkCompleteResponse(BaseModel):
    """Response returned after bulk completing tasks."""

    completed_count: int
    completed_task_ids: list[str]


class QuickAddParseRequest(BaseModel):
    """Schema for parsing natural language text into a task draft."""

    text: str = Field(..., min_length=1, max_length=1000)


class QuickAddDraft(BaseModel):
    """Draft task extracted from natural language for user confirmation."""

    title: str
    description: str | None = None
    priority: TaskPriority = TaskPriority.MEDIUM
    due_at: datetime | None = None
    estimate_minutes: int | None = None
    recurrence_rule: str | None = None


class GoalPlanRequest(BaseModel):
    """Schema for generating a step-by-step goal breakdown."""

    goal: str = Field(..., min_length=3, max_length=500)
    deadline: datetime | None = None
    total_estimate_minutes: int | None = Field(default=None, ge=10, le=14400)


class GoalPlanStep(BaseModel):
    """A subtask in a goal breakdown."""

    title: str
    description: str | None = None
    estimate_minutes: int
    due_at: datetime | None = None
    priority: TaskPriority = TaskPriority.MEDIUM


class GoalPlanResponse(BaseModel):
    """Response containing proposed subtask steps for a goal."""

    goal: str
    steps: list[GoalPlanStep]


class ReplanRequest(BaseModel):
    """Request to re-plan overdue tasks."""

    task_ids: list[str] | None = None


class ReplanResponse(BaseModel):
    """Response after rescheduling overdue tasks."""

    replanned_count: int
    replanned_tasks: list[TaskResponse]

