"""Tiny in-memory cooldown, used to stop manual "check now" presses hammering the hut sites."""

import time
from collections.abc import Callable, Hashable


class Cooldown:
    """Allow one action per `seconds` for each key (e.g. `("check", chat_id)`)."""

    def __init__(self, seconds: float, clock: Callable[[], float] = time.monotonic) -> None:
        self.seconds = seconds
        self._clock = clock
        self._last: dict[Hashable, float] = {}

    def try_acquire(self, key: Hashable) -> float:
        """Return 0.0 and start the cooldown if allowed, else the seconds still to wait."""
        now = self._clock()
        last = self._last.get(key)
        if last is not None and now - last < self.seconds:
            return self.seconds - (now - last)
        self._last[key] = now
        return 0.0
