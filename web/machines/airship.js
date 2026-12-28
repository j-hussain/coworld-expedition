import { fold } from './fittings.js'
// The drydock was built to lift a district. Three stepped galleries and
// projecting stone aprons encase a much narrower load-bearing spine.
import {
  zero,
  plus,
  blend,
  random,
  cos,
  sin,
  PI,
  clamp,
  smooth,
  mix,
  tint,
  GLOW,
  BRASS,
  STONE,
  FIRE,
} from '../form.js'
import { iron, bronze, black } from './metals.js'
import { cable, pennant } from '../architecture.js'
import { casing, steel, gilt, piston, band, louver, lens, barrel } from './rig.js'
import { weight } from './parts.js'
import { vapour } from '../weather.js'

const sides = [-1, 1],
  red = 0xa32827,
  stone = 0x837d8d,
  chalk = 0xe9d7b1,
  gunmetal = 0x2d3449,
  pitch = 0x171823
// Section, half beam, keel height, deck height. The low straight edge of
// the flight deck projects far ahead of the machines on its underside.
const offsets = [
  [-27.5, 6.31, -0.39, 3.91],
  [-25.2, 8.72, -2.41, 4.47],
  [-19.7, 9.24, -3.78, 4.71],
  [-12.2, 9.41, -4.49, 4.51],
  [-6.1, 8.79, -4.97, 4.36],
  [0.9, 7.89, -4.73, 4.18],
  [7.3, 6.79, -3.56, 4.04],
  [12.2, 5.86, -2.46, 3.97],
  [17.85, 4.77, -0.74, 4.09],
  [23.4, 3.38, 1.15, 4.14],
  [29.5, 1.49, 2.72, 4.16],
  [33.9, 0.23, 3.72, 4.19],
]
function layers([z, x, y, h], s) {
  const pt = (u, v) => [s * u * x, mix(y, h, v), z]
  return [
    pt(0, 0),
    pt(0.44, 0),
    pt(0.48, 0.12),
    pt(0.64, 0.12),
    pt(0.72, 0.24),
    pt(0.72, 0.31),
    pt(0.81, 0.33),
    pt(0.86, 0.46),
    pt(0.96, 0.51),
    pt(1, 0.82),
    pt(0.94, 0.84),
    pt(0.94, 0.963),
    pt(1, 0.98),
    pt(1, 1),
    pt(0, 1),
  ]
}
function girders(b, c) {
  const rng = random(271332)
  const tinting = [
    pitch,
    bronze,
    pitch,
    gunmetal,
    pitch,
    bronze,
    iron,
    gunmetal,
    stone,
    iron,
    gunmetal,
    bronze,
    chalk,
    stone,
  ]
  for (let s of sides) {
    const stations = offsets.map((q) => layers(q, s))
    for (let j = 1; j < stations.length; j++) {
      if (j === 1 || j === 4 || j === 7 || j === 10) b.joint()
      const p = stations[j - 1],
        q = stations[j]
      for (let k = 0; k < p.length - 1; k++) {
        const v = (f, h) => blend(blend(p[k], q[k], f), blend(p[k + 1], q[k + 1], f), h)
        const dressed = k === 8 || k === 13
        const count = dressed ? Math.ceil((q[0][2] - p[0][2]) / 2.19) : 1
        for (let i = 0; i < count; i++) {
          const f = i / count,
            g = (i + 1) / count
          b.quad(
            v(f, 0),
            v(g, 0),
            v(g, 1),
            v(f, 1),
            tint(tinting[k], 0.86 + rng() * 0.29),
            dressed ? STONE : BRASS
          )
          if (k === 8) {
            const a = plus(v(f + 0.008, 0.11), [s * 0.16, 0, 0]),
              d = plus(v(g - 0.008, 0.11), [s * 0.16, 0, 0])
            const h = plus(v(f + 0.008, 0.99), [s * 0.24, 0, 0]),
              l = plus(v(g - 0.008, 0.99), [s * 0.24, 0, 0])
            const face = tint(chalk, 0.71 + rng() * 0.36)
            b.quad(a, d, l, h, face, STONE)
            b.quad(v(f, 0.11), a, h, v(f, 0.98), iron, BRASS)
            b.quad(a, d, v(g, 0.101), v(f, 0.101), gunmetal, STONE)
            b.quad(h, l, v(g, 0.99), v(f, 0.99), chalk, STONE)
          }
        }
        if (k === 10 || k === 12 || k === 7)
          b.beam(p[k], q[k], k === 12 ? 0.23 : 0.148, 0.196, k === 10 ? bronze : gilt, BRASS)
      }
      if (j > 9) continue
      const opening = (from, to, top, height, lit) => {
        const point = (f, t) => plus(blend(blend(p[6], q[6], f), blend(p[7], q[7], f), t), [s * 0.08, 0, 0])
        const a = point(from, top - height),
          d = point(to, top - height),
          h = point(from, top),
          l = point(to, top)
        b.quad(a, d, l, h, lit ? c : 0x161922, lit ? FIRE : BRASS)
        b.beam(a, d, 0.16, 0.18, gunmetal, BRASS)
        b.beam(h, l, 0.16, 0.21, iron, BRASS)
        for (let i = 0; i <= 7; i++) b.beam(blend(a, d, i / 7), blend(h, l, i / 7), 0.11, 0.13, iron, BRASS)
      }
      if ([2, 4, 6, 8].includes(j)) opening(0.11, 0.83, 0.93, 0.78, true)
      if (j === 3 || j === 5 || j === 7 || j === 9) {
        // Broad keys bed the outer buttresses into the frame.
        b.join(
          [
            p.slice(2, 13),
            p.slice(2, 13).map((v) => plus(v, [s * 0.47, -0.14, 0.47])),
            p.slice(2, 13).map((v) => plus(v, [s * 0.52, -0.11, 1.06])),
            p.slice(2, 13).map((v) => plus(v, [0, 0, 1.39])),
          ],
          [gunmetal, j === 5 ? bronze : stone, gilt],
          [BRASS, STONE, BRASS],
          false
        )
      }
    }
    b.cap(stations[0], gunmetal, BRASS)
    b.cap(stations.at(-1), iron, BRASS)
  }
  b.joint()
  // The unbroken blade is the only ground contact made by the prow after
  // the crash. Its upper rail still catches the afternoon light.
  for (let s of sides) {
    b.beam([s * 3.81, 4.16, 11.49], [s * 0.036, 4.29, 33.94], 0.297, 0.13, gilt, BRASS, 0.37)
    b.beam([s * 3.31, 0.49, 16.51], [s * 0.18, 3.88, 33.54], 0.29, 0.27, bronze, BRASS, 0.39)
    for (let i = 0; i < 9; i++) {
      const z = 13.4 + i * 2.21
      b.block(
        [0, 4.21, z],
        [0.22 * (33.6 - z), 0.23 - 0.012 * i, 1.99],
        tint(stone, 0.97 + rng() * 0.32),
        STONE,
        0.09
      )
    }
  }
}

// Splayed, blind arcades protect remaining optical instruments.
function gallery(b, width, h, count, rng, c) {
  const cell = width / count
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) * 0.5) * cell
    const w = cell * (i === 0 || i === count - 1 ? 0.233 : 0.286)
    const height = h * (0.92 + rng() * 0.08)
    const lit = rng() < 0.16
    function shape(w, h, z) {
      return [
        [x - w, 0, z],
        [x - w, h * 0.81, z],
        [x - w * 0.79, h * 0.93, z],
        [x, h, z],
        [x + w * 0.79, h * 0.93, z],
        [x + w, h * 0.81, z],
        [x + w, 0, z],
      ]
    }
    const inside = shape(w, height, 0.084)
    b.cap(inside, 0x1b1821, BRASS)
    b.join(
      [inside, shape(w * 1.13, height + 0.11, 0.34), shape(w * 1.36, height + 0.19, 0.081)],
      [0x3c2f31, stone],
      [BRASS, STONE]
    )
    if (lit) b.block([x, height * 0.32, 0.16], [w * 0.59, height * 0.62, 0.1], c, FIRE)
    b.block([x, 0, 0.17], [w * 3.03, 0.131, 0.46], bronze, BRASS)
  }
}

function batteryBox(b, s, z, w, y, length, c, rng) {
  // Forward tilted armour lips hang over an inset row of firing bays.
  b.at([w * s, y, z], (s * PI) / 2, () => {
    b.plate(
      [
        [-length * 0.52, -1.52],
        [-length * 0.41, 1.94],
        [length * 0.46, 1.94],
        [length * 0.54, -0.74],
        [length * 0.42, -1.42],
      ],
      -0.53,
      2.36,
      stone,
      STONE,
      0.064
    )
    b.block([0, 1.94, -0.34], [length, 0.261, 2.37], chalk, STONE, 0.073)
    b.block([0, -1.16, 0.57], [length * 0.84, 0.43, 0.62], bronze, BRASS)
    b.at([0, -0.79, 0.67], 0, () =>
      gallery(b, length * 0.71, 2.14, Math.max(3, Math.floor(length * 0.58)), rng, c)
    )
    for (let side of sides) {
      b.beam(
        [side * length * 0.438, -1.07, 0.71],
        [side * length * 0.397, 1.81, 0.91],
        0.29,
        0.42,
        tint(chalk, side === 1 ? 0.92 : 0.84),
        STONE,
        1.12
      )
      b.beam(
        [side * length * 0.41, -1.24, 0.47],
        [side * length * 0.35, -2.71, -1.73],
        0.52,
        0.52,
        bronze,
        BRASS
      )
    }
  })
}

const galleries = [
  [-17.07, 9.22, 2.35, 9.2],
  [-5.49, 8.82, 2.13, 7.13],
  [8.34, 6.31, 2.08, 6.07],
]
function baseDeck(b, c) {
  b.joint()
  const rng = random(5591)
  b.block([0, 4.42, -5.27], [10.86, 0.91, 31.14], stone, STONE, 0.22, 0.95)
  b.block([0, 4.91, -7.6], [10.67, 0.23, 27.54], chalk, STONE, 0.07)
  b.block([0, 5.01, -4.69], [7.73, 0.79, 24.81], casing, BRASS, 0.14)
  b.block([0, 5.42, -4.69], [7.21, 0.19, 25.15], bronze, BRASS)
  for (let s of sides) {
    // Recessed machinery between a series of stepped armoured sponsons.
    for (const [z, w, y, l] of galleries) batteryBox(b, s, z, w, y, l, c, rng)
    b.beam([s * 4.03, 5.29, 6.86], [s * 2.77, 4.08, 16.61], 0.891, 0.74, stone, STONE, 0.53)
    for (let j = 0; j < 7; j++) {
      const z = 1.56 - 3.21 * j
      b.block([s * 5.37, 5.04, z], [0.62, 0.597, 3.04], tint(chalk, rng() * 0.23 + 0.71), STONE)
      if (j % 3 === 1) b.block([s * 5.3, 5.71, z + 0.91], [0.99, 1.91, 0.91], stone, STONE, 0.13, 0.76)
    }
    b.joint()
    b.at([s * 3.11, 1.1, -26.4], PI, () => {
      barrel(b, 2.39, 3.17, iron, c, true)
      b.ring([0, 0, 3.12], 1.86, 0.25, 0.23, c, FIRE, 21, 'z')
      for (let i = -1; i < 2; i++) b.block([i * 0.739, 0, 3.27], [0.26, 3.31, 0.41], gunmetal, BRASS)
    })
    for (let j = 0; j < 3; j++) {
      const z = -13.7 + j * 9.2
      b.at([s * 2.39, -3.69 - (j === 1 ? 0.61 : 0), z], 0, () => {
        b.lathe(
          zero,
          [
            [0, -1.84],
            [1.06, -1.84],
            [1.21, -2.14],
            [1.72, -2.14],
            [1.83, -1.79],
            [1.89, -0.31],
            [2.47, 0.08],
            [2.49, 1.44],
          ],
          [c, 0xffd38e, bronze, iron, gunmetal, bronze, iron],
          [FIRE, FIRE, BRASS, BRASS, BRASS, BRASS, BRASS],
          14
        )
        for (let k = 0; k < 12; k++)
          b.at(zero, (k * PI) / 6, () => b.block([0, -1.13, 1.86], [0.21, 1.89, 0.36], bronze, BRASS))
      })
    }
    b.beam([s * 0.76, -3.81, -21.6], [s * 0.76, -5.179, -6.24], 0.47, 0.714, iron, BRASS)
    b.beam([s * 0.76, -5.1, -6.24], [s * 0.67, -2.7, 11.14], 0.47, 0.691, bronze, BRASS, 0.78)
  }
}

// Broken portside heat exchanger. Closed furnace doors keep the full glow
// below the deck. The lower armour peels away under load on the descent.
function breach(b) {
  const plates = [
    [-3.49, -0.54],
    [-2.47, -1.39],
    [-1.68, -1.09],
    [-0.53, -1.93],
    [0.59, -1.07],
    [1.82, -1.23],
    [2.27, -0.49],
    [3.28, 0.82],
    [1.61, 0.63],
    [0.88, 1.43],
    [-0.03, 0.82],
    [-1.47, 1.28],
    [-1.91, 0.42],
    [-3, 0.48],
  ]
  b.plate(plates, 0.19, 0.38, 0x241a1a, BRASS, 0.041)
  b.plate(
    plates.map(([x, y]) => [x * 0.72, y * 0.79]),
    0.397,
    0.14,
    0xfc611b,
    FIRE,
    0.089
  )
  b.plate(
    plates.map(([x, y]) => [x * 0.51, y * 0.57]),
    0.461,
    0.181,
    pitch,
    BRASS,
    0.09
  )
  for (let i = 1; i < plates.length; i++) {
    const [x, y] = plates[i],
      [u, v] = plates[i - 1]
    const point = [x, y, 0.46],
      edge = [u, v, 0.46]
    const j = 1 + (i % 3) * 0.22
    const color = i % 2 ? bronze : gunmetal
    const t = [(x * 0.43 + u * 0.57) * j, (y + v) * 0.61, 0.63 + 0.31 * (i % 4)]
    b.tri(point, t, edge, color, BRASS)
    b.beam(point, t, 0.13, 0.17, black, BRASS, 0.41)
    b.tri(edge, t, [u * 1.16, v * 1.33, 0.24], tint(iron, 0.62), BRASS)
  }
  for (let i = -2; i <= 2; i++) {
    b.beam(
      [i * 0.49, 1.079, 0.51],
      [i * 0.48 - 0.146, -0.73 + 0.31 * sin(i * 2.39), 0.86],
      0.163,
      0.273,
      iron,
      BRASS,
      0.41
    )
  }
  b.pipe(
    [
      [-2.46, 1.23, 0.47],
      [-1.76, 1.67, 0.42],
      [0.11, 1.309, 0.74],
      [2.11, 0.691, 1.31],
    ],
    0.126,
    bronze,
    BRASS,
    9
  )
  cable(b, [0.43, 0.39, 0.87], [3.64, 0.16, 0.42], 2.71, 0.061, iron, 9)
}
function vanes(b) {
  // Triangulated load vanes brace the pressure stack. The outer
  // ribs break at different heights, echoing the damage to port.
  for (let s of sides) {
    const high = s === 1 ? 1 : 0.73
    b.at(
      [s * 3.81, 6.19, -4.47],
      s * PI * 0.5,
      () => {
        fold(
          b,
          [
            [0, -3.16, 2.16, -0.71],
            [2.11, -2.39, 3.47, 0.86],
            [4.79, -1.67, 3.61, 1.41],
            [7.81, 1.41, 4.87, 1.87],
            [11.63, 4.36, 6.11, 2.16],
            [12.11, 5.69, 6.16, 2.23],
          ],
          red,
          chalk
        )
        b.beam([-0.73, 0.91, 0.07], [4.71, 8.47, 1.36], 0.73, 0.37, gunmetal, BRASS, 0.67)
        b.beam([0.45, 4.91, 1.61], [3.44, 8.31, 2.11], 0.19, 0.23, gilt, BRASS, 0.63)
      },
      [s, high, 1]
    )
  }
  // The pressure mast is offset to port. One of the stone fins has broken
  // off, leaving a copper manifold running up the exposed end.
  b.block([-0.1, 8.26, -1.91], [7.76, 0.64, 4.77], stone, STONE, 0.061, 0.93)
  for (let j = 0; j < 5; j++) {
    const x = -3 + 1.46 * j,
      h = [4.67, 5.86, 6.11, 2.79, 3.36][j]
    b.at([x, 8.49, -2.16], 0.014, () => {
      b.block([0, h * 0.5, 0], [0.87, h, 2.71], tint(stone, 0.8 + 0.073 * j), STONE, 0.076, 0.81)
      b.beam([-0.34, 0, 1.16], [-0.23, h + 0.071, 0.93], 0.26, 0.27, lipColor, STONE, 0.53)
      b.beam([0.29, 0, 1.17], [0.21, h + 0.061, 0.93], 0.17, 0.39, bronze, BRASS, 0.66)
      b.block([0, h, 0], [0.94, 0.27, 2.33], iron, BRASS, 0.05, 0.93)
      b.block([0, h + 0.19, 0], [0.76, 0.14, 2.06], lipColor, STONE)
      if (j < 3) b.block([0, h * 0.53, 1.21], [0.08, h * 0.57, 0.091], 0xe37526, FIRE)
    })
  }
  const p = [-1.36, 14.33, -2.94]
  b.beam([-1.33, 9.71, -2.94], p, 0.28, 0.31, bronze, BRASS, 0.81)
  b.beam(p, [-1.36, 17.21, -3.17], 0.16, 0.19, bronze, BRASS, 0.38)
  b.pipe(
    [
      [3.41, 10.81, -2.77],
      [4.84, 10.71, -2.84],
      [5.31, 7.29, -2.47],
      [5.11, 5.61, -2.37],
    ],
    0.144,
    bronze,
    BRASS,
    9
  )
  cable(b, p, [3.51, 12.39, -5.11], 0.71, 0.059, black, 9)
  cable(b, p, [-5.41, 7.01, 1.73], 1.36, 0.074, iron, 14)
}
const lipColor = 0xfce7c6

function citadel(b, c) {
  vanes(b)
  b.joint()
  const rng = random(9119)
  // A stack of offset freight platforms. The old signal gallery faces the
  // bow. Loose conductors lean back towards the exhaust side.
  b.block([0, 1.42, -0.14], [11.43, 3.31, 16.41], gunmetal, STONE, 0.14, 0.93)
  b.block([0, 3.07, -0.31], [11.81, 0.38, 16.59], chalk, STONE, 0.091)
  b.block([0, 3.62, -2.46], [10.93, 0.98, 11.69], bronze, BRASS, 0.11)
  b.block([0, 5.51, -2.97], [10.22, 3.97, 10.88], stone, STONE, 0.231, 0.98)
  b.block([0, 7.59, -2.97], [10.61, 0.47, 11.41], chalk, STONE, 0.061)
  b.block([0, 7.87, -2.97], [10.02, 0.23, 10.82], bronze, BRASS)
  b.at([0, 4.11, 2.49], 0, () => gallery(b, 9.21, 2.79, 6, rng, c))
  b.at([0, 0.39, 8.11], 0, () => gallery(b, 9.51, 2.18, 5, rng, c))
  b.at([0, 4.01, -8.4], PI, () => louver(b, zero, 5.31, 2.81, bronze, c, 9))
  for (let s of sides) {
    b.joint()
    b.at([s * 5.09, 4.11, -2.29], (s * PI) / 2, () => gallery(b, 8.1, 2.79, 5, rng, c))
    for (let j = 0; j < 4; j++) {
      b.block([s * 5.78, 1.33, 6.18 - 3.79 * j], [0.89, 3.93, 0.71], chalk, STONE, 0.084, 0.89)
      b.block([s * 5.796, 3.26, 6.18 - 3.79 * j], [1.06, 0.41, 0.99], bronze, BRASS)
      b.beam(
        [s * 5.91, 0.62, 6.18 - 3.79 * j],
        [s * 6.81, -0.37, 6.18 - 3.79 * j],
        0.53,
        0.72,
        gunmetal,
        BRASS
      )
    }
    b.at([s * 5.672, 0.53, 0.15], (s * PI) / 2, () => gallery(b, 14, 1.88, 9, rng, c))
    b.joint()
    const p = [s * 3.17, 7.83, -5.18]
    b.at(p, 0, () => {
      const h = s === 1 ? 5.01 : 4.17
      b.block([0, h * 0.48, 0], [2.48, h, 2.81], gunmetal, STONE, 0.164, 0.88)
      for (let u of [-0.91, 0, 0.91]) {
        b.block([u, h * 0.53, 1.32], [0.48, h * 1.22, 0.64], stone, STONE, 0.048, 0.83)
        b.block([u, h * 0.53, -1.31], [0.54, h * 1.22, 0.57], stone, STONE, 0.061, 0.77)
      }
      b.block([0, h * 0.89, 0], [2.684, 0.34, 3.47], bronze, BRASS)
      b.block([0, h, 0], [1.76, 0.19, 2.27], black)
      b.beam([s * 0.7, h, 0], [s * 0.7, h + 2.37, -0.14], 0.16, 0.17, bronze, BRASS, 0.51)
    })
    cable(b, [s * 3.1, 12.6, -5.18], [s * 5.1, 3.11, 6.23], 2.18, 0.064, bronze, 14)
    pennant(b, [s * 5.91, 3.31, 5.76], 1.41, 3.37, red, rng, (s * PI) / 2)
  }
  b.block([0.86, 8.39, -2], [4.76, 1.04, 4.34], gunmetal, STONE, 0.17, 0.73)
  for (let i = -1; i < 3; i++) b.block([i * 1.17, 8.17, 1.66], [0.79, 0.731, 1.44], stone, STONE)
}

function foreplane(b, s, c, destroyed) {
  // A pair of staggered counterweights with a gap down the middle. The last
  // panels of the port rack have fallen away, exposing the drive shaft.
  b.beam([-s * 1.71, 1.39, -8.47], [s * 0.31, 0, -6.84], 0.89, 0.79, iron, BRASS)
  b.beam([-s * 1.27, 1.21, 3.62], [s * 0.08, 0, 4.33], 0.77, 0.77, bronze, BRASS)
  for (let x of [-0.11, 2.56]) {
    b.beam([s * x, 0, -7.84], [s * (x - 1.23), 0, 7.97], 0.27, 0.36, gunmetal, BRASS)
  }
  for (let j = 0; j < 7; j++) {
    const z = -7.49 + j * 2.24
    const w = 5.17 - j * 0.379
    let broken = destroyed && (j === 1 || j === 4)
    b.at(
      [s * (w * 0.28 - j * 0.14), 0, z],
      s * 0.129,
      () => {
        const col = broken ? tint(casing, 0.74) : j === 5 ? 0xa16143 : chalk
        if (broken) {
          b.block([0, 0, 0], [0.46 * w, 0.34, 1.7], col, STONE, 0.09, 0.98)
          b.block([-0.36, 0.12, -0.42], [0.36 * w, 0.29, 0.44], c, FIRE)
        } else {
          b.block([0, 0, 0], [w, 0.461, 2.19], col, STONE, 0.07, 0.96)
          b.block([s * w * 0.36, 0.26, 0], [0.19, 0.13, 2.13], bronze, BRASS)
          b.block([s * w * 0.41, -0.23, 0], [0.077, 0.14, 1.96], gilt, BRASS)
        }
      },
      1,
      broken ? 0.32 : 0.023,
      -0.056 * s
    )
  }
  // Heat exchange panels sit above the ballast rail, with a strip of
  // bare understructure where the portside cover was lost.
  if (!destroyed)
    b.at(
      [s * 1.31, 0.29, -6.96],
      0,
      () => {
        fold(
          b,
          [
            [0, -1.61, 1.28, 0.14],
            [1.61, -1.73, 1.56, 0.18],
            [7.31, -1.69, 0.81, 0.31],
            [12.74, -1.89, -0.13, 0.14],
            [17.64, -1.01, -0.74, 0.11],
          ],
          red,
          chalk
        )
      },
      [s, 1, 1],
      PI / 2
    )
  b.beam([s * 1.61, 0, 6.31], [s * 0.13, -0.15, 12.78], 0.76, 0.41, chalk, STONE, 0.08)
}

function drive(b, s, c) {
  // Ballast spine, hydraulic dampers and a broken run of shutters.
  b.at(zero, (s * PI) / 2, () => {
    const mantle = [
      [-3.72, -2.81],
      [-2.91, 2.31],
      [-2.37, 3.41],
      [2.19, 3.41],
      [3.48, 1.64],
      [2.89, -2.31],
      [1.42, -3.17],
      [-1.31, -3.17],
    ]
    b.plate(mantle, 0, 2.11, iron, BRASS, 0.086)
    b.plate(
      mantle.map(([x, y]) => [x * 0.93, y * 0.97]),
      1.03,
      0.46,
      stone,
      STONE,
      0.071
    )
    b.plate(
      [
        [-1.21, -1.29],
        [-1.23, 1.9],
        [1.39, 1.9],
        [1.09, -1.39],
      ],
      1.31,
      0.18,
      pitch,
      BRASS
    )
    b.disk([0, 0.34, 1.63], 1.06, 0.49, bronze, BRASS, 16, 'z')
    lens(b, [0, 0.34, 2.01], 0.72, gunmetal, c, true)
    for (let j of sides) {
      b.block([j * 2.41, 0.26, 1.33], [0.63, 4.11, 0.41], bronze, BRASS, 0.09)
      piston(b, [j * 2.29, -1.91, 1.63], [j * 2.83, 2.04, 1.56], 0.233, steel)
      b.beam([j * 0.74, -2.93, 1.51], [j * 1.79, -1.31, 1.55], 0.29, 0.15, gilt, BRASS)
    }
    for (let k = 0; k < 4; k++) {
      b.block([0, -1.49 - k * 0.29, 1.32], [1.63, 0.14, 0.24], k === 1 ? c : bronze, k === 1 ? FIRE : BRASS)
    }
  })
}

function pile(b, r, c) {
  const body = [
    [0.12, -7.86],
    [0.55, -7.27],
    [0.56, -6.91],
    [0.72, -6.89],
    [0.72, -4.19],
    [0.59, -4.09],
    [0.61, -3.01],
    [0.82, -2.89],
    [0.81, -0.84],
    [1.07, -0.74],
    [1.09, 0.64],
  ]
  b.lathe(
    zero,
    body.map(([x, y]) => [x * r, y * r]),
    [steel, pitch, bronze, casing, bronze, steel, bronze, iron, gilt, bronze],
    BRASS,
    14
  )
  for (let j of [1.17, 2.49, 3.92, 5.77, 6.94]) {
    const d = (j < 3 ? 0.91 : 0.777) * r
    b.disk([0, -j * r, 0], d, r * 0.31, bronze, BRASS, 14, 'y', 0)
    b.disk([0, (-j + 0.21) * r, 0], d * 0.97, r * 0.114, steel, BRASS, 14, 'y', 0)
  }
  b.disk([0, -3.24 * r, 0], r * 0.73, 0.32 * r, c, FIRE, 16, 'y')
  b.disk([0, -6.43 * r, 0], r * 0.73, 0.17 * r, c, FIRE, 16, 'y')
  b.disk([0, -7.11 * r, 0], r * 0.69, 0.34 * r, iron, BRASS, 14, 'y', 0)
  b.disk([0, -7.31 * r, 0], r * 0.38, 0.16 * r, c, FIRE, 12, 'y', 0)
  for (let i = 0; i < 6; i++)
    b.at(zero, (i * PI) / 3, () => {
      b.block([0, -5.16 * r, 0.71 * r], [0.21 * r, r * 2.11, 0.19 * r], gunmetal, BRASS)
    })
}

// The lift circuit runs close enough to the ground for a short blade to
// reach. The four hoists remain in the ship frame when the drum turns.
function inductionShoe(b, c) {
  b.ring([0, 0.77, 0], 9.69, 0.39, 0.61, pitch, BRASS, 72)
  for (let s of sides) b.ring([0, 0.76 + s * 0.29, 0], 10.28, 0.87, 0.13, bronze, BRASS, 72)
  b.ring([0, 0.78, 0], 10.37, 0.47, 0.27, c, FIRE, 72)
  for (let i = 0; i < 16; i++) {
    if (!(i % 4)) b.joint()
    const angle = (i * PI) / 8
    b.at(zero, angle, () => {
      // Dovetailed insulation plates, a copper retaining strap and a slit
      // through which the hot winding is visible between ceramic shoes.
      b.lathe(
        zero,
        [
          [9.97, 0.41],
          [10.29, 0.35],
          [10.58, 0.52],
          [10.65, 0.77],
          [10.59, 1.01],
          [10.33, 1.18],
          [9.97, 1.14],
          [9.97, 0.41],
        ],
        [iron, pitch, gunmetal, stone, chalk, bronze, iron],
        BRASS,
        4,
        'y',
        -0.151,
        0.151
      )
      b.block([0, 0.778, 10.47], [0.47, 0.93, 0.47], bronze, BRASS, 0.069, 0.79)
      b.block([0, 0.756, 10.728], [0.27, 0.52, 0.06], pitch, BRASS)
      b.block([0, 0.737, 10.771], [0.13, 0.42, 0.034], c, FIRE)
      b.block([0, 1.16, 10.091], [0.71, 0.183, 0.81], gunmetal, BRASS, 0.034)
      for (let s of sides) {
        b.block([s * 0.99, 0.713, 10.593], [0.39, 0.118, 0.088], pitch, BRASS)
        b.disk([s * 0.99, 0.711, 10.68], 0.07, 0.038, bronze, BRASS, 6, 'z')
      }
      for (let j = -1; j <= 1; j++)
        b.at(zero, PI / 16 + j * 0.028, () => {
          b.block([0, 0.78, 10.38], [0.13, 0.93, 0.27], bronze, BRASS, 0.031, 0.89)
        })
    })
  }
}
function hoists(b) {
  for (let i = 0; i < 4; i++)
    b.at(zero, PI * (0.25 + i * 0.5), () => {
      b.block([0, 1.43, 9.89], [1.94, 0.39, 1.16], iron, BRASS, 0.077, 0.87)
      for (let s of sides) {
        b.block([s * 0.56, 1.79, 9.89], [0.27, 0.81, 1.02], bronze, BRASS, 0.057, 0.61)
        b.disk([s * 0.69, 2.11, 9.89], 0.38, 0.23, gunmetal, BRASS, 10, 'x')
        b.disk([s * 0.79, 2.11, 9.89], 0.163, 0.17, gilt, BRASS, 8, 'x')
      }
      b.disk([0, 2.11, 9.89], 0.41, 0.99, pitch, BRASS, 14, 'x')
      for (let s of sides) b.disk([s * 0.32, 2.11, 9.89], 0.503, 0.13, bronze, BRASS, 14, 'x')
    })
}
// A pressure valve rises through a split in the deck. The two iron
// shutters part to reveal an exposed ceramic coupling. Use the actual
// landed outline, including its taper, to locate the nearest plate.
function steamValve(q) {
  q.valveOpen = 0
  const valve = (q.valve = q.piece(
    zero,
    (b) => {
      b.disk([0, 0, -2.89], 1.201, 5.35, gunmetal, BRASS, 12, 'z')
      for (let i = 0; i < 5; i++)
        b.ring([0, 0, -0.69 - i * 0.72], 1.311, 0.29, 0.26, bronze, BRASS, 12, 'z')
      b.disk([0, 0, -0.195], 1.34, 0.33, iron, BRASS, 12, 'z')
      b.ring([0, 0, -0.084], 1.24, 0.21, 0.195, gilt, BRASS, 16, 'z')
      b.ring([0, 0, -0.073], 0.967, 0.084, 0.106, 0x78d9ff, GLOW, 16, 'z')
      b.ring([0, 0, -0.071], 0.71, 0.12, 0.098, 0x74cfff, GLOW, 12, 'z')
      b.disk([0, 0, -0.041], 0.53, 0.063, pitch, BRASS, 8, 'z')
      for (let j = 0; j < 6; j++) {
        b.at(
          zero,
          0,
          () => {
            b.disk([0, 1.183, 0.007], 0.09, 0.068, iron, BRASS, 6, 'z')
            b.block([0, 0.73, 0.004], [0.112, 0.61, 0.053], bronze, BRASS)
            b.block([0, -0.271, 0.017], [0.166, 0.378, 0.047], 0x9bd7de, FIRE)
          },
          1,
          0,
          (PI / 3) * j
        )
      }
    },
    (p, a) => {
      const point = a.blowdown?.a ?? a.vent?.[0]
      p.visible = !!point && !!a.hull
      if (!p.visible) return
      let nx = 0,
        nz = 0,
        near = 1e5
      for (let i = 0; i < a.hull.length; i++) {
        const [x, z] = a.hull[i],
          next = a.hull[(i + 1) % a.hull.length]
        const dx = next[0] - x,
          dz = next[1] - z,
          l = Math.hypot(dx, dz)
        const d = Math.abs((point[0] - x) * dz - (point[1] - z) * dx) / l
        if (d < near) {
          near = d
          nx = dz / l
          nz = -dx / l
        }
      }
      const local = a.frame - (a.blowdown?.impact ?? a.vent[2] - 96)
      const engage = smooth(-47, -24, local) * smooth(96, 84, local)
      const yaw = a.yaw,
        offset = 0.16 + 0.32 * clamp(1 - Math.abs(local) * 0.12)
      const x = point[0] - a.base[0] - nx * offset,
        z = point[1] - a.base[1] - nz * offset
      p.position.set(x * cos(yaw) - z * sin(yaw), -1.56 + 3.02 * engage, z * cos(yaw) + x * sin(yaw))
      p.rotation.y = Math.atan2(nx, nz) - yaw
      q.valveOpen = smooth(-11, 2, local) * smooth(94, 81, local)
    },
    q.root
  ))
  for (let side of sides)
    q.piece(
      zero,
      (b) => {
        const plane = [
          [0.02, 1.161],
          [0.51, 1.076],
          [1.047, 0.659],
          [1.19, -0.016],
          [1.01, -0.641],
          [0.561, -1.063],
          [0.014, -1.16],
        ]
        b.plate(plane, 0, 0.14, stone, STONE, 0.046)
        b.block([0.16, 0, 0.106], [0.19, 2.43, 0.162], bronze, BRASS, 0.036)
        for (let j = -1; j <= 1; j++) {
          b.block([0.609, j * 0.53, 0.069], [0.853, 0.249, 0.197], gunmetal, BRASS, 0.031)
          b.block([0.614, j * 0.53, 0.184], [0.463, 0.094, 0.019], 0xff8e48, FIRE)
        }
      },
      (p) => {
        p.position.x = side * q.valveOpen * 1.091
        p.rotation.z = (side < 0 ? PI : 0) + q.valveOpen * 0.085
      },
      valve
    )
}

export function dreadnought(q, c) {
  q.tall = 38.76
  q.pivot = 16.74
  q.settle = 0.31
  const g = q.piece(
    [0, 17.9, 0],
    (b) => {
      girders(b, c)
      baseDeck(b, c)
      b.joint()
      b.at([-9.439, 0.36, -21.91], -PI * 0.5, () => breach(b))
    },
    (p, a) => {
      const cruise = 1 - smooth(0.01, 0.99, a.birth)
      // A heavy body accelerates down. A short rebound breaks the skids,
      // the second settling motion leaves the leading edge buried in basalt.
      const fall = clamp((a.change - 0.09) / 0.808)
      const bounce = sin(clamp((a.change - 0.898) / 0.102) * PI)
      const bank = 0.044 * sin(a.t * 0.41) * (1 - a.phase)
      p.position.set(
        -cruise * 78,
        18.38 +
          cruise * 17.91 -
          14.03 * fall * fall +
          1.09 * bounce +
          sin(a.t * 0.71) * (0.48 - 0.46 * a.phase) -
          a.wind * (0.91 - 0.49 * a.phase) -
          a.stun * 0.61,
        cruise * -35.41
      )
      p.rotation.set(
        0.038 + 0.24 * a.phase - 0.066 * a.wind - 0.133 * cruise - 0.081 * bounce,
        1.226 +
          (1 - a.phase) *
            0.054 *
            sin(a.t * 0.42) *
            (a.salvo?.length ? 1 - smooth(0, 0.68, a.progress) : 1) +
          cruise * 0.31,
        bank - a.phase * 0.186 - 0.09 * cruise + 0.06 * bounce,
        'YXZ'
      )
      q.pivot = p.position.y
    }
  )
  q.hull = g
  steamValve(q)
  q.inductor = q.piece(
    zero,
    hoists,
    (p, a) => {
      const retract = smooth(0.04, 0.373, a.change)
      const falling = 1 - smooth(0.642, 0.974, a.birth)
      p.visible = a.change < 0.373
      p.rotation.y = g.rotation.y
      p.position.set(
        g.position.x,
        falling * (g.position.y - 9.83) + retract * 10.74 + 0.114 * sin(a.t * 1.89) + 0.078 * a.hurt,
        g.position.z
      )
      const width = 1 - 0.42 * Math.max(falling, retract)
      p.scale.set(width, 1 - 0.74 * retract, width)
    },
    q.root
  )
  q.winding = q.piece(
    zero,
    (b) => inductionShoe(b, c),
    (p, a) => {
      p.rotation.y = a.t * 0.168 - 0.041 * a.wind
    },
    q.inductor
  )
  q.piece(
    [-10.331, -0.66, -21.88],
    (b) => {
      b.plate(
        [
          [-2.08, 0.19],
          [2.37, 0.19],
          [1.79, -1.39],
          [0.71, -1.17],
          [-0.07, -1.97],
          [-0.91, -1.437],
          [-1.87, -1.63],
        ],
        0,
        0.21,
        stone,
        STONE,
        0.036
      )
      b.beam([-2.37, 0.1, 0.16], [2.38, 0.1, 0.16], 0.21, 0.14, bronze, BRASS)
      for (let j = -1; j < 2; j++) b.block([j * 1.53, -0.37, 0.16], [0.24, 1.47, 0.29], gunmetal, BRASS)
    },
    (p, a) => {
      p.rotation.set(
        -0.59 - 0.14 * sin(a.t * 1.64) - 0.81 * a.phase,
        -PI / 2,
        0.086 + 0.31 * a.phase,
        'YXZ'
      )
      p.position.y = -0.66 - 1.06 * a.phase
    },
    g
  )
  // Six recoil sleds. Only a surviving feed can run the outer guns out.
  // A jammed drive retracts when its corresponding warning drops.
  q.galleries = []
  for (const s of sides)
    for (const [z, w, y] of galleries) {
      const port = q.galleries.length
      q.galleries.push(
        q.piece(
          [s * w, y, z],
          (b) => {
            band(b, zero, 0.99, 1.88, gunmetal, c, 'z', 14)
            barrel(b, 0.76, 3.25, casing, c, true)
            for (const d of sides) {
              b.beam([0, d * 0.77, -0.4], [0, d * 0.62, 2.22], 0.23, 0.29, bronze, BRASS, 0.56)
              b.block([0, d * 0.73, 1.84], [0.14, 0.14, 0.58], c, FIRE)
            }
          },
          (p, a) => {
            const round = a.salvo?.find((h) => h.port === port)
            const dt = round ? a.frame - round.impact : -100
            const stroke = smooth(-37, -8, dt) * (1 - smooth(-0.2, 3.36, dt))
            p.position.set(s * (w + 0.43 + 1.86 * stroke), y + 0.11, z)
            p.rotation.set(0.12 + 0.39 * stroke * (1 - a.phase), s * PI * 0.5, 0, 'YXZ')
          },
          g
        )
      )
    }
  q.bridge = q.piece(
    [0, 4.83, -14.06],
    (b) => citadel(b, c),
    (p, a) => {
      let k = smooth(0.78, 0.99, a.change)
      // The top-heavy pressure stack lags the hull on touchdown.
      const jolt = sin(PI * smooth(0.898, 0.993, a.change))
      p.position.set(-1.11 * k, 4.83 - 2.07 * k - 1.21 * jolt, -14.06 + 1.63 * k)
      p.rotation.set(0.23 * k + 0.11 * jolt, 0, 0.13 * k - 0.039 * jolt)
    },
    g
  )
  if (q.material?.uniforms?.dirt) {
    vapour(
      g,
      { u: q.material.uniforms },
      [
        { p: [-11.09, 0.43, -21.92], scale: 4.27, dye: 0x211b24, count: 31 },
        { p: [-11.33, 0.53, -21.89], scale: 2.17, dye: 0x181421, count: 19 },
        { p: [3.18, 17.1, -19.33], scale: 1.64, dye: 0x363038, count: 14 },
        { p: [7.71, 0.11, -22.31], scale: 2.18, dye: 0x4d3940, count: 11 },
      ],
      1.27,
      [-0.62, -1]
    )
  }
  q.piece(
    [0, 5.16, 2.31],
    (b) => {
      b.block([0, 0.61, 0], [6.11, 1.77, 7.22], gunmetal, STONE, 0.24, 0.76)
      for (let side of sides) {
        b.beam([side * 2.41, 0.51, -2.16], [side * 1.39, 0.04, 6.06], 1.35, 1.57, stone, STONE, 0.72)
        b.at([side * 1.11, 0.89, 1.44], 0, () => barrel(b, 0.77, 5.92, casing, c, true))
      }
    },
    (p, a) => {
      const target = a.aim - g.rotation.y
      p.rotation.y = -0.34 + a.phase * Math.atan2(sin(target + 0.34), cos(target + 0.34))
      p.rotation.x = (0.13 + a.wind * 0.18 - a.fire * 0.21) * a.phase
      p.position.y = 4.97 + 1.45 * a.wind + 1.73 * a.phase - a.fire * 0.57
    },
    g
  )
  for (let s of sides) {
    q.piece(
      [s * 7.36, -1.36, 12.9],
      (b) => foreplane(b, s, c, false),
      (p, a) => {
        const u = smooth(s > 0 ? 0.57 : 0.36, 0.91, a.change)
        p.rotation.z = s * (0.061 - 0.17 * a.wind + 0.32 * (1 - a.birth) - u * 0.76)
        p.position.y = -1.44 - u * 6.31
        p.position.x = s * (7.36 + 2.39 * u)
        p.rotation.x = -0.083 + u * 0.62
      },
      g
    )
    q.piece(
      [s * 10.13, -1.17, -18.31],
      (b) => foreplane(b, s, c, s < 0),
      (p, a) => {
        const u = smooth(s > 0 ? 0.29 : 0.19, 0.84, a.change)
        p.rotation.z = s * (0.66 - 0.23 * a.wind + 0.34 * (1 - a.birth) - u * 1.87)
        p.position.y = -1.17 - u * 6.42
        p.rotation.x = 0.148 + u * 0.32
      },
      g
    )
    for (let j = 0; j < 4; j++) {
      q.piece(
        [s * (j === 3 ? 3.62 : 5.38), -2.38, j === 3 ? 11.93 : j * 2.71 - 4.31],
        (b) => {
          pile(b, [0.86, 1.19, 1.31, 0.76][j], c)
        },
        (p, a) => {
          p.rotation.x = -0.107 * a.wind - 0.491 * a.phase
          p.rotation.z = s * (0.069 + 0.074 * a.wind + a.phase * (0.56 + j * 0.14))
          p.position.x = s * ((j === 3 ? 3.61 : 5.31) + a.phase * 1.71)
          p.position.y =
            (j === 3 ? -0.83 : -2.38) - (1.83 + j * 0.51) * a.wind + 1.26 * a.fire + a.phase * 3.61
        },
        g
      )
    }
    q.piece(
      [s * 7.63, 0.14, -0.74],
      (b) => drive(b, s, c),
      (p, a) => {
        p.rotation.x = s * (0.03 + 0.22 * a.wind + 0.31 * a.phase)
        p.position.x = s * (8.52 + a.phase * 1.46 + 0.54 * a.wind)
        p.position.y = 0.31 - 0.21 * a.fire
      },
      g
    )
    // A broad stern skid
    // makes the grounded hull read as a braced artillery emplacement.
    q.piece(
      [s * 6.11, -1.44, -8.41],
      (b) => {
        piston(b, zero, [s * 4.11, -7.31, -0.38], 1.27, bronze, true)
        b.block([s * 4.08, -7.51, 0], [5.81, 1.67, 5.47], iron, BRASS, 0.43, 0.72)
        for (let j = 0; j < 2; j++) piston(b, [0, 0.84, 1 + j * 1.54], [s * 4.11, -7.41, 1.13], 0.33, steel)
        for (let j = -2; j <= 2; j++)
          b.block([s * 6.91, -7.22, j * 0.87], [0.37, 0.47, 0.59], bronze, BRASS)
      },
      (p, a) => {
        p.scale.setScalar(0.01 + 0.99 * a.phase)
        p.rotation.x = -a.wind * 0.31
      },
      g
    )
  }
}
// The two flying batteries are recovered dock equipment. The port rack
// carries short salvos in staggered rows. The vertical vanes on the
// starboard beam head open as a single aperture runs out on its slide.
function capstan(b, c, id) {
  const width = id === 41 ? 2.64 : 2.44
  weight(b, width, 3.67, gunmetal, c, false)
  b.lathe(
    zero,
    [
      [0, -2.51],
      [1.039, -2.51],
      [1.289, -2.39],
      [1.52, -2.36],
      [1.61, -2.26],
      [1.94, -1.81],
      [2.16, -1.74],
    ],
    [c, gilt, c, iron, bronze, black],
    [GLOW, BRASS, FIRE, BRASS, BRASS, BRASS],
    12
  )
  for (let k = 0; k < 6; k++)
    b.at(zero, (k * PI) / 3 + PI / 6, () => {
      const y = k % 2 ? -0.08 : 0.13
      const z = width * 0.928
      b.at([-0.6, y, z], 0, () => louver(b, zero, 0.72, 1.41, bronze, 0xff9638, 3))
      b.block([0.817, y, z - 0.06], [0.76, 1.61, 0.29], stone, STONE, 0.059, 0.9)
      b.block([0.827, y + 0.336, z + 0.093], [0.83, 0.117, 0.11], gilt, BRASS)
      b.block([0.073, 0.673, z + 0.154], [0.084, 0.447, 0.143], steel, BRASS)
      b.beam([-0.396, -1.81, width * 0.76], [-0.396, -2.19, width * 0.663], 0.29, 0.41, iron, BRASS, 0.71)
    })
  for (let s of sides) {
    b.block([s * 2.119, 1.669, 0], [0.79, 3.63, 1.79], stone, STONE, 0.13, 0.81)
    b.block([s * 2.119, 1.381, 0.941], [0.853, 0.373, 0.394], bronze, BRASS, 0.062)
    b.disk([s * 2.113, 2.69, 0], 1.02, 0.83, bronze, BRASS, 12, 'x')
    b.disk([s * 2.542, 2.69, 0], 0.721, 0.193, iron, BRASS, 12, 'x')
    b.disk([s * 2.64, 2.69, 0], 0.481, 0.179, gilt, BRASS, 6, 'x')
    b.ring([s * 2.741, 2.69, 0], 0.331, 0.053, 0.093, c, FIRE, 12, 'x')
    piston(b, [s * 1.14, 0, 1.72], [s * 2.29, 2.72, 0.51], 0.33, gilt)
  }
}
function pod(b, r, c) {
  b.lathe(
    zero,
    [
      [0, 0.26],
      [r, 0.26],
      [r, 1.51],
      [r * 1.12, 1.62],
      [r * 1.12, 1.739],
      [r * 0.88, 1.77],
      [r * 0.83, 1.74],
      [r * 0.79, 1.43],
      [r * 0.58, 1.37],
      [0, 1.26],
    ],
    [pitch, gunmetal, bronze, iron, gilt, black, pitch, c, 0xbb6232],
    [BRASS, BRASS, BRASS, BRASS, BRASS, BRASS, BRASS, FIRE, BRASS],
    10,
    'z'
  )
  b.ring([0, 0, 1.461], r * 0.91, 0.047, 0.079, steel, BRASS, 10, 'z')
  b.ring([0, 0, 1.63], r * 1.121, 0.059, 0.034, bronze, BRASS, 10, 'z')
}
export function battery(q, c, id) {
  q.tall = 7.96
  q.pivot = 4.67
  q.float = 0.37
  q.piece(
    zero,
    (b) => capstan(b, c, id),
    (p, a) => {
      p.position.y = 2.64 + a.wind * 0.31
    }
  )
  const gun = q.piece(
    [0, 5.41, 0],
    (b) => {
      band(b, [0, 0, -0.27], 1.32, 4.02, bronze, c, 'x')
      if (id === 41) {
        const contour = [
          [-2.36, -0.96],
          [2.36, -0.96],
          [2.36, -0.136],
          [1.816, 1.034],
          [-1.819, 1.034],
          [-2.36, -0.136],
        ]
        b.plate(contour, 0.89, 1.53, casing, BRASS, 0.081)
        b.plate(
          contour.map(([x, y]) => [x * 0.959, y * 0.89]),
          1.637,
          0.214,
          iron,
          BRASS,
          0.094
        )
        b.block([0, 1.086, 0.469], [3.641, 0.28, 2.479], chalk, STONE, 0.077, 0.9)
        for (let i = -2; i <= 2; i++) {
          b.block([i * 0.797, 1.18, 0.419], [0.107, 0.274, 2.667], bronze, BRASS)
        }
        for (let s of sides) {
          b.block([s * 1.229, -1.03, 0.41], [1.51, 0.19, 2.39], bronze, BRASS)
          b.beam([s * 2.18, -0.617, 1.743], [s * 1.561, 0.74, 1.743], 0.082, 0.21, gilt, BRASS)
        }
      } else {
        // A tall insulating sleeve and long rigid side manifolds.
        b.block([0, 0, 0.39], [2.41, 3.47, 2.7], pitch, BRASS, 0.22, 0.87)
        for (let j = 0; j < 5; j++) {
          b.block([0, 1.72, 0.69 - j * 0.384], [1.812, 0.249, 0.121], bronze, BRASS)
        }
        b.at([0, -0.27, 0.11], 0, () => barrel(b, 0.97, 3.06, gunmetal, c, true))
        b.ring([0, -0.27, 3.248], 1.014, 0.097, 0.267, iron, BRASS, 12, 'z')
        b.ring([0, -0.27, 3.297], 1.061, 0.084, 0.091, bronze, BRASS, 12, 'z')
        b.block([0, 1.141, 1.87], [1.549, 0.61, 0.63], bronze, BRASS, 0.069)
        b.block([0, 1.157, 2.19], [1.237, 0.173, 0.044], c, FIRE)
      }
    },
    (p, a) => {
      p.rotation.x =
        id === 41 ? -0.11 - 0.59 * a.wind + 0.17 * a.fire : 0.046 + 0.21 * a.wind - 0.108 * a.fire
      p.position.z = -a.fire * 0.73
      p.position.y = 5.29 + 0.31 * a.wind
    }
  )
  if (id === 41) {
    for (let j = 0; j < 2; j++) {
      const tray = q.piece(
        zero,
        (b) => {
          for (let i = 0; i < 4 - j; i++) {
            const x = (i - (3 - j) * 0.5) * 0.974
            b.at([x, 0, 0], 0, () => pod(b, 0.411, c))
          }
        },
        (p, a) => {
          p.position.y = (j - 0.5) * 0.871
          p.position.z = 0.54 + 0.62 * smooth(0.13 + j * 0.189, 0.81, a.anticipation) - a.fire * 0.42
        },
        gun
      )
      for (let i = 0; i < 4 - j; i++)
        q.outlet(tray, [(i - (3 - j) * 0.5) * 0.974, 0, 1.74], ['salvo', 'scorch'])
    }
  } else {
    q.outlet(gun, [0, -0.27, 3.321], ['beam'])
    for (let s of sides) {
      const vane = q.piece(
        zero,
        (b) => {
          b.plate(
            [
              [-0.39, -1.47],
              [0.33, -1.21],
              [0.342, 1.72],
              [-0.238, 2.09],
              [-0.384, 0.62],
            ],
            0,
            1.71,
            stone,
            STONE,
            0.071
          )
          b.block([0, 0.27, 0.927], [0.57, 3.11, 0.283], gunmetal, BRASS, 0.086)
          for (let j = 0; j < 6; j++) {
            b.block([0, -0.79 + j * 0.413, 1.071], [0.467, 0.197, 0.117], bronze, BRASS)
            b.block([0, -0.69 + j * 0.413, 1.022], [0.39, 0.121, 0.113], c, FIRE)
          }
          b.pipe(
            [
              [0, -0.89, -0.31],
              [0, -1.58, -0.28],
              [0, -1.61, 1.027],
              [0, -1.13, 1.111],
            ],
            0.112,
            bronze,
            BRASS,
            7
          )
        },
        (p, a) => {
          p.rotation.z = -s * (0.08 + 0.293 * a.wind)
          p.position.set(s * (1.29 + 0.469 * a.wind), 0.02, 0.89 + 0.6 * a.wind)
        },
        gun
      )
      q.outlet(vane, [0, 0.737, 1.12], ['vents'])
    }
  }
}
