// Soots was mined in benches around the main converter. Follow the actual
// slope with partly buried brick abutments and the open halves of old
// slew bearings. None of these shallow reliefs introduces a new barrier.
import { Form, TAU, cos, sin, random, tint, BRASS, WET, STONE } from './form.js'
import { pavement, pebble } from './ground.js'
import { bronze, black, iron } from './architecture.js'
const rust = 0x784737,
  coal = 0x2d292b,
  plate = 0x5c4c47
const gold = 0x987354,
  chine = 0x413536
const benches = [
  [83, 0.27, 1.81],
  [84, 1.93, 2.64],
  [94, 1.023, 1.85],
  [87, 2.69, 3.34],
  [96, 3.24, 4.33],
  [82, 4.49, 5.54],
  [91, 5.66, 6.22],
  [173, 0.56, 1.04],
  [165, 1.07, 2.03],
  [182, 1.32, 1.93],
  [172, 2.1, 2.82],
  [162, 2.74, 3.71],
  [177, 3.93, 4.88],
  [179, 5.01, 5.96],
  [227, 0.54, 1.28],
  [248, 0.81, 1.74],
  [229, 1.74, 2.46],
  [242, 2.18, 2.66],
  [223, 3.57, 4.08],
  [205, 4.73, 5.51],
]
const drives = [
  [-78, 179, 7.3, 0.11],
  [-139, 109, 11.6, -1.31],
  [-201, 153, 8.9, 2.91],
  [-152, 247, 9.93, 1.81],
  [-274, 338, 8.91, 3.29],
  [-332, 368, 9.77, -0.9],
  [-369, 185, 13.6, 0.64],
  [-381, 379, 12.9, 3.38],
  [-417, 340, 7.1, 0.89],
  [-327, 433, 11.21, 0.771],
  [-338, 236, 9.31, 0.11],
  [-213, 429, 8.67, 2.03],
  [-171, 298, 8.31, 0.09],
  [-259, 149, 9.1, -0.72],
  [-411, 258, 6.9, 0.74],
]

function bend(cx, cz, r, a) {
  return (u, v, y) => {
    const t = a + u / r
    const x = cx + sin(t) * (r + v),
      z = cz + cos(t) * (r + v)
    return [x, pavement(x, z) + y, z]
  }
}
function bed(b, at, x, v, w, d, h, tone, f = BRASS) {
  const edge = Math.min(0.35, w * 0.13, d * 0.19)
  const u = x + w,
    r = v + d
  const rim = [
    [x, v + edge],
    [x, r],
    [u - 1.19 * edge, r],
    [u, r - edge],
    [u, v],
    [x + edge, v],
  ]
  let top = rim.map(([i, j]) => at(i, j, h))
  const skirt = rim.map(([i, j]) => at(i, j, -0.18))
  b.join([skirt, top], tint(tone, 0.46), f)
  const middle = at(0.5 * (x + u), 0.5 * (v + r), h + 0.013)
  for (let i = 0; i < top.length; i++) b.tri(top[i], top[(i + 1) % top.length], middle, tone, f)
}
function plates(b, r, lo, hi, rng) {
  const m = Math.ceil(((hi - lo) * r) / 3.25)
  let wash = rng() * TAU
  for (let i = 0; i < m; i++) {
    const a = lo + ((hi - lo) * i) / m,
      w = (r * (hi - lo)) / m
    const d = r + 0.47 * sin(a * 11 + wash)
    const x = -280 + d * sin(a),
      z = 253 + d * cos(a)
    if (x < -470 || x > -32 || z < 32 || z > 469 || (x + 251) ** 2 + (z - 363) ** 2 < 49 ** 2) continue
    const at = bend(-280, 253, d, a)
    const level = 0.097 + rng() * 0.14 + 0.09 * cos(a * 17 + 0.18 * wash)
    if (rng() < 0.11 || sin(17 * a + wash) + 0.37 * rng() < -0.71) continue
    bed(b, at, 0.031, -0.52, w - 0.073, 1.37, level, tint(plate, 0.81 + rng() * 0.49), WET)
    if (i % 3 === 0) {
      // Sloped iron ribs and dark maintenance slots recur every third joint.
      const high = 0.06 + Math.max(level, 0.181)
      bed(b, at, 0.14, -1.69, 0.68, 2.84, high, iron)
      bed(b, at, 0.27, -1.4, 0.44, 2.41, high + 0.029, black)
      for (let q = 0; q < 4; q++) {
        const v = -1.21 + 0.64 * q
        b.quad(
          at(0.19, v, high + 0.042),
          at(0.72, v, high + 0.042),
          at(0.72, v + 0.16, high + 0.063),
          at(0.19, v + 0.16, high + 0.063),
          gold,
          BRASS
        )
      }
    } else if (rng() < 0.67) {
      bed(b, at, 0.09, -0.46, w - 0.32, 0.216, level + 0.038, bronze)
    }
    if (rng() > 0.27) {
      bed(b, at, 0.56, 0.831, w * 0.74, 0.53, level * 0.61, chine, STONE)
      const tone = tint(plate, 0.73 + rng() * 0.49)
      for (let k = 0; k < 3; k++) {
        const [u, y, v] = at(rng() * w - 0.4, 1.41 + rng() * 1.31, -0.054)
        let chip = 0.11 + rng() * 0.44
        pebble(b, u, y, v, chip, chip * 0.69, tone, rng, 5)
      }
    }
  }
}
function bearing(b, [x, z, r, a], rng) {
  const at = bend(x, z, r, a)
  const m = Math.ceil((TAU * r) / 1.27)
  const width = (TAU * r) / m
  for (let i = 0; i < m; i++) {
    const v = (TAU * i) / m
    const t = sin(v * 2.1 + 0.77) + cos(v * 3.8 + 0.21) + sin(v * 1.21) + rng() * 0.17
    if (t < -0.69) continue
    const h = 0.087 + 0.056 * t
    const u = i * width
    bed(b, at, u, -0.942, width - 0.011, 1.39, h, tint(plate, 1.21 - t * 0.12))
    bed(b, at, u + 0.084, 0.34, width * 0.73, 0.56 + rng() * 0.36, h + 0.031, i % 4 ? rust : bronze)
    if (i % 6 === 4 && t > 0.43) {
      // Broken radial beams. The unbroken edge retains a fastener.
      for (let k = 0; k < 3; k++) {
        const d = -1.43 * k - 2.34
        bed(b, at, u + 0.04, d, width * 0.94, 1.44, h - 0.013 * k, chine)
        bed(b, at, u + 0.12, d + 0.071, width * 0.23, 1.28, h + 0.035, iron)
      }
      b.disk(at(u + 0.5 * width, -0.67, h + 0.092), 0.19, 0.183, gold, BRASS, 6)
    }
    if (i % 11 !== 0) {
      b.quad(
        at(u, -0.36, h + 0.032),
        at(u + width, -0.36, h + 0.032),
        at(u + width, -0.17, h + 0.032),
        at(u, -0.17, h + 0.032),
        gold,
        BRASS
      )
      b.quad(
        at(u, -0.091, h + 0.034),
        at(u + width, -0.091, h + 0.034),
        at(u + width, 0.18, h + 0.034),
        at(u, 0.18, h + 0.034),
        coal,
        BRASS
      )
    }
  }
}
export function terraces(g, mat) {
  const rng = random(800193)
  const cells = []
  function save(b) {
    if (!b.p.length) return
    const mesh = b.build(g, mat, false)
    mesh.name = 'revetment'
    cells.push(mesh)
  }
  for (const [d, a, z] of benches) {
    const b = new Form()
    plates(b, d, a, z, rng)
    save(b)
  }
  for (const drive of drives) {
    const b = new Form()
    bearing(b, drive, rng)
    save(b)
  }
  return (x, z) => {
    for (const mesh of cells) {
      const { center, radius } = mesh.geometry.boundingSphere
      mesh.visible = (x - center.x) ** 2 + (z - center.z) ** 2 < (138 + radius) ** 2
    }
  }
}
