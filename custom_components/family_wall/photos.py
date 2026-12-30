"""Brings the family's photos into the home, for the slideshow.

They come from an iCloud shared album, or from Google Photos albums. This file reads iCloud
albums and stores the photos of both. google_photos.py does the talking to Google.

How an iCloud album works:
  1. The owner makes a shared album that "Anyone with the Link" can open, and enters its link
     in setup. No Apple Account or password is involved.
  2. Once an hour, or once a day if the homeowner prefers, this file reads the list of photos
     behind that link, the way a web browser would. New photos are downloaded, and photos taken out of the album are deleted here.
  3. Each photo is made small enough for the wall before it is stored, so even a small
     computer such as a Raspberry Pi 3 can show it.

Good to know:
  - Apple does not document this way of reading an album, so a change by Apple can stop it.
    The wall then keeps the photos it has and says so in its settings.
  - There are two kinds of link. Albums made on iOS 27 or later start with photos.icloud.com.
    Older ones start with www.icloud.com/sharedalbum. Both are read here, in different ways.
  - Anyone who has the link can see the album, so the link is never sent to a screen or a log.
  - Photos only ever come from Apple's and Google's own addresses. See _apple() and _photo_host().

This file does not import Home Assistant, so tests/test_photos.py can run it by itself.
"""

from __future__ import annotations

import asyncio
from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field
import hashlib
import io
import logging
from pathlib import Path
import re
import shutil
import time
from typing import Any
from urllib.parse import quote, urlsplit

import aiohttp

_LOGGER = logging.getLogger(__name__)

MAX_PHOTOS = 300  # The newest ones. About 75 MB on disk.
MAX_LIST = 5_000  # Never read further than this into a huge album
MAX_BYTES = 40_000_000  # Largest single download
SIDE = 1600  # The wall is drawn 1600 wide, so more detail would only cost memory
HOUR, DAY = 3600, 86400  # Seconds between looks at the album. The homeowner picks one.
RETRY_AFTER = 600  # Sooner than that when something went wrong or a photo is missing
RETRIES = 3  # Then wait for the next regular look, so one broken photo cannot cause endless ones

NEW_LINK = re.compile(r"https://photos\.icloud\.com/shared/album/([\w-]{10,64})")
OLD_LINK = re.compile(r"https://(?:www\.)?icloud\.com/sharedalbum/(?:[a-z-]+/)?#([\w-]{10,64})")
CLOUDKIT = "/database/1/com.apple.photos.cloud/production"
RECORDS = "CPLAssetAndMasterByAssetDateWithoutHiddenOrDeleted"  # Apple's name for this list
# The sizes Apple keeps of each photo. An edited photo has them on the asset, others on the master.
SIZES = ("JPEGMed", "JPEGLarge", "JPEGFull", "Original")
PHOTO_ID = re.compile(r"[0-9a-f]{24}")


class PhotoError(Exception):
    """The album could not be read. The text is written for the homeowner."""


class Removed(PhotoError):
    """The family took this wall out of their photo account, so its copies must go too."""


GONE = "Apple has no public album at that link. Check that it is set to Anyone with the Link."
ODD = "Apple answered in a way Family Wall does not understand. An update may be needed."
TRYING = "Apple could not be reached. The wall will try again by itself."
AWAY = "Apple could not be reached. Try again in a few minutes."
GOOGLE_AWAY = "Google could not be reached. Try again in a few minutes."
# What to say instead when nobody asked and the wall retries by itself
BY_ITSELF = {AWAY: TRYING, GOOGLE_AWAY: "Google could not be reached. The wall will try again by itself."}


@dataclass(frozen=True)
class Photo:
    """One photo in the album. key changes when the picture does."""

    key: str
    url: str
    access: str = field(default="", repr=False)  # Google's short-lived pass. Empty for Apple.

    @property
    def id(self) -> str:
        """A safe file name that says nothing about the photo."""
        return hashlib.sha256(self.key.encode()).hexdigest()[:24]


def read_link(text: str) -> tuple[str, str]:
    """Split an album link into its kind ("new" or "old") and its secret part."""
    for kind, shape in (("new", NEW_LINK), ("old", OLD_LINK)):
        if found := shape.match(text.strip()):
            return kind, found[1]
    raise PhotoError("That is not a shared album link. It starts with https://photos.icloud.com/shared/album/")


def _apple(url: str) -> str:
    """Give the address back if it belongs to Apple's iCloud, and refuse it if not."""
    parts = urlsplit(url)
    host = parts.hostname or ""
    if parts.scheme != "https" or not host.endswith((".icloud.com", ".icloud-content.com")):
        raise PhotoError(ODD)
    return url


def _photo_host(photo: Photo) -> str:
    """The photo's address, if it is on a server that belongs to where the photo came from."""
    if not photo.access:
        return _apple(photo.url)
    parts = urlsplit(photo.url)
    if parts.scheme != "https" or not (parts.hostname or "").endswith(".googleusercontent.com"):
        raise PhotoError("Google sent an address that is not its own.")
    return photo.url


def _best(sizes: list[tuple[int, str, str]]) -> tuple[str, str] | None:
    """Pick from (longest side, key, url): the smallest that fills the wall, or else the largest."""
    if not sizes:
        return None
    enough = [s for s in sizes if s[0] >= SIDE]
    return (min(enough) if enough else max(sizes))[1:]


class Reader:
    """Reads the list of photos behind a link."""

    def __init__(self, web: aiohttp.ClientSession) -> None:
        self.web = web

    async def _post(self, url: str, body: dict, params: dict | None = None):
        """Send a question to Apple. Returns the status, the headers and the answer."""
        async with (
            asyncio.timeout(30),
            self.web.post(_apple(url), json=body, params=params, allow_redirects=False) as reply,
        ):
            try:
                return reply.status, reply.headers, await reply.json(content_type=None)
            except ValueError:  # An error page instead of an answer
                return reply.status, reply.headers, {}

    async def album(self, link: str) -> tuple[str, list[Photo]]:
        """The album's name and its photos, newest first."""
        kind, token = read_link(link)
        try:
            return await (self._new(token) if kind == "new" else self._old(token))
        except (KeyError, TypeError, ValueError, AttributeError, IndexError):
            # Leaves out the details, because they can hold the link's secret part
            raise PhotoError(ODD) from None
        except (TimeoutError, aiohttp.ClientError):
            raise PhotoError(AWAY) from None

    # ---------- Albums made on iOS 27 or later ----------

    async def _new(self, token: str) -> tuple[str, list[Photo]]:
        # First trade the link for the album's place at Apple and a pass that lasts about 20 minutes
        status, _, got = await self._post(
            f"https://ckdatabasews.icloud.com{CLOUDKIT}/public/records/resolve",
            {"shortGUIDs": [{"value": token}]},
        )
        if status >= 500 or status == 429:
            raise PhotoError(AWAY)
        found = (got.get("results") or [{}])[0]
        access = found.get("anonymousPublicAccess")
        if not access:  # Not found, or only for invited people
            raise PhotoError(GONE)
        base = access["databasePartition"].rstrip("/").removesuffix(":443")
        if "://" not in base:
            base = f"https://{base}"
        title = _text((found.get("share") or {}).get("fields") or {}, "cloudkit.title")

        # Then read the list, a page at a time
        masters: dict[str, dict] = {}
        assets: list[dict] = []
        ask: dict[str, Any] = {
            "query": {
                "recordType": RECORDS,
                "filterBy": [
                    {"fieldName": "startRank", "comparator": "EQUALS", "fieldValue": {"type": "INT64", "value": 0}},
                    {"fieldName": "direction", "comparator": "EQUALS", "fieldValue": {"type": "STRING", "value": "DESCENDING"}},
                ],
            },
            "zoneID": found["zoneID"],
            "resultsLimit": 200,
        }
        while len(assets) < MAX_LIST:
            status, _, page = await self._post(
                f"{base}{CLOUDKIT}/shared/records/query", ask, {"publicAccessAuthToken": access["token"]}
            )
            if status != 200:
                raise PhotoError(AWAY if status >= 500 or status == 429 else ODD)
            for record in page["records"]:
                if record.get("recordType") == "CPLMaster":
                    masters[record["recordName"]] = record["fields"]
                elif record.get("recordType") == "CPLAsset":
                    assets.append(record["fields"])
            if not page.get("continuationMarker") or not page["records"]:
                break
            ask["continuationMarker"] = page["continuationMarker"]

        assets.sort(key=lambda f: (f.get("assetDate") or {}).get("value") or 0, reverse=True)
        photos = []
        for fields in assets:
            master = masters.get(((fields.get("masterRef") or {}).get("value") or {}).get("recordName"), {})
            if (best := _best(_sizes(fields)) or _best(_sizes(master))) and not _is_video(master):
                photos.append(Photo(*best))
        return title, photos

    # ---------- Albums made before iOS 27 ----------

    async def _old(self, token: str) -> tuple[str, list[Photo]]:
        # The secret part of the link also says which of Apple's servers has the album
        digits = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"
        part = token[1] if token[0] == "A" else token[1:3]
        number = 0
        for letter in part:
            number = number * 62 + digits.index(letter)
        host = f"p{number:02d}-sharedstreams.icloud.com"
        for _ in range(3):  # Apple may point to another server
            base = f"https://{host}/{token}/sharedstreams"
            status, headers, stream = await self._post(f"{base}/webstream", {"streamCtag": None})
            moved = headers.get("X-Apple-MMe-Host") or stream.get("X-Apple-MMe-Host")
            if not moved or moved == host:
                break
            host = moved
        if status in (400, 403, 404, 410):
            raise PhotoError(GONE)
        if status != 200:
            raise PhotoError(AWAY)

        # Choose a size of each photo, then ask where those files are
        chosen: list[tuple[str, str]] = []  # (photo, checksum of the size to use)
        for item in sorted(stream["photos"], key=lambda x: x.get("dateCreated") or "", reverse=True):
            if item.get("mediaAssetType") == "video":
                continue
            sizes = [
                (max(int(d.get("width") or 0), int(d.get("height") or 0)), d["checksum"], "")
                for d in (item.get("derivatives") or {}).values()
            ]
            if best := _best(sizes):
                chosen.append((item["photoGuid"], best[0]))
        chosen = chosen[:MAX_PHOTOS]
        photos = []
        for i in range(0, len(chosen), 25):  # Apple refuses very long questions
            some = chosen[i : i + 25]
            status, _, got = await self._post(f"{base}/webasseturls", {"photoGuids": [g for g, _ in some]})
            if status != 200:
                raise PhotoError(AWAY)
            for _, checksum in some:
                if place := got["items"].get(checksum):
                    photos.append(Photo(checksum, f"https://{place['url_location']}{place['url_path']}"))
        return stream.get("streamName") or "", photos


def _text(fields: dict, name: str) -> str:
    """A text field, or nothing if it is missing or in some other form."""
    value = (fields.get(name) or {}).get("value")
    return value if isinstance(value, str) else ""


def _is_video(master: dict) -> bool:
    """Videos have a still picture too, but do not belong in a photo slideshow."""
    kind = _text(master, "itemType")
    return "movie" in kind or "mpeg-4" in kind or "video" in kind


def _sizes(fields: dict) -> list[tuple[int, str, str]]:
    """The JPEG sizes of one photo as (longest side, key, address)."""
    out = []
    for size in SIZES:
        file = (fields.get(f"res{size}Res") or {}).get("value") or {}
        # A photo can also be kept in Apple's HEIC form, which not every computer can open
        if file.get("downloadURL") and _text(fields, f"res{size}FileType") in ("public.jpeg", "public.jpg"):
            side = max((fields.get(f"res{size}{way}") or {}).get("value") or 0 for way in ("Width", "Height"))
            out.append((side, file["fileChecksum"], file["downloadURL"].replace("${f}", quote("photo.jpg"))))
    return out


def shrink(data: bytes, path: Path) -> None:
    """Turn the picture upright, make it fit the wall and store it. Drops its location and other details."""
    from PIL import Image, ImageOps  # noqa: PLC0415  Slow to load, so only when needed

    with Image.open(io.BytesIO(data), formats=["JPEG", "PNG", "WEBP"]) as image:
        image.draft("RGB", (SIDE, SIDE))  # Lets a very large JPEG be read in less memory
        small = ImageOps.exif_transpose(image).convert("RGB")
        small.thumbnail((SIDE, SIDE))
        small.info.clear()
        part = path.with_suffix(".part")  # So a power cut never leaves half a photo behind
        small.save(part, "JPEG", quality=82, optimize=True)
        part.replace(path)


class Photos:
    """The slideshow's album: its link, and the copies stored in this home."""

    def __init__(
        self,
        folder: Path,
        web: Callable[[], aiohttp.ClientSession],
        run: Callable[..., Awaitable[Any]],
        save: Callable[[], Awaitable[None]],
        tell: Callable[[], None],
        daily: Callable[[], bool] = lambda: False,
    ) -> None:
        self.folder = folder
        self._web, self._run, self._save, self._tell = web, run, save, tell  # run: does slow work off the main loop
        self._daily = daily  # Did the homeowner choose to look only once a day?
        self.link: str | None = None  # The iCloud album, or
        self.google: dict | None = None  # the Google sign-in: {"refresh": its key, "device": this wall}
        self.reader: Any = None  # Talks to Google. None: Google Photos is not available here.
        self.title = ""
        self.ids: list[str] = []  # Photos ready to show, newest first
        self.problem = ""
        self.looked: float | None = None  # When the album was last read. None: look as soon as possible.
        self.failed = 0  # How many looks in a row went wrong
        self.busy = asyncio.Lock()

    @property
    def source(self) -> str | None:
        """Tells apart where the photos come from. None: nothing is connected."""
        return self.link or (self.google["device"] if self.google else None)

    def load(self, saved: dict | None) -> None:
        """Take over what was stored before the restart."""
        saved = saved or {}
        self.link, self.title = saved.get("link"), saved.get("title") or ""
        google = saved.get("google") or {}
        self.google = google if google.get("refresh") and google.get("device") else None
        self.ids = [i for i in saved.get("ids") or [] if PHOTO_ID.fullmatch(i)]

    def saved(self) -> dict:
        return {"link": self.link, "google": self.google, "title": self.title, "ids": self.ids}

    def view(self) -> dict | None:
        """What screens may know. Never the link or the sign-in key, because they open the albums."""
        if not self.source:
            return None
        return {
            "from": "google" if self.google else "icloud",
            "title": self.title,
            "ids": self.ids,
            "problem": self.problem,
            "busy": self.busy.locked(),
            "daily": self._daily(),
        }

    def path(self, photo_id: str) -> Path | None:
        """The file of a photo that is in the album now."""
        return self.folder / f"{photo_id}.jpg" if photo_id in self.ids else None

    async def connect(self, link: str) -> int:
        """Start using this album. Returns how many photos it has, or raises PhotoError."""
        title, photos = await Reader(self._web()).album(link)
        if link.strip() != self.link:
            self.ids = []  # Another album, so none of the old photos may show again
        old, self.google = self.google, None
        self.link, self.title, self.problem = link.strip(), title, ""
        self.look_soon()
        await self._save()
        self._tell()
        await self._sign_out(old)
        return len(photos)

    async def use_google(self, google: dict) -> None:
        """Start using the Google Photos albums of someone who just signed in."""
        old, self.google = self.google, google
        self.link, self.title, self.ids, self.problem = None, "", [], ""
        self.look_soon()
        await self._save()
        self._tell()
        await self._sign_out(old)

    async def _sign_out(self, google: dict | None) -> None:
        """Take this wall out of a Google account that it no longer uses."""
        if google and self.reader:
            await self.reader.leave(google)

    async def _read(self) -> tuple[str, list[Photo]]:
        """The name and photos of whatever is connected."""
        if self.link:
            return await Reader(self._web()).album(self.link)
        if not self.reader:
            raise PhotoError("Google Photos is not available in this version of Family Wall.")
        return await self.reader.album(self.google)

    def look_soon(self) -> None:
        """Read the album at the next check, without waiting for the hour or day to pass."""
        self.looked, self.failed = None, 0

    def _wait(self) -> int:
        """Seconds between the last look and the next. Worked out each time, so a new choice counts at once."""
        if 0 < self.failed <= RETRIES:
            return RETRY_AFTER
        return DAY if self._daily() else HOUR

    async def forget(self) -> None:
        """Stop using the album and delete every copy."""
        old, self.google = self.google, None
        self.link, self.title, self.ids, self.problem = None, "", [], ""
        await self._save()
        async with self.busy:  # A download that was running has stopped by now
            await self._run(shutil.rmtree, self.folder, True)
        self._tell()
        await self._sign_out(old)

    async def check(self, now: float | None = None) -> None:
        """Fetch what is new, if it is time to look."""
        now = time.monotonic() if now is None else now
        if not self.source or self.busy.locked():
            return
        if self.looked is not None and now - self.looked < self._wait():
            return
        async with self.busy:
            source = None
            while self.source and self.source != source:  # Goes around again if another album was chosen meanwhile
                source = self.source
                try:
                    missing = await self._sync(source)
                    problem = ""
                except PhotoError as err:
                    missing, problem = 1, BY_ITSELF.get(str(err), str(err))
                    if isinstance(err, Removed) and self.source == source:
                        self.ids = []
                        await self._run(shutil.rmtree, self.folder, True)
                if self.source == source:
                    self.problem = problem
                    self.looked = now
                    self.failed = self.failed + 1 if missing else 0
                    await self._save()
        self._tell()

    async def _sync(self, source: str) -> int:
        """Make the stored copies match the album. Returns how many could not be fetched."""
        title, photos = await self._read()
        photos = list({p.id: p for p in photos}.values())[:MAX_PHOTOS]
        await self._run(lambda: self.folder.mkdir(parents=True, exist_ok=True))
        have = await self._run(lambda: {f.stem for f in self.folder.glob("*.jpg")})
        if self.source != source:
            return 0
        self.title = title
        ready = [p.id for p in photos if p.id in have]
        self.ids = list(ready)
        self._tell()
        missing = 0
        for photo in photos:
            if photo.id in have:
                continue
            fetched = await self._fetch(photo)
            if self.source != source:  # Disconnected while this one was downloading
                return 0
            if not fetched:
                missing += 1
                continue
            have.add(photo.id)
            self.ids = [p.id for p in photos if p.id in have]
            if len(self.ids) in (1, 5) or len(self.ids) % 25 == 0:
                self._tell()  # The slideshow can start before all of them are here
        # Delete photos that were taken out of the album, and any half-written file
        keep = set(self.ids)

        def tidy() -> None:
            for file in self.folder.iterdir():
                if file.suffix != ".jpg" or file.stem not in keep:
                    file.unlink(missing_ok=True)

        await self._run(tidy)
        return missing

    async def _fetch(self, photo: Photo) -> bool:
        """Download one photo and store a wall-sized copy."""
        head = {"Authorization": f"Bearer {photo.access}"} if photo.access else {}
        try:
            async with (
                asyncio.timeout(90),
                self._web().get(_photo_host(photo), headers=head, allow_redirects=False) as reply,
            ):
                if reply.status != 200 or (reply.content_length or 0) > MAX_BYTES:
                    return False
                data = bytearray()
                async for piece in reply.content.iter_chunked(65536):
                    data += piece
                    if len(data) > MAX_BYTES:
                        return False
            await self._run(shrink, bytes(data), self.folder / f"{photo.id}.jpg")
        except (TimeoutError, aiohttp.ClientError, PhotoError, OSError, ValueError, SyntaxError) as err:
            _LOGGER.debug("A photo could not be fetched: %s", type(err).__name__)  # Not the address, it is private
            return False
        except Exception as err:  # noqa: BLE001  Pillow has its own error for absurdly large pictures
            _LOGGER.debug("A photo could not be read: %s", type(err).__name__)
            return False
        return True
