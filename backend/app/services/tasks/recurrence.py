"""Recurrence rule parser and next-due-date calculator for simple RRULE subset.

Supported format:
  FREQ=DAILY|WEEKLY|MONTHLY;[INTERVAL=n;][UNTIL=YYYYMMDD]
"""

from __future__ import annotations

import calendar
from datetime import UTC, datetime


def compute_next_due_date(
    current_due_at: datetime | None,
    rule_str: str | None,
    reference_time: datetime | None = None,
) -> datetime | None:
    """Compute the next due date based on a recurrence rule.

    Args:
        current_due_at: The task's previous due date (or None if never had one).
        rule_str: RRULE string like 'FREQ=WEEKLY;INTERVAL=1'.
        reference_time: Fallback starting point if current_due_at is None. Defaults to UTC now.

    Returns:
        The next UTC datetime or None if rule is invalid or expired past UNTIL.
    """
    if not rule_str:
        return None

    # Parse components
    parts: dict[str, str] = {}
    for part in rule_str.strip().split(";"):
        if "=" in part:
            k, v = part.split("=", 1)
            parts[k.strip().upper()] = v.strip().upper()

    freq = parts.get("FREQ")
    if freq not in ("DAILY", "WEEKLY", "MONTHLY"):
        return None

    try:
        interval = int(parts.get("INTERVAL", 1))
        if interval < 1:
            interval = 1
    except ValueError:
        interval = 1

    until_dt: datetime | None = None
    if "UNTIL" in parts:
        until_val = parts["UNTIL"]
        try:
            # Format: YYYYMMDD or YYYYMMDDTHHMMSSZ
            if "T" in until_val:
                until_dt = datetime.strptime(until_val, "%Y%m%dT%H%M%SZ").replace(
                    tzinfo=UTC
                )
            else:
                until_dt = datetime.strptime(until_val, "%Y%m%d").replace(
                    hour=23, minute=59, second=59, tzinfo=UTC
                )
        except ValueError:
            pass

    start_dt = current_due_at or reference_time or datetime.now(UTC)
    # Ensure start_dt is timezone-aware UTC
    start_dt = start_dt.replace(tzinfo=UTC) if start_dt.tzinfo is None else start_dt.astimezone(UTC)

    # Calculate next occurrence
    if freq == "DAILY":
        # Add interval days
        from datetime import timedelta

        next_dt = start_dt + timedelta(days=interval)
    elif freq == "WEEKLY":
        from datetime import timedelta

        next_dt = start_dt + timedelta(weeks=interval)
    elif freq == "MONTHLY":
        # Add interval months preserving day-of-month where possible
        year = start_dt.year
        month = start_dt.month + interval
        while month > 12:
            year += 1
            month -= 12

        _, max_days = calendar.monthrange(year, month)
        day = min(start_dt.day, max_days)
        next_dt = start_dt.replace(year=year, month=month, day=day)
    else:
        return None

    if until_dt and next_dt > until_dt:
        return None

    return next_dt
