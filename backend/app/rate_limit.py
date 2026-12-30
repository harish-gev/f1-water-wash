"""Sliding-window per-IP rate limiter for public, write, and login endpoints."""
from __future__ import annotations

import time
from collections import defaultdict, deque
from threading import Lock

from fastapi import Request

from .errors import ApiError


class RateLimiter:
    def __init__(self) -> None:
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = Lock()

    def check(self, key: str, limit: int, window_sec: int = 60) -> None:
        now = time.monotonic()
        cutoff = now - window_sec
        with self._lock:
            dq = self._hits[key]
            while dq and dq[0] <= cutoff:
                dq.popleft()
            if len(dq) >= limit:
                raise ApiError(
                    429,
                    "RATE_LIMITED",
                    "Too many requests. Please wait a moment and try again.",
                )
            dq.append(now)

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


rate_limiter = RateLimiter()


def limit_dependency(bucket: str, limit: int):
    def _dep(request: Request) -> None:
        ip = request.client.host if request.client else "unknown"
        rate_limiter.check(f"{bucket}:{ip}", limit=limit)

    return _dep
