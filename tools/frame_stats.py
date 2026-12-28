"""Common frame-time report for live play and recorded scenes."""

COLUMNS = (
    "frame",
    "cpu",
    "gpu",
    "draws",
    "triangles",
    "geometries",
    "textures",
    "tick",
    "nearby",
    "zones",
)


def summary(rows):
    results = {"count": len(rows)}
    for i, col in enumerate(COLUMNS):
        samples = sorted(row[i] for row in rows if row[i] is not None)
        n = len(samples)
        if n == 0:
            results[col] = None
            continue
        results[col] = stats = {"samples": n, "mean": round(sum(samples) / n, 3)}
        for p in (50, 90, 95, 99, 99.9):
            stats[f"p{p}"] = round(samples[int((n - 1) * (p / 100))], 3)
        stats["max"] = round(samples[-1], 3)
    elapsed = sum(row[0] for row in rows)
    results.update(
        fps=round(len(rows) * 1000 / elapsed, 3),
        seconds=round(elapsed / 1000, 2),
        over25=sum(row[0] > 25 for row in rows),
        over50=sum(row[0] > 50 for row in rows),
    )
    return results
