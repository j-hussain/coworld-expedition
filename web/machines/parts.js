import { zero, plus, cos, sin, PI, TAU, smooth, tint, GLOW, BRASS, STONE, BLADE, FIRE } from '../form.js'
import { iron, bronze, black } from './metals.js'
import { steel, char, pale, gilt, radial, band, pin } from './rig.js'
const sides = [-1, 1]

// A segmented, engraved torque ring. The gaps and coupled bearings make its
// rotation legible at the distance of a full team.
export function torus(b, r, w, c, lit, steps = 12, decor = 1) {
  b.ring(zero, r - w * 0.49, w * 0.43, w * 0.76, iron, BRASS, steps * 4, 'z')
  b.ring(zero, r - w * 0.63, w * 0.071, w * 1.13, lit, FIRE, steps * 5, 'z')
  for (let i = 0; i < steps; i++) {
    const a = (i * TAU) / steps
    b.at(
      zero,
      0,
      () => {
        let start = (0.086 * PI) / steps,
          end = (1.91 * PI) / steps
        b.lathe(
          zero,
          [
            [r - w, -w * 0.67],
            [r - w * 0.19, -w * 0.67],
            [r, -w * 0.51],
            [r, w * 0.51],
            [r - w * 0.19, w * 0.67],
            [r - w, w * 0.67],
            [r - w, -w * 0.67],
          ],
          [c, tint(c, 1.18), c, tint(c, 1.18), c, iron],
          BRASS,
          5,
          'z',
          start,
          end
        )
        b.block([0, r - 0.4 * w, 0], [w * 0.63, w * 1.34, w * 1.59], bronze, BRASS, w * 0.091)
        if (decor) {
          b.block([0, r - 0.4 * w, w * 0.84], [0.32 * w, 0.85 * w, 0.12 * w], gilt, BRASS, w * 0.026)
          pin(b, [0, r - 0.4 * w, w * 0.92], 0.133 * w, black)
          if (i % 3 === 0)
            b.ring(zero, r - w * 0.23, 0.097 * w, w * 1.4, lit, FIRE, 5, 'z', start + 0.05, end - 0.05)
        }
      },
      1,
      0,
      -a
    )
  }
}
// The ballast can hang, slide on rails or spin out at the end of a chain.
export function weight(b, r, h, c, lit, sharp = true) {
  b.lathe(
    zero,
    [
      [0, -h * (sharp ? 0.79 : 0.51)],
      [r * 0.71, -h * 0.46],
      [r, -h * 0.39],
      [r, h * 0.36],
      [r * 0.72, h * 0.5],
      [0, h * 0.5],
    ],
    [iron, bronze, c, gilt, iron],
    STONE,
    6
  )
  for (let s of sides) b.disk([0, s * h * 0.31, 0], 1.09 * r, h * 0.079, bronze, BRASS, 6, 'y', 0)
  radial(
    b,
    6,
    () => {
      b.block([0, 0.09 * h, 0.89 * r], [0.17 * r, 0.69 * h, 0.19 * r], iron, BRASS, 0.031 * r)
      b.block([0, 0, 0.986 * r], [0.071 * r, 0.34 * h, 0.024 * r], lit, GLOW)
    },
    PI / 6
  )
}
export function nozzle(b, r, len, c) {
  b.at([0, 0, 0.33 * len], 0, () => {
    b.disk(zero, r * 0.68, len * 0.71, bronze, BRASS, 9, 'z')
    band(b, [0, 0, len * 0.28], r, len * 0.17, iron, c, 'z', 10)
    b.disk([0, 0, len * 0.45], r * 0.79, 0.25 * len, black, BRASS, 10, 'z')
    b.ring([0, 0, len * 0.58], r * 0.71, r * 0.18, 0.06 * len, gilt, BRASS, 12, 'z')
    b.disk([0, 0, len * 0.59], r * 0.46, 0.021 * len, c, GLOW, 8, 'z')
  })
}
export function drill(b, r, length, c, large = false) {
  b.lathe(
    zero,
    [
      [0.93 * r, 0],
      [r, 0.21 * length],
      [r * 0.79, 0.33 * length],
      [r * 0.67, 0.79 * length],
      [0.02 * r, length],
    ],
    [iron, steel, char, bronze],
    BRASS,
    large ? 21 : 12,
    'z'
  )
  for (let j = 0; j < (large ? 3 : 2); j++) {
    const count = large ? 37 : 20
    for (let k = 0; k < count; k++) {
      const a0 = (j * TAU) / (large ? 3 : 2),
        t = k / count
      const pt = (t, u) => {
        const a = a0 + t * TAU * 1.33,
          rad = r * (1.21 - t * 0.31 - 0.62 * smooth(0.72, 1, t)) * u
        return [sin(a) * rad, cos(a) * rad, (0.11 + t * 0.84) * length]
      }
      const u = t + 1 / count
      b.quad(pt(t, 0.68), pt(t, 1), pt(u, 1), pt(u, 0.68), tint(steel, k % 2 ? 0.83 : 1.1), BRASS)
      b.quad(pt(t, 1), pt(t, 1.04), pt(u, 1.04), pt(u, 1), gilt, BLADE)
      b.quad(
        pt(t, 1),
        plus(pt(t, 1), [0, 0, 0.11 * r]),
        plus(pt(u, 1), [0, 0, 0.11 * r]),
        pt(u, 1),
        k % 3 ? iron : c,
        k % 3 ? BRASS : FIRE
      )
    }
  }
}
export function shutter(b, r, h, c, lit, decorated = false) {
  let shape = [
    [-r, -0.37 * h],
    [-r, 0.27 * h],
    [-r * 0.68, 0.46 * h],
    [0, 0.51 * h],
    [0.68 * r, 0.46 * h],
    [r, 0.27 * h],
    [r, -0.37 * h],
    [0, -0.46 * h],
  ]
  b.plate(shape, 0, 0.38 * r, c, STONE, 0.09)
  b.plate(
    shape.map(([x, y]) => [x * 0.86, y * 0.91]),
    0.184 * r,
    0.139 * r,
    bronze,
    BRASS,
    0.063
  )
  b.plate(
    shape.map(([x, y]) => [x * 0.78, y * 0.88]),
    0.27 * r,
    0.14 * r,
    pale,
    STONE,
    0.08
  )
  for (let s of sides) {
    b.beam(
      [s * 0.53 * r, -0.27 * h, 0.35 * r],
      [s * 0.41 * r, 0.29 * h, 0.35 * r],
      r * 0.096,
      0.078 * r,
      iron,
      BRASS,
      0.51
    )
    b.beam(
      [s * 0.36 * r, -0.29 * h, 0.35 * r],
      [s * 0.29 * r, 0.27 * h, 0.35 * r],
      r * 0.052,
      0.049 * r,
      lit,
      GLOW,
      0.54
    )
    if (decorated) {
      for (let i = 0; i < 3; i++) pin(b, [s * r * 0.86, (i - 1) * 0.21 * h, 0.21 * r], 0.072 * r, iron)
      b.block([s * 0.74 * r, 0.29 * h, 0.27 * r], [r * 0.27, h * 0.071, r * 0.16], bronze, BRASS, 0.03 * r)
    }
  }
  b.ring([0, 0, r * 0.39], r * 0.29, r * 0.067, r * 0.11, bronze, BRASS, 4, 'z')
  b.disk([0, 0, r * 0.441], r * 0.151, r * 0.11, lit, GLOW, 4, 'z')
}
