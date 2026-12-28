"""Prepare the local evidence copy. Keeps the full-resolution capture in build/.

Run tools/reel.mjs first. Requires FFmpeg with x264 and ffprobe.
"""

import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path


def digest(path):
    with path.open("rb") as file:
        return hashlib.file_digest(file, "sha256").hexdigest()


def inspect(path, data):
    probe = subprocess.check_output(
        [
            "ffprobe",
            "-loglevel",
            "error",
            "-show_chapters",
            "-show_streams",
            "-of",
            "json",
            str(path),
        ]
    )
    media = json.loads(probe)
    image, sound = media["streams"][:2]
    spec = data["settings"]
    fps, n = spec["fps"], data["frames"]
    assert image["codec_name"] == "h264" and image["pix_fmt"] == "yuv420p"
    assert int(image["nb_frames"]) == n
    assert image["color_space"] == "bt709"
    assert (image["width"], image["height"]) == (spec["width"], spec["height"])
    assert image["r_frame_rate"] == f"{fps}/1" and abs(float(image["duration"]) - n / fps) < 0.002
    assert sound["codec_name"] == "aac" and int(sound["sample_rate"]) == spec["rate"]
    assert sound["channels"] == 2 and abs(float(sound["duration"]) - n / fps) < 0.003
    for shot, chapter in zip(data["clips"], media["chapters"], strict=True):
        assert chapter["tags"]["title"] == shot["title"]
        assert abs(float(chapter["start_time"]) * fps - shot["start_frame"]) < 0.04
        assert abs(float(chapter["end_time"]) * fps - shot["start_frame"] - shot["frames"]) < 0.04
    assert data["sha256"] == digest(path) and data["bytes"] == path.stat().st_size
    return int(image["bit_rate"])


def export(folder, output, kbps):
    path = folder / "expedition.mp4"
    report = json.loads((folder / "expedition.json").read_text())
    original = inspect(path, report)
    print(f"Original {original / 1e6:.2f} Mbit/s", flush=True)
    output.mkdir(parents=True, exist_ok=True)
    if path.resolve() == (output / path.name).resolve():
        raise ValueError("Use a separate export folder")
    with tempfile.TemporaryDirectory(dir=folder) as tmp:
        product = Path(tmp) / path.name
        base = ["ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-i", str(path)]
        shared = [
            "-map",
            "0:v:0",
            "-c:v",
            "libx264",
            "-preset",
            "slow",
            "-threads",
            "6",
            "-b:v",
            f"{kbps}k",
            "-pix_fmt",
            "yuv420p",
            "-profile:v",
            "high",
            "-passlogfile",
            str(Path(tmp) / "x"),
        ]
        for step in [1, 2]:
            print("Pass", step, flush=True)
            tail = (
                ["-an", "-f", "null", os.devnull]
                if step == 1
                else [
                    "-map",
                    "0:a:0",
                    "-c:a",
                    "copy",
                    "-map_metadata",
                    "0",
                    "-map_chapters",
                    "0",
                    "-movflags",
                    "+faststart",
                    str(product),
                ]
            )
            subprocess.run([*base, *shared, "-pass", str(step), *tail], check=True)
        source = report["sha256"]
        report.update(sha256=digest(product), bytes=product.stat().st_size)
        bitrate = inspect(product, report)
        check = subprocess.run(
            [
                "ffmpeg",
                "-nostdin",
                "-v",
                "info",
                "-i",
                str(product),
                "-i",
                str(path),
                "-lavfi",
                "[0:v][1:v]ssim",
                "-an",
                "-f",
                "null",
                "-",
            ],
            capture_output=True,
            text=True,
            check=True,
        )
        score = float(re.findall(r"All:([0-9.]+) ", check.stderr)[-1])
        report["export"] = dict(
            source_sha256=source,
            source_video_bps=original,
            video="libx264 high slow 2-pass",
            target_kbps=kbps,
            video_bps=bitrate,
            ssim_from_capture=score,
            audio="AAC stream copy",
        )
        print(report["bytes"], report["export"])
        shutil.copyfile(product, output / path.name)
        (output / "expedition.json").write_text(json.dumps(report, indent=2) + "\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path, nargs="?", default=Path("evidence"))
    parser.add_argument("--kbps", type=int, default=8000)
    parser.add_argument("--check", action="store_true", help="Only verify the given source")
    args = parser.parse_args()
    if args.check:
        info = json.loads((args.source / "expedition.json").read_text())
        print("Validated", inspect(args.source / "expedition.mp4", info), "bps")
    else:
        export(args.source, args.output, args.kbps)
