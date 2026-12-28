// Monuma. The masonry encloses lifts, instrument stacks and cisterns. The
// remaining hydraulic equipment is still connected below the waterline.
import {
  Form,
  PI,
  TAU,
  sin,
  cos,
  zero,
  plus,
  tint,
  random,
  STONE,
  WET,
  BRASS,
  GLASS,
  GLOW,
} from './form.js'
import { map, ground, pavement, paths } from './ground.js'
import { hanging, cypress, overgrowth, spray } from './foliage.js'
import { debris } from './quays.js'
import { drape } from './pennons.js'
import { bronze, iron, black, gold } from './architecture.js'

const slab = 0x88756a,
  coping = 0xb39b7b,
  seal = 0x174441,
  verde = 0x47625b
const dark = 0x25262c,
  red = 0x8b271b,
  ice = 0x78efda,
  drift = 0x8e4220
const pair = [-1, 1]

// Inset bays have broad splayed stone reveals over unlit blue-black glass.
// Draw recessed faces as closed surfaces instead of open strips.
export function bay(b, x, y, z, w, h, style, rng) {
  const rim = style === 1 ? bronze : coping
  const inside = style === 2 ? 0x2c3438 : dark
  const back = z - 0.095 * w
  const frame = (a, r) => [
    [x - w * a, y, r],
    [x - w * a, y + h * 0.82, r],
    [x - w * a * 0.58, y + h, r],
    [x + w * a * 0.57, y + h, r],
    [x + w * a, y + h * 0.82, r],
    [x + w * a, y, r],
  ]
  b.cap(frame(0.5, back), inside, GLASS)
  b.join([frame(0.5, back), frame(0.57, z), frame(0.62, z - 0.035 * w)], [0x55463c, rim], [STONE, BRASS])
  b.block([x, y, z], [w * 1.38, 0.17, w * 0.43], coping)
  const divide = style === 1 ? 0.36 : 0.65
  b.block([x, y + h * divide, back + 0.025], [w, 0.12, 0.115], bronze, BRASS)
  if (style === 2) {
    b.block([x, y + h * 0.45, back + 0.03], [w * 0.12, h * 0.94, 0.2], verde, BRASS)
  } else if (rng() < 0.44) {
    const a = [x - 0.47 * w, y + 0.07 * h, z],
      d = [x + 0.37 * w, y + h * 0.85, z]
    b.beam(a, d, 0.084, 0.09, iron, BRASS)
  }
  if (rng() < 0.06) b.block([x, y + h * 0.81, z], [0.27 * w, 0.061, 0.042], 0xffbc6c, GLOW)
}

function lintel(b, y, w, z, c) {
  b.plate(
    [
      [-0.55 * w, y - 0.37],
      [-0.45 * w, y + 0.28],
      [0.46 * w, y + 0.28],
      [0.54 * w, y - 0.37],
    ],
    z,
    0.46,
    c,
    STONE,
    0.11
  )
  b.block([0, y - 0.36, z - 0.06], [w * 0.97, 0.19, 0.56], bronze, BRASS)
  b.block([0, y + 0.31, z - 0.05], [w * 1.12, 0.14, 0.74], tint(c, 1.27))
}

// Locked blast doors. The treatment repeats at different scales on the
// collapsed piers, the keep and the floodgate control towers.
function threshold(b, width, height, depth, lit) {
  const w = width * 0.5,
    h = height
  const outline = [
    [-w, -5],
    [-w, h * 0.74],
    [-0.65 * w, h],
    [0.65 * w, h],
    [w, h * 0.74],
    [w, -5],
  ]
  b.plate(outline, depth, 0.27, dark, BRASS)
  for (let side of pair) {
    let d = depth + 0.17
    const wall = [0.087, 0.87, 0.87, 0.53, 0.087].map((x, i) => [
      side * x * w,
      [-3, -3, 0.71 * h, 0.93 * h, 0.93 * h][i],
    ])
    b.plate(wall, d, 0.14, seal, BRASS, 0.12)
    b.beam([side * w, -6, d], [side * w, h * 0.735, d], w * 0.26, w * 0.27, tint(slab, 1.1), STONE, 0.88)
    b.beam([side * w, 0.726 * h, d], [side * w * 0.6, h, d], w * 0.21, w * 0.29, coping, STONE)
    b.beam(
      [side * w * 0.76, 0.17 * h, d + 0.12],
      [side * 0.08 * w, 0.48 * h, d + 0.12],
      0.13,
      0.08,
      bronze,
      BRASS
    )
    b.beam(
      [side * w * 0.76, 0.74 * h, d + 0.12],
      [side * 0.08 * w, 0.46 * h, d + 0.12],
      0.13,
      0.08,
      bronze,
      BRASS
    )
    b.block([side * w * 0.925, h * 0.35, d + 0.24], [0.081, h * 0.73, 0.11], bronze, BRASS)
  }
  b.block([0, 0.42 * h, depth + 0.18], [w * 0.14, 0.83 * h, 0.045], dark, BRASS)
  const lock = [0, h * 0.48, depth + 0.34]
  b.lathe(
    lock,
    [
      [0, 0],
      [w * 0.21, 0],
      [w * 0.28, 0.09],
      [w * 0.37, 0.09],
      [w * 0.43, -0.18],
    ],
    [verde, black, bronze, iron],
    BRASS,
    12,
    'z'
  )
  b.disk(plus(lock, [0, 0, 0.12]), 0.13 * w, 0.19, iron, BRASS, 10, 'z', 0)
  for (let i = 0; i < 3; i++) {
    b.lathe(
      plus(lock, [0, 0, 0.127]),
      [
        [w * 0.26, 0],
        [w * 0.291, 0],
      ],
      lit ? 0x3a897b : bronze,
      lit ? GLOW : BRASS,
      6,
      'z',
      0.24 + (TAU * i) / 3,
      (TAU * (i + 1)) / 3
    )
  }
  lintel(b, h + 0.24, width * 1.2, depth + 0.13, tint(slab, 1.21))
}

export function balcony(b, r, y, z, rng, leaves) {
  const w = r * 1.1,
    d = 0.215 * r
  b.block([0, y, z + 0.32 * d], [w, 0.54, d], tint(slab, 0.81), STONE, 0.075, 0.96)
  b.block([0, y + 0.29, z + 0.32 * d], [w * 1.04, 0.17, d * 1.045], coping, WET)
  b.block([0, y + 0.1, z + 0.85 * d], [w, 0.12, 0.16], bronze, BRASS)
  for (let s of pair) {
    b.beam(
      [s * w * 0.37, y - 2.2, z - 0.06],
      [s * w * 0.37, y - 0.19, z + d * 0.68],
      0.29,
      0.33,
      verde,
      BRASS
    )
    b.beam(
      [s * w * 0.48, y + 1.24, z - 0.11],
      [s * w * 0.48, y + 1.24, z + 0.75 * d],
      0.09,
      0.09,
      bronze,
      BRASS
    )
    b.block([s * w * 0.48, y + 0.71, z + 0.75 * d], [0.28, 0.94, 0.28], slab)
    b.block([s * w * 0.48, y + 1.24, z + 0.75 * d], [0.38, 0.24, 0.38], coping)
  }
  const cut = rng() < 0.42 ? 1 : rng() < 0.69 ? 2 : 0
  for (let j = 0; j < 4; j++) {
    const x = w * (-0.48 + j * 0.24)
    if (cut === j + 1) continue
    b.block([x + w * 0.12, y + 1.236, z + 0.75 * d], [w * 0.244, 0.09, 0.09], bronze, BRASS)
    for (let k = 0; k < 3; k++)
      b.block([x + w * 0.08 * k, y + 0.81, z + 0.75 * d], [0.068, 0.86, 0.08], verde, BRASS)
  }
  if (leaves)
    hanging(b, [(rng() - 0.5) * w * 0.52, y + 0.41, z + d * 0.84], 0.56 * w, r * 0.71, leaves, rng, 10)
}

function crown(b, r, h, kind, rng) {
  // The low archive has lost its roof. The tall lift houses have two
  // unequal towers. Split rows of parapets shade a belt of old planters.
  b.block([0, h - 0.12, 0], [r * 1.32, 1.06, r * 1.32], slab, STONE, 0.17)
  b.block([0, h + 0.44, 0], [r * 1.19, 0.15, r * 1.19], 0x473e32, WET)
  if (kind === 0 || kind === 2) {
    const size = r * 0.46
    for (let s of pair) {
      const upper = r * (s === 1 ? 0.92 : 0.56)
      b.block(
        [s * 0.27 * r, h + upper * 0.45, -r * 0.12],
        [size, upper, size * 1.47],
        slab,
        STONE,
        0.16,
        0.83
      )
      b.block([s * 0.27 * r, h + upper * 0.96, -r * 0.12], [size * 1.03, 0.48, size * 1.4], coping)
      b.block(
        [s * 0.27 * r, h + upper * 0.61, r * 0.19],
        [size * 0.56, upper * 0.41, size * 0.17],
        dark,
        BRASS
      )
      for (let i = -1; i < 2; i++)
        b.block(
          [(s * 0.27 + i * 0.084) * r, h + upper * 0.64, r * 0.24],
          [0.16, upper * 0.58, 0.34],
          bronze,
          BRASS
        )
    }
  } else {
    const leaf = kind === 1 ? 0xba471e : 0x977530
    overgrowth(b, [-0.07 * r, h + 0.28, -0.11 * r], 0.49 * r, 0.84 * r, rng, leaf, 0x34282a, false)
    cypress(b, [0.43 * r, h + 0.42, 0.33 * r], 0.63 * r, 0.085 * r, 0x252a22, rng)
  }
  for (let n = 0; n < 4; n++)
    b.at([0, h, 0], (n * PI) / 2, () => {
      const end = 2 + Math.floor(rng() * 6)
      for (let k = 0; k < end; k++) {
        const x = (k - 3) * r * 0.175
        b.block(
          [x, 0.38, 0.561 * r],
          [r * 0.17, 0.55 + rng() * 2, 0.13 * r],
          tint(slab, 0.89 + 0.23 * rng()),
          STONE,
          0.065,
          0.93
        )
      }
      if (n % 2 === 0) hanging(b, [0.21 * r, 0.45, 0.66 * r], r * 0.61, r * 0.41, drift, rng, 8)
    })
}

const plans = { 188: 0, 163: 1, 308: 2, 105: 3, 164: 0, 362: 1, 414: 2 }
export function residence(b, r, h, x, rng) {
  const kind = plans[x] ?? 1
  const stone = [0x7b6a61, 0x807365, 0x776861, 0x705854][kind]
  const step = h / Math.max(2, Math.round(h / 7.7)),
    w = r * 1.17
  b.block([0, (h - 12) * 0.5, 0], [w, h + 12, w], stone)
  b.block([0, -4.34, 0], [r * 1.411, 10, r * 1.411], 0x544844, STONE, 0.28, 0.93)
  for (let n = 0; n < 4; n++)
    b.at(zero, (n * PI) / 2, () => {
      const z = w * 0.5
      // Each corner rib is shared by two adjacent facades.
      const high = h + r * (n === kind ? 0.39 : rng() * 0.17)
      b.beam(
        [r * 0.531, -7, r * 0.531],
        [r * 0.53, high, r * 0.53],
        0.273 * r,
        0.27 * r,
        tint(stone, 0.91),
        STONE,
        0.69
      )
      b.block([r * 0.53, high, r * 0.53], [r * 0.215, 0.66, r * 0.215], coping, STONE, 0.08)
      b.beam(
        [r * 0.464, -3, r * 0.694],
        [r * 0.47, high * 0.94, r * 0.624],
        r * 0.047,
        r * 0.049,
        bronze,
        BRASS
      )
      for (let k = 0; k < Math.round(h / step); k++) {
        const y = step * k
        b.block([0, y, z], [w * 1.04, 0.53, 0.19 * r], tint(stone, 1.18))
        if (k === 0 && n % 2 === 0) {
          threshold(b, 0.55 * r, step * 0.76, z + 0.14, n === 0 && kind % 2 === 0)
          continue
        }
        const count = r > 10 ? 4 : 3
        for (let j = 0; j < count; j++) {
          const width = (r * 0.79) / count
          bay(
            b,
            (j - (count - 1) * 0.5) * width,
            y + step * 0.18,
            z + width * 0.092,
            width * 0.64,
            step * 0.54,
            (kind + n) % 3,
            rng
          )
        }
        if (k === 1 + (n % 2) || (k > 2 && (n + k + kind) % 3 === 0)) {
          balcony(b, r, y + 0.22, z, rng, rng() < 0.52 ? drift : 0x565323)
        } else if (k > 0) {
          b.block([0, y - 0.21, z + 0.046 * r], [r * 1.09, 0.16, 0.077 * r], bronze, BRASS)
        }
      }
      if ((n + kind) % 4 === 2)
        drape(b, [0.17 * r, h, r * 0.762], r * 0.25, Math.min(h * 0.76, 1.24 * r), red, rng)
    })
  crown(b, r, h, kind, rng)
}

// Twin hydraulic stops, a paddle rotor and an overflow grating. Its bearings
// sit in the same circular footprint that blocks movement and projectiles.
export function sluice(b, wheel, r, h, rng) {
  const y = h * 0.51
  b.block([0, h * 0.32 - 6, -0.28 * r], [1.36 * r, h * 0.64 + 12, r * 0.79], slab, STONE, 0.41, 0.82)
  b.block([0, h * 0.72, -0.32 * r], [r * 0.82, h * 0.24, r * 0.63], tint(slab, 0.89), STONE, 0.61, 0.78)
  b.block([0, h * 0.86, -0.31 * r], [r * 0.81, 1.3, r * 0.67], coping, STONE, 0.17)
  b.block([0, h * 0.48, -0.731 * r], [r * 0.92, h * 0.51, r * 0.19], verde, BRASS)
  for (let i = -4; i <= 4; i++) {
    b.block([r * i * 0.095, h * 0.47, -0.836 * r], [0.032 * r, h * 0.49, r * 0.05], black, BRASS)
    b.block([r * i * 0.095, h * 0.49, -0.868 * r], [0.012 * r, h * 0.52, r * 0.03], bronze, BRASS)
  }
  for (let s of pair) {
    const x = s * r * 0.69
    b.beam([x, -6, -0.088 * r], [x, h * 0.69, -0.088 * r], r * 0.27, r * 0.486, slab, STONE, 0.72)
    b.block([x, h * 0.68, -0.088 * r], [r * 0.31, 1.6, r * 0.483], coping, STONE, 0.34)
    b.block([x, h * 0.32, 0.106 * r], [r * 0.14, h * 0.72, r * 0.084], iron, BRASS)
    for (let k = 0; k < 6; k++) {
      const a = [x, h * (0.05 + 0.087 * k), 0.147 * r]
      b.block(a, [0.13 * r, 0.49, 0.06 * r], bronze, BRASS)
    }
    b.pipe(
      [
        [x, -6, -0.47 * r],
        [x, y * 0.61, -0.47 * r],
        [x * 0.92, y * 0.88, -0.28 * r],
        [x, y, 0],
      ],
      0.108 * r,
      verde,
      BRASS,
      12
    )
    for (let k of [0.1, 0.24, 0.53])
      b.disk([x, y * k, -0.47 * r], r * 0.135, 0.78, bronze, BRASS, 12, 'y', 0)
    // Both pressure mains meet a side housing outside the impeller.
    b.block([s * r * 0.842, h * 0.56, -0.063 * r], [0.436 * r, 0.396 * r, 0.412 * r], iron, BRASS, 0.63)
    b.block([s * r * 0.87, h * 0.65, -0.063 * r], [0.461 * r, 0.058 * r, 0.467 * r], coping, STONE, 0.217)
    b.block([s * r * 0.953, h * 0.535, 0.168 * r], [0.213 * r, 0.359 * r, 0.136 * r], slab, STONE, 0.191)
    b.disk([s * r * 0.933, h * 0.56, 0.235 * r], 0.107 * r, 0.024 * r, bronze, BRASS, 12, 'z')
    b.disk([s * r * 0.933, h * 0.56, 0.257 * r], 0.051 * r, 0.026 * r, verde, BRASS, 10, 'z')
    hanging(b, [s * r * 0.966, h * 0.56, r * 0.217], 0.204 * r, r * 0.73, drift, rng, 11)
    b.beam([x, -2, 0.746 * r], [x * 0.55, y, 0.77 * r], r * 0.19, r * 0.16, slab, STONE, 0.71)
    b.beam([x * 0.55, y, 0.77 * r], [0, y, 0.774 * r], r * 0.127, r * 0.16, bronze, BRASS)
  }
  b.disk([0, y, 0.49 * r], r * 0.089, r, iron, BRASS, 12, 'z')
  b.disk([0, y, 0.83 * r], r * 0.19, r * 0.12, bronze, BRASS, 16, 'z')
  b.disk([0, y, 0.9 * r], r * 0.052, 0.21, ice, GLOW, 12, 'z')
  b.at([0, 0, 0], PI, () => threshold(b, 0.4 * r, h * 0.23, 0.75 * r, false))
  for (let i = 0; i < 5; i++) bay(b, (i - 2) * r * 0.13, h * 0.713, 0.019 * r, r * 0.073, h * 0.091, 1, rng)
  overgrowth(b, [0, h * 0.84, -0.41 * r], 0.34 * r, 0.52 * r, rng, red, 0x41332a, false)
  for (let s of pair) {
    wheel.ring([0, 0, s * r * 0.129], r * 0.78, 0.104 * r, 0.071 * r, bronze, BRASS, 32, 'z')
    wheel.ring([0, 0, s * r * 0.18], r * 0.715, 0.022 * r, 0.056 * r, verde, BRASS, 32, 'z')
  }
  wheel.disk([0, 0, 0], r * 0.232, 0.42 * r, iron, BRASS, 16, 'z')
  for (let i = 0; i < 16; i++)
    wheel.at(
      zero,
      0,
      () => {
        wheel.block(
          [0, r * 0.711, 0],
          [r * 0.244, r * 0.055, r * 0.39],
          i % 3 === 0 ? bronze : verde,
          BRASS,
          0.14
        )
        if (i % 2 === 0)
          wheel.beam(
            [-0.09 * r, r * 0.16, 0],
            [0.14 * r, r * 0.73, 0],
            r * 0.119,
            r * 0.19,
            iron,
            BRASS,
            0.61
          )
      },
      1,
      0,
      (i * PI) / 8
    )
}

export function archive(b, r, h, id, x, rng) {
  const wide = id === 'keep'
  // The four service entrances wrap the original reinforced core.
  for (let n = 0; n < 4; n++)
    b.at(zero, (n * PI) / 2, () => {
      const h0 = Math.min(h * 0.23, r * 0.81)
      b.block(
        [0, h0 * 0.37 - 4, r * 0.625],
        [r * 0.66, h0 * 1.3 + 9, r * 0.277],
        tint(slab, 0.87),
        STONE,
        0.19,
        0.97
      )
      // Tall door, intake grille and sealed service passage.
      if (n === 0 || (wide && n === 2)) threshold(b, r * 0.451, h0, r * 0.797, true)
      else {
        const z = r * 0.784
        b.block([0, h0 * 0.39 - 2, z], [0.53 * r, h0 * 0.908 + 4, 0.048 * r], dark, BRASS, 0.12)
        for (let j = -3; j <= 3; j++) {
          const x = j * 0.064 * r
          if (n === 2) {
            b.block(
              [x, h0 * 0.421 - 2, z + 0.043 * r],
              [r * 0.046, h0 * 0.82 + 4, 0.049 * r],
              j % 2 ? bronze : verde,
              BRASS
            )
          } else
            b.pipe(
              [
                [x, -3, z + 0.043 * r],
                [x, h0 * 0.67, z + 0.048 * r],
                [x, h0 * 0.846, z - 0.063 * r],
              ],
              r * 0.026,
              j % 3 === 1 ? bronze : seal,
              BRASS,
              7
            )
        }
        for (let k = 0; k < 4; k++) {
          const y = (0.063 + 0.194 * k) * h0
          b.block([0, y, z + 0.073 * r], [r * 0.519, 0.036 * h0, 0.023 * r], n === 1 ? iron : bronze, BRASS)
        }
        lintel(b, h0 + 0.24, r * 0.566, z + 0.13, coping)
      }
      for (let side of pair) {
        const u = side * r * 0.306
        b.beam(
          [u, -8, 0.8 * r],
          [u, h0 * 1.12, 0.76 * r],
          r * 0.125,
          r * 0.123,
          tint(slab, 1.14),
          STONE,
          0.81
        )
        b.block([u, h0 * 0.68, 0.86 * r], [0.29, h0 * 0.48, 0.23], bronze, BRASS)
      }
      if ((n === 0 && x % 2 === 0) || (wide && n === 2)) {
        const p = [0, h * 0.288, r * 0.646],
          size = r * 0.293
        b.lathe(
          p,
          [
            [0, 0],
            [size * 0.62, 0],
            [size * 0.68, 0.63],
            [size, 0.63],
            [size, -size * 0.66],
          ],
          [dark, iron, bronze, slab],
          [BRASS, BRASS, BRASS, STONE],
          20,
          'z'
        )
        b.at(p, 0, () => {
          b.ring([0, 0, 0.61], size * 0.71, size * 0.091, 0.13, gold, BRASS, 26, 'z', 0.21, 4.71)
          b.ring([0, 0, 0.16], size * 0.53, size * 0.068, 0.17, verde, BRASS, 24, 'z')
          b.ring([0, 0, 0.21], size * 0.35, size * 0.036, 0.06, ice, GLOW, 26, 'z', 1.1, 4.83)
          b.disk([0, 0, 0.38], 0.11 * size, 0.64, bronze, BRASS, 10, 'z')
          for (let j = 0; j < 8; j++)
            b.at(
              zero,
              0,
              () =>
                b.block(
                  [0, 0.853 * size, 0.76],
                  [0.16, size * 0.16, 0.26],
                  j === 3 ? ice : iron,
                  j === 3 ? GLOW : BRASS
                ),
              1,
              0,
              (PI * j) / 4
            )
        })
      }
      if ((x + n) % 2 === 0 && x !== 308 && x !== 454) {
        balcony(b, r * 0.86, h * 0.421, r * 0.559, rng, n % 2 === 0 ? 0x642017 : 0x836226)
        if (wide)
          overgrowth(b, [-0.22 * r, h * 0.42, r * 0.635], r * 0.154, r * 0.272, rng, red, 0x2f231f, false)
      }
      if ((n + x) % 3 === 0 && x !== 308) {
        const y = h * (x === 454 ? 0.68 : 0.616)
        b.block([0, y, r * 0.461], [r * 0.96, 0.92, r * 0.31], coping, STONE, 0.14)
        drape(b, [0, y + 0.186, r * 0.729], 0.23 * r, h * 0.235, red, rng)
      }
    })
}

// Interrupted flood gauges and copper inlays follow the existing avenues.
// Every corner of the metal bands conforms to a terrain triangle. Keep
// obstacle-height details inside piers or at knee height outside the route.
export function avenues(parent, mat) {
  const rng = random(708127)
  const chunks = new Map()
  const [nx, nz] = map.night[3]
  const blocked = (x, z) => Math.min(x, z) < 31 || (x - nx) ** 2 + (z - nz) ** 2 < 49 ** 2
  function batch(x, z) {
    const key = Math.floor(x / 99) + Math.floor(z / 99) * 16
    if (!chunks.has(key)) chunks.set(key, new Form())
    return chunks.get(key)
  }
  for (let line of paths)
    for (let i = 1; i < line.length; i++) {
      const [a, d] = line[i - 1],
        [x, z] = line[i]
      if (Math.max(a, x) < 32 || Math.max(d, z) < 32) continue
      const yaw = Math.atan2(x - a, z - d),
        dx = sin(yaw),
        dz = cos(yaw)
      const length = Math.hypot(a - x, d - z)
      const point = (t, w, v = 0) => {
        const u = a + t * dx + dz * w,
          f = d + t * dz - dx * w
        return [u, pavement(u, f) + v, f]
      }
      for (let s of pair) {
        const worn = rng() * 0.25 + 0.28
        for (let t = 0.1; t < length - 1.4; t += 1.25) {
          const [u, , v] = point(t, s * 3.89)
          if (blocked(u, v) || Math.abs(ground(u, v) - ground(u + dx * 2, v + dz * 2)) > 1.08) continue
          const b = batch(u, v)
          if (cos(0.23 * t) > -0.67 && rng() > 0.093) {
            const y = point(t, s * 3.56, 0.093)
            b.quad(
              y,
              point(t + 1.241, s * 3.56, 0.093),
              point(t + 1.241, s * 3.71, 0.093),
              point(t, s * 3.71, 0.093),
              tint(bronze, 0.73 + 0.34 * rng()),
              BRASS
            )
          }
          if (rng() < worn) continue
          const base = point(t, 4.03 * s, -0.094)
          const top = point(t + 1.17, 4.03 * s, -0.086)
          b.beam(base, top, 0.52, 0.55, tint(coping, 0.57 + rng() * 0.52), WET)
          if (rng() < 0.13) {
            const j = point(t + rng(), s * (4.41 + rng()), -0.08)
            b.at(
              j,
              yaw + rng() * 0.25,
              () => {
                b.block([0, 0.27, 0], [0.43, 0.77, 1.24], tint(slab, 0.76), STONE, 0.048, 0.87)
                b.block([0, 0.61, 0], [0.42, 0.11, 1.32], bronze, BRASS)
                if (rng() < 0.39)
                  spray(b, s * 0.19, 0.46, 0.52, 0.54, 0.89, rng() < 0.51 ? 0xb76832 : 0x708044, rng, 5)
              },
              1,
              rng() * 0.23,
              s * (rng() * 0.48 + 0.21)
            )
          }
        }
      }
    }
  // Half-buried catch basins and discarded water level leaves at the piers.
  for (let [id, x, z, r] of map.landmarks) {
    if (id !== 'pier' || blocked(x, z)) continue
    const b = batch(x, z),
      a = Math.atan2(220 - x, 215 - z)
    for (let s of pair) {
      const u = x + s * sin(a) * r,
        f = z + s * cos(a) * r
      const p = [u, ground(u, f) - 0.34, f]
      b.at(p, a + (s === 1 ? 0 : PI), () => {
        b.block([0, 0, -0.35], [2.11, 2.94, 0.8], 0x58453c, STONE, 0.12, 0.82)
        b.block([0, 1.46, -0.35], [2.02, 0.21, 0.86], coping)
        for (let j = -1; j <= 1; j++) {
          b.block([j * 0.49, 0.26, 0.07], [0.37, 1.94, 0.13], verde, BRASS)
          for (let k = 0; k < 4; k++)
            b.block([j * 0.49, k * 0.29 + 0.11, 0.15], [k % 2 ? 0.18 : 0.32, 0.059, 0.14], bronze, BRASS)
        }
        if (rng() < 0.61) spray(b, 0.84, 0.31, 0.12, 1.41, 1.72, 0x8f662e, rng, 8)
      })
    }
  }
  debris(batch)
  const lots = [...chunks.values()].filter((b) => b.p.length).map((b) => b.build(parent, mat))
  return (x, z) => {
    for (let m of lots) {
      const { center: c, radius } = m.geometry.boundingSphere
      m.visible = (x - c.x) ** 2 + (z - c.z) ** 2 < (radius + 126) ** 2
    }
  }
}
