"""Turns National Weather Service alerts into the few facts the wall needs.

Nothing here talks to the network or to Home Assistant, so it is easy to test.
"""

from __future__ import annotations

from datetime import datetime
from typing import Any

# Warnings that have their own picture, most dangerous first.
# Anything not listed still gets a red alert box, just no special scene.
SCENES = {
    "Tornado Warning": "tornado",
    "Extreme Wind Warning": "hurricane",
    "Hurricane Warning": "hurricane",
    "Severe Thunderstorm Warning": "storm",
}

# Used to pick which alert to show when several are active at once.
SEVERITY = {"Extreme": 0, "Severe": 1, "Moderate": 2, "Minor": 3}


def _time(value: str | None) -> datetime | None:
    """Read a time from the feed. Return None if it is missing or unreadable."""
    try:
        return datetime.fromisoformat(value) if value else None
    except ValueError:
        return None


def parse_alerts(feed: dict[str, Any], now: datetime) -> list[dict[str, Any]]:
    """Return active alerts, most urgent first."""
    found = []
    for feature in feed.get("features") or []:
        info = feature.get("properties") or {}
        # Skip drills, tests and cancellations.
        if info.get("status") != "Actual" or info.get("messageType") == "Cancel":
            continue
        event = info.get("event") or ""
        # "ends" is when the danger ends. "expires" is when the message does.
        until = _time(info.get("ends")) or _time(info.get("expires"))
        if not event or (until and until <= now):
            continue
        # Skip minor notices, such as a routine statement, to avoid false alarm.
        if not event.endswith(("Warning", "Watch", "Emergency")):
            continue
        found.append(
            {
                "id": info.get("id") or f"{event}-{info.get('sent')}",
                "event": event,
                "until": until.isoformat() if until else None,
                "scene": SCENES.get(event),
                "instruction": "Take shelter now" if event == "Tornado Warning" else None,
                "_rank": (
                    list(SCENES).index(event) if event in SCENES else len(SCENES),
                    0 if event.endswith(("Warning", "Emergency")) else 1,
                    SEVERITY.get(info.get("severity"), 4),
                ),
            }
        )
    found.sort(key=lambda alert: alert["_rank"])
    for alert in found:
        del alert["_rank"]
    return found
