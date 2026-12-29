"""Checks that a version is ready to publish. Run: python3 tests/test_release.py"""
import json
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).parents[1]
CODE = ROOT / "custom_components/family_wall"
manifest = json.loads((CODE / "manifest.json").read_text())
version = manifest["version"]

# A normal version is 1.2.3. An early version is 1.2.3b1.
assert re.fullmatch(r"\d+\.\d+\.\d+(b\d+)?", version), version
# Screens compare the two to notice an update, so they must match
assert f'\nVERSION = "{version}"' in (CODE / "__init__.py").read_text(), "__init__.py has another version"
# The Marketplace refuses a repository without this file
assert json.loads((ROOT / "hacs.json").read_text())["name"] == manifest["name"]
# The icon has to be a real PNG
assert (CODE / "brand/icon.png").read_bytes().startswith(b"\x89PNG")
# Owners see these notes before they update
subprocess.run([sys.executable, ROOT / "scripts/release_notes.py", version], check=True)
print("release: all checks passed")
