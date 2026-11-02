"""Unit tests for the recurrence rule parser and calculation."""

from __future__ import annotations

from datetime import UTC, datetime

from app.services.tasks.recurrence import compute_next_due_date


class TestRecurrenceDaily:
    def test_daily_default_interval(self) -> None:
        start = datetime(2026, 11, 1, 10, 0, tzinfo=UTC)
        nxt = compute_next_due_date(start, "FREQ=DAILY")
        assert nxt == datetime(2026, 11, 2, 10, 0, tzinfo=UTC)

    def test_daily_custom_interval(self) -> None:
        start = datetime(2026, 11, 1, 10, 0, tzinfo=UTC)
        nxt = compute_next_due_date(start, "FREQ=DAILY;INTERVAL=3")
        assert nxt == datetime(2026, 11, 4, 10, 0, tzinfo=UTC)


class TestRecurrenceWeekly:
    def test_weekly_interval_one(self) -> None:
        start = datetime(2026, 11, 1, 9, 30, tzinfo=UTC)
        nxt = compute_next_due_date(start, "FREQ=WEEKLY;INTERVAL=1")
        assert nxt == datetime(2026, 11, 8, 9, 30, tzinfo=UTC)

    def test_weekly_biweekly(self) -> None:
        start = datetime(2026, 11, 1, 9, 30, tzinfo=UTC)
        nxt = compute_next_due_date(start, "FREQ=WEEKLY;INTERVAL=2")
        assert nxt == datetime(2026, 11, 15, 9, 30, tzinfo=UTC)


class TestRecurrenceMonthly:
    def test_monthly_standard(self) -> None:
        start = datetime(2026, 1, 15, 14, 0, tzinfo=UTC)
        nxt = compute_next_due_date(start, "FREQ=MONTHLY;INTERVAL=1")
        assert nxt == datetime(2026, 2, 15, 14, 0, tzinfo=UTC)

    def test_monthly_leap_year_clamp(self) -> None:
        # 31st of Jan -> in Feb should clamp to 28 (or 29 in leap year)
        start = datetime(2026, 1, 31, 12, 0, tzinfo=UTC)
        nxt = compute_next_due_date(start, "FREQ=MONTHLY;INTERVAL=1")
        assert nxt == datetime(2026, 2, 28, 12, 0, tzinfo=UTC)

    def test_monthly_year_rollover(self) -> None:
        start = datetime(2026, 12, 10, 10, 0, tzinfo=UTC)
        nxt = compute_next_due_date(start, "FREQ=MONTHLY;INTERVAL=2")
        assert nxt == datetime(2027, 2, 10, 10, 0, tzinfo=UTC)


class TestRecurrenceLimits:
    def test_until_date_respected(self) -> None:
        start = datetime(2026, 11, 1, 12, 0, tzinfo=UTC)
        # UNTIL 20261102 allows one daily jump, but next jump would be 20261103 > UNTIL
        rule = "FREQ=DAILY;INTERVAL=1;UNTIL=20261102"
        nxt1 = compute_next_due_date(start, rule)
        assert nxt1 is not None

        nxt2 = compute_next_due_date(nxt1, rule)
        assert nxt2 is None  # Exceeded UNTIL

    def test_invalid_rule_returns_none(self) -> None:
        start = datetime(2026, 11, 1, 12, 0, tzinfo=UTC)
        assert compute_next_due_date(start, "") is None
        assert compute_next_due_date(start, None) is None
        assert compute_next_due_date(start, "INVALID_RULE") is None

