"""Per-user sliding-window rate limiter for AI and tutor endpoints."""

from collections import defaultdict, deque
from time import monotonic
from uuid import UUID

from app.core.exceptions import DomainError


class SlidingWindowRateLimiter:
    """In-memory per-user sliding-window rate limiter."""

    def __init__(self, max_requests: int = 20, window_seconds: int = 60) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._events: dict[str, deque[float]] = defaultdict(deque)

    def check(self, user_id: UUID | str, *, scope: str = "tutor") -> None:
        """Record a request or raise 429 when the sliding window limit is reached."""
        now = monotonic()
        key = f"{scope}:{user_id}"
        bucket = self._events[key]
        cutoff = now - self.window_seconds
        while bucket and bucket[0] <= cutoff:
            bucket.popleft()
        if len(bucket) >= self.max_requests:
            raise DomainError(
                "You are asking questions too quickly. Please wait a moment and try again.",
                code="rate_limit_exceeded",
                status_code=429,
            )
        bucket.append(now)

    def reset(self) -> None:
        """Clear all tracked rate-limit buckets (used in tests)."""
        self._events.clear()


tutor_rate_limiter = SlidingWindowRateLimiter(max_requests=20, window_seconds=60)
