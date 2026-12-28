"""Check the local release for developer paths, draft copy and accidental changes of scope."""

import json
from pathlib import Path

from components import MANIFEST, ROOT


def verify():
    package = json.loads(MANIFEST.read_bytes())
    game = package["game"]
    if (
        game["name"] != "expedition"
        or game["docs"]["readme"]["value"].splitlines()[0] != "# Expedition"
    ):
        raise ValueError("Review the package name or in-game title")
    if package["variants"][0]["id"] != "default" or len(package["certification"]["players"]) != 3:
        raise ValueError("Expected the full accelerated variant and three fixture seats")
    for marker in ("expedition-working", "expedition-local", "working title", "provisional"):
        if marker in MANIFEST.read_text().lower():
            raise ValueError(f"Unfinished package metadata: {marker}")
    paths = [
        MANIFEST,
        ROOT / "build/expedition",
        *(MANIFEST.parent / "viewer").rglob("*"),
        *(ROOT / "policies").glob("*.py"),
        ROOT / "policies/requirements.txt",
        *(ROOT / "notices").glob("*.txt"),
    ]
    markers = [b"/Users/", b"/private/var/folders/", str(Path.home()).encode(), str(ROOT).encode()]
    checked = 0
    for path in paths:
        if path.is_symlink():
            raise ValueError(f"Symlink in distribution: {path.relative_to(ROOT)}")
        if path.is_file():
            data = path.read_bytes()
            if any(marker in data for marker in markers if len(marker) > 1):
                raise ValueError(f"Local path in {path.relative_to(ROOT)}")
            checked += 1
    print(f"Checked package metadata and scanned {checked} files for local paths.")


if __name__ == "__main__":
    verify()
