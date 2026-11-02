"""Global rate limiter instance — imported by routers and registered by the app factory.

Kept in a separate module to avoid circular imports between app.main and app.api.auth.
"""

from __future__ import annotations

from slowapi import Limiter
from slowapi.util import get_remote_address

limiter = Limiter(key_func=get_remote_address)
