"""New logins: makes sure nobody is added to Home Assistant without the home knowing.

  * A login made while support access is on is switched off at once, and stays off until the
    owner approves it. So support cannot leave a second way in behind.
  * A login made at any other time keeps working, and the wall shows a notice until the owner
    keeps it or switches it off.

Only the owner can decide. A login that is off here is closed again if someone enables it in
Home Assistant instead. Logins that Home Assistant makes for its own apps are left alone.

What it cannot see: changes to a login that was already there, such as a new password.

Nothing here imports Home Assistant, so tests/test_logins.py can run without it.
"""

from __future__ import annotations

import asyncio
from collections.abc import Awaitable, Callable
from typing import Any

NEW = "new"  # Works, and the owner has not decided yet
HELD = "held"  # Made during support access: off, and the owner has not decided yet
OFF = "off"  # The owner decided to keep it off


class LoginError(Exception):
    """A request that was refused. The text is shown to the person who asked."""


class Logins:
    """Remembers which logins the home already knows, and what to do with the others."""

    def __init__(self, auth: Any, save: Callable[[], Awaitable[None]]) -> None:
        self.auth = auth  # Home Assistant's list of logins
        self.save = save  # Writes the wall's storage
        self.known: set[str] | None = None  # None until the first look
        self.watched: dict[str, str] = {}  # Login id: NEW, HELD or OFF
        self.shown: list[dict[str, Any]] = []
        self.on_disk: dict[str, Any] | None = None  # What was last saved
        self.lock = asyncio.Lock()  # One change at a time

    def load(self, saved: dict[str, Any] | None) -> None:
        """Take over what was saved before the restart."""
        if saved and saved.get("known") is not None:
            self.known, self.watched = set(saved["known"]), dict(saved.get("watched") or {})
            self.on_disk = self.saved()

    def saved(self) -> dict[str, Any]:
        """What to write to storage."""
        known = None if self.known is None else sorted(self.known)
        return {"known": known, "watched": dict(self.watched)}

    def view(self) -> list[dict[str, Any]]:
        """What the screens need to know: only logins that are new, held or off."""
        return self.shown

    def added(self, user_id: str, during_support: bool) -> None:
        """Home Assistant just made a login. Note right away whether support was allowed in.

        check() does the rest a moment later. By then access could already have ended.
        """
        if during_support and self.known is not None and user_id not in self.known:
            self.watched.setdefault(user_id, HELD)

    async def check(self, during_support: bool) -> bool:
        """Find new logins and keep the held ones closed. True if a screen has to change.

        during_support says what to do with a login that was not announced, for example one
        that was made while Family Wall was still starting.
        """
        async with self.lock:
            was_shown = self.shown
            people = {
                user.id: user
                for user in await self.auth.async_get_users()
                if not user.system_generated
            }
            if self.known is None:  # First start: everyone who is already here is fine
                self.known = set(people)
            for user_id, user in people.items():
                if user_id in self.known or user.is_owner:
                    self.watched.pop(user_id, None)
                elif user_id not in self.watched:
                    self.watched[user_id] = HELD if during_support else NEW
            # Forget logins that were deleted
            self.known &= set(people)
            self.watched = {i: state for i, state in self.watched.items() if i in people}
            for user_id, state in self.watched.items():
                if state != NEW and people[user_id].is_active:
                    await self.auth.async_deactivate_user(people[user_id])
            self._show(people)
            if self.saved() != self.on_disk:
                await self._store()
            return self.shown != was_shown

    async def decide(self, user_id: str, keep: bool) -> None:
        """The owner keeps a login, or switches it off."""
        async with self.lock:
            user = await self.auth.async_get_user(user_id)
            if user is None or user_id not in self.watched:
                raise LoginError("That login is not waiting for a decision")
            closed = self.watched[user_id] != NEW
            if keep:
                del self.watched[user_id]
                self.known.add(user_id)
            else:
                self.watched[user_id] = OFF
            await self._store()
            if not keep:
                await self.auth.async_deactivate_user(user)
            elif closed:
                await self.auth.async_activate_user(user)
            self._show({user.id: user for user in await self.auth.async_get_users()})

    async def expect(self, user_id: str) -> None:
        """The owner made this login on the setup page, so there is nothing to ask."""
        if user_id in self.watched:
            await self.decide(user_id, True)

    async def _store(self) -> None:
        self.on_disk = self.saved()
        await self.save()

    def _show(self, people: dict[str, Any]) -> None:
        # Held logins first, because they matter most
        order = [HELD, NEW, OFF]
        self.shown = [
            {
                "id": user_id,
                "name": people[user_id].name or "No name",
                # Asked of the groups, because a login that is off never counts as an administrator
                "admin": any(group.id == "system-admin" for group in people[user_id].groups),
                "state": state,
            }
            for user_id, state in sorted(self.watched.items(), key=lambda x: order.index(x[1]))
        ]
