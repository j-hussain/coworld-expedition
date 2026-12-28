import argparse
import concurrent.futures

from episode import episode


def evaluate(arg):
    root, style, team, seed, boss, profile, server = arg
    out = f"{root}/{style}/{team}/{seed}-{boss}"
    r = episode(out, profile, seed, boss, team, style, server=server)
    print(
        out,
        r["outcome"],
        r["stage"],
        round(r["scores"][0], 3),
        [x // 30 for x in r["periods"]],
        "level",
        r["level"],
        "downs",
        [p["stats"]["downed"] for p in r["players"]],
        "miss",
        sum(n["timeouts"] + n["illegal"] for n in r["network"]),
        flush=True,
    )


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("out")
    ap.add_argument("--styles", default="crew solo reactive")
    ap.add_argument("--teams", default="025 134 222")
    ap.add_argument("--seeds", default="18 31 22 6 17 87")
    ap.add_argument("--jobs", type=int, default=2)
    ap.add_argument("--profile", choices=("agent", "compact", "local", "fixture"), default="agent")
    ap.add_argument("--server")
    ap.add_argument("--rotate", action="store_true")
    args = ap.parse_args()
    teams = args.teams.split()
    jobs = [
        (args.out, s, t, int(seed), n % 6, args.profile, args.server)
        for n, seed in enumerate(args.seeds.split())
        for t in (teams if not args.rotate else [teams[n % len(teams)]])
        for s in args.styles.split()
    ]
    with concurrent.futures.ThreadPoolExecutor(args.jobs) as pool:
        list(pool.map(evaluate, jobs))
