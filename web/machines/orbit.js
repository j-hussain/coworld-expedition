import { Vector3 } from 'three'
import {
  zero,
  cross,
  around,
  plus,
  minus,
  mul,
  unit,
  blend,
  random,
  cos,
  sin,
  PI,
  TAU,
  clamp,
  smooth,
  mix,
  tint,
  GLOW,
  BRASS,
  STONE,
  FIRE,
} from '../form.js'
import { iron, bronze, black, gold } from './metals.js'
import { light } from '../monuments.js'
import { slate, char, gilt, heat } from './rig.js'
const obsidian = 0x34335d,
  azure = 0x545c90,
  shadow = 0x111620,
  parchment = 0xffe4b2,
  old = 0x786b65
const sides = [-1, 1]
// Three-faced braced shells. Each triangular stone plate has its own cut
// edge, inset track and narrow energy gap.
export function facet(b, tri, c, lit = 0xff8331, r = 0.31, detail = true) {
  const center = mul(plus(plus(tri[0], tri[1]), tri[2]), 1 / 3)
  const shape = (u, v) => tri.map((p) => plus(blend(center, p, u), mul(unit(center), r * v)))
  const rows = [shape(1, -0.8), shape(1, 0.07), shape(0.94, 0.47), shape(0.91, 0.51)]
  b.join(rows, [iron, gilt, bronze], BRASS)
  b.cap(rows[0], bronze, BRASS)
  const p = rows[3]
  for (let i = 0; i < 3; i++) {
    const left = p[i],
      right = p[(i + 1) % 3]
    const a = shape(0.87, 0.54),
      q = shape(0.81, 0.54)
    b.quad(left, right, a[(i + 1) % 3], a[i], lit, FIRE)
    b.quad(a[i], a[(i + 1) % 3], q[(i + 1) % 3], q[i], gilt, BRASS)
  }
  const top = [shape(0.82, 0.49), shape(0.82, 0.94), shape(0.77, 1.21)]
  b.join(top, [char, tint(c, 1.47)], [BRASS, STONE])
  b.cap(top[2], c, STONE)
  if (detail && r > 0.29) {
    const seam = shape(0.679, 1.215)
    const inner = shape(0.661, 1.219)
    b.join([seam, inner], tint(c, 0.74), BRASS)
    for (let i = 0; i < 3; i++) {
      const a = top[2][i],
        d = top[2][(i + 1) % 3],
        m = seam[(i + 2) % 3]
      const p = blend(a, d, 0.143),
        q = blend(a, d, 0.236)
      const above = mul(unit(center), 0.049)
      b.tri(plus(p, above), plus(q, above), plus(blend(p, m, 0.21), above), gilt, BRASS)
      b.beam(blend(p, m, 0.67), blend(p, m, 0.86), 0.071, 0.11, bronze, BRASS, 0.47)
      b.beam(blend(q, m, 0.47), blend(q, m, 0.59), 0.061, 0.097, bronze, BRASS, 0.47)
    }
  }
  if (detail) {
    for (let i = 0; i < 3; i++) {
      const a = top[2][i],
        d = top[2][(i + 1) % 3]
      b.beam(a, blend(a, d, 0.29), r * 0.27, r * 0.14, gilt, BRASS, 0.46)
      b.beam(blend(a, d, 0.79), d, r * 0.14, r * 0.26, gilt, BRASS, 1.68)
    }
  }
}
export function poly(b, r, c, lit, scale = 1) {
  for (let x of sides)
    for (let y of sides)
      for (let z of sides) {
        const tri = [
          [x * r, 0, 0],
          [0, y * r, 0],
          [0, 0, z * r],
        ]
        facet(
          b,
          tri.map((p) => mul(p, scale)),
          c,
          lit,
          r * 0.096,
          false
        )
      }
}
function corner(b, r, c, lit, detail) {
  const a = [0, 0, r * 1.21],
    u = [r * 0.79, -r * 0.63, 0],
    v = [-r * 0.79, -r * 0.63, 0],
    w = [0, r * 0.84, 0]
  const points = [u, v, w]
  for (let j = 0; j < 3; j++) {
    const d = points[(j + 1) % 3]
    facet(b, [points[j], d, a], tint(c, j === 0 ? 0.89 : j === 2 ? 1.16 : 1), lit, 0.079 * r, detail)
  }
  const middle = mul(plus(plus(u, v), w), 1 / 3)
  const inset = (s, h) => points.map((p) => plus(blend(middle, p, s), [0, 0, r * h]))
  b.join(
    [
      inset(1, 0.031),
      inset(0.89, -0.06),
      inset(0.75, -0.084),
      inset(0.71, 0.16),
      inset(0.49, 0.23),
      inset(0.43, 0.28),
    ],
    [iron, bronze, lit, iron, gilt],
    [BRASS, BRASS, FIRE, BRASS, BRASS]
  )
  b.cap(inset(0.43, 0.28), lit, FIRE)
  if (detail) {
    for (let j = 0; j < 3; j++)
      b.beam(inset(0.64, 0.17)[j], inset(0.64, 0.17)[(j + 1) % 3], 0.17, 0.14, gold, BRASS)
  }
}
// Relays share the principal's construction, with a recognisable outside
// profile for each job. The same pieces are on the ring before separation.
function coupler(b, r, lit, job) {
  if (job === 0) {
    corner(b, 1.21 * r, azure, lit, true)
    for (let j of sides)
      b.block([j * 0.21 * r, -0.16 * r, -0.18 * r], [0.067 * r, 0.71 * r, 0.17 * r], gilt, BRASS)
  } else if (job === 1) {
    const shape = [
      [-0.83, -0.84],
      [0.87, -0.84],
      [0.87, -0.32],
      [-0.19, -0.32],
      [-0.19, 0.21],
      [0.9, 0.21],
      [0.83, 0.94],
      [-0.83, 0.94],
    ]
    b.plate(
      shape.map(([x, y]) => [x * r, y * r]),
      0,
      0.86 * r,
      bronze,
      BRASS,
      0.11
    )
    b.plate(
      shape.map(([x, y]) => [x * r * 0.91, y * r * 0.91]),
      0.21 * r,
      0.59 * r,
      obsidian,
      STONE,
      0.091
    )
    b.block([-0.54 * r, 0, 0.531 * r], [0.17 * r, r * 1.73, 0.09 * r], lit, FIRE, 0.026 * r)
    b.at(
      [r * 0.21, r * 0.02, -0.41 * r],
      0.011,
      () => b.ring(zero, 0.68 * r, 0.23 * r, 0.96 * r, iron, BRASS, 4, 'z'),
      1,
      0,
      PI * 0.25
    )
  } else {
    b.plate(
      [
        [-0.71, 0],
        [0, -1.52],
        [0.71, 0],
        [0, 0.91],
      ].map(([x, y]) => [x * r, y * r]),
      0,
      0.69 * r,
      obsidian,
      STONE,
      0.143
    )
    b.plate(
      [
        [-0.56, 0],
        [0, -1.37],
        [0.56, 0],
        [0, 0.76],
      ].map(([x, y]) => [x * r, y * r]),
      r * 0.31,
      0.16 * r,
      gilt,
      BRASS,
      0.044
    )
    b.plate(
      [
        [-0.43, 0],
        [0, -1.13],
        [0.43, 0],
        [0, 0.63],
      ].map(([x, y]) => [x * r, y * r]),
      r * 0.39,
      0.19 * r,
      azure,
      STONE,
      0.093
    )
    b.block([0, -0.17 * r, 0.51 * r], [0.091 * r, 1.31 * r, 0.091 * r], lit, FIRE)
    b.ring([0, 0, 0.39 * r], 0.14 * r, 0.07 * r, 0.41 * r, gilt, BRASS, 6, 'z')
  }
}
function linkage(b, r, lit, job) {
  poly(b, r * 0.61, bronze, lit)
  const n = [4, 4, 5][job]
  for (let i = 0; i < n; i++) {
    b.at(
      zero,
      (i * TAU) / n,
      () =>
        b.at(
          [0, 0, r * 0.84],
          0,
          () => {
            coupler(b, r * (job === 0 ? 0.52 : 0.46), lit, job)
          },
          1,
          0,
          job === 0 ? i * PI * 0.5 : 0
        ),
      1,
      (i % 2 ? 1 : -1) * 0.36
    )
  }
  for (let s of sides)
    b.at(
      [0, s * 0.64 * r, 0],
      0,
      () => {
        if (job !== 1) corner(b, r * 0.41, obsidian, lit, false)
        else b.ring(zero, 0.34 * r, 0.143 * r, 0.28 * r, bronze, BRASS, 4, 'z')
      },
      1,
      (-s * PI) / 2
    )
}
const tones = [0x78cbff, 0xff8531, 0xec73ed]
const railHeight = (theta, n) => 13.14 + 5.12 * sin(theta + n * 2.35)
function tumble(hinge, theta, yaw, t, n) {
  hinge.rotation.set(0.53 * sin(t * 0.71 + n), theta - yaw, t * 0.47 + n * 1.13, 'YXZ')
}

export function moduleRig(q, c, id) {
  q.tall = 6.21
  q.pivot = 3.2
  q.float = 0.39
  const job = id - 38,
    n = [4, 4, 5][job]
  // Match the actual carriage on the overhead track at the release tick.
  // Its envelope folds into the resonator while the four or five emitters
  // unfold. The illuminated conduit below is targetable from the outset.
  q.cradle = q.piece(
    zero,
    (b) => linkage(b, 2.86, c, job),
    (p, a) => {
      const main = a.carrier
      const delta = main?.change ? 77 - main.change + a.fraction : 77
      const fall = clamp((delta - job * 3) / (21 + job * 2))
      const unfold = smooth(11 + job * 4, 33 + job * 3, delta)
      q.body.visible = unfold > 0.005
      q.body.scale.setScalar(0.23 + 0.77 * unfold)
      p.visible = unfold < 0.995
      q.pivot = 3.2
      if (!p.visible) return
      const theta = Math.atan2(a.base[0] - main.pos[0], a.base[1] - main.pos[1])
      const drop = railHeight(theta, job)
      const bounce = sin(PI * clamp((delta - 21 - job * 5) / 11)) * 0.8
      q.pivot = mix(drop, 3.27, fall * fall) + bounce
      p.position.y = q.pivot
      tumble(p, theta, q.root.rotation.y, a.dt, job)
      p.scale.setScalar(1 - 0.98 * unfold)
    },
    q.root
  )
  q.piece(
    [0, 3.1, 0],
    (b) => {
      poly(b, 1.54, azure, c)
      for (let s of sides) {
        b.at(
          zero,
          s * 0.69,
          () => {
            b.ring(zero, 1.74, 0.163, 0.17, bronze, BRASS, 5, 'z')
            b.ring(zero, 1.66, 0.061, 0.191, c, FIRE, 5, 'z')
          },
          1,
          0,
          0.38
        )
      }
    },
    (p, a) => {
      p.rotation.set(0.46 * sin(a.t), a.t * 0.73, -a.t * 0.35)
      p.scale.setScalar(1 + a.wind * 0.33)
    }
  )
  for (let i = 0; i < n; i++)
    q.piece(
      zero,
      (b) => coupler(b, job === 0 ? 1.51 : 1.32, c, job),
      (p, a) => {
        const angle = (i * TAU) / n + a.t * (job === 0 ? 0.69 : job === 1 ? 0.44 : 1.24)
        const rise = job === 2 ? 1.19 * sin(a.t * 1.73 + i) : 0.74 * (i % 2 ? 1 : -1) + 0.31 * sin(a.t + i)
        p.position.set(...around(angle, 1.94 + a.wind * 1.31 - a.fire * 0.79, 3.11 + rise))
        p.rotation.set(
          0.47 * sin(i + a.t) - a.wind * 0.47,
          angle,
          job === 0 ? (i * PI) / 2 : job === 1 ? 0.27 : PI * 0.72 + a.wind * 0.68,
          'YXZ'
        )
      }
    )
}
// The glowing element is a nested set of open copper bus bars, deliberately
// readable through the seams between moving shutters.
function bus(b, r) {
  const corners = Array.from({ length: 8 }, (_, i) => [
    (i & 1 ? -1 : 1) * r,
    (i & 2 ? -1 : 1) * r,
    (i & 4 ? -1 : 1) * r,
  ])
  for (let j = 0; j < 8; j++) {
    const p = corners[j]
    b.block(p, [0.36 * r, 0.36 * r, 0.36 * r], gilt, BRASS, 0.071 * r)
    b.block(mul(p, 1.097), [0.23 * r, 0.23 * r, 0.23 * r], 0xff9924, FIRE)
    for (let bit of [1, 2, 4]) {
      if (j & bit) continue
      const end = corners[j | bit]
      b.beam(p, end, 0.21 * r, 0.21 * r, bronze, BRASS)
      b.beam(mul(p, 1.08), mul(end, 1.08), 0.113 * r, 0.113 * r, 0xff751d, GLOW)
      b.beam(mul(p, 0.914), mul(end, 0.914), 0.091 * r, 0.091 * r, 0xff8026, FIRE)
    }
  }
}
// The eight main shutters hold courses of split dark slate in stepped
// bronze shoes. The underside is a hollow wedge with a recessed conductor.
// Keep the alloy on the backs and in joints so the stone reads from afar.
function shutter(b, index) {
  const rng = random(41222 + index * 619)
  const rim = [
    [5.43, -3.132, 0],
    [-5.43, -3.132, 0],
    [0, 6.264, 0],
  ]
  const tip = [0, 0, 6.48]
  const seat = (k, h) => rim.map(([x, y]) => [x * k, y * k, h])
  const band = [
    seat(1, 0),
    seat(0.97, -0.22),
    seat(0.92, -0.39),
    seat(0.83, -0.39),
    seat(0.76, -0.17),
    seat(0.79, 0.047),
    seat(0.58, 0.31),
    seat(0.52, 0.41),
    seat(0.43, 1.34),
    seat(0.38, 1.48),
  ]
  b.join(
    band,
    [iron, gilt, bronze, light, iron, old, heat, bronze, gilt],
    [BRASS, BRASS, BRASS, BRASS, BRASS, BRASS, FIRE, BRASS, BRASS]
  )
  b.cap(band[9], 0xff9d49, GLOW)
  for (let j = 0; j < 3; j++) {
    const a = rim[j],
      c = rim[(j + 1) % 3]
    const centroid = mul(plus(plus(a, c), tip), 1 / 3)
    const n = unit(cross(minus(tip, a), minus(c, a)))
    const off = (point, h) => plus(point, mul(n, h))
    const face = (k, h) => [a, c, tip].map((u) => off(blend(centroid, u, k), h))
    const skin = [face(1, 0), face(0.968, 0.18), face(0.95, 0.183), face(0.91, 0.121), face(0.889, 0.21)]
    b.join(skin, [bronze, light, iron, brassTint(j)], [BRASS, BRASS, BRASS, BRASS])
    b.cap(skin[4], 0x2a2126, STONE)
    const [x, y, z] = face(0.929, 0.235)
    const tone = tint(
      [0x414169, 0x545375, 0x343253, 0x333e5e][index % 4],
      j === 0 ? 0.849 : j === 1 ? 1.09 : 0.96
    )
    // Tapered slabs lock into the frame. Offset each course from the next,
    // leaving a few sections of the corner keys exposed to the light.
    const row = (k, f) => blend(blend(x, y, k), z, f)
    for (let l = 0; l < 4; l++) {
      const f0 = [0, 0.237, 0.501, 0.717][l],
        f1 = [0.237, 0.501, 0.717, 1][l]
      const cuts =
        l === 0
          ? [0, 0.303, 0.731, 1]
          : l === 1
            ? [0, 0.211, 0.56, 0.914, 1]
            : l === 2
              ? [0, 0.63, 1]
              : [0, 1]
      for (let i = 1; i < cuts.length; i++) {
        const p = cuts[i - 1],
          q = cuts[i]
        const h = 0.119 + 0.041 * rng()
        const tile = [row(p, f0), row(q, f0), row(q, f1)]
        if (l !== 3) tile.push(row(p, f1))
        const middle = mul(tile.reduce(plus), 1 / tile.length)
        const layer = (scale, y) => tile.map((v) => off(blend(middle, v, scale), y))
        const base = layer(0.991, 0.001),
          edge = layer(0.991, h - 0.038),
          top = layer(0.966, h)
        const color = tint(tone, 0.87 + 0.226 * rng())
        b.join([base, edge, top], [tint(color, 0.53), tint(color, 1.26)], STONE)
        b.cap(top, color, STONE)
        if (i === 2 && l === 1) {
          const d = blend(top[0], top[1], 0.46)
          b.tri(off(top[0], 0.011), off(d, 0.011), off(blend(top[0], top[3], 0.31), 0.011), bronze, BRASS)
        }
      }
    }
    // Folded lightning conductors are cut into the stone panels.
    // Their offset apices stay visible while the shutters move apart.
    const insert = (size, h) => face(size, h)
    const relief = [insert(0.672, 0.44), insert(0.615, 0.518), insert(0.57, 0.523), insert(0.516, 0.424)]
    b.join(relief, [bronze, gold, shadow], BRASS)
    const spire = off(centroid, 0.839)
    for (let l = 0; l < 3; l++) {
      const start = relief[3][l],
        end = relief[3][(l + 1) % 3]
      b.tri(start, end, spire, l === 0 ? azure : obsidian, BRASS, shadow, azure)
      const a = blend(start, spire, 0.43),
        d = blend(end, spire, 0.43)
      b.tri(off(a, 0.019), off(blend(a, d, 0.16), 0.019), off(spire, 0.017), heat, FIRE)
    }
    // Split brass flanges interrupted where the stone is unbroken.
    for (let s of [-1, 1]) {
      const u = s < 0 ? a : c,
        v = s < 0 ? c : a
      const key = (f) => off(blend(u, tip, f), 0.106)
      b.beam(key(0.082), key(0.31), 0.144, 0.11, gilt, BRASS)
      b.beam(key(0.751), key(0.903), 0.127, 0.19, bronze, BRASS)
      const head = off(blend(u, v, 0.089), 0.21)
      const half = off(blend(u, tip, 0.071), 0.21)
      b.tri(off(u, 0.059), head, half, light, BRASS)
    }
    b.beam(band[6][j], band[6][(j + 1) % 3], 0.233, 0.14, gilt, BRASS)
    b.beam(band[9][j], band[9][(j + 1) % 3], 0.1, 0.1, heat, GLOW)
  }
}
function brassTint(index) {
  return [0xb57837, 0x865032, 0xb0723a][index]
}

// The ceramic carrier breaks away. Split copper windings and three
// fractured shoes remain flush with the deck at the place of the kill.
function winding(b, n) {
  const cold = 0x58cedb
  b.disk([0, -0.029, 0], 1.54, 0.32, shadow, BRASS, 12, 'y')
  b.ring([0, 0.157, 0], 1.41, 0.19, 0.11, gilt, BRASS, 18)
  b.ring([0, 0.17, 0], 0.66, 0.15, 0.11, cold, GLOW, 12)
  b.disk([0, 0.18, 0], 0.45, 0.052, black, BRASS, 6)
  for (let i = 0; i < 3; i++) {
    const a = (TAU * i) / 3 + n * 0.83
    b.ring([0, 0.24, 0], 1.06, 0.247, 0.139, bronze, BRASS, 7, 'y', a - 0.73, a + 0.719)
    b.ring([0, 0.309, 0], 1.06, 0.056, 0.02, cold, GLOW, 7, 'y', a - 0.65, a + 0.47)
    for (let j = 0; j < 2; j++)
      b.ring(
        [0, 0.073, 0],
        1.89 + j * 0.147,
        0.073,
        0.126,
        brassTint(j),
        BRASS,
        8,
        'y',
        a - 0.37,
        a + 0.96 - j * 0.239
      )
    b.at(around(a, 1.58, 0.08), a, () => {
      b.block(zero, [0.94, 0.38, 0.94], char, BRASS, 0.128, 0.84)
      b.block([0, 0.14, 0.076], [0.716, 0.199, 0.84], i === 1 ? slate : parchment, STONE, 0.094, 0.82)
      b.block([0, 0.256, -0.01], [0.072, 0.036, 0.69], gilt, BRASS)
      b.block([0.31, 0.21, -0.36], [0.061, 0.089, 0.265], cold, GLOW)
      const d = i === n ? -0.51 : 1
      b.beam([-0.31, 0.06, 0.24], [0.41 * d, 0.062, 1.32], 0.19, 0.12, char, BRASS, 0.61)
      b.beam([-0.31, 0.14, 0.24], [0.41 * d, 0.11, 1.04], 0.087, 0.084, gilt, BRASS)
    })
  }
}

export function collective(q, c) {
  q.tall = 28.91
  q.pivot = 13.87
  q.float = 0.71
  q.settle = 0.37
  const up = new Vector3()
  let clearance = 13.71
  const height = (a) => 13.87 - 4.71 * a.phase + 0.43 * sin(a.t * 0.89) + 0.89 * a.wind
  q.relays = []
  q.piece(
    [0, 12.43, 0],
    (b) => {
      poly(b, 2.37, 0xff8f2f, 0xffab39)
      b.disk(zero, 1.24, 2.86, 0xffad45, FIRE, 6)
      bus(b, 2.039)
      b.at(zero, 0.74, () => bus(b, 2.93), 1, 0.53, 0.42)
      poly(b, 2.93, 0xff6623, 0xffaa3f)
      for (let s of sides)
        b.at(
          zero,
          0,
          () => {
            b.lathe(
              zero,
              [
                [0.84, 1.91],
                [1.06, 2.19],
                [0.63, 3.67],
                [0.49, 3.81],
                [0.11, 5.93],
                [0, 6.09],
              ],
              [gold, azure, gold, bronze, heat],
              [BRASS, STONE, BRASS, BRASS, FIRE],
              5
            )
          },
          1,
          s < 0 ? PI : 0
        )
    },
    (p, a) => {
      p.rotation.y = a.t * 0.47
      p.rotation.x = a.t * 0.24
      p.position.y = height(a)
      q.pivot = p.position.y
      p.scale.setScalar(0.93 + 0.09 * a.wind - 0.14 * a.stun)
    }
  )
  const core = q.piece(
    [0, 12.37, 0],
    (b) => {
      for (let j = 0; j < 3; j++)
        b.at(
          zero,
          (j * PI) / 3,
          () => {
            b.ring(zero, 5.57, 0.21, 0.31, bronze, BRASS, 6, 'z')
            b.ring(zero, 5.43, 0.067, 0.17, 0xff9c46, FIRE, 6, 'z')
          },
          1,
          0.38 + j * 0.55
        )
    },
    (p, a) => {
      p.position.y = height(a)
      p.rotation.set(0.44 * sin(a.t * 0.21) + 0.46, 0.14 * a.t, 0.391 * cos(a.t * 0.31) + 0.31)
      p.scale.setScalar(0.67 + 0.33 * smooth(0.17, 0.88, a.birth) + 0.039 * a.flash - 0.11 * a.stun)
      // Project the deck normal into the carriage's moving frame. The
      // bottom shutter must never pass through the stone mid-spin.
      p.updateWorldMatrix(true, false)
      const m = p.matrixWorld.elements
      up.set(m[1], m[5], m[9]).normalize()
      clearance = (m[13] - 0.48) / p.scale.x
    }
  )
  for (let i = 0; i < 8; i++) {
    const phi = (i * PI) / 3
    const v = i < 6 ? unit(around(phi, 0.952, i % 2 ? 0.35 : -0.35)) : [0, i === 6 ? 1 : -1, 0]
    q.piece(
      zero,
      (b) => {
        shutter(b, i)
        for (let j of sides) {
          const a = [j * 2.31, -1.71, -0.34]
          b.beam(a, [j * 1.21, -0.76, -2.17], 0.41, 0.41, bronze, BRASS)
          b.beam(plus(a, [0, 0, -0.27]), [j * 0.76, -0.61, -2.34], 0.16, 0.16, 0xff9b31, GLOW)
        }
      },
      (p, a) => {
        const spread =
          6.69 +
          1.86 * a.wind -
          0.51 * a.fire +
          sin(a.t + i) * 0.19 +
          6.11 * (1 - smooth(0.17, 0.93, a.birth)) +
          0.71 * a.stun
        // Unseat opposite pairs in sequence. Outer tips clear the core
        // before their neighbours rotate to the second formation.
        const shift = smooth(0.09 + (i % 4) * 0.07, 0.69 + (i % 4) * 0.077, a.change)
        const release = sin(PI * shift)
        const k = 1 - shift * (i % 2 ? 0.291 : 0.789)
        const reach = spread + shift * (i % 2 ? -1.211 : 2.438) + release * 3.17
        const down = Math.max(0, -(up.x * v[0] + up.y * v[1] + up.z * v[2]))
        // Two support planes bound the hull, its apex and its triangular foot.
        const edge = Math.sqrt(Math.max(0, 1 - down * down))
        const margin = Math.max(6.79 * down + 0.38 * edge, 6.53 * edge + 0.45 * down)
        const space = (clearance - k * margin) / Math.max(0.02, down)
        p.position.set(...mul(v, Math.min(reach, space)))
        p.rotation.set(
          -Math.asin(v[1]),
          Math.atan2(v[0], v[2]),
          (i % 2 ? PI : 0) +
            0.521 +
            0.12 * sin(a.t * 0.74 + i) +
            a.wind * 0.48 +
            shift * 0.91 +
            release * (i % 2 ? 0.72 : -0.72),
          'YXZ'
        )
        p.scale.setScalar(k)
      },
      core
    )
  }
  for (let n = 0; n < 3; n++) {
    const r = 18.71 + n * 1.41
    q.piece(
      [0, 13.14, 0],
      (b) => {
        b.ring(zero, r, 0.067, 0.073, gilt, BRASS, 54, 'y', 0.037, 1.49)
        b.ring(zero, r, 0.043, 0.041, c, FIRE, 42, 'y', -1.77, -0.29)
        for (let j = 0; j < 24; j++) {
          const a = 0.111 + j * 0.058
          b.at(around(a, r), a, () =>
            b.block(zero, [0.116, j % 4 ? 0.13 : 0.26, j % 4 ? 0.27 : 0.56], bronze, BRASS)
          )
        }
      },
      (p, a) => {
        const theta = azimuth(a, n)
        const high = railHeight(theta, n) - 13.14
        p.visible = a.change < 0.67
        p.rotation.set(-Math.atan2(high, r), theta - q.root.rotation.y, 0.24 * cos(n * 2.1), 'YXZ')
        p.position.y = 13.14 - 6 * a.phase
        const scale = 1 - smooth(0.07, 0.67, a.change)
        p.scale.set(scale, scale, (scale * Math.hypot(r, high)) / r)
      },
      q.root
    )
    function azimuth(a, i) {
      // The survey is in world coordinates. The carrier's own turn must
      // never advance an orbit or rewind it on a camera cut.
      const p = a.orbit?.[i]
      return p
        ? Math.atan2(p[0] - a.base[0], p[1] - a.base[1]) - (a.fraction * TAU) / 960
        : a.t * 0.19 + (i * TAU) / 3 + q.root.rotation.y
    }
    const relay = q.piece(
      zero,
      (b) => linkage(b, 2.86, tones[n], n),
      (p, a) => {
        p.visible = !a.expanded
        if (!p.visible) return
        const theta = azimuth(a, n)
        p.position.set(...around(theta - q.root.rotation.y, r, railHeight(theta, n)))
        tumble(p, theta, q.root.rotation.y, a.dt, n)
      },
      q.root
    )
    q.relays.push(relay)
    q.piece(
      zero,
      (b) => winding(b, n),
      (p, a) => {
        const site = a.terminals?.[n]
        p.visible = !!site
        if (!site) return
        const x = site[0] - q.root.position.x,
          z = site[1] - q.root.position.z,
          theta = q.root.rotation.y
        p.position.set(
          x * cos(theta) - z * sin(theta),
          0.033 - q.root.position.y,
          z * cos(theta) + x * sin(theta)
        )
        p.rotation.y = -theta
      },
      q.root
    )
  }
}
