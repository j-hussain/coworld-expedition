import { zero, PI, TAU, cos, sin, GLOW } from '../form.js'
import {
  part,
  jet,
  pivot,
  bronze,
  brass,
  iron,
  bone,
  pearl,
  ink,
  glaze,
  inlay,
  alloy,
  sides,
} from './workshop.js'

const leaf = 0x167369,
  sage = 0x60bb9e

function panel(b, e) {
  const key = [
    [-0.515, -0.089],
    [-0.498, 0.112],
    [-0.422, 0.271],
    [0.422, 0.271],
    [0.498, 0.112],
    [0.515, -0.089],
    [0.414, -0.209],
    [-0.414, -0.209],
  ]
  b.plate(key, -0.064, 0.204, bone, glaze, 0.068)
  b.plate(
    key.map(([x, y]) => [x * 0.956, y * 0.918]),
    0.028,
    0.074,
    bronze,
    alloy,
    0.053
  )
  b.plate(
    key.map(([x, y]) => [x * 0.884, y * 0.784]),
    0.071,
    0.033,
    ink,
    alloy
  )
  for (let j = 0; j < 4; j++) {
    b.at([0.189 * (j - 1.5), 0, 0.099], 0, () => {
      b.block([0, 0.028, 0], [0.166, 0.284, 0.136], bone, glaze, 0.031)
      b.plate(
        [
          [-0.057, 0.096],
          [0.057, 0.096],
          [0.054, 0.031],
          [0.03, 0.003],
          [0.021, -0.096],
          [-0.026, -0.096],
          [-0.026, 0.002],
          [-0.057, 0.04],
        ],
        0.078,
        0.027,
        leaf,
        glaze,
        0.112
      )
      b.block([0, -0.046, 0.089], [0.056, 0.144, 0.031], ink, alloy, 0.011)
      for (const s of sides) b.block([0, 0.028 + s * 0.146, 0], [0.138, 0.049, 0.111], brass, alloy, 0.012)
      b.block([0, 0.2, 0], [0.079, 0.043, 0.067], bronze, alloy, 0.011)
    })
  }
  b.block([0, -0.185, 0.057], [0.17, 0.091, 0.082], bronze, alloy, 0.02)
  b.block([0, -0.185, 0.107], [0.093, 0.028, 0.021], brass, alloy, 0.004)
}

function plate(b, c, e) {
  // A squarish dish rather than a circular skirt. The two cartridge bays
  // sit on the longest flats, with the nozzle mounts just above the edge.
  const ring = (w, y) => {
    const power = (x) => Math.sign(x) * Math.pow(Math.abs(x), 0.857)
    return Array.from({ length: 40 }, (_, i) => {
      const a = (i * TAU) / 40
      return [power(sin(a)) * w * 1.053, y, power(cos(a)) * w * 0.96]
    })
  }
  const rows = [
    [0, 0.151],
    [0.716, 0.151],
    [0.889, 0.222],
    [0.988, 0.383],
    [1, 0.406],
    [0.994, 0.479],
    [0.953, 0.57],
    [0.79, 0.691],
    [0.627, 0.743],
    [0.402, 0.792],
    [0.317, 0.837],
    [0, 0.837],
  ].map(([r, y]) => ring(r, y))
  b.join(
    rows,
    [iron, bronze, leaf, brass, bone, bone, pearl, bone, bone, sage, bronze],
    [alloy, alloy, glaze, alloy, glaze, glaze, glaze, glaze, glaze, glaze, alloy]
  )
  for (let j = 0; j < 4; j++) {
    const start = j * 10
    const strip = (start, end, u, v, tone, material) => {
      for (let k = start; k < end; k++) {
        const p = (i) =>
          [rows[i][k % 40], rows[i][(k + 1) % 40]].map(([x, y, z]) => [x * 1.005, y + 0.002, z * 1.005])
        b.join([p(u), p(v)], tone, material, false)
      }
    }
    strip(start + 2, start + 8, 4, 5, c, glaze)
    strip(start + 3, start + 7, 5, 6, leaf, glaze)
    strip(start + 2, start + 3, 6, 7, pearl, inlay)
    strip(start + 7, start + 8, 6, 7, pearl, inlay)
    strip(start + 9, start + 11, 7, 10, c, glaze)
    b.pipe(rows[4].slice(start, start + 10), 0.014, e, GLOW, 5)
    b.pipe(
      [rows[6][start + 3], rows[7][start + 3], rows[8][start + 3], rows[9][start + 3]],
      0.012,
      brass,
      alloy,
      6
    )
  }
  for (let s of sides) {
    b.at([0, 0.451, s * 0.893], s === 1 ? 0 : PI, () => panel(b, e))
    for (let f of sides) jet(b, [0.581 * s, 0.077, f * 0.416], 0.21, sage, e)
    b.disk([s * 0.603, 0.717, 0.273], 0.193, 0.066, iron, alloy, 16)
    b.disk([s * 0.603, 0.758, 0.273], 0.164, 0.043, brass, alloy, 16)
  }
  b.disk([0, 0.866, -0.43], 0.116, 0.953, bronze, alloy, 14, 'x')
  b.disk([0, 0.866, -0.43], 0.124, 0.488, leaf, glaze, 14, 'x')
  b.disk([0, 0.866, -0.43], 0.129, 0.146, e, GLOW, 14, 'x')
  jet(b, [0, 0.05, 0], 0.29, sage, e)
  b.lathe(
    zero,
    [
      [0.299, 0.747],
      [0.374, 0.827],
      [0.372, 0.858],
      [0.299, 0.876],
      [0.304, 0.916],
      [0.303, 0.936],
      [0.261, 0.978],
      [0.152, 0.986],
      [0.135, 0.995],
      [0, 0.995],
    ],
    [leaf, sage, bronze, e, brass, bone, bone, bronze, sage],
    [glaze, glaze, alloy, GLOW, alloy, glaze, glaze, alloy, glaze],
    24
  )
  for (let j = 0; j < 6; j++)
    b.at(zero, (j * PI) / 3, () => b.block([0, 0.893, 0.311], [0.073, 0.061, 0.036], bronze, alloy, 0.009))
}

function injector(b, e) {
  b.disk(zero, 0.099, 0.225, ink, alloy, 14, 'x')
  for (let s of sides) b.at([s * 0.094, 0, 0], (s * PI) / 2, () => pivot(b, zero, 0.082, e, bronze, 14))
  b.at(
    zero,
    0,
    () => {
      b.block([0, 0, 0.181], [0.134, 0.123, 0.381], bone, glaze, 0.033)
      b.block([0, 0.059, 0.182], [0.053, 0.026, 0.27], sage, glaze, 0.008)
      b.lathe(
        zero,
        [
          [0.032, 0.331],
          [0.083, 0.361],
          [0.084, 0.427],
          [0.108, 0.483],
          [0.091, 0.558],
          [0.057, 0.573],
          [0.048, 0.638],
          [0.032, 0.654],
          [0.018, 0.754],
          [0.009, 0.816],
          [0, 0.817],
        ],
        [iron, bronze, pearl, bone, brass, bronze, brass, e, bronze, e],
        [alloy, alloy, glaze, glaze, alloy, alloy, alloy, GLOW, alloy, GLOW],
        10,
        'z'
      )
    },
    1,
    0.36
  )
}

// Retract the spring-loaded repair head into a rounded glazed cowl.
// A second pad closes on the pipette when stowed.
function clampHead(b, s, e) {
  b.at(
    [0, 0, 0],
    PI / 2,
    () => {
      const wing = [
        [-0.057, -0.042],
        [-0.273, -0.117],
        [-0.437, -0.096],
        [-0.506, -0.129],
        [-0.591, -0.188],
        [-0.494, -0.023],
        [-0.29, 0.033],
        [-0.132, 0.014],
      ]
      b.plate(wing, 0.081, 0.061, bronze, alloy, 0.103)
      b.plate(
        wing.map(([x, y]) => [x * 0.884, y * 0.89]),
        0.117,
        0.018,
        leaf,
        glaze,
        0.074
      )
      b.disk([-0.581, -0.17, 0.072], 0.039, 0.054, e, GLOW, 8, 'z')
    },
    [1, 1, s]
  )
}

// The halves of the reclaim hood separate and pivot on the brass
// trunnions. The ribbed inner surfaces contrast with smooth outer caps.
function cover(b, s, e) {
  b.at([0, 0, 0], (s * PI) / 2, () => pivot(b, zero, 0.192, e, bronze, 14))
  b.beam([0, 0, 0], [s * 0.048, 0.421, -0.057], 0.163, 0.127, iron, alloy)
  const strut = [s * 0.048, 0.409, -0.057]
  b.beam(strut, [s * 0.223, 0.801, 0.021], 0.123, 0.131, bronze, alloy)
  b.beam([s * 0.031, 0.303, -0.048], [s * 0.426, 0.423, -0.131], 0.092, 0.093, brass, alloy)
  b.beam([s * 0.176, 0.796, 0.032], [s * 0.247, 0.935, 0.021], 0.161, 0.159, leaf, glaze)
  b.at(strut, (s * PI) / 2, () => b.disk(zero, 0.126, 0.158, brass, alloy, 10, 'z'))
  b.beam([s * 0.041, 0.056, 0.051], [s * 0.121, 0.409, 0.024], 0.089, 0.062, brass, alloy)
  const arch = (x, r, theta) => [s * x, 0.193 + r * cos(theta), -0.069 + r * sin(theta)]
  const sections = [
    [-0.373, 0.76],
    [-0.345, 0.795],
    [-0.219, 0.853],
    [0.011, 0.833],
    [0.216, 0.776],
    [0.388, 0.624],
    [0.461, 0.476],
    [0.497, 0.253],
    [0.49, 0.174],
  ]
  const stations = (offset) =>
    sections.map(([x, r]) => Array.from({ length: 13 }, (_, j) => arch(x, r + offset, -1.398 + j * 0.174)))
  const outside = stations(0),
    inside = stations(-0.066)
  b.join(
    outside,
    [brass, pearl, bone, leaf, sage, leaf, bone, bronze],
    [alloy, glaze, glaze, glaze, glaze, glaze, glaze, alloy],
    false
  )
  b.join(inside, iron, alloy, false)
  for (const i of [0, sections.length - 1]) b.join([inside[i], outside[i]], bronze, alloy, false)
  for (const v of [0, 12])
    b.join(
      sections.map((_, i) => [inside[i][v], outside[i][v]]),
      brass,
      alloy,
      false
    )
  for (const v of [1, 4, 7, 10]) {
    const angle = -1.398 + 0.174 * v
    b.pipe(
      sections.map(([x, r]) => arch(x, r, angle)),
      0.021,
      bronze,
      alloy,
      5
    )
    b.pipe(
      sections.slice(1, 6).map(([x, r]) => arch(x, r + 0.018, angle)),
      0.012,
      v === 7 ? e : brass,
      v === 7 ? GLOW : alloy,
      5
    )
  }
  for (let j = 0; j < 4; j++) {
    const x = 0.014 + 0.091 * j
    const r = 0.766 - 0.045 * j
    const track = [0, 1, 2, 3, 4].map((i) => arch(x, r - 0.102, -0.481 + i * 0.214))
    b.pipe(track, 0.051, bronze, alloy, 7)
    b.beam([s * x, 0.67, -0.174], [s * x, 0.77, -0.139], 0.049, 0.038, brass, alloy)
  }
  b.at([s * 0.41, 0.424, -0.13], (s * PI) / 2, () => {
    b.disk(zero, 0.206, 0.174, bronze, alloy, 16, 'z')
    b.disk([0, 0, 0.087], 0.188, 0.029, bone, glaze, 16, 'z')
    b.disk([0, 0, 0.103], 0.139, 0.029, leaf, glaze, 16, 'z')
    for (const v of sides) b.beam([0, 0.077 * v, 0.119], [0, 0.019 * v, 0.119], 0.063, 0.027, e, GLOW)
  })
}
export function restorer(g, m, c, e) {
  part(g, m, 'armor', zero, (b) => plate(b, c, e))
  for (let j = 0; j < 4; j++)
    part(g, m, 'cell' + j, zero, (b) => {
      for (let f of sides)
        b.block([0.189 * (j - 1.5), 0.409, f * 1.098], [0.036, 0.119, 0.029], e, GLOW, 0.007)
    })
  for (let s of sides) {
    const arm = part(g, m, 'arm' + s, [s * 0.603, 0.787, 0.273], (b) => {
      b.disk(zero, 0.101, 0.196, bronze, alloy, 14, 'x')
      b.at([s * 0.087, 0, 0], (s * PI) / 2, () => pivot(b, zero, 0.094, e))
      const p = [s * 0.218, 0.323, 0.112]
      b.beam(zero, p, 0.134, 0.114, bone, glaze, 0.84)
      b.beam([0, 0.037, 0.067], [s * 0.203, 0.308, 0.189], 0.063, 0.043, sage, glaze)
    })
    part(arm, m, 'needle', [s * 0.218, 0.323, 0.112], (b) => {
      injector(b, e)
      for (const v of sides) clampHead(b, v, e)
    })
    part(g, m, 'cover' + s, [s * 0.386, 0.868, -0.43], (b) => cover(b, s, e))
  }
}
