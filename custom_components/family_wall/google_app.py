"""Tells Google which app is asking when someone signs in to Google Photos.

Google gives every app a client ID and a client secret. Both belong to Family Wall, not to a
home, and Google says a secret shipped inside an installed app is not treated as private.
They open nothing by themselves: each home still signs in and chooses its own albums.

  - Every home uses the two values below. While they are empty, Google Photos is hidden.
  - To test before that, put a file named family_wall_google.json in Home Assistant's config
    folder: {"client_id": "...", "client_secret": "..."}. Only that home then sees it.

The client has to be of the type "TVs and Limited Input devices".
"""

from __future__ import annotations

import json
from pathlib import Path

CLIENT_ID = ""  # Fill in once Google has approved Family Wall
CLIENT_SECRET = ""
TEST_FILE = "family_wall_google.json"


def read_app(config: Path) -> tuple[str, str] | None:
    """The client ID and secret to use, or None if Google Photos is not available yet."""
    try:
        test = json.loads((config / TEST_FILE).read_text(encoding="utf-8"))
        found = test["client_id"], test["client_secret"]
    except (OSError, ValueError, KeyError, TypeError):
        found = CLIENT_ID, CLIENT_SECRET
    return found if all(isinstance(x, str) and x for x in found) else None
