"""Reproduce the external Python starter using only two public Coworld pages."""

import argparse
import json
import re
from pathlib import Path


def code(page, language):
    matches = re.findall(r"^```" + language + r"\n([\s\S]*?\n)```$", page, re.MULTILINE)
    if len(matches) != 1:
        raise ValueError(f"Expected one {language} sample in public page")
    return matches[0]


def extract(manifest, dest):
    pages = {
        p["id"]: p["content"]["value"]
        for p in json.loads(manifest.read_text())["game"]["docs"]["pages"]
    }
    pilot = code(pages["starter"], "python")
    dockerfile = code(pages["participate"], "dockerfile")
    compile(pilot, "minimal.py", "exec")
    dest.mkdir(parents=True)
    (dest / "minimal.py").write_text(pilot)
    (dest / "Dockerfile").write_text(dockerfile)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifest", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    extract(args.manifest, args.output)
