from __future__ import annotations

import threading
import time
from collections import deque

from fastapi import status

from app.core.errors import AppError


class InMemoryRateLimiter:
    """Thread-safe sliding-window rate limiter for single-process MVP deployments."""

    def __init__(self, window_seconds: int = 60) -> None:
        self._window = window_seconds
        self._events: dict[str, deque[float]] = {}
        self._lock = threading.Lock()

    def check(self, key: str, limit: int) -> None:
        now = time.monotonic()
        cutoff = now - self._window
        with self._lock:
            bucket = self._events.setdefault(key, deque())
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if len(bucket) >= limit:
                raise AppError(
                    code="RATE_LIMITED",
                    message="Too many requests. Please wait a moment and try again.",
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                )
            bucket.append(now)

    def reset(self) -> None:
        with self._lock:
            self._events.clear()
