"""What's new: remembers which update each person has already read about.

After an update, every screen shows what changed until the person signed in there taps "Got it".
The wall has a login of its own, so it counts as one person: one tap on it is enough for everybody.

The notes themselves are in frontend/notes.js. This file only knows version numbers, and
frontend/news.js works out which notes someone still has to see.

Nothing here imports Home Assistant, so tests/test_news.py can run without it.
"""

from __future__ import annotations

from typing import Any


class News:
    """Which version this home came from, when it was updated, and who has read about it."""

    def __init__(self, version: str) -> None:
        self.version = version  # The version that is running now
        self.since: str | None = None  # The version before it. None: not known.
        self.at: str | None = None  # When this home was updated. None: it is still on its first version.
        self.seen: dict[str, str] = {}  # Login id: the version that person last read about

    def load(self, saved: dict[str, Any] | None, now: str) -> bool:
        """Take over what was saved before the restart. True if this is an update, so it has to be saved.

        now is the time as text. Homes from before this page existed have nothing saved. The version
        they came from is not known, so they are told about the newest one only.
        """
        saved = saved or {}
        self.since, self.at = saved.get("since"), saved.get("at")
        self.seen = dict(saved.get("seen") or {})
        if saved.get("version") == self.version:
            return False
        self.since, self.at = saved.get("version"), now
        return True

    def saved(self) -> dict[str, Any]:
        """What to write to storage."""
        return {"version": self.version, **self.view()}

    def view(self) -> dict[str, Any]:
        """What the screens need to know."""
        return {"since": self.since, "at": self.at, "seen": dict(self.seen)}

    def read(self, user_id: str) -> None:
        """This person tapped "Got it"."""
        self.seen[user_id] = self.version

    def fresh(self) -> None:
        """A family just finished setup. Everything is new to them, so there is no update to explain."""
        self.since, self.at, self.seen = self.version, None, {}
