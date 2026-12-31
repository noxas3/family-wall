"""Checks reading and keeping the longer forecast. Run: python3 tests/test_forecast.py"""
import asyncio
from datetime import datetime, timedelta, timezone
from email.utils import format_datetime
import importlib.util
import pathlib

import aiohttp

path = pathlib.Path(__file__).parents[1] / "custom_components/family_wall/forecast.py"
spec = importlib.util.spec_from_file_location("forecast", path)
f = importlib.util.module_from_spec(spec)
spec.loader.exec_module(f)

# MET Norway's names become Home Assistant's
for theirs, ours in {
    "clearsky_day": "sunny", "clearsky_night": "clear-night", "fair_night": "partlycloudy", "partlycloudy_day": "partlycloudy",
    "cloudy": "cloudy", "fog": "fog", "lightrain": "rainy", "heavyrainshowers_day": "pouring", "heavysleet": "snowy-rainy",
    "lightsnowshowers_day": "snowy", "heavyrainshowersandthunder_day": "lightning-rainy", "something new": None, None: None,
}.items():
    assert f.condition(theirs) == ours, theirs


def entry(time, temp, one=None, six=None):
    """One entry the way MET Norway sends it. one and six: (symbol, details) for the next hours."""
    data = {"instant": {"details": {"air_temperature": temp}}}
    for name, part in (("next_1_hours", one), ("next_6_hours", six)):
        if part:
            data[name] = {"summary": {"symbol_code": part[0]}, "details": part[1]}
    return {"time": time, "data": data}


FEED = {"properties": {"timeseries": [
    # An hourly entry also has the next six hours. Only its own hour counts.
    entry("2027-01-01T11:00:00Z", 5, ("rain", {"precipitation_amount": 1}), ("cloudy", {"precipitation_amount": 9, "air_temperature_max": 30})),
    entry("2027-01-01T12:00:00Z", 6, None, ("fog", {"precipitation_amount": 2, "air_temperature_max": 9, "air_temperature_min": 4, "probability_of_precipitation": 40})),
    entry("2027-01-01T18:00:00Z", 7),
]}}
hour, six = f.read_steps(FEED)
assert (hour["hours"], hour["high"], hour["rain"], hour["condition"], hour["chance"]) == (1, 5, 1, "rainy", None)
assert (six["hours"], six["high"], six["low"], six["rain"], six["condition"], six["chance"]) == (6, 9, 4, 2, "fog", 40)


class Reply:
    """A pretend answer."""
    def __init__(self, status=200, feed=FEED, expires=None):
        self.status, self.feed = status, feed
        self.headers = {"Last-Modified": "Fri, 01 Jan 2027 10:00:00 GMT"} | ({"Expires": expires} if expires else {})
    def raise_for_status(self):
        if self.status >= 400: raise aiohttp.ClientError(self.status)
    async def json(self, content_type=None): return self.feed


class Web:
    """A pretend internet that remembers what was asked."""
    def __init__(self): self.asked, self.reply = [], Reply()
    async def get(self, url, params, headers):
        self.asked.append((params, headers))
        return self.reply


async def keeping():
    web = Web()
    o = f.Outlook(lambda: web, "test")
    assert len(await o.get(34.73041, -86.58611)) == 2
    assert web.asked[0][0] == {"lat": "34.73", "lon": "-86.59"}         # never the exact address
    await asyncio.gather(*(o.get(34.73041, -86.58611) for _ in range(5)))
    assert len(web.asked) == 1                                          # many screens, one request
    past = datetime.now(timezone.utc) - timedelta(minutes=1)
    # Unchanged since last time: the forecast stays, and is not downloaded again
    o.wait_until, web.reply = past, Reply(304, None, format_datetime(past + timedelta(hours=3), usegmt=True))
    assert len(await o.get(34.73041, -86.58611)) == 2
    assert web.asked[1][1]["If-Modified-Since"] == "Fri, 01 Jan 2027 10:00:00 GMT"
    assert o.wait_until > past + timedelta(hours=2)                     # waits as long as it was told to
    # Failures and nonsense keep the last forecast, but not for more than a day
    for bad in (Reply(500), Reply(feed={}), Reply(feed=[]), Reply(feed={"properties": {"timeseries": [{}, {}]}})):
        o.wait_until, web.reply = past, bad
        assert len(await o.get(34.73041, -86.58611)) == 2
        assert o.wait_until > past
    o.good = past - timedelta(days=1)
    assert await o.get(34.73041, -86.58611) == []
    # After a move, the old home's forecast is never shown
    o.good = past
    assert await o.get(40, -80) == []

asyncio.run(keeping())
print("long forecast: all good")
