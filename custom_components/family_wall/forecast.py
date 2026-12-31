"""Reads a long forecast from MET Norway, to complete what Home Assistant offers.

The wall shows 24 hours and 10 days, but Home Assistant's forecasts often stop sooner: its
standard one has 6 days, and the National Weather Service's has 7. The wall uses those first, and
only fills the hours or days that are missing with this one. See frontend/forecast.js.

MET Norway is free without an account, also for products, and covers the world. It asks to be named
as the source, for no more than four decimals in a location, and not to be asked again before the
time it gives. Terms: https://docs.api.met.no/doc/TermsOfService
"""

from __future__ import annotations

import asyncio
from collections.abc import Callable
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
import logging
from typing import Any

import aiohttp

_LOGGER = logging.getLogger(__name__)

URL = "https://api.met.no/weatherapi/locationforecast/2.0/complete"
SOONEST = timedelta(minutes=30)  # Never ask more often than this, whatever the answer says
AFTER_FAILURE = timedelta(minutes=10)
TOO_OLD = timedelta(hours=24)  # After this long without news, show nothing rather than an old forecast

# MET Norway's names on the left, Home Assistant's on the right. Thunder, sleet and heavy rain are
# part of longer names, such as "heavyrainshowersandthunder", so the first match counts.
NAMES = (
    ("thunder", "lightning-rainy"),
    ("sleet", "snowy-rainy"),
    ("snow", "snowy"),
    ("heavyrain", "pouring"),
    ("rain", "rainy"),
    ("fog", "fog"),
    ("clearsky", "sunny"),
    ("fair", "partlycloudy"),
    ("partlycloudy", "partlycloudy"),
    ("cloudy", "cloudy"),
)


def condition(symbol: str | None) -> str | None:
    """Turn a name such as "rainshowers_day" into Home Assistant's name for it."""
    if not symbol:
        return None
    if symbol == "clearsky_night":
        return "clear-night"
    return next((ours for theirs, ours in NAMES if theirs in symbol), None)


def read_steps(feed: dict[str, Any]) -> list[dict[str, Any]]:
    """The forecast as a list of steps: hourly for about two days, then every six hours.

    Each step has its start, its length in hours, the temperature then (C), the highest and lowest
    during it, the weather, the rain or melted snow (mm) and, where known, the chance of it (%).
    """
    entries = feed["properties"]["timeseries"]
    steps = []
    # The last entry only marks where the one before it ends
    for entry, following in zip(entries, entries[1:]):
        start = datetime.fromisoformat(entry["time"])
        hours = (datetime.fromisoformat(following["time"]) - start).total_seconds() / 3600
        data = entry["data"]
        # Pick the summary as long as the step itself, so no rain is counted twice
        part = data.get("next_1_hours" if hours <= 1 else "next_6_hours") or {}
        more, temp = part.get("details") or {}, data["instant"]["details"].get("air_temperature")
        if temp is None:
            continue
        steps.append(
            {
                "start": start.isoformat(),
                "hours": hours,
                "temp": temp,
                "high": max(temp, more.get("air_temperature_max", temp)),
                "low": min(temp, more.get("air_temperature_min", temp)),
                "condition": condition((part.get("summary") or {}).get("symbol_code")),
                "rain": more.get("precipitation_amount"),
                "chance": more.get("probability_of_precipitation"),
            }
        )
    return steps


class Outlook:
    """Keeps the latest long forecast, so many screens and reloads lead to only one request."""

    def __init__(self, get_web: Callable[[], aiohttp.ClientSession], agent: str) -> None:
        self.get_web, self.agent = get_web, agent
        self.steps: list[dict[str, Any]] = []
        self.place: tuple[str, str] | None = None
        self.good: datetime | None = None  # When the last good answer came
        self.wait_until: datetime | None = None
        self.changed: str | None = None  # Sent back, so an unchanged forecast is not downloaded again
        self.lock = asyncio.Lock()

    async def get(self, lat: float, lon: float) -> list[dict[str, Any]]:
        """The forecast steps for this place, or an empty list when there is no recent forecast."""
        place = (f"{lat:.2f}", f"{lon:.2f}")  # About half a mile, so not the exact address
        async with self.lock:
            now = datetime.now(timezone.utc)
            if place != self.place:  # The home moved, so nothing from before counts
                self.place, self.steps = place, []
                self.good = self.wait_until = self.changed = None
            if self.wait_until is None or now >= self.wait_until:
                await self._ask(now)
            if self.good is None or now - self.good > TOO_OLD:
                return []
            return self.steps

    async def _ask(self, now: datetime) -> None:
        """Ask MET Norway. After a failure the last forecast stays."""
        self.wait_until = now + AFTER_FAILURE
        headers = {"User-Agent": self.agent}
        if self.changed:
            headers["If-Modified-Since"] = self.changed
        try:
            async with asyncio.timeout(20):
                reply = await self.get_web().get(
                    URL, params={"lat": self.place[0], "lon": self.place[1]}, headers=headers
                )
                if reply.status != 304:  # 304 means it is the same as last time
                    reply.raise_for_status()
                    self.steps = read_steps(await reply.json(content_type=None))
                    self.changed = reply.headers.get("Last-Modified")
            self.good, self.wait_until = now, now + SOONEST
            if expires := reply.headers.get("Expires"):
                self.wait_until = max(self.wait_until, parsedate_to_datetime(expires))
        except (TimeoutError, aiohttp.ClientError, ValueError, TypeError, KeyError, AttributeError) as err:
            _LOGGER.debug("The long forecast is not available: %s", err)
