// Four public works around the night clearings. These structures are on
// the field in daylight as well. Their gate piers use the survey colliders.
// No invisible wall or new collision is introduced when the storm arrives.
import {
  Form,
  TAU,
  PI,
  sin,
  cos,
  smooth,
  mix,
  tint,
  random,
  group,
  STONE,
  BRASS,
  GLOW,
  CLOTH,
  FIRE,
  zero,
  around,
  plus,
  blend,
  minus,
} from './form.js'
import { map, region, position } from './ground.js'
import { arch, column, hub, gear, cable, pennant, iron, bronze, black, gold } from './monuments.js'
import { Paving } from './apron.js'
import { liftAssembly, relativeTick, gantry } from './lift.js'
import { overgrowth, hanging, cypress } from './foliage.js'

const pair = [-1, 1]
const colors = [0x656074, 0x8c644a, 0x4d3b3b, 0x63606a]
const trim = [0xc89866, 0xd29543, 0xb3724d, 0xcc9566]
const power = [0xffc97b, 0xffbf4a, 0xff531b, 0xff9346]
function apron(parent, materials, rng, id) {
  // The low rails and stone working surface are walkable scenery. They
  // never obstruct the sightline and must remain solid under the camera.
  const root = group(parent),
    b = new Form(),
    slabs = new Paving()
  // Lay individual fan-shaped stones with seams and several different
  // joints. Preserve fragments of field in the irrigation control site.
  const tint0 = [0x675f64, 0x7b644d, 0x493d3f, 0x65616a][id]
  const rs = [
    0.06, 3.4, 6.2, 8.42, 10.6, 13.37, 16, 18.49, 20.71, 23.16, 25.27, 27.71, 30.13, 31.35, 33.9, 36.12, 38,
    40.35, 42.37, 44.1,
  ]
  for (let j = 1; j < rs.length; j++) {
    const d = rs[j],
      r = rs[j - 1]
    const count = j === 1 ? 13 : Math.round(d * 1.68)
    let turn = rng()
    for (let i = 0; i < count; i++) {
      const a = (TAU * (i + turn)) / count,
        x = sin(a) * r,
        z = cos(a) * r
      if (j > 3 && id === 1 && sin(0.29 * x) + cos(0.16 * z) + 0.91 * sin(a * 5) > 0.8) continue
      if (rng() < (j > 15 ? 0.18 : 0.031)) continue
      const y = 0.048 + rng() * 0.018,
        c = tint(tint0, 0.81 + rng() * 0.33)
      const v = TAU / count,
        gap = 0.011 + rng() * 0.037
      let m = around(a + gap / d, d - gap, y),
        n = around(a + v - gap / d, d - gap, y + 0.003)
      let u = around(a + gap / d, r + gap, y + 0.006),
        w = around(a + v - gap / d, r + gap, y - 0.002)
      if (rng() < 0.81) slabs.slab([m, n, w, u], c)
      else {
        let k = mix(0.24, 0.87, rng()),
          p = blend(u, m, k),
          q = blend(m, n, 0.39)
        slabs.slab([p, q, n, u], c)
        slabs.slab([u, n, w], c)
        slabs.slab([blend(p, m, 0.049), m, blend(q, m, 0.046)], tint(c, 0.88))
      }
      if (j === 12 || j === 6 || j === 18) {
        b.quad(
          around(a, d - 0.29, 0.074),
          around(a + v, d - 0.29, 0.074),
          around(a + v, d - 0.077, 0.074),
          around(a, d - 0.077, 0.074),
          trim[id],
          BRASS
        )
      }
    }
  }
  for (let n of [7, 19.3, 33.22, 39.92]) {
    const slices = n > 20 ? 84 : 42
    b.ring([0, 0.068, 0], n, 0.13, 0.027, bronze, BRASS, 136, 'y')
    for (let j = 0; j < slices; j++) {
      b.at(zero, (TAU * j) / slices, () => {
        b.block(
          [0, 0.079, n + 0.29],
          [j % 7 ? 0.081 : 0.37, 0.022, j % 7 ? 0.42 : 0.97],
          j % 7 ? bronze : trim[id],
          BRASS
        )
        if (j % 7 === 0) {
          for (let s of pair) b.block([s * 0.41, 0.073, n + 0.54], [0.093, 0.02, 0.98], bronze, BRASS)
        }
      })
    }
  }
  // Two diameters align to the public trolley approaches, one per day.
  for (const phase of [0, 1])
    for (const flip of [0, PI]) {
      b.at(zero, PI * 0.5 - id * PI * 0.5 - phase * PI * 0.25 + flip, () => {
        b.block([0, 0.067, 24], [1.32, 0.057, 39], iron, BRASS)
        for (const s of pair) {
          b.block([s * 0.59, 0.107, 24], [0.094, 0.052, 39], bronze, BRASS)
          b.block([s * 0.264, 0.106, 24], [0.16, 0.045, 39], black, BRASS)
          b.block([s * 2.3, 0.085, 25], [0.27, 0.045, 37], trim[id], BRASS)
          for (let j = 0; j < 12; j++)
            b.block([s * 0.51, 0.116, j * 2.9 + 8.36], [0.83, 0.042, 0.19], j % 4 ? iron : gold, BRASS)
        }
        b.block([0, 0.144, 5.73], [2.3, 0.231, 2.42], iron, BRASS, 0.123)
        b.disk([0, 0.271, 5.73], 0.991, 0.161, bronze, BRASS, 12)
        b.ring([0, 0.361, 5.73], 0.684, 0.112, 0.057, black, BRASS, 16)
      })
    }
  slabs.build(root, materials[0], false)
  b.build(root, materials[1], false)
}

// A suspended meridian transit, including the independently rotating
// measurement planes and the shuttered sun filters on either side.
function transit(b, r, h, i, rng) {
  const c = colors[0]
  b.block([0, h * 0.49 - 5, 0], [r * 1.44, h + 14, r * 1.59], c, STONE, 0.54, 0.67)
  for (let s of pair) {
    b.beam([s * r * 0.61, -5, 0], [s * r * 0.46, h + 2, 0], 0.33 * r, 0.95 * r, tint(c, 1.26), STONE, 0.68)
    b.beam(
      [s * r * 0.46, -6, 0.42 * r],
      [s * r * 0.22, h * 0.84, 0.56 * r],
      0.37 * r,
      0.8 * r,
      bronze,
      BRASS,
      0.39
    )
    b.beam(
      [s * r * 0.28, h * 0.25, 0.79 * r],
      [s * r * 0.21, h * 0.81, 0.67 * r],
      0.13 * r,
      0.25 * r,
      iron,
      BRASS,
      0.53
    )
    if (h > 50)
      b.beam([s * r * 0.43, h * 0.38, -1.2], [s * r * 0.56, h * 0.87, -6.71], 1.56, 2.68, c, STONE, 0.67)
  }
  for (let k of [0.15, 0.32, 0.74, 0.81, 0.97]) {
    b.block([0, h * k, 0], [r * (1.83 - 0.41 * k), 0.85, r * (2.15 - 0.53 * k)], bronze, BRASS, 0.17)
    b.block(
      [0, h * k + 0.7, 0],
      [r * (1.73 - 0.41 * k), 0.71, r * (2.06 - 0.53 * k)],
      tint(c, 1.38),
      STONE,
      0.11
    )
  }
  b.block([0, h * 0.52, r * 0.8], [0.91, h * 0.36, 1.5], black, BRASS, 0.12)
  b.block([0, h * 0.52, r * 0.96], [0.25, h * 0.29, 0.14], power[0], GLOW)
  b.at([0, h * 0.28, r * 0.96], 0, () => {
    b.block([0, -0.4, 0], [3.5, 4.8, 2.11], iron, BRASS, 0.3, 0.87)
    hub(b, [0, 1.84, 1.16], 1.45, bronze, 'z', power[0])
    for (let s of pair)
      b.beam([1.6 * s, 2.13, 0.13], [1.41 * s, -3.21, -0.76], 0.37, 0.68, trim[0], BRASS, 0.32)
  })
  b.at([0, h, 0], 0, () => {
    b.disk([0, 1, 0], r * 0.91, 2.3, iron, BRASS, 12)
    b.ring([0, 2, 0], r, 0.37, 0.59, gold, BRASS)
    for (let s of pair) {
      b.beam([s * r * 0.41, 2, 0], [s * r * 0.63, 10, 0], 1.66, 1.37, c, STONE, 0.51)
      b.block([s * r * 0.62, 8.32, 0], [0.47, 4.41, 1.69], bronze, BRASS)
    }
    const radius = h > 50 ? 7.36 : 4.2
    b.at(
      [0, 8, 0],
      0,
      () => {
        b.ring(zero, radius, 0.66, 0.93, tint(c, 1.28), STONE, 32, 'z')
        b.ring([0, 0, 0.08], radius - 0.89, 0.21, 0.82, gold, BRASS, 32, 'z')
        b.disk([0, 0, -0.94], radius * 0.63, 1.26, black, BRASS, 18, 'z')
        hub(b, [0, 0, 0], radius * 0.51, bronze, 'z', power[0])
        for (let j = 0; j < 6; j++)
          b.at(
            zero,
            0,
            () => b.block([0, radius * 0.78, 0], [0.49, radius * 0.59, 0.7], bronze, BRASS),
            1,
            0,
            (j * PI) / 3
          )
      },
      1,
      -0.36
    )
  })
  if (i % 3 !== 1) pennant(b, [0, h * 0.74, r * 0.99], 3.17, 9.1, 0x392d51, rng)
}

function zenith(g, b, mat, anchors, tickers) {
  // The equatorial arcs hang 40 metres above the platform. A drive on
  // either end turns them, even when the shutter is closed.
  for (let j of [1, 4]) {
    const { p, h } = anchors[j]
    for (let s of pair) {
      const a = anchors[j].a + (s * PI) / 6
      cable(b, plus(p, [0, h * 0.93, 0]), around(a, 28, 41 + sin(a) * 3.9), 3, 0.28, iron, 14)
    }
  }
  const axle = new Form(),
    dial = new Form()
  axle.ring(zero, 29, 1.42, 1.02, colors[0], STONE, 72, 'y')
  axle.ring(zero, 27.16, 0.44, 0.64, gold, BRASS, 72)
  dial.ring(zero, 22, 0.97, 0.86, bronze, BRASS, 72)
  dial.ring(zero, 20.54, 0.28, 0.48, power[0], GLOW, 72)
  for (let j = 0; j < 24; j++) {
    axle.at(zero, (j * TAU) / 24, () => {
      axle.block([0, 0, 28], [1.36, 2.6, 3.12], bronze, BRASS, 0.26)
      if (j % 4 === 0) {
        cable(axle, [0, 0, 28], [0, -11, 28], 0, 0.122, black, 2)
        axle.disk([0, -11.16, 28], 1.6, 6.47, colors[0], STONE, 5)
        axle.disk([0, -8.41, 28], 1.86, 0.77, bronze, BRASS, 6)
        axle.disk([0, -14.5, 28], 0.91, 0.14, power[0], GLOW, 6)
      }
    })
    dial.at(zero, (j * TAU) / 24, () => {
      dial.block([0, 0, 21.74], [0.82, 1.84, 2.51], gold, BRASS)
      if (j % 6 === 0) dial.beam([0, 0, 19.61], [0, 0, 29], 0.61, 0.61, bronze, BRASS)
    })
  }
  const q = group(g, [0, 41, 0]),
    drive = group(q)
  axle.build(q, mat)
  dial.build(drive, mat)
  q.rotation.z = 0.14
  tickers.push((t) => {
    drive.rotation.y = t * 0.074
    drive.rotation.x = 0.23 + 0.23 * sin(t * 0.073)
  })
}

// Weather control works. Five hollow drive towers, large fabric air brakes,
// and wind rotors whose counterweights travel through the cutouts.
function regulator(b, r, h, i, rng) {
  const c = colors[1]
  b.disk([0, -1.2, 0], r, 11, c, STONE, 9)
  b.disk([0, 3.74, 0], r * 1.14, 0.72, bronze, BRASS, 12)
  for (let s of pair) {
    b.beam([s * r * 0.52, -3.4, 0], [s * r * 0.69, h, 0], r * 0.58, r * 1.24, c, STONE, 0.72)
    b.beam(
      [s * r * 0.68, h * 0.12, r * 0.64],
      [s * r * 0.54, h * 0.74, r * 0.51],
      0.76,
      0.99,
      trim[1],
      BRASS,
      0.57
    )
    b.beam([s * r * 0.41, h * 0.36, 0], [s * r * 1.71, h * 0.76, 0], 0.91, 1.94, iron, BRASS, 0.69)
    b.beam([s * r * 0.41, h * 0.91, 0], [s * r * 1.71, h * 0.76, 0], 1.26, 1.97, bronze, BRASS, 0.79)
    b.pipe(
      [
        [s * r * 0.75, -4, 0],
        [s * r * 0.74, 5, 0],
        [s * r * 0.23, 7, 0],
        [s * r * 0.23, h * 0.69, 0],
      ],
      r * 0.216,
      bronze,
      BRASS
    )
    b.block([s * 0.86, h * 0.34, 0.76], [0.34, h * 0.28, 0.71], power[1], GLOW)
    b.block([s * 2.61, h * 0.94, 0], [2.81, 0.71, 4.43], tint(c, 1.28), STONE, 0.16)
    b.block([s * 2.5, h, 0], [2.86, 2, 3.94], bronze, BRASS, 0.23, 0.91)
  }
  b.block([0, 6, 0], [2 * r, 4.64, 1.58 * r], iron, BRASS, 0.36, 0.91)
  for (let s of pair) {
    b.block([0, 5.68, s * 0.81 * r], [r * 1.22, 3.31, 0.84], bronze, BRASS, 0.06, 0.81)
    for (let x of [-1, 0, 1]) b.block([1.03 * x, 5.61, s * 0.93 * r], [0.4, 2.39, 0.34], power[1], FIRE)
  }
  for (let y of [h * 0.31, h * 0.65, h * 0.79]) {
    b.block([0, y, 0], [r * 1.91, 0.98, r * 1.41], c, STONE, 0.23)
    b.block([0, y + 0.64, 0], [r * 1.93, 0.36, r * 1.51], trim[1], BRASS)
  }
  b.disk([0, h * 0.74, 0], r * 1.16, 10.67, iron, BRASS, 16, 'z')
  b.disk([0, h * 0.74, 4.22], r * 1.31, 1.21, bronze, BRASS, 16, 'z')
  pennant(b, [0, h * 0.58, r * 0.69], 4.57, h * 0.33, 0x9c311c, rng)
  for (let s of pair) {
    b.beam([0, 3, 0], [s * 4, 7, 0], 0.32, 0.41, bronze, BRASS, 0.63)
    hanging(b, [s * 2, 7.98, 2.86], 3.1, 4.6, 0x78611a, rng, 8)
  }
}
function weatherRotors(g, b, mat, anchors, tickers, rng) {
  for (let { p, h, a, i } of anchors) {
    const joint = group(g, plus(p, [0, h * 0.74, 0]))
    joint.rotation.y = a + PI
    let roll = group(joint, [0, 0, 6.4])
    const rotor = new Form()
    const length = 9.28 + h * 0.081
    rotor.ring(zero, length * 0.85, 0.51, 0.73, bronze, BRASS, 48, 'z')
    rotor.ring(zero, length * 0.54, 0.32, 0.32, trim[1], BRASS, 36, 'z')
    hub(rotor, zero, 3.14, bronze, 'z', power[1])
    for (let j = 0; j < 9; j++) {
      rotor.at(
        zero,
        0,
        () => {
          rotor.beam([0, 2.31, 0], [0, length, 0], 0.49, 0.71, iron, BRASS, 0.64)
          rotor.block([0, length - 0.21, 0], [0.52, 0.86, 1.12], bronze, BRASS, 0.075)
          // Slim segmented blades stitched along the spine of the machine.
          for (let k = 0; k < 4; k++) {
            const point = (q, w) => [
              w * (1.11 + q * 0.49),
              3.68 + ((length - 4.34) * q) / 4,
              w * (-0.19 - 0.23 * q) + 0.11,
            ]
            rotor.quad(
              point(k, 0.11),
              point(k + 1, 0.11),
              point(k + 1, 0.97),
              point(k, 0.97),
              tint(0xc08747, 0.91 + 0.13 * rng()),
              CLOTH
            )
          }
        },
        1,
        0,
        (j * TAU) / 9
      )
    }
    rotor.build(roll, mat)
    tickers.push((t) => {
      roll.rotation.z = (i % 2 ? 1 : -1) * t * 0.146 + i
    })
    let next = anchors[(i + 1) % anchors.length]
    if (i === 2) continue
    let u = plus(p, [0, h * 0.91, -0.81]),
      v = plus(next.p, [0, next.h * 0.91, -0.81])
    cable(b, u, v, 5.6, 0.156, iron, 22)
    let chord = minus(v, u)
    let yaw = -Math.atan2(chord[2], chord[0])
    let count = i === 1 ? 3 : 2
    for (let j = 0; j < count; j++) {
      let k = (j + 0.51) / count
      let point = blend(u, v, k)
      point[1] -= 5.6 * 4 * k * (1 - k)
      b.at(point, yaw, () => {
        b.beam([0, 0, 0], [0, -6, 0], 0.32, 0.44, iron, BRASS)
        b.block([0, -6, 0], [3, 1.78, 2.67], tint(iron, 1.17), BRASS, 0.15)
        hanging(b, [0, -5.66, 0.97], 3.91, 6.6, 0x866624, rng)
        pennant(b, [0, -6, 0], 4.2, 9.31, 0x99281a, rng)
      })
    }
  }
}

// The south works are battered foundry exhausts with chain hoists on
// a pair of overhead supply rails. Hot vents remain inside the footprint.
function stack(b, r, h, i, rng) {
  let c = colors[2]
  b.lathe(
    zero,
    [
      [r, -16],
      [r, 2.4],
      [0.9 * r, 6.61],
      [0.75 * r, 7.54],
      [0.61 * r, h * 0.72],
      [0.54 * r, h],
      [0.34 * r, h],
      [0.34 * r, h * 0.81],
    ],
    [c, black, c, iron, c, black, iron],
    BRASS,
    12
  )
  for (let k = 0; k < 8; k++)
    b.at(zero, k * PI * 0.25, () => {
      b.block([0, 3.66, r * 0.87], [r * 0.39, 4.09, r * 0.24], tint(c, 1.37), BRASS, 0.11, 0.73)
      for (let j of [-1, 0, 1]) b.block([0.43 * j, 3.61, r * 0.994], [0.21, 2.86, 0.18], power[2], FIRE)
      b.beam([0, 7, r * 0.81], [0, h * 0.98, r * 0.54], 0.76, 0.91, tint(c, 1.26), BRASS, 0.58)
      if (k % 2 === 0)
        b.pipe(
          [
            [0, -3, r * 0.99],
            [0, 1, r * 0.99],
            [0, 3, r * 0.82],
            [0, 8, r * 0.79],
            [0, 9, r * 0.99],
            [0, h * 0.74, r * 0.99],
            [0, h * 0.79, r * 0.56],
          ],
          0.41,
          bronze,
          BRASS,
          7
        )
      else b.beam([0, 8, r * 0.74], [0, h * 0.69, r * 0.61], 0.46, 0.41, 0xff6523, FIRE, 0.67)
    })
  for (let y of [1.32, 6.32, 8.16, 0.71 * h, 0.79 * h, 0.91 * h, h]) {
    b.disk([0, y, 0], r * (y > 10 ? 0.86 : 1.18), 1.21, tint(black, 1.12), BRASS, 12)
    b.disk([0, y + 0.53, 0], r * (y > 10 ? 0.88 : 1.21), 0.19, bronze, BRASS, 12, 'y', 0)
  }
  b.disk([0, h + 0.67, 0], 0.48 * r, 0.3, power[2], FIRE, 14)
  b.block([0, 17, 0], [10.12, 5.23, 8.91], 0x392a2a, BRASS, 0.37)
  for (let dx of [-3.73, -1.83, 1.83, 3.73]) {
    b.block([dx, 17, 4.53], [0.81, 6.27, 1.12], bronze, BRASS, 0.16)
    b.disk([dx, 15.3, 5.07], 0.29, 0.21, gold, BRASS, 7, 'z')
  }
  b.beam([0, 7, r * 0.82], [0, 17, r * 2.82], 1.82, 1.51, iron, BRASS, 0.72)
  b.block([0, 18, r * 1.41], [2.91, 2.67, r * 3.26], iron, BRASS, 0.18)
  b.pipe(
    [
      [0, 18, 2.7],
      [0, 18, 10.9],
      [0, 17.37, 12.09],
      [0, 13, 12.09],
    ],
    0.36,
    bronze,
    BRASS,
    8
  )
  b.disk([0, 12.31, 12.09], 1.11, 2, black, BRASS, 8)
  b.disk([0, 11.71, 12.09], 1.19, 0.22, power[2], FIRE, 8)
}
function craneWays(g, b, mat, anchors, tickers, rng) {
  for (let { p, a, i } of anchors) {
    let next = anchors[(i + 1) % anchors.length]
    const gap = minus(next.p, p),
      w = Math.hypot(gap[0], gap[2])
    if (w > 70) continue
    b.at(plus(p, [0, 18, 0]), -Math.atan2(gap[2], gap[0]), () => {
      b.block([w * 0.5, 0, 0], [w, 2.91, 6.48], iron, BRASS, 0.29)
      for (let s of pair) {
        for (let y of [-1.57, 1.66, 4.63])
          b.beam([0, y, s * 3.41], [w, y, s * 3.41], 0.68, 0.52, bronze, BRASS)
        for (let j = 0; j < 8; j++) {
          let t = (w * j) / 8
          b.block([t, 0.19, 3.29 * s], [0.52, 3.81, 0.86], tint(iron, 1.34), BRASS)
          b.beam(
            [t, j % 2 === 0 ? 1.87 : 4.66, 3.29 * s],
            [t + w / 8, j % 2 === 0 ? 4.66 : 1.87, 3.29 * s],
            0.34,
            0.39,
            iron,
            BRASS
          )
        }
        b.pipe(
          [
            [0, 2.81, s * 1.47],
            [w, 2.81, s * 1.47],
          ],
          1.27,
          black,
          BRASS,
          8
        )
        for (let j = 1; j < 5; j++)
          b.disk([(w * j) / 5, 2.81, s * 1.47], 1.54, 1.21, iron, BRASS, 9, 'x', 0)
        if (s < 0) continue
        cable(b, [0, -1.16, 3.41], [w, -1.16, 3.41], 3.07, 0.183, black)
      }
      for (let side of pair) {
        b.block([w * 0.5, -1.54, side * 1.83], [w, 0.64, 0.41], black, BRASS)
        b.block([w * 0.5, -1.87, side * 1.83], [w, 0.18, 0.61], bronze, BRASS)
      }
    })
    // High ore skip. Its chain length and lateral swing follow the cart
    // as it traverses and brakes. It never enters the playable space.
    const rail = group(g, plus(p, [0, 18, 0]))
    rail.rotation.y = -Math.atan2(gap[2], gap[0])
    const cart = group(rail),
      coupling = group(cart, [0, -1.99, 0])
    const line = group(coupling),
      load = group(coupling)
    const car = new Form(),
      chain = new Form(),
      vat = new Form()
    car.block([0, -2.11, 0], [8.27, 0.79, 4.91], tint(iron, 1.11), BRASS, 0.156)
    for (let j of [-2.96, 2.96]) {
      for (let side of pair) {
        const z = side * 2.36
        car.disk([j, -1.78, z], 0.72, 0.45, black, BRASS, 10, 'z')
        car.disk([j, -1.78, z + side * 0.21], 0.49, 0.28, bronze, BRASS, 10, 'z')
        car.disk([j, -1.78, z + side * 0.33], 0.23, 0.16, 0xf58239, FIRE, 10, 'z')
      }
      for (let k = 0; k < 9; k++) {
        const anchor = [j, -0.34 - k * 0.59, 0]
        chain.at(
          anchor,
          k % 2 ? 0 : PI / 2,
          () =>
            chain.lathe(
              zero,
              [
                [0.29, -0.103],
                [0.48, -0.103],
                [0.48, 0.103],
                [0.29, 0.103],
                [0.29, -0.103],
              ],
              iron,
              BRASS,
              7,
              'z'
            ),
          [0.77, 1, 1]
        )
      }
      vat.disk([j, 1.28, 0], 0.39, 5.81, bronze, BRASS, 8, 'z')
      for (let side of pair)
        vat.beam([j, 1.27, 2.51 * side], [j * 0.88, -1.11, 2.61 * side], 0.14, 0.31, bronze, BRASS)
    }
    vat.block(zero, [7.17, 2.39, 5.32], black, BRASS, 0.21, 1.16)
    vat.block([0, 1.15, 0], [8.39, 0.43, 6.01], bronze, BRASS, 0.13)
    vat.block([0, 1.37, 0], [7.93, 0.12, 5.39], 0xe0601a, FIRE)
    for (let x of [-2.4, -1.2, 0, 1.2, 2.4]) {
      vat.block([x, -0.25, 0], [0.31, 1.37, 5.86], 0xff7123, FIRE)
      vat.block([x, -0.29, 0], [0.41, 0.17, 5.94], iron, BRASS)
    }
    car.build(cart, mat)
    chain.build(line, mat)
    vat.build(load, mat)
    rail.name = 'ore-' + i
    tickers.push((t) => {
      const phase = t * (0.183 + 0.017 * (i % 3)) + i * 2.39
      const dx = cos(phase)
      cart.position.x = w * 0.5 + Math.max(0, w * 0.5 - 11.74) * dx
      coupling.rotation.z = -0.046 * dx + 0.014 * sin(phase * 5)
      coupling.rotation.x = 0.024 * sin(phase * 2.68)
      line.scale.y = 0.59 + 0.184 * smooth(0.46, 0.99, Math.abs(dx))
      load.position.y = -1.27 - 5.21 * line.scale.y
      load.rotation.x = 0.17 * smooth(0.96, 1, dx)
    })
    const wheel = new Form()
    gear(wheel, zero, 3.84, 1.6, bronze, 'z', 15)
    const rot = group(g, plus(p, around(a, -6.32, 18)))
    rot.rotation.y = a + PI
    wheel.build(rot, mat)
    tickers.push((t) => {
      rot.rotation.z = t * 0.137
    })
  }
}

// The capital's high water receiver is missing an entire bay to the west.
// The low portals remain passable. Water returns inside the pier sockets.
function outlet(b, r, h, i, rng) {
  const c = colors[3]
  b.at([0, -8, 0], 0, () => column(b, 6.08, h + 8, 6.01, c, 1))
  for (let s of pair) {
    b.beam([s * 2.31, -6, 2.41], [s * 1.69, h + 1.61, 1.94], 1.91, 1.88, tint(c, 1.21), STONE, 0.71)
    b.block([s * 2.18, 3.84, 3.01], [1.72, 8.13, 1.37], tint(c, 0.83), STONE, 0.26, 0.77)
    b.block([s * 2.18, 7.98, 3.01], [1.61, 0.61, 1.41], bronze, BRASS)
    if (i % 3 === 0) hanging(b, [s * 1.89, h * 0.86, 3.14], 2.41, 6 + rng() * 7, 0x5c531d, rng, 8)
    if (s === 1)
      for (let y of [1.8, 9.16, 17.31, 18.83, 22.91]) {
        b.block([0, y, 0], [y > 14 ? 7.41 : 8.03, 0.81, 7.17], s === 1 ? tint(c, 1.22) : c, STONE, 0.12)
        b.block([0, y + 0.52, 0], [y > 14 ? 7.49 : 8.13, 0.24, 7.19], bronze, BRASS)
      }
  }
  b.block([0, 6, 3.27], [2.24, 6.06, 1.83], black, BRASS, 0.26)
  b.block([0, 4.1, 3.87], [1.78, 6.11, 0.82], 0xdaf8fa, 18)
  b.block([0, 0.92, 3.84], [2.94, 1.24, 1.17], tint(c, 1.17), STONE, 0.08)
  hub(b, [0, 7.71, 4.13], 1.24, bronze, 'z', power[3])
  if (i % 2 === 0) {
    b.block([0, 12.91, 3.26], [1.93, 6.31, 0.69], black, STONE, 0.13)
    for (let k of [-1, 0, 1]) b.block([0.56 * k, 12.54, 3.64], [0.29, 5.22, 0.23], power[3], FIRE)
    b.at([0, 15.64, 3.37], 0, () => arch(b, 1.93, 1.46, 1.26, tint(c, 1.17), 0))
  } else pennant(b, [0, 17.01, 3.57], 3.39, 8.23, 0x81222a, rng)
  if (h > 40) {
    for (let s of pair) {
      b.block([s * 1.63, h * 0.87, 2.49], [1.67, h * 0.38, 1.34], tint(c, 1.22), STONE, 0.18, 0.71)
      b.block([s * 0.51, h * 0.84, 2.43], [0.6, h * 0.18, 0.42], 0x2b2329, BRASS)
      b.block([s * 0.51, h * 0.82, 2.76], [0.21, h * 0.09, 0.38], power[3], GLOW)
    }
  }
  b.block([0, h + 0.41, 0], [4.02, 1.53, 5.32], tint(c, 0.72), STONE, 0.26, 0.77)
  if (i % 3 === 1) cypress(b, [0, h, 0], 6 + rng() * 5, 1.11, 0x373d2b, rng)
}
function reservoir(g, b, mat, anchors, tickers, rng) {
  const c = colors[3]
  for (let { p, h, a, i } of anchors) {
    const v = anchors[(i + 1) % anchors.length]
    let gap = minus(v.p, p),
      span = Math.hypot(gap[0], gap[2])
    if (span < 43 && i !== 5)
      b.at(blend(p, v.p, 0.5), -Math.atan2(gap[2], gap[0]), () => {
        b.at([0, 1.4, 0], 0, () => arch(b, span - 5.51, 20.44, 5.31, c, 1))
        b.block([0, 22.42, 0], [span, 1.56, 6.02], tint(c, 0.89), STONE, 0.27)
        for (let s of pair) {
          b.beam([-span * 0.5, 23.51, s * 2.61], [span * 0.5, 23.51, s * 2.61], 0.57, 0.58, bronze, BRASS)
          for (let n = 0; n < 11; n++) {
            const x = span * (n / 11 - 0.5)
            b.block([x, 23.64, 2.59 * s], [0.62, 1.62, 0.69], tint(c, 1.19), STONE)
          }
        }
        if (i % 3 !== 2) {
          b.at([0, 21.41, 0], 0, () => {
            arch(b, 11.71, 11, 4.84, tint(c, 1.17), 1)
            for (let s of pair) {
              b.block([s * 6.37, 1.8, 0], [1.4, 3.8, 5.91], c, STONE, 0.13)
              b.block([s * 10.3, 1.39, 0], [6.6, 3.6, 4.21], tint(c, 0.91), STONE, 0.26, 0.72)
            }
          })
          b.beam([0, 30.74, -2.68], [0, 29.15, -3.41], 0.51, 0.53, bronze, BRASS)
          pennant(b, [0, 29.15, -3.41], 4.23, 8.72, 0x7c2025, rng, PI)
        }
        if (i % 2 === 0) overgrowth(b, [span * 0.31, 22, 0.91], 4.37, 8.67, rng, 0x952f29, 0x251d24, false)
        if (i % 2 === 1) hanging(b, [0.23 * span, 23.14, -3.26], 9.5, 6.91, 0x6b5e1f, rng, 33)
      })
    else {
      for (let s of [-1.01, 1.01]) {
        cable(b, plus(p, [0, h * 0.84, s]), plus(v.p, [0, v.h * 0.84, s]), 6.3, 0.24, iron)
        b.at(plus(p, [0, 20, 0]), a + PI, () => {
          b.beam([0, 0, 0], [s * 6, 2.32, 0], 2.45, 4.51, c, STONE, 0.77)
          b.block([s * 5.91, 2.66, 0], [2.7, 1.81, 4.67], tint(c, 1.16), STONE, 0.19, 0.79)
        })
      }
    }
  }
}

export function nightWorks(parent, mat, emitters, flares, deck = [mat, mat]) {
  const sites = []
  for (let [id, center] of map.night.entries()) {
    const world = position(center),
      g = group(parent, world)
    const rng = random(50428 + id),
      b = new Form(),
      tickers = []
    apron(g, deck, rng, id)
    const anchors = map.landmarks
      .filter(([key, x, z]) => key === 'support' && region(x, z) === id)
      .map(([, x, z, r, h], i) => {
        let p = [x - world[0], 0, z - world[2]]
        const a = Math.atan2(p[0], p[2])
        b.at(p, a + PI, () => [transit, regulator, stack, outlet][id](b, r, h, i, rng))
        const glow = (d, y, size, c, strength) =>
          flares.push({
            p: plus([x, world[1], z], around(a, -d, y)),
            size,
            c,
            strength,
          })
        if (id === 0) {
          glow(7.36, h * 0.28 + 1.84, 11.1, power[0], 0.58)
          glow(1.68, h + 8, 14.2, 0xffd6a2, 0.47)
        } else if (id === 1) {
          glow(4.42, 5.61, 10.7, power[1], 0.57)
          glow(8.48, h * 0.74, 18, power[1], 0.63)
        } else if (id === 2) {
          emitters.push({ p: [x, world[1] + h, z], scale: 4.7, count: 9 })
          glow(5.21, 3.72, 21, 0xff5827, 0.65)
          glow(12.19, 11.29, 10.6, 0xff8729, 0.46)
          glow(0, h + 1, 19, 0xff4d15, 0.53)
        } else {
          glow(4.31, 1.91, 7.63, 0x92caff, 0.41)
          glow(4.69, 7.71, 6.55, power[3], 0.51)
          if (i % 2 === 0) glow(4.25, 12.53, 12.1, power[3], 0.57)
        }
        return { p, r, h, i, a }
      })
    ;[zenith, weatherRotors, craneWays, reservoir][id](g, b, mat, anchors, tickers, rng)
    b.build(g, mat).userData.permanent = true
    for (let q of g.children.slice(1)) q.traverse((m) => m.layers.enable(2))
    const hatch = group(g)
    const lift = liftAssembly(hatch, mat, id)
    const lower = gantry(g, mat, id, anchors)
    sites.push({ center, g, tickers, lift, hatch, lower })
  }
  return (x, z, t, w, tick) => {
    for (let {
      center: [u, v],
      g,
      tickers,
      lift,
      hatch,
      lower,
    } of sites) {
      const d = (u - x) ** 2 + (v - z) ** 2
      g.visible = d < 427 ** 2
      if (g.visible) {
        hatch.visible = g.children[0].visible = d < 162 ** 2
        const age =
          w && w.storm.center[0] === u && w.storm.center[1] === v ? relativeTick(w, tick) : -Infinity
        if (hatch.visible) lift(age, w)
        if (lower) lower(age, w)
        for (let animate of tickers) animate(t)
      }
    }
  }
}
