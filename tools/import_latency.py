"""Compare connection-time imports in two local AMD64 policy images.

This times the 'import client' statement, process CPU and the outer docker run.
Neither participant connects to a game. Use the real job clock for qualification.
"""

import argparse
import csv
import statistics
import subprocess
import time
from pathlib import Path

IMPORT = (
    "import time;t=time.monotonic();c=time.process_time();"
    "import client;print(round(time.monotonic()-t,5),round(time.process_time()-c,5))"
)


def sample(tag, name, order):
    inspect = ["docker", "image", "inspect", "--format", "{{.Size}} {{.Id}}", tag]
    size, image = subprocess.check_output(inspect, text=True).strip().split()
    command = [
        "docker",
        "run",
        "--rm",
        "--read-only",
        "--platform",
        "linux/amd64",
        "--cpus",
        "0.25",
        "--memory",
        "256m",
        "--network",
        "none",
        tag,
        "python",
        "-c",
        IMPORT,
    ]
    start = time.monotonic()
    wall, cpu = map(float, subprocess.check_output(command, text=True, timeout=65).split())
    elapsed = round(time.monotonic() - start, 4)
    return dict(
        order=order,
        image=name,
        bytes=int(size),
        cli_s=elapsed,
        import_s=wall,
        cpu_s=cpu,
        image_id=image,
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", help="Image A without precompiled imports")
    parser.add_argument("warm", help="Image B with precompiled imports")
    parser.add_argument("output", type=Path)
    parser.add_argument("--order", default="ABBABAAB")
    args = parser.parse_args()
    if set(args.order) != {"A", "B"} or args.order.count("A") != args.order.count("B"):
        parser.error("Choose a balanced order of A and B")
    rows = []
    with args.output.open("x") as dest:
        for i, key in enumerate(args.order, 1):
            row = sample(args.source if key == "A" else args.warm, key, i)
            if not rows:
                writer = csv.DictWriter(dest, list(row), lineterminator="\n")
                writer.writeheader()
            writer.writerow(row)
            rows.append(row)
            dest.flush()
            print(i, key, row["import_s"], "seconds", flush=True)
    for key in ("A", "B"):
        print(
            key,
            "medians",
            {
                k: round(statistics.median(r[k] for r in rows if r["image"] == key), 4)
                for k in ("cli_s", "import_s", "cpu_s")
            },
        )
