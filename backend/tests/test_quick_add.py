"""Unit tests for natural language quick-add parsing."""

from __future__ import annotations

from datetime import UTC, datetime

import pytest

from app.models.task import TaskPriority
from app.services.llm.mock import MockLLMProvider
from app.services.tasks.quick_add import parse_deterministic_quick_add, parse_quick_add


class TestDeterministicQuickAdd:
    def test_priority_parsing(self) -> None:
        draft = parse_deterministic_quick_add("Submit draft report #urgent")
        assert draft.priority == TaskPriority.URGENT
        assert draft.title == "Submit draft report"

        draft_high = parse_deterministic_quick_add("Review code priority: high")
        assert draft_high.priority == TaskPriority.HIGH
        assert draft_high.title == "Review code"

    def test_estimate_parsing(self) -> None:
        draft = parse_deterministic_quick_add("Read research paper est 45m")
        assert draft.estimate_minutes == 45
        assert draft.title == "Read research paper"

        draft_hours = parse_deterministic_quick_add("Prepare presentation 2 hours")
        assert draft_hours.estimate_minutes == 120
        assert draft_hours.title == "Prepare presentation"

    def test_recurrence_parsing(self) -> None:
        draft = parse_deterministic_quick_add("Check analytics daily")
        assert draft.recurrence_rule == "FREQ=DAILY;INTERVAL=1"

        draft_weekly = parse_deterministic_quick_add("Team sync every week")
        assert draft_weekly.recurrence_rule == "FREQ=WEEKLY;INTERVAL=1"

    def test_due_date_relative_keywords(self) -> None:
        ref_dt = datetime(2026, 11, 2, 10, 0, tzinfo=UTC)
        draft = parse_deterministic_quick_add(
            "Finish assignment tomorrow at 5pm",
            user_tz_name="UTC",
            reference_dt=ref_dt,
        )
        assert draft.due_at is not None
        assert draft.due_at.year == 2026
        assert draft.due_at.month == 11
        assert draft.due_at.day == 3
        assert draft.due_at.hour == 17
        assert draft.due_at.minute == 0


class TestLLMQuickAddIntegration:
    @pytest.mark.asyncio
    async def test_mock_fallback_returns_draft(self) -> None:
        mock_llm = MockLLMProvider()
        draft = await parse_quick_add(
            "Fix bug in login flow #urgent est 30m",
            llm=mock_llm,
            user_tz_name="UTC",
        )
        assert draft.title == "Fix bug in login flow"
        assert draft.priority == TaskPriority.URGENT
        assert draft.estimate_minutes == 30

