"""Generate branch coverage and light response for articulated vegetation.
Run from repo root. No source imagery. Four masks share a single texture."""

from math import cos, sin
from pathlib import Path
from random import Random

from PIL import Image, ImageDraw

rng = Random(42177)
rand = rng.uniform
N = 1024


def vec(t, d):
    return sin(t) * d, cos(t) * d


def point(p, d, theta, side=0):
    x, y = vec(theta, d)
    return p[0] + x + cos(theta) * side, p[1] + y - sin(theta) * side


def coords(points):
    return [(round(x * N), round((1 - y) * N)) for x, y in points]


def tone(v):
    c = min(255, max(15, int(v * 210)))
    return c, 255


def twig(p, d, angle, width, v):
    q = point(p, d, angle)
    draw.polygon(
        coords(
            [
                point(p, 0, angle, -width),
                point(q, 0, angle, -width * 0.3),
                point(q, 0, angle, width * 0.3),
                point(p, 0, angle, width),
            ]
        ),
        tone(v),
    )
    return q


def leaf(p, d, theta, paint, ratio=0.29, twirl=0.16):
    s = rand(-twirl, twirl)
    ridge = point(p, d * 0.49, theta, d * s * 0.33)
    q = point(p, d, theta, d * s)
    for k in [-1, 1]:
        side = [p]
        for t, f in [(0.18, 0.72), (0.38, 1), (0.57, 0.89), (0.79, 0.53)]:
            side.append(point(p, d * t, theta, d * (t * t * s + k * ratio * f * rand(0.67, 1.2))))
        draw.polygon(coords([*side, q, ridge]), tone(paint * (1 + k * 0.083)))
    return q


def spray(p, angle, length, spread, sun, n=9):
    end = twig(p, length, angle, 0.0036, sun * 0.59)
    for j in range(n):
        a = angle + (-1 if j % 2 else 1) * spread * rand(0.38, 1.1) * (1.14 - 0.42 * j / n)
        shade = rand(0.66, 1.17) * sun
        base = point(p, length * (j + 1) / (n + 1), angle)
        leaf(base, rand(0.043, 0.107), a, shade)
    leaf(end, rand(0.048, 0.11), angle, sun)


def canopy():
    p = (0.5, 0.021)
    twig(p, 0.71, -0.04, 0.012, 0.41)
    for i in range(8):
        s = 1 if i % 2 else -1
        theta = rand(0.76, 1.32) * s
        start = (0.5 - i * 0.003, 0.124 + i * 0.07)
        length = rand(0.175, 0.354) * (1 - 0.029 * i)
        tip = twig(start, length, theta, 0.007, 0.5)
        for j in range(4):
            spray(
                point(start, length * (j + 1) / 5, theta),
                theta - rand(0.1, 1.5) * s,
                rand(0.124, 0.229),
                1.42,
                0.69 + rand(-0.16, 0.13) + 0.34 * i / 8,
            )
        spray(tip, theta, rand(0.085, 0.127), 1.6, 0.96)
    for i in range(8):
        spray((0.47, 0.58 + i * 0.025), rand(-0.99, 0.92), rand(0.09, 0.19), 1.71, rand(0.92, 1.2))


def evergreen():
    for x in [-1, 0, 1]:
        for i in range(13):
            t = i / 13
            p = (0.5 + x * t * 0.17, 0.028 + 0.78 * t * (1.0 - 0.31 * abs(x)))
            angle = (1 if i % 2 else -1) * rand(0.47, 1.16)
            length = (1 - t * 0.68) * rand(0.176, 0.314)
            twig(p, length, angle, 0.007, 0.72)
            for j in range(26):
                base = point(p, length * j / 26, angle)
                a = angle + (-1 if j % 2 else 1) * rand(0.08, 0.92)
                leaf(base, rand(0.027, 0.119), a, 0.62 + 0.39 * t + rand(-0.34, 0.13), 0.097)
            leaf(p, length * 0.77, 0, 0.78 + 0.34 * t, 0.12)


def grain():
    for i in range(16):
        phase = rand(-0.33, 0.12)
        p = (rand(0.12, 0.786), 0)
        gaze = 0.14 + phase
        length = rand(0.31, 0.76)
        for j in range(5):
            angle = gaze + 0.086 * j
            if j in (1, 2):
                leaf(
                    p,
                    rand(0.16, 0.286),
                    angle + (-1 if i % 2 else 1) * rand(0.26, 0.81),
                    rand(0.62, 1.07),
                    0.048,
                    0.36,
                )
            p = twig(p, length * 0.2, angle, 0.0024, 0.69 + 0.34 * j / 5)
        if i % 3:
            for k in range(11):
                angle = gaze + 0.53 + (-1 if k % 2 else 1) * rand(0.1, 0.51)
                leaf(
                    point(p, k * 0.01, gaze + 0.44),
                    rand(0.047, 0.08),
                    angle,
                    rand(0.86, 1.32),
                    0.09,
                )
        else:
            leaf(p, 0.15, gaze + 0.39, 1.13, 0.038)


def flowers():
    for i in range(13):
        ang = rand(-0.535, 0.53)
        p = (rand(0.386, 0.61), 0.02)
        length = rand(0.31, 0.757)
        q = twig(p, length, ang, 0.005, 0.36)
        for j in range(10):
            o = point(p, length * j / 11, ang)
            leaf(
                o,
                rand(0.081, 0.149),
                ang + (1 if j % 2 else -1) * rand(0.63, 1.48),
                rand(0.45, 0.92),
                0.19,
            )
        for j in range(9):
            o = point(q, j * 0.017, ang)
            for side in [-1, 1]:
                leaf(o, rand(0.026, 0.072), ang + side * rand(0.12, 1.06), rand(0.79, 1.26), 0.28)


atlas = Image.new("LA", (N * 2, N * 2))
for i, fn in enumerate([canopy, evergreen, grain, flowers]):
    layer = Image.new("LA", (N, N))
    draw = ImageDraw.Draw(layer)
    fn()
    atlas.paste(layer, (i % 2 * N, (1 - i // 2) * N))
atlas.resize((1024, 1024), Image.Resampling.LANCZOS).save(
    Path("public/assets/fronds.png"), optimize=True
)
