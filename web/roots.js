// Hand-routed curves with a parallel-transport frame. The outer grain,
// briars and smaller branches all follow the actual bends of the root.
import { TAU, sin, cos, plus, minus, mul, unit, cross, tint, mix, ROCK } from './form.js'

export function spline(knots, steps = 4) {
  const out = []
  for (let i = 0; i < knots.length - 1; i++) {
    const a = knots[Math.max(0, i - 1)],
      b = knots[i]
    const c = knots[i + 1],
      d = knots[Math.min(i + 2, knots.length - 1)]
    for (let j = 0; j < steps; j++) {
      const t = j / steps,
        s = t * t,
        u = s * t
      out.push(
        b.map(
          (v, k) =>
            v * (1 - 3 * s + 2 * u) +
            c[k] * (3 * s - 2 * u) +
            (c[k] - a[k]) * (t - 2 * s + u) * 0.45 +
            (d[k] - v) * (u - s) * 0.45
        )
      )
    }
  }
  out.push(knots.at(-1))
  return out
}

function frame(points) {
  let last
  return points.map((p, i) => {
    const tangent = unit(minus(points[Math.min(i + 1, points.length - 1)], points[Math.max(i - 1, 0)]))
    const up = last ?? (Math.abs(tangent[1]) < 0.93 ? [0, 1, 0] : [0, 0, 1])
    const across = unit(cross(tangent, up))
    last = unit(cross(across, tangent))
    const vertical = last
    const offset = (angle, radius = 1) =>
      plus(mul(vertical, radius * cos(angle)), mul(across, radius * sin(angle)))
    const point = (angle, radius = 1) => plus(p, offset(angle, radius))
    return { p, tangent, offset, point }
  })
}

// On mineralised timber the grain has to follow every bend, including on
// plates that rotate during the collapse. Pigment red carries the value.
// Green and blue carry circumference and progress along the spline. The
// seam has duplicate vertices so interpolation never runs backwards.
function bark(b, rows, i, j, tint0, tint1) {
  const lo = rows[i - 1],
    hi = rows[i],
    n = lo.length,
    k = (j + 1) % n
  const v0 = Math.round((255 * (i - 1)) / (rows.length - 1)),
    v1 = Math.round((255 * i) / (rows.length - 1))
  const side0 = (tint0 & 0xff0000) | (Math.round((255 * j) / n) << 8)
  const side1 = (tint1 & 0xff0000) | (Math.round((255 * (j + 1)) / n) << 8)
  b.tri(lo[j], hi[j], lo[k], side0 | v0, 35, side0 | v1, side1 | v0)
  b.tri(lo[k], hi[j], hi[k], side1 | v0, 35, side0 | v1, side1 | v1)
}

export function tendril(b, guide, width, c, rng, { thorns = true, leaf = 0, taper = 0.23 } = {}) {
  const path = spline(guide, width > 0.37 ? 4 : 2)
  const end = path.length - 1,
    k = rng() * TAU
  const diam = path.map((p, i) => width * mix(1, taper, i / end) * (0.93 + 0.13 * sin(i * 1.39 + k)))
  const f = frame(path)
  if (width > 0.348) {
    // The cord twists around its off-centre heart. Flaring ridges carry
    // pale salt deposits up to the dried thorns.
    const spans = f.map(({ point }, i) =>
      Array.from({ length: 9 }, (_, j) => {
        const a = (TAU * j) / 9
        return point(
          a + 0.067 * i + 0.21 * sin(0.51 * i + k),
          diam[i] * (1.07 + 0.14 * cos(3 * a - 0.16 * i + k) + 0.08 * sin(2 * a + 0.52 * i))
        )
      })
    )
    for (let j = 0; j < 9; j++) {
      const sun = 0.93 + 0.21 * cos(2.71 * j + k)
      for (let i = 1; i <= end; i++) {
        const col = tint(c, sun + 0.11 * cos(0.48 * i + 2.41 * j))
        bark(b, spans, i, j, col, tint(col, 1.1))
      }
    }
  } else b.pipe(path, diam, c, ROCK, 7)
  if (width > 0.348) {
    const groove = f.map(({ point }, i) => point(k + i * 0.372, diam[i] * 0.96))
    b.pipe(
      groove,
      diam.map((w) => w * 0.164),
      tint(c, 1.39),
      ROCK,
      4
    )
  }
  for (let i = 1; i < end; i++) {
    const { tangent, point, offset } = f[i]
    const theta = k + i * 2.413
    const r = diam[i]
    if (thorns && rng() < (width > 0.37 ? 0.63 : 0.88)) {
      const len = (1.17 + rng() * 1.17) * r
      const a = point(theta, r * 0.71),
        d = point(theta, r + 0.37 * len)
      const h = plus(point(theta, r + len), mul(tangent, -0.91 * len))
      const rim = offset(theta + 1.57, 0.56 * r)
      const base = mul(tangent, 0.67 * r)
      const origin = [plus(a, rim), plus(a, base), minus(a, rim), minus(a, base)]
      const turn = origin.map((q) => plus(d, mul(minus(q, a), 0.65)))
      b.join([origin, turn], tint(c, 1.38), ROCK)
      for (let j = 0; j < 4; j++)
        b.tri(turn[j], turn[(j + 1) % 4], h, tint(c, 1.41), ROCK, tint(c, 1.13), tint(c, 2.3))
    }
    if (leaf && rng() < 0.39) {
      for (let j = 0; j < 3; j++) {
        const start = point(theta + j, 0.63 * r)
        const tip = plus(point(theta + j, 1.46 * r + 0.51), mul(tangent, 0.31))
        const across = offset(theta + j + 1.571, 0.22 + r * 0.39)
        b.frond(start, tip, across, tint(leaf, 0.61), tint(leaf, 0.93 + rng() * 0.57))
      }
    }
  }
}

export function timber(
  b,
  guide,
  radius,
  col,
  rng,
  { steps = 4, sides = 11, taper = 0.14, veins = 3, wrap = 0, leaf = 0 } = {}
) {
  const axis = spline(guide, steps)
  const frames = frame(axis)
  const seed = rng() * TAU,
    end = frames.length - 1
  const widths = frames.map(
    (_, i) =>
      radius * mix(1, taper, i / end) * (0.96 + 0.087 * sin(i * 0.74 + seed) + 0.074 * cos(i * 0.39))
  )
  const rings = frames.map(({ point }, i) =>
    Array.from({ length: sides }, (_, j) => {
      const a = (j * TAU) / sides
      return point(
        a + 0.089 * i + 0.31 * cos(i * 0.461),
        widths[i] * (1 + 0.103 * cos(5 * a + i * 0.16 + seed) + 0.065 * sin(2 * a))
      )
    })
  )
  for (let j = 0; j < sides; j++) {
    const k = (j + 1) % sides
    const stripe = 0.64 + 0.47 * Math.pow(0.5 + 0.5 * cos(j * 2.76 + 0.79), 0.31)
    for (let i = 1; i <= end; i++) {
      const c = tint(col, stripe * (0.91 + 0.125 * rng()))
      if (radius > 0.47) bark(b, rings, i, j, c, tint(c, 1.09))
      else b.quad(rings[i - 1][j], rings[i][j], rings[i][k], rings[i - 1][k], c, ROCK, tint(c, 1.09))
    }
  }
  b.cap(rings[0], tint(col, 0.67), ROCK)
  b.cap(rings.at(-1), tint(col, 1.04), ROCK)
  for (let j = 0; j < veins; j++) {
    const angle = seed + (j * TAU) / veins
    const grain = frames.map(({ point }, i) =>
      point(angle + i * 0.193 + 0.37 * sin(i * 0.52 + j), widths[i] * 0.956)
    )
    b.pipe(
      grain,
      widths.map((r, i) => r * (0.142 + 0.069 * cos(i * 0.49 + j))),
      tint(col, j % 2 ? 1.19 : 0.76),
      ROCK,
      5
    )
  }
  if (wrap) {
    const wrapPath = frames
      .filter((p, i) => i % 2 === 0)
      .map(({ point }, i) => point(seed + i * 1.24, widths[i * 2] * 1.18))
    tendril(b, wrapPath, radius * 0.286, wrap, rng, { taper: 0.42, leaf })
  }
}
