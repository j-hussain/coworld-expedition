"""Preview or apply a private naming pass to display labels only.

python tools/naming.py path/to/Catalogue.xlsx --export build/reviewed.json
python tools/naming.py build/reviewed.json --apply

The spreadsheet is read only. Blank cells leave the current name alone.
Entries prefixed ref. are editorial suggestions with no existing display slot.
"""

import argparse
import json
import re
import tempfile
import unicodedata
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import BadZipFile, ZipFile

NAMES = Path(__file__).resolve().parents[1] / "data" / "names.json"
GROUPS = (
    "classes",
    "classesShort",
    "abilities",
    "gear",
    "affinities",
    "enemies",
    "regions",
    "bossPlaces",
    "sites",
    "stages",
)
FORMAT = "expedition.names/1"
HEADERS = ("Stable ID", "Working name", "Final name")


def fields(names):
    """Only allow the central display slots. Never accept arbitrary JSON paths."""
    yield "title", names, "title"
    for group in GROUPS:
        source = names[group]
        if group == "abilities":
            for i, rack in enumerate(source):
                for j in range(len(rack)):
                    yield f"{group}.{i}.{j}", rack, j
        else:
            keys = source.keys() if isinstance(source, dict) else range(len(source))
            for k in keys:
                yield f"{group}.{k}", source, k


def strings(element):
    return "".join(x.text or "" for x in element.iterfind(".//{*}t"))


def workbook(path):
    """Read text by header and stable ID. Never evaluate workbook formulas or follow links."""
    with ZipFile(path) as book:
        if sum(x.file_size for x in book.infolist()) > 64 * 1024 * 1024:
            raise ValueError("Workbook too large for a naming catalogue")
        shared = []
        if "xl/sharedStrings.xml" in book.namelist():
            shared = [strings(si) for si in ET.fromstring(book.read("xl/sharedStrings.xml"))]
        for sheet in book.namelist():
            if not re.fullmatch(r"xl/worksheets/sheet\d+\.xml", sheet):
                continue
            columns = None
            for row in ET.fromstring(book.read(sheet)).iterfind(".//{*}sheetData/{*}row"):
                cells = {}
                for cell in row.iterfind("{*}c"):
                    col = cell.attrib["r"].rstrip("0123456789")
                    if columns and col not in columns:
                        continue
                    if cell.find("{*}f") is not None:
                        if columns:
                            raise ValueError(f"Use plain text in {sheet}, {cell.attrib['r']}")
                        continue
                    value = cell.findtext("{*}v") or ""
                    kind = cell.get("t")
                    if kind == "s" and value:
                        value = shared[int(value)]
                    if kind == "inlineStr":
                        value = strings(cell)
                    if columns and value and kind not in ("s", "inlineStr", "str"):
                        raise ValueError(f"Use text in {sheet}, {cell.attrib['r']}")
                    cells[col] = value
                if not columns:
                    headings = {v: k for k, v in cells.items()}
                    if all(h in headings for h in HEADERS):
                        columns = [headings[h] for h in HEADERS]
                elif any(cells.values()):
                    yield dict(
                        zip(
                            ("id", "current", "final"),
                            (cells.get(c, "") for c in columns),
                            strict=True,
                        )
                    )


def entries(path):
    if path.suffix.lower() == ".xlsx":
        rows = list(workbook(path))
        if not rows:
            raise ValueError("No catalogue entries found")
        return rows
    doc = json.loads(path.read_text())
    if (
        not isinstance(doc, dict)
        or doc.get("format") != FORMAT
        or not isinstance(doc.get("names"), list)
    ):
        raise ValueError(f"Expected {FORMAT} or an XLSX naming catalogue")
    return doc["names"]


def review(source, rows):
    destinations = {name: (obj, k) for name, obj, k in fields(source)}
    seen = set()
    changes = []
    notes = []
    for row in rows:
        if not isinstance(row, dict) or any(
            not isinstance(row.get(k), str) for k in ("id", "current", "final")
        ):
            raise ValueError("Each row needs text fields id, current and final")
        key = row["id"]
        name = row["final"].strip()
        if not key or key in seen:
            raise ValueError(f"Missing or duplicate identifier {key!r}")
        seen.add(key)
        if name.startswith("=") or any(
            unicodedata.category(c) in {"Cc", "Cs"} or c in "<>" for c in name
        ):
            raise ValueError(f"Use one plain text label for {key}")
        if key.startswith("ref."):
            if name and name != row["current"]:
                notes.append({**row, "final": name})
            continue
        if key not in destinations:
            raise ValueError(f"Unknown display identifier {key}")
        obj, k = destinations[key]
        if not name or name == obj[k]:
            continue
        if row["current"] != obj[k]:
            raise ValueError(
                f"Current name mismatch for {key}. Check the source and your proposed name"
            )
        changes.append({**row, "final": name})
    for change in changes:
        obj, k = destinations[change["id"]]
        obj[k] = change["final"]
    return changes, notes


def main():
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("catalogue", type=Path)
    parser.add_argument(
        "--export", type=Path, help="Write proposed changes and editorial notes to new JSON"
    )
    parser.add_argument(
        "--apply", action="store_true", help="Update data/names.json after validation"
    )
    args = parser.parse_args()
    try:
        original = NAMES.read_text()
        source = json.loads(original)
        changes, notes = review(source, entries(args.catalogue))
        for row in changes:
            print(f"{row['id']}   {row['current']} -> {row['final']}")
        print(f"{len(changes)} display changes, {len(notes)} editorial suggestions (export only)")
        if args.export:
            with args.export.open("x", encoding="utf-8") as stream:
                json.dump(
                    {"format": FORMAT, "names": changes + notes},
                    stream,
                    ensure_ascii=False,
                    indent=2,
                )
                stream.write("\n")
        if changes and args.apply:
            if NAMES.read_text() != original:
                raise ValueError("Source changed during review. Run again")
            # Keep the original one-field-per-line presentation of names.json.
            lines = [
                json.dumps({k: v}, ensure_ascii=False, separators=(",", ":"))[1:-1]
                for k, v in source.items()
            ]
            with tempfile.NamedTemporaryFile(
                "w", encoding="utf-8", dir=NAMES.parent, delete=False
            ) as f:
                f.write("{\n " + ",\n ".join(lines) + "\n}\n")
            path = Path(f.name)
            path.chmod(NAMES.stat().st_mode & 0o777)
            path.replace(NAMES)
            print("Display labels updated. Rebuild the browser client to see them.")
        else:
            print("Display labels unchanged.")
    except (ValueError, OSError, KeyError, IndexError, ET.ParseError, BadZipFile) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
