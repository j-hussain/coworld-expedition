// Soots. Two levels of crane track follow the lip of the open excavation.
// The old rolling stock is gone. Some loaders and bleed valves still work.
import {
  Form,
  TAU,
  PI,
  sin,
  cos,
  mix,
  tint,
  random,
  STONE,
  BRASS,
  GLOW,
  FIRE,
  zero,
  around,
  plus,
  blend,
  minus,
} from './form.js'
import { terraces } from './terraces.js'
import { pavement as ground, pathDistance, pebble } from './ground.js'
import { iron, bronze, black, light } from './architecture.js'
const rust = 0x794231,
  cast = 0x44363a,
  silver = 0x8c7564,
  slab = 0x3a3336,
  coals = 0xe55121
const pair = [-1, 1]

function rail(b, a, d, c = rust, gap = 2) {
  const len = Math.hypot(...minus(d, a))
  let count = Math.ceil(len / gap)
  for (let k = 0; k <= count; k++) {
    let q = blend(a, d, k / count)
    b.beam(q, plus(q, [0, 1.48, 0]), 0.12, 0.12, c, BRASS, 0.81)
  }
  for (let y of [0.64, 1.42]) b.beam(plus(a, [0, y, 0]), plus(d, [0, y, 0]), 0.13, 0.14, c, BRASS)
}
function intake(b, x, y, z, s, h, rng) {
  b.at([x, y, z], 0, () => {
    b.block([0, h * 0.45, 0], [s + 0.31, h * 0.84, 2.1], black, BRASS, 0.16, 0.86)
    for (let side of pair) {
      b.block([side * s * 0.46, h * 0.49, 0.94], [s * 0.13, h, 0.62], rust, BRASS, 0.09, 0.79)
    }
    b.block([0, h * 0.51, 0.94], [s * 0.78, h * 0.63, 0.42], 0xee6525, FIRE)
    for (let i = 0; i < 5; i++) {
      let yy = h * (0.23 + i * 0.124)
      b.at(
        [0, yy, 1.36],
        0,
        () => {
          b.block(zero, [s * 0.77, 0.19 * h, 0.23], tint(cast, 0.87 + rng() * 0.3), BRASS, 0.043)
        },
        1,
        -0.93
      )
    }
    b.block([0, h * 0.91, 1.31], [s * 1.03, 0.14 * h, 0.86], silver, BRASS, 0.11)
  })
}
function funnel(b, x, y, z, r, h, c) {
  b.at([x, y, z], 0, () => {
    b.lathe(
      zero,
      [
        [r, 0],
        [r, h * 0.43],
        [0.71 * r, h * 0.53],
        [0.54 * r, h * 0.9],
        [0.73 * r, h * 0.96],
        [0.73 * r, h],
        [0.46 * r, h],
        [0.46 * r, h * 0.84],
      ],
      [c, rust, iron, c, rust, bronze, black],
      BRASS,
      12
    )
    for (let k of [0.19, 0.42, 0.54, 0.82, 0.97]) {
      let diameter = r * (k < 0.5 ? 1.16 : k === 0.82 ? 0.71 : 0.88)
      b.disk([0, h * k, 0], diameter, 0.39, black, BRASS, 12, 'y', 0)
      b.disk([0, h * k + 0.21, 0], diameter + 0.056, 0.12, silver, BRASS, 12, 'y', 0)
    }
    b.disk([0, h - 0.34, 0], r * 0.46, 0.1, coals, GLOW, 9)
    for (let k = 0; k < 6; k++) {
      let a = (TAU * k) / 6
      b.beam(
        around(a, r * 0.74, h * 0.56),
        around(a, r * 0.62, h * 0.89),
        0.25,
        0.26,
        tint(c, 1.21),
        BRASS,
        0.59
      )
    }
  })
}

// Compressor houses use a lower sheltered floor and an open upper gallery.
// Every buttress and service pipe fits on the existing foundation.
export function compressor(b, r, h, rng) {
  const ht = Math.min(15, h * 0.59)
  b.block([0, ht * 0.5 - 4, 0], [1.37 * r, ht + 8, 1.32 * r], slab, STONE, 0.39, 0.91)
  b.block([0, ht * 0.5, 0], [1.09 * r, ht, 0.98 * r], cast, BRASS, 0.39)
  const shift = rng() > 0.51 ? 1 : -1
  for (let j = 0; j < 4; j++) {
    b.at(zero, (j * PI) / 2, () => {
      for (let s of pair) {
        b.beam(
          [r * 0.59 * s, -2, r * 0.72],
          [r * 0.51 * s, ht + 1, r * 0.55],
          r * 0.19,
          r * 0.24,
          tint(cast, 1.33),
          STONE,
          0.74
        )
        b.beam(
          [r * 0.58 * s, -2, r * 0.82],
          [r * 0.51 * s, ht * 0.85, r * 0.7],
          0.71,
          0.81,
          rust,
          BRASS,
          0.61
        )
        b.block([s * r * 0.58, ht * 0.72, r * 0.62], [r * 0.27, 0.73, r * 0.39], silver, BRASS, 0.12)
        b.block(
          [s * r * 0.51, 1.73, r * 0.67],
          [r * 0.27, 5.11, r * 0.31],
          tint(slab, 1.26),
          STONE,
          0.27,
          0.71
        )
      }
      if (j % 2 === 0) {
        b.block([0, 1.21, r * 0.68], [r * 0.92, 6, 1.21], black, BRASS, 0.27)
        for (let k = 0; k < 8; k++)
          b.block([0, 3.7 - k * 0.51, r * 0.74], [r * 0.79, 0.36, 0.59], k % 3 ? cast : rust, BRASS, 0.04)
        for (let s of pair) {
          intake(b, s * 0.21 * r, ht * 0.43, 0.61 * r, r * 0.31, ht * 0.38, rng)
          b.block([s * 0.46 * r, 3.71, 0.73 * r], [0.44, 2.01, 0.76], coals, FIRE, 0.16)
        }
      } else {
        b.block([0, ht * 0.46, 0.66 * r], [r * 0.98, ht * 0.77, 0.67], black, STONE)
        for (let k = 0; k < 4; k++) {
          let x = (k - 1.5) * r * 0.21
          b.pipe(
            [
              [x, -3, r * 0.77],
              [x, ht * 0.56, r * 0.77],
              [x, ht * 0.61, r * 0.81],
              [x, ht * 0.89, r * 0.81],
              [x, ht + 0.72, 0.63 * r],
              [x, ht + 0.82, r * 0.14],
            ],
            0.65,
            k % 2 ? rust : cast,
            BRASS,
            8
          )
          for (let y of [1.82, ht * 0.53, ht * 0.67, ht + 1])
            b.disk([x, y, r * (y > ht ? 0.52 : 0.77)], 0.8, 0.39, bronze, BRASS, 9, 'y', 0)
        }
      }
      b.block([0, ht + 0.21, r * 0.689], [1.61 * r, 1.32, r * 0.31], iron, BRASS, 0.16)
      b.block([0, ht + 0.79, r * 0.77], [1.68 * r, 0.21, r * 0.27], silver, BRASS)
      rail(b, [-0.83 * r, ht + 0.92, r * 0.85], [0.83 * r, ht + 0.92, r * 0.85])
      for (let x of [-0.45, -0.21, 0, 0.21, 0.45])
        b.beam([x * r, ht - 1.96, r * 0.58], [x * r, ht + 0.29, 0.86 * r], 0.43, 0.53, rust, BRASS)
    })
  }
  // A sloping bank of exhaust stacks makes a sawtooth silhouette.
  for (let i = -1; i <= 1; i++) {
    const dx = shift * i * r * 0.39,
      y = (h - ht) * (1 - 0.19 * (i + 1))
    funnel(b, dx, ht, -0.14 * r, r * 0.19, y, cast)
  }
  b.pipe(
    [
      [-r * 0.54, ht, 0.47 * r],
      [-r * 0.54, ht + 3, 0.47 * r],
      [-0.49 * r, ht + 4, 0.47 * r],
      [0.42 * r, ht + 4, 0.47 * r],
      [0.54 * r, ht + 3, 0.47 * r],
      [r * 0.54, ht, 0.47 * r],
    ],
    0.89,
    bronze,
    BRASS,
    10
  )
  for (let x of [-0.31, -0.16, 0, 0.16, 0.31])
    b.disk([r * x, ht + 4, 0.47 * r], 1.13, 0.29, black, BRASS, 9, 'x', 0)
}

function bucket(b, r, h) {
  // A slotted lifting crucible with an inner lining and a toothed opening.
  const x = r * 0.34,
    y = h * 0.47,
    z = 3.44 * r
  b.at([0, y, z], 0, () => {
    b.lathe(
      zero,
      [
        [x, -x * 1.24],
        [x * 0.89, -x * 0.85],
        [x * 1.16, x * 0.72],
        [x * 1.19, x * 0.94],
        [x * 0.83, x * 0.94],
        [x * 0.67, -x * 0.79],
      ],
      [cast, iron, rust, bronze, black],
      BRASS,
      12
    )
    b.disk([0, x * 0.41, 0], x, 0.14, coals, FIRE, 14)
    for (let i = 0; i < 8; i++) {
      b.at(zero, (i * PI) / 4, () => {
        b.beam([0, -x * 1.51, x * 0.89], [0, x * 0.86, x * 1.11], x * 0.32, x * 0.26, bronze, BRASS, 0.97)
        b.beam([0, -x * 0.73, x * 0.89], [0, 0.47 * x, x * 1.09], x * 0.11, x * 0.12, coals, FIRE, 0.77)
      })
    }
    b.disk([0, x * 0.67, 0], x * 1.31, 0.63, black, BRASS, 12)
    for (let s of pair) {
      b.beam([x * 1.23 * s, -x * 0.06, 0], [s * x * 0.69, x * 1.66, 0], 0.81, 1.33, iron, BRASS, 0.67)
      b.disk([s * x * 1.13, 0, 0], 0.44 * x, 1.73, bronze, BRASS, 12, 'x')
    }
    b.block([0, x * 1.66, 0], [x * 1.69, 0.91, 1.48], cast, BRASS, 0.19)
  })
}

// Auxiliary counterweight guides and an overhead maintenance walkway.
// Scale matches the common crane boom used on the agricultural machinery.
export function loaders(b, r, h, hasBucket = true) {
  if (hasBucket) bucket(b, r, h)
  for (let s of pair) {
    const d = r * 0.49 * s
    for (let j = 0; j < 14; j++) {
      let z1 = (j * 0.393 - 1.76) * r,
        z2 = z1 + 0.393 * r
      let y1 = h * 0.85 + r * 0.19,
        y2 = h * 0.85 + r * 0.49
      b.beam([d, j % 2 ? y1 : y2, z1], [d, j % 2 ? y2 : y1, z2], r * 0.04, r * 0.041, bronze, BRASS, 0.82)
      if (j % 2 === 0) b.block([d, y1 - r * 0.09, z1], [r * 0.067, r * 0.28, 0.081 * r], cast, BRASS)
    }
    b.beam(
      [d, h * 0.85 + r * 0.49, -r * 1.76],
      [d, h * 0.85 + r * 0.49, r * 3.82],
      r * 0.051,
      r * 0.061,
      iron,
      BRASS
    )
    b.beam(
      [d, h * 0.85 - r * 0.21, -r * 1.76],
      [d, h * 0.85 - r * 0.21, r * 3.82],
      r * 0.048,
      r * 0.07,
      rust,
      BRASS
    )
    for (let j = 0; j < 6; j++) {
      let v = -r * (1.93 - j * 0.24)
      b.block(
        [s * 0.591 * r, h * 0.684, v],
        [0.14 * r, h * 0.37, 0.099 * r],
        tint(iron, 1.16),
        BRASS,
        0.099
      )
      b.block([s * 0.669 * r, h * 0.61, v], [0.025 * r, h * 0.12, 0.039 * r], coals, FIRE)
    }
    for (let f of [0.54, 0.72, 0.83]) {
      b.block([s * 0.61 * r, h * f, -1.24 * r], [0.19 * r, 0.063 * r, 1.57 * r], bronze, BRASS)
    }
    b.beam(
      [s * 0.61 * r, h * 0.16, 0],
      [s * 0.41 * r, h * 0.66, -0.56 * r],
      0.12 * r,
      0.12 * r,
      rust,
      BRASS,
      0.57
    )
    b.block([s * 0.48 * r, h * 0.48, 0], [0.31 * r, 0.34 * r, 0.59 * r], cast, BRASS, 0.17)
    b.disk([s * 0.32 * r, h * 0.84, r * 3.44], 0.21 * r, 0.26 * r, bronze, BRASS, 12, 'x')
  }
  b.block([0, h * 0.844, 3.79 * r], [r * 1.1, r * 0.43, r * 0.32], tint(cast, 1.18), BRASS, 0.19)
  b.block([0, h * 0.84, 3.98 * r], [r * 0.68, r * 0.061, r * 0.03], light, GLOW)
  b.block([0, h * 0.96, 0], [r * 1.27, 0.23 * r, r * 0.63], cast, BRASS, 0.22)
  for (let i = 0; i < 6; i++) {
    const y = h * (0.28 + i * 0.071)
    b.block([0, y, 0.1 * r], [r * (1.32 - i * 0.079), 0.46, 0.89 * r], iron, BRASS)
  }
}

// A recessed iron grating and a band of warm light visible underneath.
// Its top is flush enough to drive over. Line hazards remain above it.
function vent(b, x, z, angle, len, rng, flares) {
  let base = ground(x, z)
  const bed = (u, v, y = 0.04) => {
    const a = x + u * cos(angle) + v * sin(angle),
      d = z + v * cos(angle) - u * sin(angle)
    return [a, ground(a, d) + y, d]
  }
  const n = Math.max(3, Math.round(len / 0.77))
  for (let k = 0; k < n; k++) {
    const u = (k * len) / n - len * 0.5,
      v = ((k + 1) * len) / n - len * 0.5
    b.quad(bed(u, -0.71), bed(u, 0.71), bed(v, 0.71), bed(v, -0.71), black, BRASS)
    if (k > 0 && k < n - 1) {
      b.quad(
        bed(u, -0.45, 0.063),
        bed(u, 0.45, 0.063),
        bed(v, 0.45, 0.063),
        bed(v, -0.45, 0.063),
        tint(0xe44114, rng() * 0.56 + 0.54),
        FIRE
      )
      b.quad(
        bed(u, -0.61, 0.089),
        bed(u, 0.61, 0.089),
        bed(u + 0.31, 0.61, 0.089),
        bed(u + 0.31, -0.61, 0.089),
        cast,
        BRASS
      )
    }
    for (let s of pair)
      b.quad(
        bed(u, s * 0.51, 0.059),
        bed(u, s * 0.74, 0.059),
        bed(v, s * 0.74, 0.059),
        bed(v, s * 0.51, 0.059),
        bronze,
        BRASS
      )
  }
  flares.push({ p: [x, base + 0.38, z], size: 6.92, c: 0xff4513, strength: 0.34 })
}

// A ribbon follows the exact survey over broken ground. Crane tracks share
// a gauge. Skipped sleepers mark the ends of the collapsed sections.
function track(b, point, n, offset, rng, flares, hot) {
  const loc = (i, shift = 0, y = 0.068) => {
    let [x, z] = point(i, shift + offset)
    return [x, ground(x, z) + y, z]
  }
  let skip = 0
  for (let j = 0; j < n; j++) {
    const [x, , z] = loc(j)
    if (skip > 0) {
      skip--
      continue
    }
    if (x > -17 || z < 17 || x < -478 || z > 478 || (x + 251) ** 2 + (z - 363) ** 2 < 47 ** 2) continue
    if (rng() < 0.023) {
      skip = Math.floor(rng() * 12)
      continue
    }
    const next = loc(j + 1)
    let yaw = -Math.atan2(next[2] - z, next[0] - x)
    for (let k of [-1, 0]) {
      b.quad(
        loc(j, k * 2.15, 0.038),
        loc(j + 1, k * 2.15, 0.038),
        loc(j + 1, (k + 1) * 2.15, 0.038),
        loc(j, (k + 1) * 2.15, 0.038),
        k === 0 ? 0x362e30 : 0x443636,
        BRASS
      )
    }
    if (rng() < 0.92) {
      let col = tint(cast, 0.94 + rng() * 0.56)
      for (let k = -2; k < 2; k++) {
        const x = k * 1.21,
          d = x + 1.21
        b.quad(
          loc(j - 0.161, x, 0.094),
          loc(j + 0.161, x, 0.094),
          loc(j + 0.161, d, 0.094),
          loc(j - 0.161, d, 0.094),
          col,
          BRASS
        )
        b.quad(
          loc(j + 0.161, x, 0.094),
          loc(j + 0.161, d, 0.094),
          loc(j + 0.202, d, 0.013),
          loc(j + 0.202, x, 0.013),
          slab,
          BRASS,
          black
        )
        if (k === 0 || k === -1)
          b.quad(
            loc(j + 0.072, x, 0.109),
            loc(j + 0.121, x, 0.109),
            loc(j + 0.121, d, 0.109),
            loc(j + 0.072, d, 0.109),
            0x976649,
            BRASS
          )
      }
    }
    for (let s of pair) {
      const cut = j % 11 === 0 ? 0.039 : 0
      const steel = tint(silver, 0.79 + 0.193 * Math.sin(0.373 * j + 0.619))
      const bar = (a, y, v, h, t, u = t) => {
        const start = j + cut,
          end = j + 1
        b.quad(
          loc(start, a * s, y),
          loc(end, a * s, y),
          loc(end, v * s, h),
          loc(start, v * s, h),
          t,
          BRASS,
          u
        )
      }
      // Worn crown and folded flanges. An expansion slot breaks each
      // solid length and the sleepers are bolted on alternating sides.
      bar(1.47, 0.031, 1.606, 0.184, black, rust)
      bar(1.606, 0.184, 1.649, 0.219, bronze, 0xd6ac78)
      bar(1.649, 0.219, 1.774, 0.214, tint(steel, 1.41), steel)
      bar(1.774, 0.214, 1.863, 0.021, cast, black)
      if (j % 3 === 0) {
        b.block(loc(j, s * 1.67, 0.103), [0.53, 0.147, 0.59], rust, BRASS)
        const bit = s * (j % 6 === 0 ? 1.362 : 1.978)
        b.block(loc(j, bit, 0.116), [0.249, 0.158, 0.239], iron, BRASS)
        b.quad(
          loc(j - 0.062, bit - 0.063, 0.204),
          loc(j + 0.049, bit - 0.063, 0.204),
          loc(j + 0.049, bit + 0.071, 0.204),
          loc(j - 0.062, bit + 0.071, 0.204),
          silver,
          BRASS
        )
      }
      if (hot && j % 16 < 6) {
        let u = s * 0.89
        b.quad(
          loc(j, u, 0.089),
          loc(j + 1, u, 0.089),
          loc(j + 1, u + 0.091, 0.089),
          loc(j, u + 0.091, 0.089),
          0xb05623,
          GLOW
        )
      }
    }
    if (j % 39 === 11) {
      const s = rng() < 0.5 ? -1 : 1
      const [u, , v] = loc(j, 6.1 * s)
      vent(b, u, v, yaw, 6.3, rng, flares)
    }
  }
}

function casting(b, x, z, rng) {
  const y = ground(x, z),
    phi = rng() * TAU
  // A small section of a disassembled ingot tray. The heavy edge is
  // half buried, and broken off battens lie scattered along its length.
  let w = 0.69 + rng() * 1.14
  b.at(
    [x, y - 0.21, z],
    phi,
    () => {
      b.block(zero, [w * 2, 0.34, w * 1.64], iron, BRASS, 0.12, 0.73)
      for (let i = -1; i <= 1; i++) {
        b.block(
          [i * w * 0.47, 0.18, 0],
          [w * 0.23, 0.17, w * 1.52],
          tint(rust, 0.83 + rng() * 0.52),
          BRASS,
          0.06
        )
        if (i === 0) b.disk([0, 0.24, 0], w * 0.31, 0.157, black, BRASS, 7)
      }
      for (let s of pair) b.block([0, 0.22, s * w * 0.59], [w * 1.72, 0.18, 0.14], cast, BRASS)
    },
    1,
    rng() * 0.27 - 0.13,
    rng() * 0.24 - 0.12
  )
}
export function industrialTrace(parent, mat, flares, emitters) {
  const lining = terraces(parent, mat)
  const rng = random(370198)
  const cells = []
  for (let [radius, begin, end] of [
    [71, 0.66, 2.48],
    [71, 2.56, 5.74],
    [111, 0.82, 3.61],
    [111, 3.77, 4.87],
    [159, 0.47, 2.06],
    [159, 2.14, 3.6],
    [169, 4.05, 5.34],
    [205, 0.23, 1.66],
  ]) {
    const n = Math.ceil(((end - begin) * radius) / 1.62),
      b = new Form()
    const path = (i, offset) => {
      let angle = mix(begin, end, i / n)
      return [-280 + (radius + offset) * sin(angle), 253 + (radius + offset) * cos(angle)]
    }
    track(b, path, n, 0, rng, flares, radius === 71)
    cells.push(b.build(parent, mat, false))
  }
  // A single siding drops from the converter towards the dry dock.
  for (let [x, z, a, c] of [
    [-436, 218, -90, 403],
    [-373, 419, -294, 393],
    [-305, 312, -116, 191],
    [-53, 149, -189, 117],
  ]) {
    const n = Math.ceil(Math.hypot(a - x, c - z) / 1.48),
      b = new Form(),
      theta = Math.atan2(c - z, a - x)
    track(
      b,
      (i, offset) => [mix(x, a, i / n) - sin(theta) * offset, mix(z, c, i / n) + cos(theta) * offset],
      n,
      0,
      rng,
      flares,
      true
    )
    cells.push(b.build(parent, mat, false))
  }
  // Inclined marshalling tracks leave each spillway and connect to the
  // upper circuit. Castings frame the tracks all the way up the bare slope.
  const rampRng = random(3733)
  for (const [x, z, a, c] of [
    [-109, 23, -132, 94],
    [-317, 23, -318, 108],
    [-23, 109, -129, 96],
    [-23, 317, -136, 315],
  ]) {
    const n = Math.ceil(Math.hypot(a - x, c - z) / 1.24),
      b = new Form(),
      theta = Math.atan2(c - z, a - x)
    const ramp = (i, offset) => [
      mix(x, a, i / n) - sin(theta) * offset,
      mix(z, c, i / n) + cos(theta) * offset,
    ]
    track(b, ramp, n, 0, rampRng, flares, true)
    for (let i = 7; i < n; i += 13)
      for (let m of pair) {
        const [u, v] = ramp(i, (4.3 + rampRng() * 5.6) * m)
        casting(b, u, v, rampRng)
        for (let j = 0; j < 15; j++) {
          const t = u + rampRng() * 6 - 3,
            s = v + rampRng() * 5 - 2.5,
            r = 0.234 + rampRng() * 0.771
          pebble(
            b,
            t,
            ground(t, s) - 0.061,
            s,
            r,
            r * 0.493,
            tint(cast, 0.697 + rampRng() * 0.576),
            rampRng,
            5
          )
        }
      }
    cells.push(b.build(parent, mat, false))
  }
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      const b = new Form()
      for (let k = 0; k < 15; k++) {
        let x = -26 - (i + rng()) * 111,
          z = 26 + (j + rng()) * 111
        if (pathDistance(x, z) < 4.9 || (x + 251) ** 2 + (z - 363) ** 2 < 48 ** 2) continue
        if (rng() < 0.19) vent(b, x, z, rng() * 3, 3.67 + rng() * 6, rng, flares)
        else casting(b, x, z, rng)
        const r = 1 + rng() * 1.21
        for (let l = 0; l < 12; l++) {
          let a = x + (rng() - 0.5) * 7,
            bz = z + (rng() - 0.5) * 7
          let w = r * (0.12 + 0.44 * rng()),
            d = w * (0.12 + 0.43 * rng())
          pebble(b, a, ground(a, bz) - 0.081, bz, w, d, tint(cast, 0.41 + 0.63 * rng()), rng, 5)
        }
      }
      if (b.p.length) cells.push(b.build(parent, mat, false))
    }
  return (x, z) => {
    lining(x, z)
    for (let mesh of cells) {
      const v = mesh.geometry.boundingSphere
      mesh.visible = (v.center.x - x) ** 2 + (v.center.z - z) ** 2 < (v.radius + 157) ** 2
    }
  }
}
