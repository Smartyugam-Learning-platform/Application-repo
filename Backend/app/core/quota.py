"""Per-user daily AI/tutor quota enforcement."""

from collections import defaultdict
from datetime import datetime, timezone
from uuid import UUID

from app.core.exceptions import DomainError


class DailyQuotaTracker:
    """Track per-user daily AI usage counts partitioned by UTC date."""

    def __init__(self, daily_limit: int = 100) -> None:
        self.daily_limit = daily_limit
        self._usage: dict[tuple[str, str], int] = defaultdict(int)

    @staticmethod
    def _today_key() -> str:
        return datetime.now(timezone.utc).strftime("%Y-%m-%d")

    def consume(self, user_id: UUID | str, *, scope: str = "tutor") -> int:
        """Consume one unit of daily quota and return remaining allowance."""
        key = (f"{scope}:{user_id}", self._today_key())
        used = self._usage[key]
        if used >= self.daily_limit:
            raise DomainError(
                "Daily AI tutor limit reached. Try again tomorrow or continue with your lesson activities.",
                code="quota_exceeded",
                status_code=429,
            )
        self._usage[key] = used + 1
        return max(0, self.daily_limit - (used + 1))

    def remaining(self, user_id: UUID | str, *, scope: str = "tutor") -> int:
        """Return remaining daily allowance without consuming quota."""
        key = (f"{scope}:{user_id}", self._today_key())
        return max(0, self.daily_limit - self._usage[key])

    def reset(self) -> None:
        """Reset tracked quota counters (used in tests)."""
        self._usage.clear()


tutor_quota = DailyQuotaTracker(daily_limit=100)
