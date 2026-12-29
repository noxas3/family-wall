"""Works out what the plants around the home are doing, from real temperatures.

No calendar dates decide a season here. Instead:
  * Spring: buds and leaves open once enough warmth has added up since the days grew longer.
  * Autumn: leaves turn and drop once the days are short and enough cool has added up.
  * Grass follows the average temperature of the last three weeks.
So a warm February greens up early, and a place that never gets cold never goes bare.
The thresholds are for a typical mix of leafy trees. They are estimates, not a forecast.
"""

from __future__ import annotations

from datetime import date, timedelta
import math

DAY = timedelta(days=1)


def _part(value: float, low: float, high: float) -> float:
    """How far value is from low to high, as 0 to 1."""
    return max(0.0, min(1.0, (value - low) / (high - low)))


def day_length(lat: float, day: date) -> float:
    """Hours of daylight."""
    tilt = math.radians(23.44) * math.sin(2 * math.pi * (day.timetuple().tm_yday - 81) / 365.25)
    x = -math.tan(math.radians(max(-65.0, min(65.0, lat)))) * math.tan(tilt)
    return 24 / math.pi * math.acos(max(-1.0, min(1.0, x)))


def usual_temp(lat: float, day: date) -> float:
    """A rough normal temperature in C, used only for days with no real reading."""
    lat = abs(lat)
    swing = max(2.0, min(17.0, 0.5 * (lat - 16)))
    middle = 28 - 0.0105 * lat * lat
    return middle + swing * math.cos(2 * math.pi * (day.timetuple().tm_yday - 205) / 365.25)


def plants(temps: dict[date, float], lat: float, today: date) -> dict[str, float | bool]:
    """Return what the plants look like today. temps is the daily average in C."""
    # South of the equator, pretend it is half a year later, so one set of rules fits both
    shift = timedelta(days=182) if lat < 0 else timedelta(0)

    def temp(day: date) -> float:
        real = day - shift
        return temps[real] if real in temps else usual_temp(lat, day)

    now, lat = today + shift, abs(lat)

    def cool_since_summer(year: int, end: date) -> float:
        """Coolness below 22 C, counted once days are shorter than 13.2 hours."""
        day, total = date(year, 6, 22), 0.0
        while day <= end:
            # Near the equator days are always short, but it is never cool, so this stays small
            if day_length(lat, day) < 13.2:
                total += max(0.0, 22 - temp(day))
            day += DAY
        return total

    spring = now < date(now.year, 6, 22)
    if spring:
        cool = cool_since_summer(now.year - 1, date(now.year - 1, 12, 31))
        day, warm = date(now.year, 1, 1), 0.0
        while day <= now:
            # Winter warm spells do not count: buds also wait for longer days
            if day_length(lat, day) > 10.6:
                warm += max(0.0, temp(day) - 5)
            day += DAY
    else:
        cool, warm = cool_since_summer(now.year, now), 9999.0

    bare = _part(cool, 270, 470)  # How much dropped in autumn
    turned = _part(cool, 75, 240)  # How much changed color
    grown = _part(warm, 130, 330)  # How far new leaves have opened
    leaf = max(1 - bare, grown) if spring else 1 - bare
    recent = sum(temp(now - DAY * i) for i in range(21)) / 21
    bloom = min(_part(warm, 100, 170), 1 - _part(warm, 210, 330)) * bare if spring else 0.0
    return {
        "leaf": round(leaf, 2),
        "turn": round(turned * (1 - grown) if spring else turned, 2),
        "young": round((1 - _part(warm, 320, 650)) * bare, 2) if spring else 0.0,
        "bloom": round(bloom, 2),
        "grass": round(_part(recent, 7, 14), 2),
        "cold": round(1 - _part(recent, -2, 12), 2),
        "bugs": warm > 550 and (spring or cool < 12) and recent > 17,  # Fireflies
    }
