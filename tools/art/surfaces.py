"""Build the game's periodic micro-surface fields. No external image inputs."""

from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates
from scipy.spatial import cKDTree

out = Path("public/assets")
N = 1024
rng = np.random.default_rng(9145)
Y, X = np.mgrid[0:N, 0:N].astype(np.float32) / N


def octave(f, x=X, y=Y):
    a = rng.normal(0, 1, (f, f)).astype(np.float32)
    return map_coordinates(a, [y * f, x * f], order=3, mode="grid-wrap")


def fractal(f, n, rough=0.62, x=X, y=Y):
    return sum(octave(f * 2**i, x, y) * rough**i for i in range(n))


def cell(n, distort):
    x = (X + distort * fractal(12, 5)) % 1
    y = (Y + distort * fractal(12, 5)) % 1
    point = rng.random((n, 2))
    d, i = cKDTree(point, boxsize=1).query(np.column_stack([x.ravel(), y.ravel()]), k=2)
    span = (d[:, 1] - d[:, 0]).reshape(N, N)
    shade = rng.uniform(-1, 1, n)[i[:, 0]].reshape(N, N)
    return span, shade


def save(name, *channels):
    a = np.stack(channels, axis=-1)
    # Pack the procedural scalar fields at six-bit precision. Lossless
    # WebP keeps the two slope channels separate (no chroma subsampling).
    raw = np.clip(a, 0, 255).astype("uint8")
    packed = np.minimum(np.round(raw.astype("float32") / 4) * 4, 255).astype("uint8")
    Image.fromarray(packed).save(out / name, lossless=True, method=5, exact=True)


grain = fractal(8, 7, 0.84)
large = fractal(4, 7)
chip = fractal(27, 5, 0.75)
edges, slab = cell(61, 0.0026)
fine, vein = cell(510, 0.0022)
cracks = np.clip((0.003 - edges + chip * 0.0007) * 590, 0, 1) * np.clip(0.65 + large * 0.3, 0, 1)
scratches = np.clip((0.0013 - fine + chip * 0.00015) * 1100, 0, 1) * np.clip(
    -large * 0.44 + 0.13, 0, 0.75
)
height = (
    chip * 0.021 + grain * 0.014 + slab * 0.045 + vein * 0.017 - cracks * 0.5 - scratches * 0.16
)


def derivative(a, axis):
    return np.roll(a, -1, axis) - np.roll(a, 1, axis)


save(
    "oxide.webp",
    128 + grain * 17 + slab * 17 - cracks * 82 - scratches * 42,
    127 + derivative(height, 1) * 240,
    127 + derivative(height, 0) * 240,
    128 + large * 43 + chip * 11,
)
turf = fractal(5, 8, 0.74)
ridges = fractal(31, 5, 0.8, X, Y * 0.88 + np.sin(Y * 6.283) * 0.02)
scree, tone = cell(3300, 0.001)
rock = np.clip((scree - 0.0009) * 650, 0, 1) * np.clip(0.46 + large * 0.31, 0.04, 1.0)
h = ridges * 0.022 + grain * 0.018 + rock * (0.12 + tone * 0.048)
save(
    "scree.webp",
    124 + grain * 18 + ridges * 14 + rock * 59,
    127 + derivative(h, 1) * 306,
    127 + derivative(h, 0) * 306,
    128 + turf * 39,
)
