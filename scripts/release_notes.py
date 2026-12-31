"""Prints the notes for one version from CHANGELOG.md. Run: python3 scripts/release_notes.py 0.5.0"""
from pathlib import Path
import re
import sys


def notes(version: str) -> str:
    """The text under "## <version> (<date>)", up to the next version."""
    text = (Path(__file__).parents[1] / "CHANGELOG.md").read_text(encoding="utf-8")
    found = re.search(rf"^## {re.escape(version)}(?: \([\d-]+\))?\n(.*?)(?=^## |\Z)", text, re.M | re.S)
    if not found or not found[1].strip():
        raise SystemExit(f"CHANGELOG.md has no notes for version {version}")
    return found[1].strip()


if __name__ == "__main__":
    print(notes(sys.argv[1]))
