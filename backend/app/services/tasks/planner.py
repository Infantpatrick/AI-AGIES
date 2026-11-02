"""Goal-to-action planner and overdue task replanner."""

from __future__ import annotations

import json
import re
from datetime import UTC, datetime, timedelta

from app.api.schemas.tasks import GoalPlanResponse, GoalPlanStep
from app.models.task import Task, TaskPriority
from app.services.llm.base import ChatMessage, LLMProvider
from app.services.tasks.tz_utils import get_safe_timezone


async def generate_goal_plan(
    goal: str,
    deadline: datetime | None,
    total_estimate_minutes: int | None,
    llm: LLMProvider,
    user_tz_name: str = "UTC",
) -> GoalPlanResponse:
    """Break a goal into actionable, sequential subtasks with estimates and deadlines."""
    now_utc = datetime.now(UTC)
    target_deadline = deadline or (now_utc + timedelta(days=7))
    total_est = total_estimate_minutes or 240  # default 4 hours if unspecified

    # Deterministic fallback breakdown
    fallback_steps = _create_fallback_plan(goal, now_utc, target_deadline, total_est)

    if getattr(llm, "provider_name", "") == "mock":
        return GoalPlanResponse(goal=goal, steps=fallback_steps)

    prompt = (
        f"You are an executive planning assistant.\n"
        f"Break down this goal into 3-5 clear, concrete, sequential subtasks:\n"
        f"Goal: {goal}\n"
        f"Start time: {now_utc.isoformat()}\n"
        f"Target Deadline: {target_deadline.isoformat()}\n"
        f"Total estimate in minutes: {total_est}\n"
        f"User timezone: {user_tz_name}\n\n"
        "Return a valid JSON array of objects:\n"
        "[\n"
        "  {\n"
        '    "title": "Subtask title",\n'
        '    "description": "Brief instruction",\n'
        '    "estimate_minutes": integer,\n'
        '    "due_at": "ISO-8601 UTC string",\n'
        '    "priority": "low" | "medium" | "high" | "urgent"\n'
        "  }\n"
        "]\n"
        "Output JSON array only, no markdown, no other keys."
    )

    try:
        response = await llm.complete(
            [ChatMessage(role="user", content=prompt)],
            temperature=0.2,
        )
        clean_resp = response.content.strip()
        if clean_resp.startswith("```"):
            clean_resp = re.sub(r"^```(?:json)?\n?", "", clean_resp)
            clean_resp = re.sub(r"\n?```$", "", clean_resp).strip()

        data = json.loads(clean_resp)
        steps = []
        for item in data:
            prio_str = item.get("priority", "medium").lower()
            priority = (
                TaskPriority(prio_str)
                if prio_str in TaskPriority.__members__.values()
                else TaskPriority.MEDIUM
            )
            due_at = None
            if item.get("due_at"):
                due_at = datetime.fromisoformat(item["due_at"].replace("Z", "+00:00"))

            steps.append(
                GoalPlanStep(
                    title=item["title"],
                    description=item.get("description"),
                    estimate_minutes=int(item.get("estimate_minutes", 60)),
                    due_at=due_at,
                    priority=priority,
                )
            )

        if steps:
            return GoalPlanResponse(goal=goal, steps=steps)
    except Exception:
        pass

    return GoalPlanResponse(goal=goal, steps=fallback_steps)


def _create_fallback_plan(
    goal: str,
    start_dt: datetime,
    deadline_dt: datetime,
    total_minutes: int,
) -> list[GoalPlanStep]:
    """Deterministically divide a goal into 4 structured milestone steps."""
    duration = max(deadline_dt - start_dt, timedelta(hours=4))
    step_delta = duration / 4

    p1_est = max(15, int(total_minutes * 0.20))
    p2_est = max(30, int(total_minutes * 0.45))
    p3_est = max(15, int(total_minutes * 0.25))
    p4_est = max(10, total_minutes - (p1_est + p2_est + p3_est))

    return [
        GoalPlanStep(
            title=f"Plan and outline: {goal}",
            description="Define requirements, gather references, and create outline.",
            estimate_minutes=p1_est,
            due_at=start_dt + step_delta,
            priority=TaskPriority.HIGH,
        ),
        GoalPlanStep(
            title=f"Core work: {goal}",
            description="Execute the primary tasks and draft main deliverables.",
            estimate_minutes=p2_est,
            due_at=start_dt + (step_delta * 2),
            priority=TaskPriority.HIGH,
        ),
        GoalPlanStep(
            title=f"Review and refine: {goal}",
            description="Verify quality, fix issues, and complete revisions.",
            estimate_minutes=p3_est,
            due_at=start_dt + (step_delta * 3),
            priority=TaskPriority.MEDIUM,
        ),
        GoalPlanStep(
            title=f"Finalize and deliver: {goal}",
            description="Final check, submission, and cleanup.",
            estimate_minutes=p4_est,
            due_at=deadline_dt,
            priority=TaskPriority.URGENT,
        ),
    ]


def calculate_replanned_due_dates(
    overdue_tasks: list[Task],
    user_tz_name: str = "UTC",
    reference_dt: datetime | None = None,
) -> dict[str, datetime]:
    """Calculate realistic new due dates for overdue tasks based on priority.

    Spreads tasks across upcoming available working slots (10:00, 14:00, 18:00)
    in the user's timezone, sorting highest-priority tasks first.
    """
    user_tz = get_safe_timezone(user_tz_name)

    now_utc = reference_dt or datetime.now(UTC)
    now_local = now_utc.astimezone(user_tz)

    # Sort tasks by priority descending (urgent -> high -> medium -> low)
    priority_weight = {
        TaskPriority.URGENT: 4,
        TaskPriority.HIGH: 3,
        TaskPriority.MEDIUM: 2,
        TaskPriority.LOW: 1,
    }
    sorted_tasks = sorted(
        overdue_tasks,
        key=lambda t: priority_weight.get(t.priority, 0),
        reverse=True,
    )

    replanned: dict[str, datetime] = {}
    current_day = now_local.date()
    slot_hours = [11, 15, 18]
    slot_idx = 0

    # Advance if slots today are already in the past
    while slot_idx < len(slot_hours) and slot_hours[slot_idx] <= now_local.hour:
        slot_idx += 1

    if slot_idx >= len(slot_hours):
        current_day += timedelta(days=1)
        slot_idx = 0

    for task in sorted_tasks:
        target_hour = slot_hours[slot_idx]
        slot_local = datetime(
            current_day.year,
            current_day.month,
            current_day.day,
            target_hour,
            0,
            0,
            tzinfo=user_tz,
        )
        replanned[task.id] = slot_local.astimezone(UTC)

        slot_idx += 1
        if slot_idx >= len(slot_hours):
            current_day += timedelta(days=1)
            slot_idx = 0

    return replanned
