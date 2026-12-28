// Precipia. Instrument housings, frost build-up and the fragments of a
// calibration line that used to continue beyond the western escarpment.
import {
  Form,
  TAU,
  sin,
  cos,
  mix,
  tint,
  random,
  STONE,
  BRASS,
  GLOW,
  ROCK,
  GLASS,
  zero,
  around,
  plus,
  blend,
} from './form.js'
import { pavement, ground, map, paths, pathDistance, pebble } from './ground.js'
import { hub, cable, iron, bronze, black } from './architecture.js'
import { vane, scales } from './calibration.js'
import { receiver } from './astrometry.js'

const pair = [-1, 1],
  granite = 0x555766,
  frost = 0xc9d8e4,
  metal = 0x443945,
  guide = 0xffaf5a

export function observatory(b, r, h, id, rng) {
  // Circular maintenance gallery with a magazine of large polished lenses.
  let y = h * 0.235
  for (let j of [0, 1]) {
    const level = y + j * 0.071 * h
    b.ring([0, level, 0], r * (1.02 - 0.16 * j), r * 0.29, 0.63 * j + 0.64, granite, STONE, 24)
    b.ring([0, level + 0.49, 0], r * (1.041 - 0.16 * j), r * 0.21, 0.36, bronze, BRASS, 24)
    b.ring([0, level + 0.68, 0], r * (1.009 - 0.16 * j), r * 0.071, 0.14, frost, ROCK, 24)
  }
  const top = y + 0.62
  for (let i = 0; i < 24; i++)
    b.at(zero, (TAU * i) / 24, () => {
      let p = around(0, r, top),
        q = around(TAU / 24, r, top)
      if ((i + 1) % 9) {
        b.beam(p, plus(p, [0, 1.46, 0]), 0.19, 0.17, iron, BRASS)
        b.beam(plus(p, [0, 1.31, 0]), plus(q, [0, 1.31, 0]), 0.19, 0.159, bronze, BRASS)
        b.beam(plus(p, [0, 0.76, 0]), plus(q, [0, 0.76, 0]), 0.11, 0.13, metal, BRASS)
      }
      if (i % 2 === 0) {
        b.block(
          [0, y - 0.71, r * 0.956],
          [0.23 * r, 2.51, r * 0.23],
          tint(granite, 1.24),
          STONE,
          0.16,
          0.63
        )
        b.block([0, y - 0.91, r * 1.074], [r * 0.104, 0.49, 0.18], guide, GLOW)
        b.beam([0, -5, r * 0.91], [0, y - 1, r * 0.98], r * 0.12, r * 0.27, metal, BRASS, 0.47)
      } else {
        const high = Math.min(h * 0.32, r * 0.68)
        b.block([0, y * 0.44, r * 0.918], [0.24 * r, high, 0.19 * r], metal, BRASS, 0.16, 0.93)
        for (let k of [-1, 0, 1]) {
          let c = k === 0 && i % 4 === 1 ? guide : black
          b.block(
            [k * 0.071 * r, y * 0.43, r * 1.018],
            [0.036 * r, high * 0.68, 0.04 * r],
            c,
            c === guide ? GLOW : BRASS
          )
        }
      }
      if (i % 3 === 1) {
        // Irregular ice curtains below north-facing runoff channels.
        const count = 5 + Math.floor(rng() * 7)
        for (let k = 0; k < count; k++) {
          const x = (r * 0.17 * k) / count - r * 0.081,
            d = r * (0.98 + rng() * 0.027)
          let length = (0.23 + rng() ** 2 * 2.41) * r * 0.099
          b.lathe(
            [x, y - 0.19, d],
            [
              [0.01, -length],
              [0.091, -length * 0.39],
              [0.21, 0],
            ],
            k % 3 ? 0xb7d6e2 : 0x8ea6b5,
            GLASS,
            4
          )
        }
      }
      if (i % 6 === 0) {
        let r0 = r * 0.93
        b.beam([0, top, 0], [0, top + 2, r0], 0.77, 0.69, bronze, BRASS)
        hub(b, [0, top + 1.83, r0], 1.21, bronze, 'z', guide, 12)
      }
    })
  b.lathe(
    zero,
    [
      [r * 0.721, h * 0.264],
      [r * 0.847, h * 0.301],
      [r * 0.799, h * 0.329],
      [r * 0.755, h * 0.336 + 0.572],
      [0, h * 0.336 + 0.572],
    ],
    [granite, metal, bronze, granite],
    [STONE, BRASS, BRASS, STONE],
    28
  )
}

// Road edges are indicated by red streamer vanes on flexible survey pins.
// Fallen sections of cable and stone lie at ground level.
function crevice(b, x, z, r, rng) {
  let y = pavement(x, z)
  let a = rng() * TAU
  const point = (j, scale, height) => {
    const phi = a + (j * TAU) / 7,
      d = scale * r
    let u = x + sin(phi) * d,
      v = z + cos(phi) * d * 0.6
    const h = pavement(u, v)
    return [u, mix(h, y, 0.19) + height, v]
  }
  let ring = Array.from({ length: 7 }, (_, n) => point(n, 0.97 + rng() * 0.11, -0.14))
  let c = tint(granite, 0.43 + rng() * 0.51)
  b.cap(ring, c, ROCK)
  for (let i = 0; i < 6; i++) {
    let d = r * (0.79 + 0.55 * rng()),
      v = around(a + i * 2.39, d)
    let u = x + v[0],
      w = z + v[2] * 0.56
    pebble(
      b,
      u,
      pavement(u, w) - 0.11,
      w,
      d * (0.27 + 0.15 * rng()),
      Math.min(0.71, 0.12 + d * 0.24 * rng()),
      tint(c, 0.91 + rng() * 0.53),
      rng,
      5
    )
  }
  if (rng() < 0.69) {
    const radius = Math.min(1.55, r)
    b.at(
      [x, y - 0.27, z],
      a,
      () => {
        b.ring(zero, radius, 0.17, 0.16, bronze, BRASS, 12, 'y', 0.16, 4.12)
        b.ring([0, 0.11, 0], radius * 0.77, 0.092, 0.19, metal, BRASS, 12, 'y', 0.16, 4.12)
        for (let i = 0; i < 6; i++) {
          b.at(zero, 0.19 + i * 0.73, () =>
            b.block([0, 0.06, radius * 0.87], [0.19, 0.23, 0.41], iron, BRASS, 0.046)
          )
        }
      },
      1,
      0.32,
      -0.16
    )
  }
}
export function highlands(parent, mat, flares) {
  const rng = random(32372),
    pieces = []
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      const b = new Form()
      for (let k = 0; k < 25; k++) {
        const x = -28 - (i + rng()) * 110,
          z = -28 - (j + rng()) * 110
        if ((x + 258) ** 2 + (z + 220) ** 2 < 47 ** 2 || pathDistance(x, z) < 4) continue
        crevice(b, x, z, 0.51 + rng() ** 1.6 * 2.06, rng)
      }
      if (b.p.length) pieces.push(b.build(parent, mat, false))
    }
  const { lines, stand: pins } = scales()
  lines.build(parent, mat, false)
  for (let line of paths) {
    for (let k = 1; k < line.length; k++) {
      let [x, z] = line[k - 1],
        [u, v] = line[k]
      let dx = u - x,
        dz = v - z,
        d = Math.hypot(dx, dz)
      for (let n = 5; n < d; n += 23.75) {
        const side = rng() < 0.43 ? -4.8 : 5.7
        let a = x + (dx * n + dz * side) / d,
          c = z + (dz * n - dx * side) / d
        if (a > -37 || c > -37 || a < -477 || c < -477 || (a + 258) ** 2 + (c + 220) ** 2 < 48 ** 2)
          continue
        const p = [a, ground(a, c), c]
        if (!vane(pins, p, rng)) continue
        pebble(pins, a, p[1] - 0.16, c, 0.69, 0.44, granite, rng, 7)
      }
    }
  }
  pins.build(parent, mat)
  // The three broken signal paths are carried by the existing station masts.
  const wires = new Form()
  for (let [i, j] of [
    [0, 5],
    [2, 3],
    [0, 4],
    [4, 1],
  ]) {
    let [, x, z] = map.landmarks[i],
      [, u, v] = map.landmarks[j]
    const delta = Math.hypot(u - x, v - z)
    for (let sign of pair) {
      const anchor = (idx, tx, tz) => {
        const desc = map.landmarks[idx]
        const [id, c, d, a, b] = desc
        if (id === 'spire') return [c + sign * a * 0.43, ground(c, d) + b * 0.691, d]
        const { radius, yaw, pivot } = receiver(desc)
        const side = Math.sign((tx - c) * cos(yaw) - (tz - d) * sin(yaw)) || 1
        const foot = (rise, w) => [
          c + side * radius * 1.224 * cos(yaw) + w * sin(yaw),
          ground(c, d) + pivot + radius * rise,
          d - side * radius * 1.224 * sin(yaw) + w * cos(yaw),
        ]
        const point = foot(-0.282, sign * radius * 0.241)
        wires.beam(foot(-0.542, sign * 0.109 * radius), point, 0.619, 0.632, iron, BRASS, 0.43)
        wires.disk(point, 0.49, 0.89, bronze, BRASS, 7)
        return point
      }
      const start = anchor(i, u, v),
        end = anchor(j, x, z)
      cable(wires, start, end, delta * 0.046, 0.168, iron, 36)
      for (let n = 0; n < 9; n++) {
        let q = (n + 0.51) / 9,
          t = blend(start, end, q)
        t[1] -= q * (1 - q) * delta * 0.184
        wires.disk(t, 0.47, 0.68, tint(iron, 1.14), BRASS, 7)
        wires.disk(plus(t, [0, -0.39, 0]), 0.36, 0.19, 0xffc878, GLOW, 7)
      }
    }
  }
  wires.build(parent, mat, false)
  return (x, z) => {
    for (let m of pieces) {
      let { center: c, radius: r } = m.geometry.boundingSphere
      m.visible = (x - c.x) ** 2 + (z - c.z) ** 2 < (r + 114) ** 2
    }
  }
}
