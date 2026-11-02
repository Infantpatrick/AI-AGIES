"""Safe timezone resolution utility.

Guarantees fallback to `datetime.timezone.utc` if system tzdata is unavailable,
preventing ZoneInfoNotFoundError on Windows platforms.
"""

from __future__ import annotations

import zoneinfo
from datetime import UTC, tzinfo


def get_safe_timezone(tz_name: str | None) -> tzinfo:
    """Safely return a tzinfo object for tz_name, defaulting to UTC."""
    if not tz_name or tz_name.strip().upper() == "UTC":
        return UTC

    try:
        return zoneinfo.ZoneInfo(tz_name.strip())
    except Exception:
        return UTC
