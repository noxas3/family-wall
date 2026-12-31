"""Turns CHANGELOG.md into the notes for the What's new page. Run: python3 scripts/whats_new.py

Homes only download custom_components/family_wall, so the changelog itself never reaches them.
This writes it to frontend/notes.js. The tests fail if that was forgotten after a change.
"""
import json
from pathlib import Path
import re

ROOT = Path(__file__).parents[1]
NOTES = ROOT / "custom_components/family_wall/frontend/notes.js"


def build() -> str:
    """The whole text of notes.js, newest version first."""
    text = (ROOT / "CHANGELOG.md").read_text(encoding="utf-8")
    versions = []
    # Each version starts with a line like "## 0.13.0 (2026-12-31)"
    for part in re.split(r"^## ", text, flags=re.M)[1:]:
        heading, body = part.split("\n", 1)
        found = re.fullmatch(r"(\d+\.\d+\.\d+(?:b\d+)?) \((\d{4}-\d\d-\d\d)\)", heading.strip())
        if not found:
            raise SystemExit(f'CHANGELOG.md: "## {heading}" should look like "## 1.2.3 (2027-01-31)"')
        # Each change starts with "- " and can go on over several lines
        items = [" ".join(item.split()) for item in re.split(r"^- ", body, flags=re.M)[1:]]
        versions.append({"version": found[1], "date": found[2], "items": items})
    lines = ",\n".join("  " + json.dumps(v, ensure_ascii=False) for v in versions)
    return (
        "/* Made from CHANGELOG.md by scripts/whats_new.py. Change the changelog, not this file. */\n"
        f"export const NOTES = [\n{lines}\n];\n"
    )


if __name__ == "__main__":
    NOTES.write_text(build(), encoding="utf-8")
    print(f"Wrote {NOTES.relative_to(ROOT)}")
