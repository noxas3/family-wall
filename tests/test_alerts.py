"""Checks for the weather alert rules. Run: python3 tests/test_alerts.py"""
import importlib.util
from datetime import datetime, timezone
from pathlib import Path

path = Path(__file__).parent.parent / "custom_components/family_wall/alerts.py"
spec = importlib.util.spec_from_file_location("alerts", path)
alerts = importlib.util.module_from_spec(spec)
spec.loader.exec_module(alerts)

NOW = datetime(2026, 12, 27, 18, 0, tzinfo=timezone.utc)


def item(event, **extra):
    base = {"id": event, "event": event, "status": "Actual", "messageType": "Alert",
            "severity": "Extreme", "expires": "2026-12-27T19:00:00+00:00"}
    return {"properties": {**base, **extra}}


def events(*items):
    return [a["event"] for a in alerts.parse_alerts({"features": list(items)}, NOW)]


# The most dangerous warning comes first, and a watch ranks below any warning
assert events(item("Tornado Watch"), item("Severe Thunderstorm Warning"), item("Tornado Warning")) == [
    "Tornado Warning", "Severe Thunderstorm Warning", "Tornado Watch"]
# Tests, cancellations, ended alerts and routine statements are ignored
assert events(item("Tornado Warning", status="Test")) == []
assert events(item("Tornado Warning", messageType="Cancel")) == []
assert events(item("Tornado Warning", expires="2026-12-27T17:59:00+00:00")) == []
assert events(item("Special Weather Statement")) == []
# "ends" wins over "expires", because messages can expire before the danger does
assert events(item("Flood Warning", expires="2026-12-27T17:00:00+00:00", ends="2026-12-28T17:00:00+00:00")) == ["Flood Warning"]
# Broken or empty feeds never crash the wall
assert alerts.parse_alerts({}, NOW) == [] and alerts.parse_alerts({"features": None}, NOW) == []
assert events(item("Tornado Warning", expires="nonsense")) == ["Tornado Warning"]
assert alerts.parse_alerts({"features": [item("Tornado Warning")]}, NOW)[0]["scene"] == "tornado"
print("alert rules: all checks passed")
