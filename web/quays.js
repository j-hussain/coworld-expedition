// Monuma. The flooded quarter narrows as it climbs the terraced avenues.
// Abandoned masonry is walkable. Its top follows the actual ground.
import { PI, TAU, sin, cos, random, tint, plus, around, STONE, BRASS, WET, ROCK, LEAF } from './form.js'
import { map, flood, pavement, ground, pathDistance } from './ground.js'
import { cypress, hanging } from './foliage.js'
import { bronze, iron, cable } from './architecture.js'

const stone = 0x76665c,
  light = 0xc3aa8a,
  trim = 0x97744f,
  patina = 0x335047
const foliage = [0xc99636, 0x8a8f3e, 0xab6025, 0x6a7b2b, 0x9c3718]
const sides = [-1, 1]
const bank = [0x467045, 0x536d41, 0x778439, 0x958725]
const margin = (x, z) => Math.min(x, z, 480 - x, 480 - z)

function paving(b, x, z, w, d, angle, h, rng) {
  const stone = tint(0xad937a, 0.67 + 0.39 * rng())
  const s = sin(angle),
    c = cos(angle)
  const outline = [
    [-1, -0.71],
    [-0.863, -1],
    [0.642 + 0.156 * rng(), -1],
    [1, -0.918],
    [1, 0.538 + 0.36 * rng()],
    [0.79, 0.97],
    [-0.17 - 0.741 * rng(), 1],
    [-1, 0.76],
  ]
  const point = (a, f, y) => {
    const X = x + c * w * a * 0.5 + s * d * f * 0.5
    const Z = z - s * w * a * 0.5 + c * d * f * 0.5
    return [X, pavement(X, Z) + y, Z]
  }
  const u = rng() - 0.5,
    v = rng() - 0.5
  const y = (a, f) => h * (0.72 + 0.26 * a * u + 0.23 * f * v)
  const edge = outline.map(([a, f]) => point(a, f, -0.32))
  const lip = outline.map(([a, f]) => point(a, f, y(a, f) - 0.046))
  const top = outline.map(([a, f]) => point(0.934 * a, 0.903 * f, y(a, f)))
  b.join([edge, lip, top], [tint(stone, 0.778), tint(stone, 1.127)], [STONE, WET])
  for (let j = 0; j < top.length; j++) {
    b.tri(
      point(0, 0, h * 0.731),
      top[j],
      top[(j + 1) % top.length],
      tint(stone, 0.908 + rng() * 0.137),
      WET
    )
  }
  if (rng() > 0.6 && d > 1.13) {
    const band = (a, v) => point(a, v, y(a, v) + 0.037)
    for (let k of [0.41, 0.558])
      b.quad(band(-0.71, k), band(-0.71, k + 0.07), band(0.86, k + 0.07), band(0.86, k), trim, BRASS)
  }
}

function sedge(b, p, w, h, rng, wet) {
  const tone = wet ? bank : foliage
  const col = tone[Math.floor(rng() * tone.length)]
  for (let i = 0; i < 7; i++) {
    const a = i * 2.39
    const length = (0.23 + rng() * 0.77) * w
    const base = plus(p, around(a, length * 0.51, 0))
    const tip = plus(base, around(a, length * 0.683, h * (0.69 + 0.56 * rng())))
    b.frond(base, tip, around(a + PI * 0.5, w * 0.43), tint(col, 0.51), tint(col, 1.39), wet ? 2 : 3)
    if (i % 2) continue
    const blade = around(a + PI * 0.5, 0.051 * w)
    const root = plus(p, around(a, length * 0.29, 0))
    const end = plus(root, around(a, length * h * 0.35, h * (1.09 + 0.66 * rng())))
    b.tri(root, plus(root, blade), end, tint(col, 0.56), LEAF, tint(col, 0.83), tint(col, 1.4))
    if (i === 4 && wet) b.beam(end, plus(end, around(a, 0.04, 0.236)), 0.055, 0.051, 0x8b531f, ROCK, 0.61)
  }
}

function pads(b, x, z, level, rng) {
  const count = Math.floor(4 + 5 * rng())
  for (let j = 0; j < count; j++) {
    const u = x + 4.81 * (rng() - 0.5),
      v = z + 3.71 * (rng() - 0.5)
    const d = level - pavement(u, v)
    if (d < 0.133 || Math.abs(flood(u, v) - level) > 0.023) continue
    const angle = rng() * TAU,
      size = 0.131 + 0.227 * rng()
    const tone = tint(rng() < 0.75 ? 0x4c652f : 0x998036, 0.776 + rng() * 0.493)
    const p = [u, level + 0.028 + 0.027 * rng(), v]
    const edge = (i) =>
      plus(
        p,
        around(angle + i * 0.717, size * (0.931 + 0.14 * sin(i * 1.136)), 0.034 + 0.016 * sin(0.481 * i))
      )
    for (let i = 0; i < 8; i++) {
      b.tri(p, edge(i), edge(i + 1), tint(tone, 0.734), LEAF, tint(tone, 1.14), tone)
    }
  }
}

export function debris(batch) {
  const rng = random(32274)
  const [a, c] = map.night[3]
  const inside = (x, z) => x > 29 && z > 29 && margin(x, z) > 3 && (x - a) ** 2 + (z - c) ** 2 > 52 ** 2
  // Upright fragments at a station could be mistaken for cover. Instead
  // lay the fallen courses below the clearance of a hovering hull.
  function fall(x, z, yaw, n) {
    for (let j = 0; j < n; j++) {
      if (j > 0 && rng() < 0.27) continue
      const u = x + cos(yaw) * (j - n * 0.5) * 2.11 + sin(yaw) * rng()
      const v = z - sin(yaw) * (j - n * 0.5) * 2.11 + cos(yaw) * rng()
      if (!inside(u, v) || pathDistance(u, v) < 5.36) continue
      if (Math.abs(ground(u - 1, v - 1) - ground(u + 1, v + 1)) > 0.821) continue
      const b = batch(u, v)
      paving(
        b,
        u,
        v,
        0.73 + 1.41 * rng(),
        0.414 + 1.19 * rng(),
        yaw + rng() * 0.47 - 0.185,
        0.098 + 0.27 * rng(),
        rng
      )
      if (rng() < 0.681) {
        const dx = u + 0.74 * sin(yaw),
          dz = v + 0.741 * cos(yaw)
        const level = pavement(dx, dz)
        sedge(
          b,
          [dx, level - 0.118, dz],
          0.66 + rng() * 0.47,
          0.63 + 0.51 * rng(),
          rng,
          level < flood(dx, dz) + 0.09
        )
      }
    }
  }
  for (const [id, x, z, r] of map.landmarks) {
    if (!inside(x, z) || id === 'support' || id === 'abutment') continue
    const t = Math.atan2(220 - x, 215 - z)
    for (let k = 0; k < (r > 6 ? 5 : 3); k++) {
      const yaw = t + (TAU * k) / 5 + 0.71 * (rng() - 0.5)
      const reach = r + 0.379 + rng() * 3.69
      fall(x + sin(yaw) * reach, z + cos(yaw) * reach, yaw, 4 + Math.floor(rng() * 4))
    }
  }
  for (let [x, z, yaw] of [
    [280, 401, 1.78],
    [384, 331, 0.78],
    [113, 407, -0.718],
    [417, 375, 1.31],
    [160, 129, 0.852],
    [247, 146, 0.618],
    [302, 172, 0.78],
    [79, 297, 0.441],
    [228, 111, 0.74],
    [375, 291, -0.73],
    [128, 239, 2.11],
    [151, 320, -0.389],
    [206, 346, -0.54],
    [399, 211, 0.316],
  ]) {
    for (let j = 0; j < 7; j++) {
      fall(
        x + sin(yaw) * j * 1.76,
        z + cos(yaw) * j * 1.76,
        yaw + rng() * 0.127,
        6 + Math.floor(11 * rng())
      )
    }
  }
  // In the basin, water plants occupy the lip and the calm shoals.
  for (let j = 0; j < 2301; j++) {
    const x = 43 + 245 * rng(),
      z = 43 + 245 * rng()
    const high = flood(x, z),
      d = high - pavement(x, z)
    if (!inside(x, z) || pathDistance(x, z) < 4 || d < -0.074) continue
    if (d > 0.212) {
      if (rng() < 0.44 && Math.min(x, z) > 84) pads(batch(x, z), x, z, high, rng)
      continue
    }
    const b = batch(x, z)
    for (let i = 0; i < 5; i++) {
      const dx = x + (rng() - 0.5) * 3.9,
        dz = z + (rng() - 0.5) * 2.31
      sedge(b, [dx, pavement(dx, dz) - 0.093, dz], 0.67 + 0.59 * rng(), 0.85 + 0.43 * rng(), rng, true)
    }
  }
}

// Beyond the navigable lip, parts of the old flood wall have fallen into
// the mist. The dams behind are visible through the breaches. Each group
// starts and ends with a counterfort keyed into the base of the rampart.
export function rampart(b) {
  const rng = random(27002)
  const runs = [
    [0, 39, 86, 11, 3.9],
    [0, 118, 147, 17, 2.1],
    [0, 161, 198, 23, 5.0],
    [0, 212, 254, 16, 3.6],
    [0, 269, 309, 11, 2.8],
    [0, 311, 336, 14, 4.9],
    [0, 379, 406, 21, 6.9],
    [0, 407, 471, 13, 5.1],
    [1, 53, 120, 14, 2.9],
    [1, 146, 217, 16, 3.4],
    [1, 244, 301, 19, 5.9],
    [1, 331, 379, 13, 1.3],
    [1, 403, 471, 11, 2.7],
  ]
  for (const [axis, from, to, set, high] of runs) {
    const n = Math.floor((to - from) / 4.1),
      w = (to - from) / n
    const point = (t, d, h) => {
      const x = axis ? t : 480 + d,
        z = axis ? 480 + d : t
      return [x, ground(x, z) + h, z]
    }
    let first, last
    for (let j = 0; j < n; j++) {
      const t = from + w * (j + 0.5)
      const k = j === 0 || j === n - 1
      const h = k ? high + 1.18 + rng() * 3.4 : high * rng() ** 0.69 + 0.48
      const p = point(t, set + 1.07 * cos(0.133 * t) + rng() * 0.63, h)
      const R = tint(stone, 0.93 + 0.264 * rng())
      const middle = k ? Math.floor((to + from) * 0.5) : 0
      b.at(p, axis ? PI : -0.5 * PI, () => {
        b.block([0, -27.1, 0], [w * 1.072, 54.41, 5.112], R, STONE, 0.236, 0.963)
        b.block([0, 0.123, 0], [w * 0.922, 0.63, 5.37], tint(light, 0.697 + rng() * 0.31), STONE, 0.137)
        if (k) {
          b.beam([0, -46, 1.32], [0, 1.691, 0.13], w * 1.26, 7.13, stone, STONE, 0.81)
          b.block([0, 1.68, 0], [w * 1.121, 0.916, 6.41], light, STONE, 0.18)
          b.block([0, 2.096, 0], [w * 0.863, 0.289, 6.26], patina, BRASS)
          b.block([0, 2.38, 0], [2.27, 0.551, 2.47], iron, BRASS)
          if (middle % 4 === 1) {
            b.block([0, 5.41, 0], [1.21, 5.83, 1.47], trim, BRASS, 0.19, 0.673)
            b.disk([0, 7.71, 0.66], 0.961, 0.796, bronze, BRASS, 10, 'z', 0)
          }
          if (middle % 3) cypress(b, [w * 0.374, 1.59, 1.71], 9.1 + rng() * 12, 1.29, 0x273328, rng)
        }
        if (rng() < 0.58) hanging(b, [0, 0.57, 2.86], w, w * (0.731 + rng()), 0x72662b, rng, 5)
      })
      if (j === 0) first = plus(p, [0, 2.29, 0])
      if (j === n - 1) last = plus(p, [0, 2.29, 0])
    }
    cable(b, first, last, (to - from) * 0.061, 0.176, iron, 13)
  }
  // A pile of angular masonry and tilted rails closes the broken corner
  // without walling off the view of the cascade from the rail landing.
  b.at([494, ground(480, 480) - 1, 494], -PI * 0.75, () => {
    b.block([0, -32, 0], [41, 63, 22], stone, STONE, 0.82)
    for (let j = -4; j <= 4; j++) {
      const x = j * 3.341,
        z = rng() * 6.11 - 4,
        top = 0.73 + rng() * 7
      b.beam(
        [x, -40, z],
        [x + (rng() - 0.5) * 4, top, z],
        5,
        5,
        tint(stone, 0.91 + rng() * 0.418),
        STONE,
        0.817
      )
      if (j % 2 === 0) cypress(b, [x, top - 0.63, z], 12 + 9 * rng(), 1.71, 0x39391d, rng)
    }
    for (let s of sides) {
      b.beam([s, -3, -5], [s * 6, 11, -11], 2.77, 3.42, bronze, BRASS, 0.42)
      b.block([s * 6, 11, -11], [1.79, 2.56, 2.09], patina, BRASS)
    }
    b.beam([-6.9, 10.31, -10], [7, 11.63, -10], 1.44, 1.04, iron, BRASS)
  })
}
