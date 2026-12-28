"""Gather the licence files of the local, locked builds for redistribution review.

No dependency notices apply to the original project as a whole. Include
both the runtime and build-time crates of each Cargo target, conservatively.
"""

import argparse
import html
import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BROWSER = ROOT / "public/licenses"
SERVER = ROOT / "notices"
RUST_VERSION = "1.90.0"
LINE = "-" * 76


def run(*args):
    return subprocess.check_output(args, text=True, cwd=ROOT)


def cargo(target):
    raw = run(
        "cargo",
        "metadata",
        "--locked",
        "--offline",
        "--format-version",
        "1",
        "--filter-platform",
        target,
    )
    for package in json.loads(raw)["packages"]:
        if package["source"] is None:
            continue
        source = Path(package["manifest_path"]).parent
        files = [
            file
            for file in sorted(source.iterdir())
            if file.name.upper().startswith(("LICENCE", "LICENSE", "COPYRIGHT", "NOTICE"))
        ]
        if not files or not all(f.is_file() for f in files) or not package["license"]:
            raise RuntimeError("Review licence notices manually for " + package["name"])
        yield (
            package["name"],
            package["version"],
            package["license"],
            f"https://crates.io/crates/{package['name']}/{package['version']}",
            files,
        )


def npm():
    manifest = json.loads((ROOT / "package.json").read_text())
    lock = json.loads((ROOT / "package-lock.json").read_text())
    for name in manifest["dependencies"]:
        package = f"node_modules/{name}"
        source = ROOT / package
        data = json.loads((source / "package.json").read_text())
        if data["version"] != lock["packages"][package]["version"] or data.get("dependencies"):
            raise RuntimeError(f"Check browser dependencies for {name}. Run npm ci.")
        yield (
            name,
            data["version"],
            data["license"],
            f"https://www.npmjs.com/package/{name}",
            [source / "LICENSE"],
        )


def inventory(description, dependencies):
    blocks = {}
    table = [
        description,
        f"Rust standard library notices accompany the client in rust-{RUST_VERSION}.txt.",
        "",
    ]
    for name, version, licence, location, files in sorted(dependencies):
        title = f"{name} {version}"
        table.extend((f"{title}   {licence}", "  " + location))
        for path in files:
            body = path.read_text().strip()
            if not body:
                raise RuntimeError(f"No text in {path.name} for {title}")
            blocks.setdefault(body, []).append(f"{title} / {path.name}")
    for body, references in blocks.items():
        table.extend(("", LINE, *references, LINE, "", body))
    return "\n".join(table) + "\n"


def std_notices():
    folder = Path(run("rustc", "--print", "sysroot").strip()) / "share/doc/rust"
    doc = folder / "COPYRIGHT-library.html"
    if not doc.is_file():
        raise RuntimeError("Install the rust-docs component to refresh the Rust library notices")
    # Keep the toolchain's complete library notices as plain text. No executable
    # HTML or remote links are required for display in a sandboxed viewer.
    source = doc.read_text().split("<body>", 1)[1]
    body = html.unescape(re.sub(r"<[^>]*>", "", source))
    body = re.sub(r"\n(?:[ \t]*\n)+", "\n\n", body.strip())
    licences = [(folder / "licenses" / f"{name}.txt").read_text() for name in ("MIT", "Apache-2.0")]
    return "\n\n".join([f"Rust {RUST_VERSION}", *licences, body]) + "\n"


def output(dest, content, check):
    if check:
        if not dest.exists() or dest.read_text() != content:
            raise RuntimeError(f"{dest.name} is stale. Rebuild the notices with tools/notices.py")
    else:
        dest.parent.mkdir(exist_ok=True)
        dest.write_text(content)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--check", action="store_true")
    cli.add_argument("--server", action="store_true")
    cli.add_argument("--refresh-rust", action="store_true")
    args = cli.parse_args()
    if run("rustc", "--version").split()[1] != RUST_VERSION:
        raise RuntimeError("Refresh standard library notices after a compiler change")
    notices = BROWSER / f"rust-{RUST_VERSION}.txt"
    if args.refresh_rust or not notices.is_file():
        output(notices, std_notices(), args.check)
    client = [*npm(), *cargo("wasm32-unknown-unknown")]
    output(BROWSER / "client.txt", inventory("Browser and replay dependencies", client), args.check)
    if args.server:
        native = list(cargo("x86_64-unknown-linux-musl"))
        output(SERVER / "server.txt", inventory("Server dependencies", native), args.check)
        if not (SERVER / "musl-1.2.3.txt").stat().st_size:
            raise RuntimeError("Missing musl notices")
        print(f"{len(native)} server dependencies")
    print(f"{len(client)} client dependencies")


if __name__ == "__main__":
    main()
