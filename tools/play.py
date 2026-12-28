"""Private, loopback-only launcher using the packaged client and native game.

This helper has no role in hosted play, where the runner supplies three seats.
A local recording always opens in a matching copy of the browser client.
"""

import argparse
import functools
import json
import re
import secrets
import subprocess
import threading
import time
import webbrowser
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

import local_library as library
import pairs
import review
from episode import ROOT, episode

WEB = ROOT / "build" / "client"
RUNS = ROOT / "runs" / "play"
SAMPLES = ROOT / "evidence" / "replays"
GALLERY = ROOT / "evidence" / "gallery.html"


def gallery_file(path):
    if path == "/gallery/":
        file, mime = GALLERY, "text/html; charset=utf-8"
    elif re.fullmatch(r"/gallery/screenshots/[a-z0-9-]{1,48}\.jpg", path):
        file, mime = GALLERY.parent / "screenshots" / Path(path).name, "image/jpeg"
    else:
        return None
    if file.is_file() and file.resolve() == file:
        return file, mime
    return None


def checked(data):
    if not isinstance(data, dict):
        raise ValueError("Expected launch options")
    profile, boss, seed, humans, style, classes = (
        data.get(k) for k in ("profile", "boss", "seed", "humans", "style", "classes")
    )
    if (
        profile not in ("local", "compact")
        or style not in ("crew", "solo", "reactive")
        or type(boss) is not int
        or not 0 <= boss < 6
        or type(humans) is not int
        or not 0 <= humans <= 3
        or seed is not None
        and (type(seed) is not int or not 0 <= seed < 2**32)
        or not isinstance(classes, list)
        or len(classes) != 3
        or any(type(c) is not int or not 0 <= c < 6 for c in classes)
    ):
        raise ValueError("Invalid launch options")
    return profile, boss, seed, humans, style, classes


def stop(procs):
    for p in procs:
        if p.poll() is None:
            p.terminate()
    for p in procs:
        try:
            p.wait(timeout=4)
        except subprocess.TimeoutExpired:
            p.kill()
            p.wait()


class Launcher(ThreadingHTTPServer):
    def __init__(self, port, study=None):
        self.study = pairs.Recordings(study, WEB)
        self.lock = threading.Lock()
        self.games = {}
        self.examples, self.recordings = library.examples(SAMPLES, WEB)
        self.recordings.update(review.recordings(WEB))
        super().__init__(("127.0.0.1", port), functools.partial(Serve, directory=str(WEB)))
        self.host = "127.0.0.1:" + str(self.server_port)
        self.url = "http://" + self.host

    def launch(self, data):
        profile, boss, seed, humans, style, classes = checked(data)
        key = time.strftime("%Y%m%d-%H%M%S-") + secrets.token_hex(4)
        out = RUNS / key
        with self.lock:
            if len(self.games) >= 4:
                raise RuntimeError("Four expeditions already running")
            stamp = library.pin(WEB, RUNS)
            out.mkdir(mode=0o700)
            (out / "viewer.id").write_text(stamp)
            game, pilots, port, cfg = episode(
                out,
                profile=profile,
                boss=boss,
                seed=seed,
                classes=classes,
                styles=style,
                human="012"[:humans],
                wait=False,
                show_links=False,
            )
            self.games[key] = [game] + pilots
        base = f"http://127.0.0.1:{port}/client/"
        urls = [f"{base}player?slot={i}&token={cfg['tokens'][i]}" for i in range(humans)]
        for i, url in enumerate(urls[1:], start=2):
            print(f"Private pilot {i:02d} link   {url}", flush=True)
        print(f"Live spectator   {base}global", flush=True)

        def finish():
            try:
                game.wait(timeout=3000)
                for p in pilots:
                    p.wait(timeout=5)
                if (out / "replay").is_file():
                    print(f"Replay   {self.url}{library.watch(key)}", flush=True)
                else:
                    print("No replay recorded, see", out / "game.log", flush=True)
            finally:
                with self.lock:
                    procs = self.games.pop(key, [])
                stop(procs)

        threading.Thread(target=finish, daemon=True).start()
        return {"url": urls[0] if urls else base + "global", "key": key}

    def server_close(self):
        with self.lock:
            procs = [p for game in self.games.values() for p in game]
            self.games.clear()
        stop(procs)
        super().server_close()


class Serve(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def end_headers(self):
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        super().end_headers()

    def respond(self, data, mime, code=HTTPStatus.OK):
        self.send_response(code)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def do_HEAD(self):
        if self.headers.get("Host") != self.server.host:
            self.send_error(HTTPStatus.BAD_REQUEST)
            return
        path = urlsplit(self.path).path
        if path.startswith("/review/"):
            review.serve(self, path)
            return
        if not Path(self.translate_path(path)).is_file():
            self.send_error(HTTPStatus.NOT_FOUND)
            return
        super().do_HEAD()

    def do_GET(self):
        if self.headers.get("Host") != self.server.host:
            self.send_error(HTTPStatus.BAD_REQUEST)
            return
        path = urlsplit(self.path).path
        if path in ("/", "/index.html"):
            attrs = b' data-launch="local"'
            if "sample-d" in self.server.recordings and gallery_file("/gallery/"):
                attrs += b" data-gallery"
            index = (WEB / "index.html").read_bytes().replace(b"<body>", b"<body" + attrs + b">")
            self.respond(index, "text/html; charset=utf-8")
            return
        if path.startswith("/review/"):
            review.serve(self, path)
            return
        if path == "/routes":
            file = pairs.PAGE.with_name("routes.html")
            if file.is_file() and file.resolve() == file:
                self.respond(file.read_bytes(), "text/html; charset=utf-8")
            else:
                self.send_error(HTTPStatus.NOT_FOUND)
            return
        if path == "/study/" and pairs.PAGE.is_file() and pairs.PAGE.resolve() == pairs.PAGE:
            data = pairs.PAGE.read_bytes()
            if self.server.study.items:
                data = data.replace(b"<body>", b"<body data-recordings>", 1)
            self.respond(data, "text/html; charset=utf-8")
            return
        if path.startswith("/gallery/"):
            asset = gallery_file(path)
            if asset:
                file, mime = asset
                self.respond(file.read_bytes(), mime)
            else:
                self.send_error(HTTPStatus.NOT_FOUND)
            return
        if path == "/api/runs":
            self.respond(
                json.dumps(library.listing(RUNS) + self.server.examples).encode(),
                "application/json",
            )
            return
        parts = path.split("/")
        if len(parts) == 3 and parts[1] == "samples":
            data = self.server.recordings.get(parts[2]) or self.server.study.get(parts[2])
            if data:
                self.respond(data, "application/octet-stream")
            else:
                self.send_error(HTTPStatus.NOT_FOUND)
            return
        if len(parts) == 4 and parts[1] == "runs" and parts[3] == "replay":
            folder = library.directory(RUNS, parts[2])
            if folder and not (folder / "replay").is_symlink() and (folder / "replay").is_file():
                self.respond((folder / "replay").read_bytes(), "application/octet-stream")
                return
        if len(parts) >= 4 and parts[1] == "viewer":
            name = "/".join(parts[3:]) or "index.html"
            asset = library.viewer(RUNS, parts[2], name)
            if asset:
                data = asset.read_bytes()
                if asset.suffix == ".html":
                    data = data.replace(b"<body>", b'<body data-launch="review">')
                self.respond(data, library.MIMES[asset.suffix])
                return
        if not Path(self.translate_path(path)).is_file():
            self.send_error(HTTPStatus.NOT_FOUND)
            return
        super().do_GET()

    def do_POST(self):
        if (
            self.headers.get("Host") != self.server.host
            or self.headers.get("Origin") != self.server.url
            or self.headers.get_content_type() != "application/json"
            or self.path != "/api/start"
        ):
            self.send_error(HTTPStatus.FORBIDDEN)
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 1500:
                raise ValueError("Request length")
            run = self.server.launch(json.loads(self.rfile.read(length)))
            self.respond(json.dumps(run).encode(), "application/json")
        except (ValueError, KeyError):
            self.send_error(HTTPStatus.BAD_REQUEST)
        except (OSError, RuntimeError) as exc:
            print("Launch failed", exc)
            self.send_error(HTTPStatus.SERVICE_UNAVAILABLE)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--port", type=int, default=8077)
    cli.add_argument("--open", action="store_true")
    cli.add_argument(
        "--study", type=Path, help="Enable verified comparison recordings from this study directory"
    )
    args = cli.parse_args()
    if not (WEB / "index.html").is_file() or not (ROOT / "target/release/expedition").is_file():
        cli.error("Build with tools/local.sh first")
    with Launcher(args.port, args.study) as server:
        print("Local expedition   " + server.url + "/", flush=True)
        if args.open:
            webbrowser.open(server.url + "/")
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
