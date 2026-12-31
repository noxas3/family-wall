"""Checks who is told about an update. Run: python3 tests/test_news.py"""
from pathlib import Path
import sys

ROOT = Path(__file__).parents[1]
sys.path[:0] = [str(ROOT / "custom_components/family_wall"), str(ROOT / "scripts")]
from news import News  # noqa: E402
import whats_new  # noqa: E402

# A home that updates from a version without this page: where it came from is not known
news = News("0.14.0")
assert news.load(None, "day 1") is True
assert news.view() == {"since": None, "at": "day 1", "seen": {}}

# Someone taps Got it, and it is still known after a restart. A restart is not an update.
news.read("mom")
again = News("0.14.0")
assert again.load(news.saved(), "day 2") is False
assert again.view() == {"since": None, "at": "day 1", "seen": {"mom": "0.14.0"}}

# The next update remembers the version before it, and what each person has read
later = News("0.15.0")
assert later.load(again.saved(), "day 3") is True
assert later.view() == {"since": "0.14.0", "at": "day 3", "seen": {"mom": "0.14.0"}}

# A new family has nothing to catch up on
later.fresh()
assert later.view() == {"since": "0.15.0", "at": None, "seen": {}}
assert News("0.15.0").load(later.saved(), "day 4") is False

# The page shows the same notes as the changelog
assert whats_new.NOTES.read_text(encoding="utf-8") == whats_new.build(), "Run: python3 scripts/whats_new.py"
print("news: all checks passed")
