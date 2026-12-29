"""Support access: lets the household decide when their installer can sign in.

The installer gets a Home Assistant login of their own, called the support login here.
This file switches that login itself on and off, so "off" really keeps them out:

  * Off: the login is disabled in Home Assistant. Its password stops working, and anyone
    using it is signed out at once.
  * On: the login works until the chosen time, then switches itself off again.

What it cannot do: the support login is an administrator, so while it is on it could make
another login. Home Assistant also never lets its owner login be disabled. Both are
explained to the homeowner in INSTALL.md.

Nothing here imports Home Assistant, so tests/test_support.py can run without it.
"""

from __future__ import annotations

import asyncio
from collections.abc import Awaitable, Callable
from datetime import datetime, timezone
import time
from typing import Any

HOURS = (1, 24, 168)  # The choices on the wall: an hour, a day or a week


class SupportError(Exception):
    """A request that was refused. The text is shown to the person who asked."""


class Support:
    """Remembers the support login, and until when it may be used."""

    def __init__(
        self,
        auth: Any,
        save: Callable[[], Awaitable[None]],
        clock: Callable[[], float] = time.time,
    ) -> None:
        self.auth = auth  # Home Assistant's list of logins
        self.save = save  # Writes the wall's storage
        self.clock = clock
        self.user_id: str | None = None
        self.until: float | None = None  # None means off
        self.signed_in = False
        self.lock = asyncio.Lock()  # One change at a time

    def load(self, saved: dict[str, Any] | None) -> None:
        """Take over what was saved before the restart."""
        saved = saved or {}
        self.user_id, self.until = saved.get("user"), saved.get("until")

    def saved(self) -> dict[str, Any]:
        """What to write to storage."""
        return {"user": self.user_id, "until": self.until}

    def view(self) -> dict[str, Any]:
        """What the screens need to know. Never includes a password."""
        until = self.until and datetime.fromtimestamp(self.until, timezone.utc).isoformat()
        return {"user": self.user_id, "until": until, "signed_in": self.signed_in}

    async def check(self, starting: bool = False) -> bool:
        """Make Home Assistant's login match the switch. True if a screen has to change.

        Runs every few seconds. It ends the access when the time is up, notices when
        support signs in or out, and closes the login again if something else opened it.
        """
        async with self.lock:
            before = self.view()
            user = await self._user()
            if user is None:  # No support login yet, or it was deleted in Home Assistant
                if self.user_id:
                    self.user_id, self.until = None, None
                    await self.save()
            elif self.until and self.until > self.clock():
                if starting and not user.is_active:
                    await self.auth.async_activate_user(user)
                elif not user.is_active:  # Someone disabled the login in Home Assistant
                    self.until = None
                    await self.save()
            elif self.until or user.is_active or user.refresh_tokens:
                await self._close(user)
            self._look(user)
            return self.view() != before

    async def allow(self, hours: int) -> None:
        """Let support sign in, for this many hours from now."""
        if hours not in HOURS:
            raise SupportError("Choose an hour, a day or a week")
        async with self.lock:
            user = await self._user()
            if user is None:
                raise SupportError("There is no support login yet")
            self.until = self.clock() + hours * 3600
            await self.save()
            if not user.is_active:
                await self.auth.async_activate_user(user)
            self._look(user)

    async def stop(self) -> None:
        """Sign support out and keep them out."""
        async with self.lock:
            user = await self._user()
            if user:
                await self._close(user)
            self._look(user)

    async def suspend(self) -> None:
        """Close the login while Family Wall is not running to watch the time.

        The end time is kept, so access comes back if Family Wall does before then.
        """
        async with self.lock:
            if user := await self._user():
                await self.auth.async_deactivate_user(user)
            self._look(user)

    async def choose(self, user_id: str | None, asked_by: str, wall_user: str | None) -> None:
        """Set which login belongs to support. It starts switched off."""
        async with self.lock:
            old = await self._user()
            new = await self.auth.async_get_user(user_id) if user_id else None
            if old and asked_by == old.id:
                raise SupportError("The support login cannot change its own access")
            if user_id and (new is None or new.system_generated):
                raise SupportError("That login does not exist")
            if new and new.is_owner:
                raise SupportError("Home Assistant does not let the owner login be switched off")
            if new and new.id in (asked_by, wall_user):
                raise SupportError("Choose a login that nobody else uses")
            # A login that is no longer for support stays closed, so nothing is left open
            for user in (old, new):
                if user:
                    await self._close(user)
            self.user_id = new.id if new else None
            await self.save()
            self._look(new)

    async def _user(self) -> Any:
        return await self.auth.async_get_user(self.user_id) if self.user_id else None

    async def _close(self, user: Any) -> None:
        # Saved first: if the power goes out right here, the next start still closes it
        self.until = None
        await self.save()
        # Home Assistant also deletes the login's sessions here, which cuts open connections
        await self.auth.async_deactivate_user(user)

    def _look(self, user: Any) -> None:
        # Nobody can use a login without a session, so this can never miss someone. It stays
        # true if support closes the page without signing out, because they could come back.
        self.signed_in = bool(user and user.is_active and user.refresh_tokens)
