"""Signs in to Google Photos and reads the albums the family chose, for the slideshow.

How it works:
  1. Setup shows a short code. The homeowner opens Google's own page on any phone or computer,
     enters the code and signs in there. The password never comes through Family Wall.
  2. Google adds a "device" for this wall to the family's Google Photos. The homeowner chooses
     its albums there, and can change them at any time.
  3. From then on, photos.py asks this file for the photos in those albums, the same way as it
     does for an iCloud album. New photos follow by themselves.

This uses Google's Ambient API, which is made for photo frames. Google only shares the chosen
albums, and leaves out some pictures by itself, such as screenshots and receipts.
Guide: https://developers.google.com/photos/ambient/guides/get-started

The sign-in key ("refresh token") is kept in Home Assistant's storage. It is never sent to a
screen or a log. Like photos.py, this file does not import Home Assistant.
"""

from __future__ import annotations

import asyncio
from collections import deque
from collections.abc import Awaitable, Callable
import json
import logging
import time
from typing import Any
from urllib.parse import urlsplit
import uuid

import aiohttp

from .photos import GOOGLE_AWAY, SIDE, Photo, PhotoError, Removed

_LOGGER = logging.getLogger(__name__)

CODE_URL = "https://oauth2.googleapis.com/device/code"
TOKEN_URL = "https://oauth2.googleapis.com/token"
REVOKE_URL = "https://oauth2.googleapis.com/revoke"
API = "https://photosambient.googleapis.com/v1"
SCOPE = "https://www.googleapis.com/auth/photosambient.mediaitems"  # Only the albums chosen for this wall
DEVICE_NAME = "Family Wall"  # What the family sees in Google Photos
PAGES = 8  # Google allows 240 list requests a day. Looking every hour, this stays under 200.
PAGE_SIZE = 100  # The most Google gives at once
CHOOSE_FOR = 900  # Seconds to choose albums after signing in

ODD = "Google answered in a way Family Wall does not understand. An update may be needed."
EXPIRED = "Google needs you to sign in again. Open Setup, then Photos. The photos already here stay on the wall."
LEFT = "This wall was removed from Google Photos, so its photos were deleted here. Sign in again to bring them back."
REFUSED = "Google was not given permission, so nothing was connected."
NOT_READY = "Google does not accept Family Wall yet. Nothing was connected."
TOO_SLOW = "The sign-in ran out of time. Start again to get a new code."


def _seconds(value: Any, usual: float) -> float:
    """Google writes a wait as 5 or as "5s". Keeps it within reason, whatever it says."""
    try:
        return min(60.0, max(2.0, float(str(value).removesuffix("s"))))
    except ValueError:
        return usual


class Google:
    """Every question this wall asks Google."""

    def __init__(self, web: Callable[[], aiohttp.ClientSession], app: tuple[str, str]) -> None:
        self._web = web
        self._id, self._secret = app
        self._pass: tuple[str, str, float] | None = None  # (refresh token, short-lived pass, good until)

    async def _ask(self, method: str, url: str, **more: Any) -> tuple[int, dict]:
        """Send one question. Returns the status and the answer."""
        try:
            async with (
                asyncio.timeout(30),
                self._web().request(method, url, allow_redirects=False, **more) as reply,
            ):
                try:
                    answer = await reply.json(content_type=None)
                except ValueError:  # An error page instead of an answer
                    answer = {}
        except (TimeoutError, aiohttp.ClientError):
            raise PhotoError(GOOGLE_AWAY) from None
        if reply.status >= 500 or reply.status == 429:
            raise PhotoError(GOOGLE_AWAY)
        return reply.status, answer if isinstance(answer, dict) else {}

    # ---------- Signing in ----------

    async def code(self, request: str) -> dict:
        """Ask for the short code to show. request is a random ID that ties the sign-in to one wall."""
        state = json.dumps({"requestId": request, "displayName": DEVICE_NAME})
        status, got = await self._ask(
            "POST", CODE_URL, json={"client_id": self._id, "scope": SCOPE, "state": state}
        )
        if status != 200 or not got.get("device_code") or not got.get("user_code"):
            _LOGGER.warning("Google refused to start a sign-in: %s %s", status, got.get("error"))
            raise PhotoError(NOT_READY)
        return got

    async def token(self, device_code: str) -> tuple[str | None, bool]:
        """Has the homeowner signed in? Returns (refresh token or None, should this ask less often)."""
        status, got = await self._ask(
            "POST",
            TOKEN_URL,
            data={
                "client_id": self._id,
                "client_secret": self._secret,
                "device_code": device_code,
                "grant_type": "urn:ietf:params:oauth:grant-type:device_code",
            },
        )
        if status == 200 and got.get("refresh_token"):
            if SCOPE not in str(got.get("scope", "")).split():
                raise PhotoError(REFUSED)
            self._keep(got["refresh_token"], got)
            return got["refresh_token"], False
        error = got.get("error")
        if error in ("authorization_pending", "slow_down"):
            return None, error == "slow_down"
        raise PhotoError({"access_denied": REFUSED, "expired_token": TOO_SLOW}.get(error, NOT_READY))

    def _keep(self, refresh: str, got: dict) -> str:
        """Remember the short-lived pass until a minute before it ends."""
        self._pass = refresh, got["access_token"], time.monotonic() + float(got.get("expires_in") or 0) - 60
        return got["access_token"]

    async def access(self, refresh: str) -> str:
        """A pass that lasts about an hour, made from the sign-in key."""
        if self._pass and self._pass[0] == refresh and time.monotonic() < self._pass[2]:
            return self._pass[1]
        status, got = await self._ask(
            "POST",
            TOKEN_URL,
            data={
                "client_id": self._id,
                "client_secret": self._secret,
                "refresh_token": refresh,
                "grant_type": "refresh_token",
            },
        )
        if status == 200 and got.get("access_token"):
            return self._keep(refresh, got)
        raise PhotoError(EXPIRED if got.get("error") == "invalid_grant" else ODD)

    async def _api(self, method: str, path: str, refresh: str, **more: Any) -> tuple[int, dict]:
        """Ask Google Photos itself."""
        head = {"Authorization": f"Bearer {await self.access(refresh)}"}
        status, got = await self._ask(method, f"{API}/{path}", headers=head, **more)
        if status == 401:
            self._pass = None  # Taken back early, so make a new one next time
            raise PhotoError(EXPIRED)
        if status == 403:  # The app, not the family: not approved, or switched off by Google
            _LOGGER.warning("Google Photos refused Family Wall: %s", (got.get("error") or {}).get("status"))
            raise PhotoError(NOT_READY)
        return status, got

    async def add(self, refresh: str, request: str) -> dict:
        """Add this wall to the family's Google Photos."""
        ask = {"params": {"requestId": request}, "json": {"displayName": DEVICE_NAME}}
        status, got = await self._api("POST", "devices", refresh, **ask)
        if status == 409:  # Added before, but the answer got lost. Replace it.
            await self._api("DELETE", f"devices/{request}", refresh)
            status, got = await self._api("POST", "devices", refresh, **ask)
        if status != 200 or not got.get("id"):
            raise PhotoError(ODD)
        return got

    async def device(self, saved: dict) -> dict:
        """This wall as Google Photos sees it, with the chosen albums."""
        status, got = await self._api("GET", f"devices/{saved['device']}", saved["refresh"])
        if status == 404:
            raise Removed(LEFT)
        if status != 200:
            raise PhotoError(ODD)
        return got

    async def leave(self, saved: dict) -> None:
        """Take this wall out of the family's Google Photos and hand back the sign-in. Best effort."""
        for step in (
            lambda: self._api("DELETE", f"devices/{saved['device']}", saved["refresh"]),
            lambda: self._ask("POST", REVOKE_URL, data={"token": saved["refresh"]}),
        ):
            try:
                async with asyncio.timeout(10):
                    await step()
            except (TimeoutError, PhotoError):
                _LOGGER.debug("Google did not confirm the sign-out")  # The owner can also do it at Google
        self._pass = None

    # ---------- Reading the albums ----------

    async def album(self, saved: dict) -> tuple[str, list[Photo]]:
        """The names of the chosen albums and their photos, newest first."""
        try:
            return await self._album(saved)
        except (KeyError, TypeError, ValueError, AttributeError):
            raise PhotoError(ODD) from None  # Leaves out the details, because they can be private

    async def _album(self, saved: dict) -> tuple[str, list[Photo]]:
        device = await self.device(saved)
        if not device.get("mediaSourcesSet"):
            return "", []  # The family chose no albums, so nothing may show
        chosen = device.get("mediaSources") or []
        names = [s["displayName"] for s in chosen if s.get("displayName")]
        # Albums are read one by one, so the wall has exactly what is in them. Google's own pick,
        # "highlights", cannot be asked for by name. None asks for a mix of everything instead.
        albums: list[str | None] = [s["id"] for s in chosen if s.get("id") and s["id"] != "highlights"]
        if len(albums) < len(chosen) or not albums:
            albums.append(None)

        found: dict[str, dict] = {}
        turns = deque((album, "") for album in albums)  # A page of each in turn, so all get a share
        for _ in range(PAGES):
            if not turns:
                break
            album, page = turns.popleft()
            params = {"deviceId": saved["device"], "pageSize": str(PAGE_SIZE)}
            if album:
                params["mediaSourceId"] = album
            if page:
                params["pageToken"] = page
            status, got = await self._api("GET", "mediaItems", saved["refresh"], params=params)
            if status != 200:
                raise PhotoError(ODD)
            items = {i["id"]: i for i in got.get("mediaItems") or []}
            new = items.keys() - found.keys()
            found.update(items)
            # Google may repeat photos on later pages without ever ending the list
            if got.get("nextPageToken") and (new or not items):
                turns.append((album, got["nextPageToken"]))

        access = await self.access(saved["refresh"])
        photos = []
        for item in sorted(found.values(), key=lambda i: i.get("createTime") or "", reverse=True):
            file = item.get("mediaFile") or {}
            if str(file.get("mimeType", "")).startswith("image/") and file.get("baseUrl"):
                # Google makes the photo small enough before sending it
                photos.append(Photo(f"google:{item['id']}", f"{file['baseUrl']}=w{SIDE}-h{SIDE}", access))
        return ", ".join(names)[:80], photos


class Login:
    """One sign-in, from showing the code until the albums are chosen."""

    def __init__(self, google: Google, finish: Callable[[dict], Awaitable[None]]) -> None:
        self.google, self._finish = google, finish
        self.state = "code"  # code: waiting for the sign-in. albums: waiting for albums. Then done or failed.
        self.url = self.code = self.problem = ""
        self.stopped = False
        self._device_code, self._request = "", str(uuid.uuid4())
        self._every, self._until = 5.0, 0.0

    def view(self) -> dict:
        """What the setup page shows. Only the owner's page asks for this."""
        return {"state": self.state, "url": self.url, "code": self.code, "problem": self.problem}

    async def start(self) -> None:
        """Get the code to show. Raises PhotoError if Google says no."""
        got = await self.google.code(self._request)
        self._device_code, self.code = got["device_code"], got["user_code"]
        self.url = _page(got.get("verification_url") or got.get("verification_uri"))
        self._every = _seconds(got.get("interval"), 5)
        self._until = time.monotonic() + float(got.get("expires_in") or 1800)

    async def run(self) -> None:
        """Wait for the homeowner. Runs in the background after start()."""
        saved: dict | None = None
        try:
            refresh = await self._wait(self._signed_in)
            if not refresh:
                return
            # Keep the key at once, so a problem from here on can still hand the sign-in back
            saved = {"refresh": refresh, "device": self._request}
            device = await self.google.add(refresh, self._request)
            saved["device"] = device["id"]
            self.url, self.code = _page(device.get("settingsUri")), ""
            self.state = "albums"
            self._every = _seconds((device.get("pollingConfig") or {}).get("pollInterval"), 5)
            self._until = time.monotonic() + CHOOSE_FOR

            async def chosen() -> bool:
                return bool((await self.google.device(saved)).get("mediaSourcesSet"))

            if await self._wait(chosen):
                await self._finish(saved)
                saved = None  # Belongs to the slideshow now
                self.state = "done"
        except PhotoError as err:
            self.state, self.problem = "failed", str(err)
        except (KeyError, TypeError, ValueError, AttributeError):
            self.state, self.problem = "failed", ODD
        finally:
            if saved:
                await self.google.leave(saved)

    async def _signed_in(self) -> str | None:
        token, slower = await self.google.token(self._device_code)
        if slower:
            self._every += 5
        return token

    async def _wait(self, ask: Callable[[], Awaitable[Any]]) -> Any:
        """Ask again and again until there is an answer, the time is up or the owner cancels."""
        while not self.stopped:
            if time.monotonic() > self._until:
                raise PhotoError(TOO_SLOW)
            await asyncio.sleep(self._every)
            if self.stopped:
                break
            try:
                if answer := await ask():
                    return answer
            except PhotoError as err:
                if str(err) != GOOGLE_AWAY:  # A short outage does not end the sign-in
                    raise
        return None


def _page(url: Any) -> str:
    """Give a Google page's address back, and refuse any other, because the owner will open it."""
    parts = urlsplit(url if isinstance(url, str) else "")
    host = parts.hostname or ""
    if parts.scheme != "https" or not (host == "google.com" or host.endswith((".google.com", ".goo.gl"))):
        raise PhotoError(ODD)
    return url
