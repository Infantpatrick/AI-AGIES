"""Natural language quick-add parser for tasks.

Combines an LLM-assisted extractor with a robust deterministic rule-based
fallback. Always outputs a draft task for user confirmation (consent-first).
"""

from __future__ import annotations

import json
import re
from datetime import UTC, datetime, time, timedelta

from app.api.schemas.tasks import QuickAddDraft
from app.models.task import TaskPriority
from app.services.llm.base import ChatMessage, LLMProvider
from app.services.tasks.tz_utils import get_safe_timezone


def parse_deterministic_quick_add(
    text: str,
    user_tz_name: str = "UTC",
    reference_dt: datetime | None = None,
) -> QuickAddDraft:
    """Parse task metadata deterministically using regex and keyword rules.

    Args:
        text: Raw natural language input, e.g. "Submit report by tomorrow 5pm #urgent est 45m"
        user_tz_name: IANA timezone string for the user.
        reference_dt: Base UTC reference datetime (defaults to now).

    Returns:
        QuickAddDraft ready for user review and confirmation.
    """
    clean_text = text.strip()

    user_tz = get_safe_timezone(user_tz_name)

    now_utc = reference_dt or datetime.now(UTC)
    now_local = now_utc.astimezone(user_tz)

    # 1. Extract Priority
    priority = TaskPriority.MEDIUM
    prio_patterns = [
        (r"(?i)(?:#|!|priority[:\s]+)?\burgent\b", TaskPriority.URGENT),
        (r"(?i)(?:#|!|priority[:\s]+)?\bhigh\b", TaskPriority.HIGH),
        (r"(?i)(?:#|!|priority[:\s]+)?\blow\b", TaskPriority.LOW),
        (r"(?i)(?:#|!|priority[:\s]+)?\bmedium\b", TaskPriority.MEDIUM),
    ]
    for pattern, p_val in prio_patterns:
        match = re.search(pattern, clean_text)
        if match:
            priority = p_val
            clean_text = re.sub(pattern, "", clean_text, count=1).strip()
            break

    # 2. Extract Estimate (e.g., "est 45m", "30 mins", "1.5h", "2 hours")
    estimate_minutes: int | None = None
    est_match = re.search(
        r"(?i)\b(?:est(?:imate)?[:\s]*)?(\d+(?:\.\d+)?)\s*(m|min|mins|minutes|h|hr|hrs|hours)\b",
        clean_text,
    )
    if est_match:
        val = float(est_match.group(1))
        unit = est_match.group(2).lower()
        estimate_minutes = int(val * 60) if unit.startswith("h") else int(val)
        clean_text = re.sub(est_match.re.pattern, "", clean_text, count=1).strip()

    # 3. Extract Recurrence Rule
    recurrence_rule: str | None = None
    rec_daily = re.search(r"(?i)\b(every\s+day|daily)\b", clean_text)
    rec_weekly = re.search(r"(?i)\b(every\s+week|weekly)\b", clean_text)
    rec_monthly = re.search(r"(?i)\b(every\s+month|monthly)\b", clean_text)

    if rec_daily:
        recurrence_rule = "FREQ=DAILY;INTERVAL=1"
        clean_text = re.sub(rec_daily.re.pattern, "", clean_text, count=1).strip()
    elif rec_weekly:
        recurrence_rule = "FREQ=WEEKLY;INTERVAL=1"
        clean_text = re.sub(rec_weekly.re.pattern, "", clean_text, count=1).strip()
    elif rec_monthly:
        recurrence_rule = "FREQ=MONTHLY;INTERVAL=1"
        clean_text = re.sub(rec_monthly.re.pattern, "", clean_text, count=1).strip()

    # 4. Extract Due Date and Time
    due_at: datetime | None = None

    # Check for specific time pattern like "at 5pm", "at 17:30", "5:00 pm"
    parsed_time: time | None = None
    time_match = re.search(
        r"(?i)\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b",
        clean_text,
    )
    if time_match:
        hour = int(time_match.group(1))
        minute = int(time_match.group(2) or 0)
        meridiem = time_match.group(3).lower()
        if meridiem == "pm" and hour < 12:
            hour += 12
        elif meridiem == "am" and hour == 12:
            hour = 0
        parsed_time = time(hour=hour, minute=minute)
        clean_text = re.sub(time_match.re.pattern, "", clean_text, count=1).strip()
    else:
        # Check 24-hour time like "at 14:00"
        time_24_match = re.search(r"(?i)\bat\s+(\d{1,2}):(\d{2})\b", clean_text)
        if time_24_match:
            parsed_time = time(
                hour=int(time_24_match.group(1)),
                minute=int(time_24_match.group(2)),
            )
            clean_text = re.sub(time_24_match.re.pattern, "", clean_text, count=1).strip()

    default_time = parsed_time or time(hour=18, minute=0)

    # Date keyword matches
    target_date = None
    if re.search(r"(?i)\b(today)\b", clean_text):
        target_date = now_local.date()
        clean_text = re.sub(r"(?i)\b(?:by\s+)?today\b", "", clean_text, count=1).strip()
    elif re.search(r"(?i)\b(tomorrow)\b", clean_text):
        target_date = now_local.date() + timedelta(days=1)
        clean_text = re.sub(r"(?i)\b(?:by\s+)?tomorrow\b", "", clean_text, count=1).strip()
    else:
        # Check day names: monday, tuesday, etc.
        days_of_week = {
            "monday": 0,
            "tuesday": 1,
            "wednesday": 2,
            "thursday": 3,
            "friday": 4,
            "saturday": 5,
            "sunday": 6,
        }
        for day_name, target_weekday in days_of_week.items():
            pattern = rf"(?i)\b(?:next\s+|this\s+|by\s+)?{day_name}\b"
            if re.search(pattern, clean_text):
                current_weekday = now_local.weekday()
                days_ahead = (target_weekday - current_weekday) % 7
                if days_ahead == 0:
                    days_ahead = 7
                target_date = now_local.date() + timedelta(days=days_ahead)
                clean_text = re.sub(pattern, "", clean_text, count=1).strip()
                break

    if target_date:
        local_due = datetime.combine(target_date, default_time, tzinfo=user_tz)
        due_at = local_due.astimezone(UTC)

    # Clean leftover prepositions like leading/trailing "by", "on", dashes
    clean_title = re.sub(r"(?i)\b(by|due|on)\s*$", "", clean_text).strip()
    clean_title = re.sub(r"\s+", " ", clean_title).strip(" -:,")

    if not clean_title:
        clean_title = text.strip()

    return QuickAddDraft(
        title=clean_title,
        priority=priority,
        due_at=due_at,
        estimate_minutes=estimate_minutes,
        recurrence_rule=recurrence_rule,
    )


async def parse_quick_add(
    text: str,
    llm: LLMProvider,
    user_tz_name: str = "UTC",
    reference_dt: datetime | None = None,
) -> QuickAddDraft:
    """Parse task metadata using LLM if available, falling back to deterministic rules.

    The returned draft is always presented to the user for explicit confirmation.
    """
    # Deterministic baseline
    fallback = parse_deterministic_quick_add(text, user_tz_name, reference_dt)

    # If mock LLM or prompt is very short, deterministic output is immediate and reliable
    if getattr(llm, "provider_name", "") == "mock":
        return fallback

    prompt = (
        "You are an assistant extracting task information from natural language input.\n"
        f"Input: {text!r}\n"
        f"User timezone: {user_tz_name}\n"
        f"Current time (UTC): {datetime.now(UTC).isoformat()}\n\n"
        "Return a valid JSON object matching this schema:\n"
        "{\n"
        '  "title": string,\n'
        '  "description": string | null,\n'
        '  "priority": "low" | "medium" | "high" | "urgent",\n'
        '  "due_at": "ISO-8601 UTC string" | null,\n'
        '  "estimate_minutes": integer | null,\n'
        '  "recurrence_rule": string | null\n'
        "}\n"
        "Output JSON only, no markdown wrapping, no extra keys."
    )

    try:
        response = await llm.complete(
            [ChatMessage(role="user", content=prompt)],
            temperature=0.0,
        )
        clean_resp = response.content.strip()
        if clean_resp.startswith("```"):
            clean_resp = re.sub(r"^```(?:json)?\n?", "", clean_resp)
            clean_resp = re.sub(r"\n?```$", "", clean_resp).strip()

        data = json.loads(clean_resp)
        prio_str = data.get("priority", "medium").lower()
        priority = (
            TaskPriority(prio_str)
            if prio_str in TaskPriority.__members__.values()
            else TaskPriority.MEDIUM
        )

        due_at_parsed = None
        if data.get("due_at"):
            due_at_parsed = datetime.fromisoformat(data["due_at"].replace("Z", "+00:00"))

        return QuickAddDraft(
            title=data.get("title") or fallback.title,
            description=data.get("description"),
            priority=priority,
            due_at=due_at_parsed or fallback.due_at,
            estimate_minutes=data.get("estimate_minutes") or fallback.estimate_minutes,
            recurrence_rule=data.get("recurrence_rule") or fallback.recurrence_rule,
        )
    except Exception:
        return fallback
