// Architectural signatures. All the new forms share the surveyed base's
// existing batch and stay above the accessible approach to the installation.
import { TAU, sin, cos, zero, BRASS, GLASS, STONE, CLOTH, GLOW } from './form.js'
const bronze = 0xa26c3a,
  gold = 0xe7b561,
  blue = 0x284052,
  ivory = 0xe0d2ae,
  ink = 0x282736
const both = [-1, 1]

// Broken meridian scales standing clear of the receiver's altitude drive.
// The brass teeth increase in length at every fourth interval.
function scales(b, r, h) {
  for (const k of both) {
    b.at([k * r * 1.04, 0.34 * h, 0], 0, () => {
      const a = -0.28,
        end = k < 0 ? 1.34 : 1.02
      const pt = (t, d, x = 0) => [x, r * (0.72 + d * sin(t)), r * (d * cos(t) - 0.51)]
      b.beam([0, -h * 0.18, 0], pt(a, 0.82), r * 0.23, r * 0.28, blue, STONE, 0.51)
      b.beam([0, -h * 0.19, 0], pt(0.39, 0.83), r * 0.18, r * 0.14, bronze, BRASS, 0.45)
      for (let i = 0; i < 16; i++) {
        const t = a + ((end - a) * i) / 16,
          u = t + (end - a) / 16
        b.beam(pt(t, 0.85), pt(u, 0.85), r * 0.075, r * 0.086, blue, BRASS)
        b.beam(pt(t, 0.91), pt(u, 0.91), r * 0.023, r * 0.026, gold, BRASS)
        b.beam(
          pt(t, 0.86),
          pt(t, i % 4 ? 0.98 : 1.12),
          r * 0.027,
          r * 0.02,
          i % 4 ? ivory : gold,
          BRASS,
          0.6
        )
      }
      b.disk(pt(end, 0.85), 0.096 * r, 0.17 * r, bronze, BRASS, 10, 'x')
      b.disk(pt(end, 0.85), 0.061 * r, 0.18 * r, 0x8bd2f5, GLASS, 10, 'x')
    })
  }
}

// Taut folded linen blades, with a dark underside and a saffron tip.
// Their rotation is inherited from the existing wind-driven pump shaft.
function sails(b, r, x) {
  b.at(
    zero,
    0,
    () => {
      const count = x === 244 ? 5 : 4
      for (let j = 0; j < count; j++)
        b.at(
          zero,
          0,
          () => {
            b.beam([0, 0.09, 0.36], [0, 1.32, 0.36], 0.062, 0.056, bronze, BRASS, 0.34)
            b.beam([0.008, 0.21, 0.393], [0.008, 1.28, 0.393], 0.013, 0.014, gold, BRASS)
            const edge = (t) => [0.006, t, 0.37]
            const fold = (t) => [0.15 * t - 0.034, t, 0.407]
            const tail = (t) => [0.322 * t - 0.089, t, 0.31]
            for (const [a, d, c] of [
              [0.38, 0.62, 0xb4834e],
              [0.64, 0.93, ivory],
              [0.95, 1.1, 0xf0cc82],
              [1.11, 1.17, 0xab3d19],
              [1.18, 1.26, ivory],
            ]) {
              b.quad(edge(a), edge(d), fold(d), fold(a), c, CLOTH, ivory)
              b.quad(fold(a), fold(d), tail(d), tail(a), c, CLOTH, c === ivory ? 0xd9a760 : c)
              b.beam(edge(d), tail(d), 0.013, 0.017, bronze, BRASS)
            }
          },
          1,
          0,
          (j * TAU) / count
        )
      b.disk([0, 0, 0.385], 0.124, 0.134, 0x286065, BRASS, 10, 'z')
      b.disk([0, 0, 0.454], 0.073, 0.019, gold, BRASS, 10, 'z')
    },
    [r * 0.83, r * 0.83, r]
  )
}

// Tall asymmetric exhaust headers. The luminous slits face down into
// the collection hopper. No lamps or particle emitters are needed.
function vents(b, r, h, x) {
  for (const k of both) {
    const top = h * (k === 1 ? 1.36 : 1.22)
    for (let j = 0; j < 3; j++) {
      if (j === 2 && x === -434) continue
      const y = top - j * 0.081 * h,
        p = [k * r * (0.84 + j * 0.126), y, -r * (0.14 + j * 0.24)]
      b.pipe([[k * r * 0.59, h * 0.873, p[2]], [p[0], h * 0.927, p[2]], p], r * 0.105, 0x39303a, BRASS, 8)
      b.lathe(
        p,
        [
          [0.11 * r, -0.29 * r],
          [0.151 * r, -0.17 * r],
          [0.14 * r, -0.053 * r],
          [0.166 * r, 0],
          [0.147 * r, 0.21 * r],
          [0.11 * r, 0.21 * r],
          [0.088 * r, 0.04 * r],
        ],
        [bronze, 0xff5b22, ink, 0x3f3a42, bronze, ink],
        [BRASS, GLOW, BRASS, BRASS, BRASS, BRASS],
        8
      )
      for (let i = 0; i < 6; i++)
        b.at(p, (i * TAU) / 6, () => {
          b.beam([0, -0.22 * r, 0.138 * r], [0, 0.12 * r, 0.155 * r], 0.052 * r, 0.037 * r, ink, BRASS)
        })
      b.beam(
        [k * r * 0.43, y - r * 0.49, p[2]],
        [p[0], y - r * 0.29, p[2]],
        r * 0.119,
        r * 0.102,
        bronze,
        BRASS
      )
    }
  }
}

// Cantilevered civic balconies. Suspended counterweights interrupt the
// long vertical runs, inset crimson panels show through gaps in the flutes.
function galleries(b, r, h, x) {
  const crown = x === 308
  for (const k of both)
    for (const face of both) {
      b.at([k * r * 0.56, h * 0.31, face * r * 0.59], face < 0 ? Math.PI : 0, () => {
        const height = h * (crown ? 0.52 : 0.38)
        b.beam([0, 0, 0], [0, height, 0.09 * r], r * 0.219, r * 0.26, 0xb9ac92, STONE, 0.49)
        const cantilever = [k * face * 0.27 * r, height * 0.91, 0.19 * r]
        b.beam([0, 0.38 * height, 0], cantilever, r * 0.132, r * 0.134, 0x847768, STONE, 0.72)
        b.beam([0, 0.92 * height, 0], cantilever, r * 0.061, r * 0.077, bronze, BRASS)
        b.block([0, 0.29 * height, r * 0.154], [0.094 * r, 0.72 * height, r * 0.038], 0x87243a, CLOTH)
        for (const j of both)
          b.beam(
            [j * 0.068 * r, -0.117 * height, 0.166 * r],
            [j * 0.068 * r, height, 0.166 * r],
            0.021 * r,
            0.018 * r,
            gold,
            BRASS,
            0.54
          )
        const [u, v, w] = cantilever
        b.beam(cantilever, [u, v - 0.56 * height, w], 0.022 * r, 0.022 * r, bronze, BRASS)
        b.lathe(
          [u, v - 0.56 * height, w],
          [
            [0, -0.22 * r],
            [0.084 * r, 0],
            [0.077 * r, 0.21 * r],
            [0.019 * r, 0.36 * r],
          ],
          [gold, 0x276364, bronze],
          BRASS,
          6
        )
      })
    }
}
export function crown(b, mobile, [id, x, , r, h], frame) {
  if (id === 'array' || id === 'lens') scales(b, r, h)
  if (id === 'mill') sails(mobile, frame.radius, x)
  if (id === 'kiln') vents(b, r, h, x)
  if (id === 'keep' && x > 0) galleries(b, r, h, x)
}
