// Bronze carries the load. Fired plates overlap the frame, with recessed
// paths in the glaze for conductive inlay. Dimensions are in world metres.
import { group, Form, zero, PI, TAU, plus, mul, blend, tint, BRASS, BLADE, GLOW } from '../form.js'

export const iron = 0x303443,
  bronze = 0x996143,
  brass = 0xddac64,
  ink = 0x161929,
  bone = 0xece0cc,
  pearl = 0xfff6e4
export const glaze = 24,
  inlay = 25,
  alloy = 26
export const sides = [-1, 1]

export function part(parent, mat, name, p, fn) {
  const b = new Form(),
    g = group(parent, p)
  g.name = name
  fn(b, g)
  if (b.p.length) b.build(g, mat, true)
  return g
}

// Loft between a pair of guide curves. Each point on the section is a
// fraction of the way across the strip, its relief, and the material ahead.
// Variable thickness lets a knife edge dwindle to a single sharp point.
export function shell(b, guides, section, normal = [0, 0, 1], closed = true) {
  const rows = guides.map(([a, d, k = 1]) =>
    section.map(([w, h]) => plus(blend(a, d, w), mul(normal, h * k)))
  )
  const n = section.length
  for (let j = 0; j < n - (closed ? 0 : 1); j++) {
    const i = (j + 1) % n,
      [, , col, finish = glaze] = section[j]
    for (let k = 1; k < rows.length; k++) {
      let a = rows[k - 1],
        d = rows[k]
      b.quad(a[j], a[i], d[i], d[j], col, finish)
    }
  }
  if (closed) {
    b.cap(rows[0], section[0][2], section[0][3] ?? glaze)
    b.cap(rows.at(-1), section[0][2], section[0][3] ?? glaze)
  }
}

// Low curvature interpolation of a hand-drawn cross section.
export function spline(keys, subdivisions = 3) {
  const r = []
  for (let i = 1; i < keys.length; i++) {
    const a = keys[Math.max(i - 2, 0)],
      b = keys[i - 1],
      c = keys[i],
      d = keys[Math.min(i + 1, keys.length - 1)]
    for (let j = 0; j < subdivisions; j++) {
      const t = j / subdivisions,
        s = 1 - t
      r.push(
        b.map(
          (v, k) =>
            v * s * s * (1 + 2 * t) +
            c[k] * t * t * (3 - 2 * t) +
            0.5 * t * s * (s * (c[k] - a[k]) - t * (d[k] - v))
        )
      )
    }
  }
  r.push(keys.at(-1))
  return r
}

// Round hinge and retained pin. Origin at the centre, keyed cap toward +Z.
export function pivot(b, p, r, light, c = bronze, n = 16) {
  b.at(
    p,
    0,
    () => {
      b.lathe(
        zero,
        [
          [0, -0.39],
          [0.84, -0.39],
          [1, -0.22],
          [1, 0.12],
          [0.94, 0.24],
          [0.8, 0.24],
          [0.8, 0.31],
          [0.68, 0.39],
          [0.63, 0.39],
          [0.59, 0.29],
          [0.53, 0.29],
          [0.5, 0.42],
          [0.42, 0.53],
          [0, 0.53],
        ],
        [iron, c, iron, c, c, ink, brass, brass, c, light, iron, brass, c],
        [alloy, alloy, alloy, alloy, alloy, alloy, alloy, alloy, alloy, GLOW, alloy, alloy, alloy],
        n,
        'z'
      )
    },
    r
  )
}

export function piston(b, a, d, r, c = bronze) {
  const bands = [0, 0.16, 0.27, 0.46, 0.5, 0.54, 0.55, 0.88, 0.89, 0.96, 1]
  const profile = [1.06, 1.06, 1, 1, 1.14, 1.14, 0.61, 0.61, 0.9, 0.92, 0.92]
  const cols = [iron, c, c, brass, bronze, iron, 0xbdb3a6, iron, c, brass]
  for (let i = 0; i < bands.length - 1; i++) {
    b.pipe(
      [blend(a, d, bands[i]), blend(a, d, bands[i + 1])],
      [r * profile[i], r * profile[i + 1]],
      cols[i],
      i === 6 ? BLADE : alloy,
      8
    )
  }
}

export function roller(b, p, r, c, light) {
  b.at(
    p,
    0,
    () => {
      b.lathe(
        zero,
        [
          [0, -0.74],
          [0.46, -0.74],
          [0.58, -0.88],
          [0.73, -0.88],
          [0.96, -0.65],
          [1, -0.31],
          [0.92, -0.22],
          [0.92, 0.22],
          [1, 0.31],
          [0.96, 0.65],
          [0.73, 0.88],
          [0.58, 0.88],
          [0.46, 0.74],
          [0.46, 0.82],
          [0.34, 0.96],
          [0, 0.96],
        ],
        [iron, bronze, bone, bone, iron, ink, c, ink, iron, bone, pearl, bronze, light, brass, bronze],
        [
          alloy,
          alloy,
          glaze,
          glaze,
          BRASS,
          alloy,
          glaze,
          alloy,
          BRASS,
          glaze,
          glaze,
          alloy,
          GLOW,
          alloy,
          alloy,
        ],
        16,
        'x'
      )
      for (const sign of sides)
        b.at([sign * 0.96, 0, 0], sign * PI * 0.5, () => {
          b.lathe(
            zero,
            [
              [0.44, -0.086],
              [0.405, 0.01],
              [0.341, 0.034],
              [0.29, 0.012],
              [0.21, 0.018],
              [0.203, 0.064],
              [0, 0.064],
            ],
            [bronze, brass, iron, light, brass, c],
            [alloy, alloy, alloy, GLOW, alloy, glaze],
            14,
            'z'
          )
        })
      for (let j = 0; j < 7; j++) {
        b.at(
          zero,
          0,
          () => b.block([0, 0, 0.95], [0.5, 0.43, 0.104], j % 3 ? iron : tint(c, 0.82), alloy, 0.038),
          1,
          (j * TAU) / 7
        )
      }
    },
    r
  )
}

// Inverted, recessed thruster nozzle with blades turning around a core.
export function jet(b, p, r, c, light, n = 16) {
  b.at(
    p,
    0,
    () => {
      b.lathe(
        zero,
        [
          [0, 0.76],
          [0.82, 0.76],
          [1, 0.61],
          [1, 0.36],
          [0.89, 0.24],
          [0.79, 0.24],
          [0.79, 0.14],
          [0.72, 0.08],
          [0.62, 0.08],
          [0.62, 0.27],
          [0.55, 0.26],
          [0.51, 0],
          [0.35, -0.06],
          [0, -0.06],
        ],
        [iron, brass, c, bone, brass, iron, bronze, brass, ink, bronze, iron, light, light],
        [alloy, alloy, glaze, glaze, alloy, alloy, alloy, alloy, alloy, alloy, alloy, GLOW, GLOW],
        n
      )
    },
    r
  )
}
