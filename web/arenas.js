import {
  Form,
  group,
  zero,
  around,
  plus,
  minus,
  random,
  cos,
  sin,
  PI,
  TAU,
  tint,
  WET,
  GLOW,
  BRASS,
  STONE,
  ROCK,
  FIRE,
  WATER,
  CLOTH,
  LEAF,
} from './form.js'
import {
  iron,
  bronze,
  gold,
  gear,
  pennant,
  boiler,
  cable,
  arch,
  viaduct,
  spire,
  column,
  outskirts,
  derrick,
  marker,
} from './monuments.js'
import { cypress, overgrowth, hanging, spray } from './foliage.js'
import { pebble } from './ground.js'
import { axle, radial, anchorChain, barrel, lantern, louver } from './machines/rig.js'
import { weight } from './machines/parts.js'
import { timber } from './roots.js'
import { chamber } from './machines/crucible.js'
import { ordnance } from './ordnance.js'
import { dockyard, freight } from './drydock.js'
import { catchment } from './catchment.js'
import { vapour } from './weather.js'
const ink = 0x2c2830,
  slate = 0x504956,
  red = 0x942625,
  bark = 0x806345
const sides = [-1, 1]
const bricks = [0x5e5155, 0x675863, 0x988c79, 0x815f53, 0x4a3935, 0x8c8a72]
const rims = [0xd98148, 0xe8ac5d, 0xdcb778, 0xef9b5b, 0xec6225, 0x77cbae]
const keys = [0xff7a38, 0xffb64e, 0xfab05f, 0xff8a36, 0xff5224, 0x83e1ba]

function cornerPaver(b, x, z, w, d, c, rng) {
  let gap = 0.014 + rng() * 0.016
  let u = x + gap,
    v = z + gap,
    a = x + w - gap,
    f = z + d - gap
  let h = -0.013 + rng() * 0.036
  if (rng() < 0.5) {
    b.quad([u, h, v], [u, h, f], [a, h, f], [a, h, v], c, WET)
  } else {
    let k = 0.17 + rng() * 0.72
    let p = [
      [u, h, v + 0.2 * k],
      [u, h, f - 0.16],
      [u + 0.14, h, f],
      [a - 0.14, h, f],
      [a, h, f - 0.14],
      [a, h, v + 0.11],
      [a - 0.11, h, v],
      [u + k, h, v],
    ]
    b.cap(p, c, WET)
    if (rng() < 0.29) {
      let alt = tint(c, 0.64)
      b.tri([u, h, v], [u, h, v + 0.19 * k], [u + k - 0.09, h, v], alt, WET)
    }
  }
}
// The mechanical perimeter is always at 52 m. Broken parapets and the
// surroundings are kept outside the walkable deck.
function archivePaving(b, x, z, w, d, moss) {
  // Windrows accumulate in leeward cracks. Keep plants short enough
  // to leave the timing stripe and impact points visible from eye level.
  if (moss() < 0.47) {
    const forward = moss() > 0.64
    const extent = 0.41 + moss() * 1.41
    const fade = 0.61 + moss() * 0.61
    const p = moss() * 0.74
    const x0 = forward ? x : x + p * w,
      z0 = forward ? z + p * d : z
    const color = tint(moss() > 0.64 ? 0x696529 : 0x758134, fade)
    const bloom = moss() < 0.11
    for (let i = 0; i < 7; i++) {
      const u = moss() - 0.5,
        dist = extent * u,
        v = (moss() - 0.5) * 0.23
      const cx = x0 + (forward ? v : dist),
        cz = z0 + (forward ? dist : v)
      const point = [cx, 0.021, cz]
      const angle = moss() * TAU
      const scale = (0.11 + 0.29 * moss()) * (1.17 - 1.31 * Math.abs(u))
      const edge = around(angle + 1.92, scale * 0.27, 0.018)
      const tip = plus(point, around(angle, scale * (0.24 + moss() * 0.64), scale * 0.76))
      b.tri(minus(point, edge), plus(point, edge), tip, tint(color, 0.54), LEAF, color, tint(color, 1.5))
      if (bloom && i % 3 === 0) {
        const v = around(angle + 3.1, 0.074, 0.037)
        b.quad(plus(tip, v), plus(tip, edge), minus(tip, v), minus(tip, edge), 0xdf875e, LEAF, 0xf7cd8d)
      }
    }
  }
  if (moss() < 0.13) {
    // Chipped edges and hairline cracks follow the broken corner into
    // the slab. The chipped face is just above the stone, beneath the rails.
    let q = [x + w - 0.028, 0.026, z + 0.023]
    const ax = -0.23 - moss() * 0.61
    for (let j = 0; j < 4; j++) {
      const a = [q[0] + ax * (0.069 + 0.56 * moss()), 0.026, q[2] + 0.079 + 0.41 * moss()]
      const inset = [0.037 - 0.006 * j, 0.001, 0.011]
      b.quad(q, a, plus(a, inset), plus(q, inset), 0x3c3a29, ROCK)
      q = a
    }
  }
}
function pavement(m, id, rng) {
  let b = new Form(),
    tone = bricks[id],
    metal = rims[id]
  b.disk([0, -2.03, 0], 53.16, 3.914, 0x2a2629, STONE, 96)
  if ([0, 1, 2, 5].includes(id)) {
    const width = id === 5 ? 2.91 : id === 1 ? 6.14 : 3.87,
      depth = id === 2 ? 2.47 : id === 1 ? 4.16 : 3.06,
      moss = random(3942)
    for (let i = -25; i <= 25; i++)
      for (let j = -25; j <= 25; j++) {
        let x = (i + (j % 2 === 0 ? 0.51 : 0)) * width,
          z = j * depth
        if (Math.hypot(x + width / 2, z + depth / 2) > 52.16) continue
        let col = tint(tone, 0.81 + 0.31 * rng())
        if (rng() < 0.016 && id === 5) {
          const u = x + width,
            v = z + depth
          b.quad([x, -0.03, z], [x, -0.03, v], [u, -0.03, v], [u, -0.03, z], 0x256361, WATER)
          continue
        }
        cornerPaver(b, x, z, width, depth, col, rng)
        if (id === 5) archivePaving(b, x, z, width, depth, moss)
      }
  } else {
    b.disk([0, -0.11, 0], 2.68, 0.25, tone, WET, 36)
    for (let i = 0; i < 12; i++) {
      const d = 2.71 + i * 4.13,
        n = 12 + Math.round((d * 1.14) / 4) * 4
      for (let j = 0; j < n; j++) {
        let a = (j * TAU) / n + i * 0.217 + 0.014 / d,
          u = ((j + 1) * TAU) / n + i * 0.217 - 0.021 / d
        let y = -0.014 + rng() * 0.036,
          w = 4.091
        let col = tint(tone, 0.81 + 0.34 * rng())
        b.quad(around(a, d, y), around(u, d, y), around(u, d + w, y), around(a, d + w, y), col, WET)
        if (id === 4 && j % 5 === 2)
          b.beam(around(a, d, 0.033), around(a, d + w, 0.033), 0.16, 0.064, bronze, BRASS)
      }
    }
  }
  for (let [r, w] of [
    [7.07, 0.18],
    [9.83, 0.52],
    [10.43, 0.066],
    [21.77, 0.19],
    [33.11, 0.076],
    [33.74, 0.42],
    [48.21, 0.14],
    [51.83, 0.46],
  ]) {
    let line = id === 1 || id === 4
    b.ring([0, 0.033, 0], r, w, 0.039, line ? bronze : metal, BRASS, Math.ceil(37 + r * 2))
    if ((r > 48 || r === 9.83) && line) b.ring([0, 0.067, 0], r - 0.036, 0.039, 0.03, keys[id], FIRE, 124)
  }
  for (let j = 0; j < 24; j++)
    b.at(zero, (j * PI) / 12, () => {
      const main = j % 3 === 0
      for (let d of [10.03, 33.81, 48.11]) {
        b.block([0, 0.049, d], [main ? 1.6 : 0.61, 0.061, 0.42], metal, BRASS)
        b.block([0, 0.049, d + 0.65], [main ? 0.52 : 0.19, 0.067, 1.41], bronze, BRASS)
      }
      if (main) {
        for (let s of sides) b.block([s * 0.81, 0.029, 22], [0.073, 0.044, 21.52], metal, BRASS)
        b.disk([0, 0.091, 33.77], 0.61, 0.07, iron, BRASS, 8)
        b.disk([0, 0.148, 33.77], 0.22, 0.096, metal, BRASS, 8)
      }
    })
  if (id === 1) {
    for (let s of sides) {
      for (let x of [5.91, 6.81, 18.09]) {
        const len = 2 * Math.sqrt(51.7 ** 2 - x * x)
        b.block([x * s, 0.036, 0], [0.201, 0.044, len], bronze, BRASS)
        b.block([x * s, 0.061, 0], [0.042, 0.029, len], gold, BRASS)
      }
      for (let z of [14.11, 26.71, 37.11]) {
        const len = 2 * Math.sqrt(51.7 ** 2 - z * z)
        b.block([0, 0.033, z * s], [len, 0.057, 0.17], gold, BRASS)
        for (let x of [-18.09, 18.09]) {
          b.at([x, 0.081, z * s], PI / 4, () => {
            b.block(zero, [1.6, 0.081, 1.6], ink, STONE)
            b.ring(zero, 1.04, 0.15, 0.091, bronze, BRASS, 4)
            b.block([0, 0.051, 0], [0.54, 0.041, 0.54], gold, BRASS)
          })
        }
      }
    }
    for (let i = 0; i < 390; i++) {
      let a = rng() * TAU,
        r = 49.97 + rng() * 2.14
      const p = around(a, r, 0.052)
      const color = tint(0xb0712f, 0.41 + 0.97 * rng())
      b.tri(
        plus(p, [0.19, 0, 0.021]),
        plus(p, [-0.11, 0.011, 0.12]),
        plus(p, [-0.04, 0.091, -0.23]),
        color,
        LEAF
      )
    }
  }
  if (id === 3) {
    for (let x of [-22, -19, 19, 22]) b.block([x, 0.047, 0], [0.48, 0.091, 94], iron, BRASS)
    for (let j = 0; j < 35; j++)
      for (let s of sides) {
        let z = (j - 17) * 2.46
        b.block([s * 20.51, 0.068, z], [3.67, 0.051, 0.41], bronze, BRASS)
        b.block([s * 20.51, 0.108, z], [2.14, 0.044, 0.14], gold, BRASS)
      }
  }
  // Tile runoff and displaced masonry concentrate at the perimeter.
  for (let i = 0; i < 720; i++) {
    let r = 20 + Math.sqrt(rng()) * 32.1,
      p = around(TAU * rng(), r)
    const w = 0.027 + rng() ** 3 * (r < 44 ? 0.16 : r < 51.9 ? 0.32 : 0.69)
    pebble(
      b,
      p[0],
      0.039,
      p[2],
      w,
      Math.min(0.231, w * (0.25 + rng() * 0.51)),
      tint(tone, 0.66 + rng() * 0.53),
      rng,
      4
    )
  }
  if (id === 5 || id === 0 || id === 2) {
    for (let i = 0; i < 180; i++) {
      let p = around(TAU * rng(), 32 + 20.61 * rng())
      spray(
        b,
        ...p,
        0.34 + rng() * 0.49,
        0.23 + rng() * 0.38,
        id === 5 ? 0x797223 : id === 0 ? 0x872217 : 0x976638,
        rng,
        3
      )
    }
  }
  if (id === 0) {
    const leaf = random(68244)
    for (let j = 0; j < 122; j++) {
      const a = TAU * leaf(),
        r = 51.7 - leaf() ** 1.43 * 41
      const p = around(a, r, 0.061)
      for (let k = 0; k < 28; k++) {
        const q = plus(p, around(TAU * leaf(), leaf() ** 2 * 4.73, 0.014 * leaf()))
        const w = 0.081 + leaf() * 0.21,
          t = TAU * leaf()
        const stripe = around(t, w, 0.031),
          u = around(t + 1.57, w * 0.41, -0.009)
        const col = tint(leaf() > 0.69 ? 0xa4272e : 0x741929, 0.54 + leaf() * 0.69)
        b.quad(plus(q, u), plus(q, stripe), minus(q, u), minus(q, stripe), col, ROCK, tint(col, 1.31))
      }
    }
  }
  b.build(m.root, m.mat, false)
}
function moonBridge(b, arc, r, w, top, base, c, detail = true) {
  const x = sin(arc / 2) * r
  b.at([0, -base, r * cos(arc / 2)], 0, () => {
    arch(b, (2 * x) / 1.214, top + base, w, c, detail ? 1 : 0)
    for (let s of sides) {
      b.at([x * s, 0, 0], 0, () => column(b, x * 0.39, top + base - 0.81 * x, w * 1.23, c, detail ? 1 : 0))
      b.block([x * s, top + base, 0.06], [0.59 * x, 0.41 * x, 1.56 * w], tint(c, 1.09), STONE, 0.17, 0.84)
    }
  })
}
function loopWall(m, n, r, h, base, col, gaps, detail, objects) {
  const arc = TAU / n
  for (let j = 0; j < n; j++) {
    const b = new Form(),
      yaw = arc * j
    b.at(zero, yaw, () => {
      if (!gaps.includes(j)) moonBridge(b, arc, r, 5.4, h, base, col, detail)
      if (objects) objects(b, j, r, arc, h, gaps.includes(j))
    })
    m.add(b)
  }
}
function fallen(b, p, a, rng, c, tall = 6) {
  b.at(p, a, () => {
    b.block([0, -3, 0], [7, 7.4, 6.71], c, STONE, 0.51, 0.85)
    for (let j = 0; j < 4; j++) {
      const h = tall * (0.29 + 0.91 * rng())
      b.block(
        [((j % 2) - 0.5) * 2.69, 0.39 + h * 0.5, ((j % 3) - 1) * 2.11],
        [2.71, h, 2.97],
        tint(c, 0.69 + rng() * 0.49),
        STONE,
        0.21,
        0.91
      )
    }
  })
}
function tower(b, p, w, h, col, rng, g) {
  b.at(p, 0, () => spire(b, w, h, col, rng, g, 0))
}
function mantle(b, p, w, h, rng, c) {
  // Split strips on a common clamp. The painted selvage outlasts the
  // lighter cloth and hangs below the torn ends.
  b.at(p, PI, () => {
    const curve = (u, v) => [
      (u - 0.5) * w + w * v * v * 0.059,
      -h * v,
      w * (0.063 * cos(14.74 * u - 1.41 * v) + 0.087 * sin(v * 7.1) + 0.041 * v),
    ]
    const edges = Array.from(
      { length: 21 },
      (_, i) => 0.76 + 0.22 * rng() - (i === 6 || i === 16 ? 0.26 : 0)
    )
    for (let k = 0; k < 20; k++) {
      const l = k / 20,
        r = (k + 1) / 20
      for (let i = 0; i < 6; i++) {
        const bottom = i === 5
        const dark = tint(c, 0.81 + rng() * 0.24)
        const left = bottom ? edges[k] : (i + 1) * 0.132,
          right = bottom ? edges[k + 1] : (i + 1) * 0.132
        b.quad(
          curve(l, i * 0.132),
          curve(r, i * 0.132),
          curve(r, right),
          curve(l, left),
          i === 1 ? 0x95231d : dark,
          CLOTH,
          bottom ? 0x531d26 : dark
        )
      }
    }
    b.block([0, 0.16, 0], [w * 1.26, 0.49, 0.57], bronze, BRASS, 0.04)
    for (const j of sides) {
      b.block([j * w * 0.61, 0.13, 0], [0.73, 0.81, 0.79], iron, BRASS)
      for (let t of [0, 0.12, 0.24, 0.36, 0.48, 0.6, 0.72]) {
        const u = 0.5 + 0.437 * j
        b.beam(curve(u, t), curve(u, t + 0.124), w * 0.014, w * 0.026, 0xd39243, CLOTH)
      }
    }
  })
}
function court(m) {
  const { rng } = m
  loopWall(m, 18, 77, 30, 21, slate, [2, 7, 11, 12, 17], true, (b, j, r, arc, h, gap) => {
    const v = around(0.5 * arc, r)
    b.at(v, PI + arc * 0.5, () => {
      const height = 29 + rng() * 28
      b.at([0, -14, 0], 0, () =>
        spire(b, 7.41, height + 14, tint(slate, 0.91 + 0.18 * rng()), rng, 0xff9a57, 0)
      )
      if (j % 4 !== 0) mantle(b, [0, height * 0.79, 5.66], 6.29, height * 0.51, rng, red)
      if (j % 3 === 0) {
        b.block([0, 1.31, 5.11], [17.71, 4.31, 7.71], tint(slate, 0.73), STONE, 0.81, 0.86)
        b.block([0, 3.11, 5.46], [16.81, 0.81, 7.47], bronze, BRASS, 0.33)
      } else {
        b.block([0, -2, 4.41], [15.77, 7.33, 5.67], slate, STONE, 0.36, 0.87)
      }
      b.block([0, 2.91, 6.61], [10.31, 2.91, 5.14], tint(slate, 0.91), STONE, 0.46)
      b.block([0, 4.29, 6.76], [11.31, 0.31, 5.36], bronze, BRASS, 0.071)
      if (j % 2) hanging(b, [0, 4.47, 9.34], 11.24, 6.41, 0x9b292a, rng, 29)
      for (let s of sides) {
        if (j % 3 === 0)
          b.at([s * 5.76, 2.09, 2.49], 0, () => barrel(b, 1.43, 5.41, bronze, 0xff8037, true), 1, -0.59)
        else b.at([s * 5.26, -1.89, 2.14], 0, () => lantern(b, zero, 1.46, 14.24, 0xff6e31))
      }
      if (j % 2)
        overgrowth(
          b,
          [0, 4.41, 7.31],
          4.66 + rng() * 2.31,
          10.46 + rng() * 7.06,
          rng,
          0x8c1c23,
          0x332328,
          false
        )
    })
    if (!gap) {
      b.at([0, 30, r * cos(arc * 0.5)], PI, () => {
        for (let k = 0; k < 5; k++) {
          b.block([(k - 2) * 4.21, 0.87, 0], [2.46, 2.41, 4.67], slate, STONE, 0.19)
          b.block([(k - 2) * 4.21, 2.18, 0], [2.67, 0.34, 4.83], bronze, BRASS)
        }
      })
      if (j % 3 === 0) mantle(b, [0, 28.79, r - 4.53], 7.41, 22.16, rng, 0x861f28)
      if (j % 3 === 1) {
        b.at([0, 29.26, r], 0.46, () => arch(b, 18.37, 21.34, 4.41, slate))
        for (let s of sides)
          b.at([s * 9.81, 29.21, r * 0.971], 0, () => column(b, 3.06, 11.76, 4.44, slate))
      }
      if (j % 2 === 0) hanging(b, [0, 30.31, r - 3.87], 14.87, 6.37, 0x8e2534, rng, 21)
    } else if (j % 3 === 2) fallen(b, [0, 0, 61], 0.91, rng, slate)
    b.block([0, -4.36, 64.02], [23.64, 4.41, 16.58], 0x383437, STONE, 0.21)
    b.block([0, -0.49, 66.51], [25.41, 3.89, 14.36], slate, STONE, 0.33, 0.86)
    b.block([0, 1.54, 66.51], [24.16, 0.37, 14.73], 0x665a5b, STONE, 0.079)
    for (let s of sides) {
      b.block([10.81 * s, 2.07, 70.81], [3.21, 4.11, 5.46], slate, STONE, 0.36, 0.91)
      b.block([10.81 * s, 0.93, 68.11], [8.14, 0.39, 6.27], bronze, BRASS, 0.069)
      b.beam([s * 6.11, -0.07, 69.63], [s * 9.41, 3.66, 70.54], 1.34, 1.31, 0x5d5058, STONE)
      b.block([s * 8.9, 0.14, 64.71], [7.27, 1.54, 6.61], slate, STONE, 0.31, 0.74)
    }
    m.sources.push({ p: around(arc * j, 59, -5.41), scale: 6.81, hot: false, dye: 0xb69a9e, count: 7 })
    if (j % 2) anchorChain(b, [-9, 18, r - 5], [10, 14, r - 6], 0.61, 5.49, iron, false)
  })
  loopWall(m, 28, 101, 16, 43, 0x655256, [1, 2, 5, 16, 17], false, (b, j, r, a, h, gap) => {
    if (!gap) viaduct(b, [-11.3, 28, r], [11.3, 28, r], 3, 8, 0x5d4956, 0, j % 4 === 1 ? [0] : [])
    if (j % 3 === 0) mantle(b, [0, 17, r - 1.91], 4, 14.23, rng, 0x742432)
  })
  loopWall(
    m,
    26,
    152,
    58,
    54,
    0x45414b,
    [1, 2, 3, 10, 11, 16, 18, 19, 21],
    false,
    (b, j, r, arc, h, gap) => {
      if (!gap && j % 2 === 0) tower(b, [0, 54, r], 9, 20 + rng() * 43, slate, rng, 0xff7037)
    }
  )
  for (let j = 0; j < 13; j++) {
    const b = new Form()
    b.at(zero, (j * TAU) / 13, () => {
      if (j % 3 === 0) fallen(b, [0, -0.11, 58.1], 0.27, rng, slate, 4.2)
      else {
        b.block([0, -0.79, 55.4], [9.29, 4.16, 5.11], slate, STONE, 0.34, 0.87)
        b.block([0, 1.43, 55.4], [8.17, 0.39, 4.66], bronze, BRASS, 0.11)
        b.at([0, 1.36, 55.4], 0, () => marker(b, 1.49, 6.74, slate, 0xff8139, rng, false))
      }
      for (let k = 0; k < 12; k++)
        pebble(b, rng() * 9 - 4, -0.51, 54.4 + rng() * 4, 1 + rng(), 2.3 * rng(), slate, rng)
    })
    m.add(b)
  }
}
function relayPillar(b, p, r, height, c, rng) {
  b.at(p, 0, () => {
    column(b, r, height, 1.26 * r, c, 1)
    for (let w of sides) {
      b.block(
        [w * r * 0.48, height * 0.46, -r * 0.37],
        [r * 0.12, height * 0.74, r * 0.59],
        tint(c, 1.12),
        STONE,
        0.14,
        0.69
      )
      b.beam(
        [w * r * 0.36, height * 0.07, -0.66 * r],
        [w * r * 0.32, height * 0.69, -0.61 * r],
        r * 0.061,
        r * 0.073,
        bronze,
        BRASS,
        0.74
      )
    }
    for (let top of [0.11, 0.63, 0.94]) {
      b.block([0, height * top, -r * 0.09], [1.31 * r, 0.27 * r, 1.44 * r], tint(c, 0.87), STONE, 0.061)
      b.block([0, height * top + 0.103 * r, -r * 0.081], [1.41 * r, 0.061 * r, 1.57 * r], bronze, BRASS)
    }
    const brick = tint(c, 0.77)
    for (let i = 0; i < 3; i++)
      b.block(
        [0, height * 0.38, -r * (0.617 + 0.041 * i)],
        [r * (0.47 - 0.11 * i), height * (0.61 - 0.034 * i), r * 0.091],
        i === 2 ? 0xc39a72 : brick,
        i === 2 ? BRASS : STONE
      )
    const sil = p[0] > 0 ? 1 : -1
    if (rng() > 0.31)
      hanging(b, [r * 0.29 * sil, height * 0.64, -r * 0.86], r * 0.76, r * 2.73, 0xbd8c46, rng, 16)
    b.at([0, height * 0.78, -r * 0.63], PI, () => {
      b.ring(zero, r * 0.39, r * 0.063, 0.31, bronze, BRASS, 4, 'z')
      b.disk(zero, r * 0.127, 0.19, 0xe69946, GLOW, 4, 'z')
    })
  })
}
function orbit(m) {
  const { rng } = m
  loopWall(m, 15, 106, 68, 65, 0x554456, [1, 4, 8, 9, 13], true, (b, j, r, arc, h, gap) => {
    b.at(around(arc * 0.5, r, -53), PI + arc * 0.5, () => {
      let u = 124 + rng() * 26
      spire(b, 13.6, u, 0x473a4d, rng, 0xeb9b67, 0)
      for (let s of sides) {
        b.beam([s * 6.91, 0, 9.16], [s * 2.71, u * 0.81, 6.71], 1.69, 3.01, 0x7c5c53, STONE, 0.61)
        b.beam([s * 6.91, 0, 10.77], [s * 2.71, u * 0.81, 8.12], 0.21, 0.24, 0xff9f41, FIRE)
      }
    })
    if (!gap) {
      b.at([0, 69.1, r * cos(0.5 * arc)], 0, () => {
        b.block([0, 0, 0], [42, 2, 7.14], ink, STONE)
        b.block([0, -0.86, -3.61], [42, 0.28, 0.19], gold, BRASS)
      })
    }
  })
  // The index arms look across several levels of empty aerial galleries.
  // Gaps expose a second, more distant structure in the drifting fog.
  loopWall(m, 21, 148, 43, 74, 0x5a4b61, [0, 3, 4, 8, 14, 15, 19], false, (b, j, r, a, h, gap) => {
    if (!gap) viaduct(b, [-22, 66, r], [22, 66, r], 3, 19, 0x685465, 0, j % 3 ? [0] : [])
  })
  loopWall(m, 12, 83, 22, 69, 0x513f4f, [0, 2, 6, 7, 9, 11], true, (b, j, r, a, h, gap) => {
    const x = r * sin(a / 2),
      z = r * cos(a / 2)
    const h1 = gap ? (j % 3 ? 18 : 9) : 22
    if (!gap) {
      viaduct(
        b,
        [-x, h1 + 13.61, z],
        [x, h1 + 13.61, z],
        4,
        9.71,
        0x655165,
        1,
        j === 5 ? [0] : j === 10 ? [2] : []
      )
      b.block([0, h1, z - 3.1], [44.21, 0.94, 1.61], 0x484054, STONE, 0.19, 0.94)
      b.block([0, h1 + 0.47, z - 3.87], [44, 0.12, 0.24], bronze, BRASS)
      hanging(b, [-11, 22.31, z - 4.16], 19.47, 7.39, 0xb97327, rng, 19)
    }
    const butt = j % 3 === 1
    relayPillar(b, [x, -21, z - 2.1], butt ? 8.61 : 6.36, butt ? 93.71 : 50.41, 0x5e4856, rng)
    if (j % 4 === 1 || j % 4 === 3) {
      b.at([x - 3.4, 25.67, z - 6.11], PI, () => weight(b, 3.91, 14.73, 0x625062, 0xf6742d, false))
      hanging(b, [x, 17.31, z - 8.91], 6.94, 11.12, 0xc5963b, rng, 14)
    }
    m.sources.push({ p: around(j * a, 71, -19), scale: 13.16, hot: false, dye: 0xb78ebf, count: 8 })
  })
  for (let i = 0; i < 2; i++) {
    const b = new Form()
    radial(b, 18, (j) => {
      const r = 90 + 44 * i
      b.beam(around(-PI / 18, r), around(PI / 18, r), 2.39, 2.19, 0x6e5352, BRASS)
      b.beam(around(-PI / 18, r - 1.23), around(PI / 18, r - 1.23), 0.29, 0.21, 0xffb461, FIRE)
      if (i === 0 && j % 3 === 0) b.at([0, 0, r], 0, () => weight(b, 4.61, 13.66, slate, 0xff9924))
    })
    const g = b.build(m.root, m.mat, false)
    g.position.y = i ? 82 : 46
    m.motion.push((t) => {
      g.rotation.y = t * (i ? 0.014 : -0.024)
      g.rotation.z = i ? 0.21 : 0.09
    })
  }
  loopWall(m, 19, 75, -3, 54, 0x604e53, [2, 8, 11, 17], false, (b, j, r, arc) => {
    b.at([0, -11, 59], PI, () => {
      if (j === 4 || j === 6 || j === 11 || j === 14 || j === 16) {
        b.at([0, -9, -3.71], PI, () => relayPillar(b, zero, 6.12, 51.41, 0x57475b, rng))
      }
      b.block(zero, [7.39, 24, 7.96], 0x625256, STONE, 0.47, 0.72)
      b.block([0, 11.31, 0], [6.37, 1.19, 6.43], bronze, BRASS, 0.14, 0.9)
      if (j % 2) {
        b.at([0, 14, 0], 0, () => weight(b, 1.11, 3.1, 0x483d4c, 0xffb154))
        b.ring([0, 14.39, 0], 2.53, 0.24, 0.36, gold, BRASS, 4, 'z')
      }
    })
  })
}

function basin(m) {
  const { rng } = m
  // The basin is an island above several disconnected, lower survey stages.
  for (let j = 0; j < 14; j++) {
    const b = new Form(),
      height = 11 + rng() * 61
    b.at(zero, (j * TAU) / 14, () => {
      let offset = 108 + rng() * 63
      if (j % 4 !== 1) {
        viaduct(b, [-111, height, offset], [111, height, offset], 6, height + 101, 0x817975, 0, [
          j % 6,
          (j + 1) % 6,
        ])
        tower(b, [76, -66, offset], 14, height + 91, 0x737078, rng, 0xf8ce6e)
      }
      catchment(b, j, offset)
      if (j % 2) {
        b.at([0, 0, 64.61], 0.06, () => {
          b.block([0, -4.81, 0], [17.69, 11.47, 13], 0x867a6d, STONE, 0.39, 0.91)
          for (let s of sides) b.at([s * 5.81, -1.79, 0], 0, () => column(b, 2.91, 14.77, 4.67, 0x978b7b))
          arch(b, 11.43, 18.59, 4.01, 0xa39683)
          for (let s of sides) {
            b.block([s * 5.91, 18.84, 0], [3.02, 5.32, 4.29], 0x8a7e71, STONE, 0.24, 0.73)
            hanging(b, [s * 5.89, 15.61, -2.41], 3.27, 8.37, 0x786622, rng, 9)
          }
          b.block([0, 19.18, 0], [14.73, 0.91, 4.71], 0x746963, STONE, 0.09)
          if (j % 4 === 1) b.at([0, 19.61, 0], 0, () => gear(b, zero, 3.87, 0.9, bronze, 'z', 18, 0))
        })
      } else {
        fallen(b, [0, 0.01, 57.91], 0.43, rng, 0x847a70, 4)
        // Retaining beds project beyond the lip of the instrument deck.
        b.block([1.39, -10, 61.37], [11.47, 20.64, 10.41], 0x5f5852, STONE, 0.51, 0.91)
        b.block([1.39, 0.03, 61.37], [12.41, 1.13, 11.07], 0x756e64, STONE, 0.14, 0.94)
        b.block([1.39, 0.53, 61.37], [11.73, 0.39, 10.28], 0x48412a, ROCK, 0.14)
        for (let k = 0; k < 3; k++) {
          const x = -1.87 + k * 3.41 + rng() * 0.73
          cypress(b, [x, 0.56, 59 + rng() * 4], 6 + rng() * 11, 1.27, 0x323124, rng)
        }
        const sap = random(6712 + j)
        hanging(b, [1.17, 0.71, 55.79], 11.28, 4.9, 0x826127, sap, 11)
        for (let k = 0; k < 6; k++)
          spray(
            b,
            -3.41 + k * 1.84 + sap(),
            0.69,
            56.94 + sap() * 0.71,
            0.73 + sap() * 0.81,
            1.17 + sap(),
            k % 3 ? 0x99772d : 0x776828,
            sap,
            4
          )
      }
    })
    m.add(b)
    m.sources.push({ p: around((j * TAU) / 14, 101, -42), scale: 21, count: 6, hot: false, dye: 0xc4d8dc })
  }
  // Broken parapet, just beyond the safe footprint. Storm-bent grasses
  // survive only in the sheltered seams beneath the fallen blocks.
  const runs = [
    [-0.33, 5],
    [0.31, 7],
    [1.16, 9],
    [2.01, 7],
    [2.66, 4],
    [3.61, 11],
    [4.31, 6],
    [5.24, 7],
  ]
  for (let [phi, count] of runs) {
    let b = new Form()
    b.at(zero, phi, () => {
      for (let k = 0; k < count; k++) {
        const r = 54.71 + 1.24 * rng(),
          h = 0.31 + rng() ** 2 * 1.34
        const t = (k - count * 0.5) * 0.047
        b.at(around(t, r, -1.16), t + 0.037 * rng(), () => {
          b.block([0, -3, 0], [2.87, 8.04, 4.31], 0x534e4f, STONE, 0.17, 0.89)
          b.block([0, 1, 0], [2.71, h * 1.31, 3.69], tint(0x877c6b, 0.66 + 0.64 * rng()), STONE, 0.19, 0.91)
          b.block(
            [0, 1.13 + h * 0.41, 0],
            [2.81, 0.17, 3.82],
            tint(0xa69988, 0.69 + 0.31 * rng()),
            STONE,
            0.051,
            0.97
          )
          for (let j = 0; j < 4; j++) {
            const p = [rng() * 2.11 - 1.02, 1.24 + h * 0.51, -1.19 - rng() * 0.47]
            const t = plus(p, around(rng() * TAU, 0.41, 0.26 + rng() * 0.67))
            b.frond(p, t, [0.37, 0.13, 0.11], 0x80712b, 0xc69b4c, 1)
          }
          if (k % 4 === 0) hanging(b, [0.3, 0.91 + 0.42 * h, -2.02], 1.83, 2.06, 0x986926, rng, 6)
        })
      }
    })
    m.add(b)
  }
  for (let j = 0; j < 5; j++) {
    const b = new Form()
    b.at(zero, (j * TAU) / 5, () => {
      b.beam([-7.36, -7.61, 53.66], [-4.91, 3.29, 56.7], 2.41, 2.61, bronze, BRASS)
      b.at([-3.91, 3.41, 56.32], 0, () => axle(b, 2.19, 0xffc753, bronze))
    })
    m.add(b)
  }
}
function skyPort(m) {
  const { rng } = m
  dockyard(m)
  for (let s of sides) {
    const b = new Form()
    viaduct(b, [s * 84, 6, -168], [s * 84, 6, 168], 12, 65, 0x685250, 1, [2, 5, 10])
    viaduct(b, [s * 157, 49, -217], [s * 157, 49, 217], 11, 108, 0x53434a, 0, [2, 3, 7])
    for (let j = 0; j < 5; j++) {
      const z = -124 + j * 61.91,
        x = 83 * s,
        h = 31 + rng() * 17
      tower(b, [x, -29, z], 13, h + 27, 0x5d4c4b, rng, 0xff882a)
      b.at([x, 6, z], -s * PI * 0.5 - 0.41, () => {
        derrick(b, 7.12, h + 11, 0x57423e, true)
        const point = [0, (h + 11) * 0.47, 7.12 * 3.44]
        freight(b, point, 1.29, s * 0.48)
        for (let u of sides)
          b.beam(plus(point, [u * 1.496, 0, 0]), plus(point, [u * 0.47, 3.93, 0]), 0.21, 0.22, iron, BRASS)
        hanging(b, [0, 2, 0], 7.61, 7.21, 0x8b3423, random(34121 + j), 14)
      })
      b.beam([x, 6 + h * 0.76, z], [x - s * 18, 6 + h * 0.73, z + 2.21], 0.57, 0.71, bronze, BRASS)
      cable(b, [x, h * 0.91 + 6, z], [x - s * 18, 6 + h * 0.73, z + 2.21], 1.38, 0.17, iron)
      b.at([x - s * 18, 6 + h * 0.73, z + 2.21], 0, () => pennant(b, zero, 4.61, 13.06, red, rng, PI * 0.5))
      if (s < 0 && j === 1) {
        // The launch span on the approach side has been severed. Both
        // broken cables hang down the pylons outside the incoming keel.
        cable(b, [x, h, z], [x - 1.83, 4.1, z + 1.57], 2.71, 0.37, iron)
        cable(b, [x, h + 2, z + 61.91], [x - 1.21, 9.7, z + 59.71], 4.13, 0.37, iron)
      } else if (j < 4) cable(b, [x, h, z], [x, h + 2, z + 61.91], 16.73, 0.37, iron)
      for (let k = 0; k < 3; k++) {
        const depth = 9 + rng() * 27
        b.block([s * (116 + k * 17), -16, z], [15.2, depth + 31, 17.3], ink, STONE, 0.31, 0.89)
        b.at([s * (116 + k * 17), depth * 0.5 - 1, z], 0, () => boiler(b, 4, rng() * 19 + 7, iron, true, 0))
      }
    }
    for (let j = 0; j < 5; j++) {
      let z = (j - 2) * 18.11,
        x = Math.sqrt(59 * 59 - z * z)
      b.at([x * s, 0, z], s * PI * 0.5, () => {
        b.block([0, -6.08, 0], [9.41, 16, 7.61], 0x634f48, STONE, 0.36, 0.76)
        b.block([0, 2, 0], [8.6, 1.26, 7.82], bronze, BRASS, 0.24)
        b.at([0, 2.86, 0], 0, () => gear(b, zero, 3.01, 0.91, iron, 'z', 17, 0))
        b.at([0, 2.11, 0], 0, () => louver(b, zero, 4.91, 1.26, bronze, 0xff8a39, 6))
      })
    }
    m.add(b)
  }
  const gate = new Form()
  for (let s of sides) {
    gate.at([0, -24, s * 149], 0, () => {
      for (let j of sides) {
        gate.at([32 * j, -24, 0], 0, () => column(gate, 11, 59.2, 16, slate))
        tower(gate, [32 * j, -24, 0], 12, 98, 0x634b47, rng, 0xffb060)
      }
      arch(gate, 61, 69.91, 13, 0x695456, 1)
    })
    m.sources.push({ p: [102 * s, 34, 41], scale: 12 })
  }
  m.add(gate)
}
function curtain(b, x, y, z, width, height, kind) {
  // Streaming heat or water. Vertical courses permit the flow to flare into
  // a skirt where it meets the pool below.
  const col = kind === 17 ? 0xff702b : 0xafd1be
  for (let j = 0; j < 12; j++) {
    let at = (n, u) => [
      x + width * ((n / 12 - 0.5) * (1 + 0.36 * u * u)) + 0.37 * sin(n * 1.68 + u * 7.3),
      y - height * u + 0.24 * cos(n * 2.17),
      z - 0.96 - 0.61 * sin(n * 1.21 + u * 4.6) - 5.33 * u ** 5,
    ]
    if (kind === 17 && j === 4) continue
    for (let k = 0; k < 4; k++) {
      b.quad(
        at(j, k * 0.25),
        at(j + 1, k * 0.25),
        at(j + 1, (k + 1) * 0.25),
        at(j, (k + 1) * 0.25),
        tint(col, 0.66 + 0.26 * sin(j * 3.4)),
        kind,
        col
      )
    }
  }
}
// The ring gallery carries refractory brick from the upper arches to
// chutes below. Several gantry sections have dropped into the basin.
function kilnGallery(b, j, high, rng) {
  const beam = 0x492c2e,
    grit = 0x55413f
  const x = j % 3 ? 4.21 : -8.41,
    fall = high * 0.72 - 3.71
  const w = 4.21 + 7.4 * rng()
  const apron = fall - 0.41
  const spill = j !== 0 && j !== 5 && j !== 9
  if (spill) {
    curtain(b, x, fall, 80.41, w, fall + 6.1, 17)
    b.block([x, apron, 91.61], [w + 0.81, 0.69, 25.49], 0xff641a, 17)
    b.block([x, apron - 0.71, 92.71], [w + 2.21, 1.73, 26.11], 0x352b2d, ROCK, 0.26)
    for (const s of sides) {
      const u = x + s * (w * 0.5 + 0.41)
      b.block([u, apron + 0.31, 91.34], [1.14, 2.31, 23.64], iron, BRASS, 0.19)
      b.block([u, apron + 1.46, 91.61], [1.31, 0.21, 23.71], bronze, BRASS, 0.09)
      b.beam([u, apron - 1.41, 81.14], [u, -3.41, 91.16], 1.79, 2.11, grit, STONE)
    }
    if (j % 2 === 0) {
      const dx = x > 0 ? -11 : 11
      curtain(b, dx, apron - 0.61, 84.11, 2.21, apron + 5, 17)
    }
  }
  const ledge = fall + 4.19
  const length = 39.41
  b.block([0, ledge, 98.16], [length + 5.61, 1.34, 7.19], oreTint(j), STONE, 0.39)
  b.block([0, ledge - 0.94, 95.19], [length + 4.97, 0.49, 1.74], iron, BRASS)
  for (let k = 0; k < 11; k++) {
    const x = (k - 5) * 3.94
    if (rng() < 0.17) continue
    b.beam([x - 1.89, ledge - 0.7, 94.37], [x + 1.86, ledge - 4.74, 94.37], 0.47, 0.53, iron, BRASS)
    b.beam([x + 1.89, ledge - 0.7, 94.31], [x - 1.86, ledge - 4.74, 94.31], 0.39, 0.42, iron, BRASS)
    b.block([x, ledge + 1.71, 94.61], [0.23, 2.73, 0.24], iron, BRASS)
    b.beam([x - 2, ledge + 2.61, 94.61], [x + 2, ledge + 2.61, 94.61], 0.21, 0.22, bronze, BRASS)
    if (k % 3 === 1 && j % 3 !== 0) b.block([x, ledge - 4.23, 94.16], [2.7, 0.26, 0.34], 0xff5a27, FIRE)
  }
  b.block([0, ledge - 4.73, 94.73], [length, 0.56, 1.24], 0x29232b, BRASS)
  if (j % 4 === 1) {
    const u = -13.16
    b.at([u, ledge + 0.77, 94.11], PI + 0.46, () => derrick(b, 7.61, 34, iron))
    anchorChain(b, [u, ledge + 26, 86], [u + 5.74, ledge - 3.47, 70], 0.81, 0.6, iron)
  }
  for (let s of sides) {
    b.block([s * 18.7, ledge * 0.43 - 4, 91.67], [5.41, ledge + 14.6, 11.14], grit, STONE, 0.51, 0.81)
    for (let k = 0; k < 3; k++) {
      const p = [s * 18.87, ledge * 0.29 + k * 3, 86.71]
      b.block(p, [6.71, 0.77, 3.84], beam, BRASS, 0.11)
      b.block(plus(p, [0, 0.43, -1.92]), [5.61, 0.24, 0.24], 0xf85614, FIRE)
    }
    for (let k = 0; k < 6; k++) {
      const x = s * (12.76 + rng() * 8)
      const z = 73.11 + rng() * 8
      const h = 2.91 + 8.46 * rng()
      pebble(b, x, -6.1, z, 2.16 + rng() * 3.73, h, tint(grit, 0.51 + rng() * 0.61), rng, 6)
    }
  }
}
function oreTint(j) {
  return j % 3 === 1 ? 0x4f3d3a : 0x433537
}
function smelter(m) {
  const { rng } = m
  const floor = new Form()
  floor.disk([0, -6.21, 0], 169, 0.42, 0xff6432, 17, 61)
  for (let j = 0; j < 38; j++) {
    floor.at(zero, (TAU * j) / 38, () => {
      for (let k = 0; k < 5; k++)
        pebble(
          floor,
          rng() * 17 - 8,
          -14,
          58 + rng() * 9,
          2 + 4.1 * rng(),
          10.47 + rng() * 9.81,
          0x382c2c,
          rng,
          6
        )
    })
  }
  floor.build(m.root, m.mat, false)
  loopWall(m, 14, 116, 39, 55, 0x463639, [2, 6, 7, 11], false, (b, j, r, arc, h, gap) => {
    const high = (gap ? 16 : 27.61) + 6.11 * sin(1.32 * j)
    for (let n = 0; n < 4; n++) {
      b.block(
        [0, high * n * 0.24 - 11, 89 + n * 5.28],
        [43 + n * 3, 11.6, 10.71],
        tint(0x482f2b, 0.91 + rng() * 0.21),
        ROCK,
        0.49,
        0.91
      )
      b.block([0, high * n * 0.24 - 4.67, 89 + n * 5.28], [46, 2.13, 12.19], 0x392b2a, ROCK, 0.43)
    }
    const fall = high * 0.72 - 3.71
    kilnGallery(b, j, high, rng)
    for (let u of sides) {
      b.at([u * 14.46, fall, 103.41], 0, () => {
        if ((j % 3 !== 0 || u === -1) && j !== 9)
          boiler(b, 4.17 + rng() * 2.11, rng() * 34 + 21, 0x472f2d, true, 0)
        else {
          b.block([0, 6, 0.1], [8.61, 17.14, 9.7], 0x42363a, STONE, 0.32, 0.88)
          b.at([1.71, 13.22, 0], 0, () => boiler(b, 2.73, 11.13, iron, false, 0))
        }
      })
      b.pipe(
        [
          [u * 14.41, fall + 17, 102],
          [u * 14.41, fall + 11.47, 96],
          [u * 8.14, fall + 11.47, 96],
          [u * 5.68, fall + 7.26, 95],
        ],
        1.17,
        iron,
        BRASS,
        6
      )
    }
    if (j % 3 === 0) {
      tower(b, [0, -16, 123], 21, 63 + rng() * 67, 0x413537, rng, 0xff6b29)
      b.at([0, 17.91, 84], 0, () => derrick(b, 6, 31, iron))
    }
    m.sources.push({ p: around(arc * j, 103, fall + 39), scale: 6.19 })
    m.sources.push({ p: around(arc * j, 71, -6), scale: 7, count: 8, dye: 0x63352b })
  })
  loopWall(m, 27, 172, 69, 73, 0x574342, [1, 4, 6, 8, 14, 20, 22, 23], false, (b, j, r, arc, h, gap) => {
    if (!gap && j % 4 === 0) tower(b, [0, 41.44, r], 14.46, 51 + rng() * 83, 0x49383c, rng, 0xff7342)
  })
  for (let j = 0; j < 8; j++) {
    const b = new Form()
    b.at(zero, (j * PI) / 4, () => {
      b.at([0, 1.29, 62], 0, () => {
        b.block([0, -4, 0], [16, 9.02, 8.36], ink, ROCK, 0.64)
        b.at([0, 1.43, 0], PI / 2, () => chamber(b, 3.1, 12.26, false))
      })
      b.at([0, 2.06, 64], 0, () => pennant(b, [0, 11.3, 0], 5, 9, red, rng, PI))
      b.beam([0, -3, 63], [0, 13.6, 63], 0.67, 0.81, bronze, BRASS)
    })
    m.add(b)
  }
}
function gardens(m) {
  const { rng } = m
  const pool = new Form()
  pool.ring([0, -0.39, 0], 139, 87, 0.19, 0x27594c, WATER, 113)
  pool.build(m.root, m.mat, false)
  loopWall(m, 16, 99, 35, 34, 0x787569, [3, 7, 8, 13], true, (b, j, r, arc, h, gap) => {
    let v = around(arc * 0.5, r)
    b.at(v, PI, () => {
      tower(b, [0, -16, 0], 10.14, 62 + rng() * 27, 0x6f7261, rng, 0x76f4e1)
      for (let i = 0; i < 2; i++) {
        const x = i * 6 - 3
        b.block([x, 12.41, 3.6], [4.21, 2.39, 4.17], 0x596045, STONE, 0.16)
        if (j % 2 === 0) b.block([x, 28.53, 3.51], [4.81, 2.09, 5.29], 0x545943, STONE, 0.19)
        cypress(b, [x, 13, 4.21], 16.41 + rng() * 10, 1.6, 0x264636, rng)
        if (j % 2 === 0)
          overgrowth(b, [x, 29, 3.61], 6.71, 13 + rng() * 9, rng, j % 3 ? 0x596e39 : 0xb56344, bark, false)
      }
    })
    if (!gap) {
      curtain(b, 0, 36, 90, 8.36 + rng() * 11, 36.91, 18)
      b.block([0, 35.71, 93.71], [41.61, 3.7, 7.34], 0x76745e, STONE, 0.21)
      hanging(b, [0, 36.71, 89.89], 34.12, 14.21, 0x445526, rng, 37)
      m.sources.push({ p: around(arc * j, 84, -0.41), scale: 8, count: 9, hot: false, dye: 0xbcd4bd })
    }
    for (let i = 0; i < 3; i++) {
      let a = i * 5.89 - 9.34,
        l = 2.81 + rng() * 4.27
      const rise = rng() * 5.61 + 1
      b.block([a, 0.49, 68], [l, rise + 0.24, 8.91], 0x6b695a, STONE, 0.36, 0.87)
      spray(b, a, 0.51 + rise * 0.5, 68, 3.41, 2.77, 0x646435, rng, 4)
    }
    if (j % 2 === 0) {
      b.block([0, -1.27, 69.81], [7.37, 6.93, 6.81], 0x525b42, STONE, 0.24, 0.98)
      cypress(b, [0, 2.04, 69.81], 14.47, 1.49, 0x2c4834, rng)
      overgrowth(b, [0, 1.11, 69.81], 5.91, 12.67, rng, j % 4 ? 0x9b873b : 0xca7058, bark, false)
    }
    if (j % 3 !== 1) {
      const sap = random(73127 + j)
      const v = j % 2 ? 16.16 : -14.39
      b.block([v, -2.41, 76.11], [14.11, 15.69, 10.23], 0x636650, STONE, 0.73, 0.93)
      hanging(b, [v, 5.57, 70.93], 13.67, 5.47, 0x666828, sap, 23)
      overgrowth(b, [v, 4.16, 74.11], 6.29, 14.1 + sap() * 6, sap, j % 2 ? 0xd87b5d : 0x61903e, bark, false)
      if (gap) {
        // Only one end of this gallery still stands over the break.
        b.block([v - 1.72, 9.71, 93.11], [8.31, 51.71, 7.13], 0x57534d, STONE, 0.31, 0.93)
        b.block([v - 1.72, 35.47, 93.11], [11.14, 3.11, 9.17], 0x807561, STONE, 0.23)
      }
      overgrowth(b, [v - 1.72, 35.73, 93.11], 6.87, 12.63 + sap() * 9, sap, 0xcd7662, bark, false)
      hanging(b, [v - 1.94, 37.66, 88.73], 9.34, 12.79, 0x7a7a26, sap, 17)
    }
    // Some arches discharge straight into the lower basin. Others
    // have already been broken open by the pale timber behind the wall.
    if (![0, 4, 7, 8, 12, 14].includes(j)) {
      const side = j % 3 ? -1 : 1
      const v = side * (6 + rng() * 7)
      const path = [
        [v, 38, 95],
        [v - 3, 27 + rng() * 6, 89],
        [v + 4 * side, 21, 84],
        [v + 6 * side, 9.17, 82],
        [v - 4, 7.33, 75],
        [v - 9, 2 + rng() * 3, 72],
        [v - 2, 1.67, 67],
        [v + 4, 0.64, 59],
        [v + 3, -0.91, 53],
      ]
      timber(b, path, 2.97 + rng() * 1.41, 0xbba586, rng, {
        steps: 3,
        sides: 9,
        taper: 0.29,
        wrap: 0x78372a,
      })
      if (j % 2 === 0)
        timber(
          b,
          [
            path[4],
            [v - 3, 3, 72],
            [v + 11 * side, 3.4, 68],
            [v + 17 * side, 0.94, 62],
            [v + 12 * side, -2, 54],
          ],
          1.73,
          0xd1be9b,
          rng,
          { steps: 3, veins: 2 }
        )
      hanging(b, [v + 4 * side, 20.3, 81], 4.44, 8.37, 0x668121, rng, 18)
    }
  })
  loopWall(m, 23, 184, 62, 83, 0x6c705f, [0, 4, 7, 14, 19], false, (b, j, r) => {
    if (j % 2 === 0) tower(b, [0, 43, r], 15.4, 28 + rng() * 65, 0x686b56, rng, 0x88f9e1)
  })
}
export function area(parent, lighting, id) {
  const root = group(parent)
  const m = {
    root,
    mat: lighting.solid,
    armature: lighting.moving,
    sources: [],
    motion: [],
    rng: random(43792 + id),
    add(b) {
      if (!b.p.length) return
      const mesh = b.build(root, this.mat, false)
      mesh.layers.enable(2)
      return mesh
    },
  }
  pavement({ ...m, mat: lighting.material }, id, m.rng)
  const mountains = outskirts(root, m.mat, id)
  mountains.traverse((c) => c.layers.enable(2))
  ;[court, orbit, basin, skyPort, smelter, gardens][id](m)
  ordnance(m, id)
  if (m.sources.length) vapour(root, lighting, m.sources)
  return {
    root,
    advance(time, w, tick) {
      for (let fn of m.motion) fn(time, w, tick)
    },
    dispose() {
      parent.remove(root)
      root.traverse((mesh) => {
        mesh.geometry?.dispose()
        if (mesh.isInstancedMesh) mesh.dispose()
        if (
          mesh.material &&
          mesh.material !== m.mat &&
          mesh.material !== m.armature &&
          mesh.material !== lighting.material
        )
          mesh.material.dispose()
      })
    },
  }
}
