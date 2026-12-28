// A six-stroke portable injector. Its state comes entirely from the owner's
// public zone record so a seek does not have to reproduce a particle history.
import {
  zero,
  group,
  TAU,
  sin,
  cos,
  smooth,
  clamp,
  plus,
  around,
  BRASS,
  ENAMEL,
  GLOW,
  GLASS,
} from '../form.js'
import { part, bronze, brass, iron, bone, pearl, ink } from './workshop.js'

const patina = 0x167369,
  leaf = 0x60bb9e,
  copper = 0xb46f44,
  tube = 0x5bffc1
export function service(parent, mat) {
  const root = group(parent)
  root.visible = false
  // A toothed collar, three low outriggers and individual check valves.
  part(root, mat, 'plate', zero, (b) => {
    b.lathe(
      zero,
      [
        [0, -0.17],
        [0.299, -0.16],
        [0.39, 0.09],
        [0.42, 0.14],
        [0.42, 0.21],
        [0.34, 0.24],
        [0.283, 0.25],
        [0.265, 0.33],
        [0, 0.33],
      ],
      [iron, ink, bronze, brass, pearl, iron, bronze, ink],
      BRASS,
      18
    )
    for (let k = 0; k < 3; k++)
      b.at(zero, (k * TAU) / 3, () => {
        b.pipe(
          [
            [0, 0.197, 0.29],
            [0, 0.221, 0.447],
            [0, 0.101, 0.654],
          ],
          0.071,
          iron,
          BRASS,
          6
        )
        b.lathe(
          [0, 0, 0.64],
          [
            [0.077, -0.19],
            [0.127, 0.009],
            [0.129, 0.121],
            [0.106, 0.18],
            [0.068, 0.18],
            [0.054, 0.192],
            [0, 0.192],
          ],
          [iron, bronze, bone, patina, brass, tube],
          [BRASS, BRASS, ENAMEL, ENAMEL, BRASS, GLOW],
          8
        )
        b.block([0, 0.249, 0.359], [0.143, 0.061, 0.192], pearl, ENAMEL, 0.019)
        b.pipe(
          [
            [0.06, 0.239, 0.29],
            [0.227, 0.33, 0.316],
            [0.31, 0.19, 0.27],
            [0.32, 0.147, 0.154],
          ],
          0.025,
          copper,
          BRASS,
          6
        )
        for (let s of [-1, 1]) b.block([s * 0.144, 0.18, 0.372], [0.067, 0.046, 0.051], ink, BRASS)
      })
  })
  const spindle = part(root, mat, 'spindle', [0, 0.23, 0], (b) => {
    b.disk([0, 0.269, 0], 0.114, 0.598, tube, GLOW, 12)
    for (let i = 0; i < 5; i++) {
      b.ring([0, 0.056 + i * 0.097, 0], 0.183, 0.082, 0.058, bronze, BRASS, 12)
    }
    for (let i = 0; i < 3; i++)
      b.at(zero, (i * TAU) / 3, () => {
        b.pipe(
          [
            [0, 0, 0.19],
            [0, 0.118, 0.221],
            [0, 0.419, 0.217],
            [0, 0.547, 0.151],
          ],
          0.046,
          patina,
          ENAMEL,
          8
        )
        b.pipe(
          [
            [0, 0, 0.173],
            [0.089, 0.347, 0.137],
            [0.053, 0.461, 0.137],
          ],
          0.024,
          brass,
          BRASS,
          6
        )
      })
  })
  const carousel = part(root, mat, 'carousel', [0, 0.82, 0], (b) => {
    b.lathe(
      zero,
      [
        [0, -0.105],
        [0.175, -0.094],
        [0.25, 0.005],
        [0.236, 0.086],
        [0.175, 0.101],
        [0.131, 0.108],
        [0.092, 0.13],
        [0.062, 0.134],
        [0, 0.134],
      ],
      [iron, bronze, brass, patina, bone, brass, ink, tube],
      [BRASS, BRASS, BRASS, ENAMEL, ENAMEL, BRASS, BRASS, GLOW],
      18
    )
    for (let i = 0; i < 3; i++) {
      const a = (i * TAU) / 3 + 0.11
      b.ring([0, 0.103, 0], 0.327, 0.064, 0.102, pearl, ENAMEL, 5, 'y', a, a + 1.72)
      b.ring([0, 0.099, 0], 0.335, 0.034, 0.033, tube, GLOW, 4, 'y', a + 0.21, a + 1.46)
      b.at(zero, a + 0.81, () => {
        // Hinged enamel vanes echo the twin reclaim hoods of the carrier.
        const rows = [
          [0.156, 0.243, 0.077],
          [0.211, 0.329, 0.111],
          [0.389, 0.433, 0.125],
          [0.472, 0.403, 0.084],
          [0.508, 0.313, 0.057],
        ]
        const horns = rows.map(([y, z, w]) => [
          [-w, y, z],
          [0, y + 0.014, z + 0.036],
          [w, y, z],
        ])
        b.join(horns, [bronze, patina, pearl, leaf], [BRASS, ENAMEL, ENAMEL, ENAMEL], false)
        for (const side of [0, 2])
          b.pipe(
            horns.map((row) => row[side]),
            0.021,
            brass,
            BRASS,
            6
          )
        b.pipe(
          horns.slice(1).map((row) => row[1]),
          0.017,
          tube,
          GLOW,
          5
        )
        b.block([0, 0.066, 0.226], [0.082, 0.061, 0.18], iron, BRASS, 0.016)
        b.disk([0, 0.188, 0.28], 0.04, 0.096, brass, BRASS, 7)
        b.disk([0, 0.239, 0.28], 0.027, 0.044, tube, GLOW, 7)
      })
    }
  })
  const vial = part(root, mat, 'vial', [0, 0.87, 0], (b) => {
    b.lathe(
      zero,
      [
        [0.044, 0],
        [0.094, 0.049],
        [0.11, 0.17],
        [0.091, 0.341],
        [0.076, 0.43],
        [0.051, 0.44],
        [0, 0.45],
      ],
      [brass, leaf, tube, pearl, copper, patina],
      [BRASS, ENAMEL, GLOW, ENAMEL, BRASS, GLASS],
      10
    )
    for (let k = 0; k < 3; k++)
      b.at(zero, (k * TAU) / 3, () => {
        b.pipe(
          [
            [0, 0.023, 0.089],
            [0, 0.163, 0.136],
            [0, 0.261, 0.111],
            [0, 0.367, 0.086],
          ],
          0.013,
          brass,
          BRASS,
          5
        )
      })
  })
  return {
    root,
    update(zone, tick, floor) {
      root.visible = !!zone
      if (!zone) return
      const [[x, z], until, base, start = until - 181] = zone
      const age = tick - start
      const extend = smooth(1, 12, age) * smooth(0, 7, until - tick)
      const cycle = (age % 30) / 30
      const pump = smooth(0.07, 0.85, cycle) * (1 - smooth(0.85, 1, cycle))
      root.position.set(x, base ?? floor(x, z), z)
      root.rotation.y = x * 0.71 + z * 0.32
      spindle.scale.y = 0.116 + 0.87 * extend
      carousel.scale.y = 0.281 + 0.719 * extend
      carousel.position.y = 0.25 + 0.547 * spindle.scale.y
      carousel.rotation.y = 0.019 * age + (TAU / 3) * (Math.floor(age / 30) + smooth(0.02, 0.36, cycle))
      vial.position.y = carousel.position.y + 0.06
      vial.scale.y = (0.34 + 0.66 * pump) * extend + 0.025
    },
  }
}

// A diverted pulse advances expiry, leaving the current piston stroke
// and the next ordinary repair at the original phase.
export function inWinding(p, tick) {
  if (!p.zone || p.travel || !p.hp) return false
  const [[x, z], until, h] = p.zone
  return until > tick + 31 && Math.hypot(p.pos[0] - x, p.pos[1] - z) <= 5 && Math.abs(p.height - h) <= 5
}
export function fieldPulse(fx, p, w, tick, own = false) {
  const [pos, until, base, start = until - 181] = p.zone
  const age = tick - start
  const k = clamp(age / 13) * clamp((until - tick) / 7)
  const pulse = ((age % 30) + 30) % 30
  const stroke = 1 - smooth(0.2, 10, pulse)
  const at = [pos[0], (base ?? fx.ground(...pos)) + 0.98, pos[1]]
  const radius = 9
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12
    fx.ring(pos, radius, 0.077, tube, 0.53 * k, a + 0.021, a + 0.49, 0.142)
    fx.ring(pos, radius, 0.25, tube, 0.23 * k, a + 0.092, a + 0.122, 0.148)
  }
  fx.ring(pos, radius * smooth(0, 24, pulse), 0.21, tube, 0.29 * k * (1 - smooth(13, 25, pulse)))
  fx.point(at, 1.12 + stroke, tube, 0.42 * k)
  if (own && until > tick + 31) {
    const live = inWinding(p, tick)
    const hue = 0xffcc75
    for (let j = 0; j < 10; j++) {
      const a = (j * TAU) / 10 + (0.213 * age) / 30
      fx.ring(pos, 5, 0.089, hue, (live ? 0.74 : 0.44) * k, a + 0.07, a + 0.54, 0.137)
    }
    if (live && age > 2) {
      const target = [p.pos[0], p.height + 0.619, p.pos[1]]
      fx.beam(at, target, 0.051, hue, 0.62 * k)
      fx.point(at, 1.49, hue, 0.53 * k)
    }
  }
  for (let i = 0; i < 3; i++) {
    const a = (i * TAU) / 3 + age * 0.019
    const point = plus(at, around(a, 0.29 + 0.12 * sin(age * 0.212), 0.1 + 0.11 * cos(age * 0.212)))
    fx.point(point, 0.47, tube, 0.72 * k)
  }
  if (age < 30 || stroke <= 0) return
  for (const ally of w.team) {
    if (!ally.hp || ally.travel || Math.abs(ally.height - (at[1] - 0.98)) > 5) continue
    if (Math.hypot(ally.pos[0] - pos[0], ally.pos[1] - pos[1]) > 9) continue
    const end = [ally.pos[0], ally.height + 0.8, ally.pos[1]]
    fx.arc(at, end, 0.055, tube, 0.67 * stroke, tick / 30, 0.15)
  }
}
