import { fold } from './fittings.js'
// The archive is a restrained pressure vessel. Stone abutments carry the
// weight of the seal until the fibre restraints tear under load.
import {
  zero,
  around,
  plus,
  unit,
  mul,
  blend,
  random,
  cos,
  sin,
  PI,
  TAU,
  smooth,
  tint,
  dye,
  GLOW,
  BRASS,
  STONE,
  FIRE,
} from '../form.js'
import { bronze, black, gold } from './metals.js'
import { hanging, overgrowth, spray } from '../foliage.js'
import { timber, tendril } from '../roots.js'
import { piston, radial, lens } from './rig.js'
import { torus } from './parts.js'

const bone = 0xfff1cf,
  old = 0x443235,
  briar = 0x63333e,
  rootTone = 0xb59368,
  patina = 0x126b70,
  brass = 0xe3ae5c,
  alabaster = 0xffeccc,
  growth = 0x729340
const sides = [-1, 1]

function dodecahedron(r) {
  const ring = (z, t, offset) =>
    Array.from({ length: 5 }, (_, j) => {
      const a = ((offset + j) * TAU) / 5
      return [sin(a) * t * r, cos(a) * t * r, z * r]
    })
  const a = ring(0.794654, 0.607062, 0.0),
    b = ring(0.187592, 0.982246, 0.0)
  const c = ring(-0.187592, 0.982246, 0.5),
    d = ring(-0.794654, 0.607062, 0.5)
  const out = [a, d]
  for (let j = 0; j < 5; j++) {
    const k = (j + 1) % 5
    out.push([a[j], a[k], b[k], c[j], b[j]], [d[j], d[k], c[k], b[k], c[j]])
  }
  return out
}

function chamber(b, r, c, rng, detail = true) {
  // Inlaid shutters. The vault has a solid sealed front and a thin seam
  // between faces. Small and large chambers use the same hardware.
  const faces = dodecahedron(r)
  for (let [id, face] of faces.entries()) {
    if (detail) b.joint()
    const center = mul(face.reduce(plus, zero), 0.2)
    const normal = unit(center)
    const ring = (u, h) => face.map((p) => plus(blend(center, p, u), mul(normal, r * h)))
    const plate = dye(0x856443, 0x5a7660, rng() * 0.59)
    const rows = [
      ring(1.02, -0.054),
      ring(1, -0.012),
      ring(0.967, 0.017),
      ring(0.929, 0.012),
      ring(0.918, -0.013),
      ring(0.892, -0.017),
      ring(0.886, 0.009),
      ring(0.845, 0.009),
    ]
    b.join(
      rows,
      [black, brass, gold, bronze, c, old, brass],
      [BRASS, BRASS, BRASS, BRASS, GLOW, BRASS, BRASS]
    )
    b.cap(rows.at(-1), plate, BRASS)
    if (!detail) continue
    const relief = [ring(0.79, 0.0097), ring(0.777, 0.014), ring(0.727, 0.012)]
    b.join(relief, [tint(plate, 0.67), tint(plate, 1.2)], BRASS)
    for (let i = 0; i < 5; i++) {
      const a = rows[3][i],
        d = rows[3][(i + 1) % 5],
        e = rows[3][(i + 4) % 5]
      b.tri(a, blend(a, d, 0.17), blend(a, e, 0.17), brass, BRASS)
      b.beam(blend(a, d, 0.32), blend(a, d, 0.69), 0.046 * r, 0.032 * r, brass, BRASS)
      if (i === id % 5) {
        const q = plus(center, mul(normal, 0.012 * r))
        b.beam(blend(a, q, 0.26), blend(a, q, 0.57), 0.011 * r, 0.017 * r, bronze, BRASS)
      }
    }
  }
}

function vaultSeal(b, c) {
  b.joint()
  // The broken keyways still hold their sliding wedges. The intake glows
  // through a thin collar of verdigris and a separate row of shutters.
  b.at([0, -0.07, 6.44], 0, () => {
    b.lathe(
      zero,
      [
        [0, 0.04],
        [1.11, 0.04],
        [1.31, 0.18],
        [1.44, 0.37],
        [1.93, 0.41],
        [2.07, 0.12],
        [2.19, 0.06],
        [2.49, 0.23],
        [2.61, 0.21],
        [2.69, 0],
      ],
      [patina, black, c, brass, bronze, c, old, gold, bronze],
      [BRASS, BRASS, GLOW, BRASS, BRASS, GLOW, BRASS, BRASS, BRASS],
      10,
      'z'
    )
    for (let i = 0; i < 5; i++) {
      b.at(
        zero,
        0,
        () => {
          b.plate(
            [
              [-0.41, 0.22],
              [-0.276, 0.98],
              [0.24, 1.06],
              [0.57, 0.27],
              [0.24, 0],
            ],
            0.243,
            0.33,
            tint(0x624c39, 0.81 + i * 0.06),
            BRASS,
            0.13
          )
          b.beam([0, 1.74, 0.43], [0, 3.51, 0.064], 0.37, 0.11, brass, BRASS, 0.61)
          b.beam([0, 2.09, 0.47], [0, 3.59, 0.11], 0.072, 0.069, c, GLOW)
          b.block([0, 2.17, 0.41], [0.61, 0.34, 0.24], bronze, BRASS, 0.053)
          b.block([0.31, 1.69, 0.47], [0.12, 0.16, 0.21], black, BRASS)
        },
        1,
        0,
        (i * TAU) / 5
      )
    }
    b.disk([0, 0, 0.47], 0.29, 0.13, c, GLOW, 7, 'z', 0.04)
  })
}

function heavyRoots(b, s, rng) {
  const path =
    s > 0
      ? [
          [4.93, 28.61, 2.93],
          [6.31, 24.36, 6.38],
          [7.91, 21.26, 7.31],
          [7.01, 18.11, 9.19],
          [5.86, 14.7, 9.35],
          [7.19, 12.41, 9.39],
          [11.16, 10.77, 8.77],
          [15.47, 6.92, 7.81],
          [18.48, 5.82, 9.33],
          [23.71, 1.54, 7.21],
          [28.71, -0.67, 6.31],
        ]
      : [
          [-6.11, 26.92, 2.71],
          [-6.49, 23.44, 4.35],
          [-8.11, 20.93, 9.21],
          [-7.19, 16.27, 9.51],
          [-9.56, 13.11, 10.74],
          [-14.73, 11.46, 9.18],
          [-18.11, 8.72, 7.86],
          [-17.29, 6.17, 6.32],
          [-20.81, 2.37, 5.6],
          [-24.9, -1.11, 7.61],
        ]
  // Thicker at the base. Side branches wander over the sill.
  timber(b, [...path].reverse(), 2.14, bone, rng, { taper: 0.37, veins: 4, wrap: 0x7d4a37, leaf: 0x70842b })
  timber(
    b,
    [
      path[4],
      [s * 6.49, 10.71, 10.36],
      [s * 6.97, 7.11, 10.77],
      [s * 7.3, 6.11, 11.29],
      [s * 5.99, 3.11, 12],
      [s * 5.69, 0.33, 14.61],
      [s * 10.91, -0.67, 18.16],
    ],
    1.23,
    rootTone,
    rng,
    { veins: 3, taper: 0.33 }
  )
  tendril(
    b,
    [
      [s * 26, 0.17, 9.54],
      [s * 23, 3.84, 11.71],
      [s * 19, 5.79, 10.53],
      [s * 15, 8.64, 8.17],
      [s * 14.71, 9.21, 10.34],
      [s * 11.57, 8.49, 12.11],
      [s * 10.16, 4.11, 13.33],
      [s * 8.11, 0.36, 14.41],
    ],
    0.49,
    briar,
    rng,
    { taper: 0.61, leaf: growth }
  )
  hanging(b, [s * 7.31, 17.79, 10.14], 2.71, 5.11, growth, rng, 12)
  hanging(b, [s * 12.45, 10.84, 10.07], 4.96, 3.76, 0x73822e, rng, 19)
  spray(b, s * 7.19, 16.27, 10.49, 1.09, 1.42, growth, rng, 6)
}

function escarpment(b, rng, side, c) {
  // Paired solid wings carry the load down and outwards. Deep channels
  // separate independent ceramic courses so sunlight can catch every lip.
  const outline = [
    [-3.18, -1.9],
    [-3.05, 12.94],
    [-2.01, 23.66],
    [-0.19, 29.19],
    [1.43, 25.69],
    [3.06, 7.66],
    [3.15, -2],
  ]
  b.plate(outline, 0, 4.83, patina, BRASS, 0.047)
  const panels = [
    [
      [-3.78, -1.3],
      [-3.29, 7.34],
      [-0.56, 9.8],
      [3.43, 6.34],
      [4.14, -1.11],
    ],
    [
      [-3.31, 8.24],
      [-2.82, 15.61],
      [-0.61, 17.41],
      [3.08, 13.61],
      [3.39, 7.21],
      [-0.54, 10.59],
    ],
    [
      [-2.82, 16.39],
      [-2.34, 22.39],
      [-0.67, 25.26],
      [2.47, 21.84],
      [2.94, 14.54],
      [-0.66, 18.34],
    ],
    [
      [-2.24, 23.21],
      [-0.21, 30.67],
      [1.12, 29.46],
      [2.38, 22.61],
      [-0.72, 26.29],
    ],
  ]
  for (let k = 0; k < panels.length; k++) {
    const piece = panels[k]
    const shade = tint(alabaster, 0.87 + rng() * 0.29)
    b.plate(piece, 2.43, 1.11, shade, STONE, 0.039)
    b.plate(piece, -2.29, 0.97, tint(shade, 0.87), STONE, 0.077)
    b.beam([-0.57, k * 7.53 + 1, 3.04], [-0.54, k * 7.51 + 6.11, 3.07], 0.17, 0.24, brass, BRASS, 0.79)
    for (let j of sides)
      b.block([j * (2.71 - 0.287 * k), k * 6.33 + 2.99, 3.01], [0.35, 0.63, 0.12], bronze, BRASS)
  }
  for (let s of sides) {
    b.beam([s * 3.44, -1, 0], [s * 2.41, 22.53, 0.04], 0.73, 4.41, bone, STONE, 0.83)
    b.beam([s * 3.86, -0.4, 0], [s * 2.73, 22.61, 0], 0.37, 1.11, bronze, BRASS, 0.87)
    b.beam([s * 4.06, 2.91, 0.14], [s * 2.94, 21.77, 0.23], 0.18, 0.42, c, GLOW, 0.6)
    b.beam([s * 2.39, 22.34, 0.04], [s * 0.87, 29.53, 0.09], 0.73, 3.91, bone, STONE, 0.63)
  }
  const p = [
    [1.43, 25.91, -1.34],
    [2.83, 21.28, 0.74],
    [0.91, 18.39, 3.68],
    [-2.51, 16.91, 3.99],
    [-3.42, 13.91, 3.34],
    [-1.77, 11.46, 4.01],
    [1.53, 9.09, 4.13],
    [2.77, 5.49, 4.47],
    [4.09, 1.19, 6.14],
    [5.14, -1.33, 9.79],
  ]
  timber(b, p.reverse(), 1.17, rootTone, rng, { taper: 0.29, wrap: briar, leaf: growth })
  hanging(b, [-1.16, 16.43, 4.56], 2.94, 5.79, growth, rng, 12)
  if (side > 0) hanging(b, [1.46, 9.17, 4.67], 2.47, 4.24, 0x767826, rng, 8)
  b.beam([0.26, 17.1, 1.11], [0.32, -1.31, 9.27], 1.61, 1.95, alabaster, STONE, 1.94)
  b.beam([0.26, 17.17, 2.81], [0.32, -1.19, 10.74], 0.34, 0.39, brass, BRASS, 1.51)
  b.at([0.39, 3.46, 7.9], 0, () => spray(b, 0.4, 0.61, 0.1, 1.82, 1.77, growth, rng, 9))
}

function shoulder(b, s, c, rng) {
  // Wedge keys set into the lintels. The clamp slopes down toward the
  // centre seam to convey the weight that holds the vault in place.
  b.at(
    [0, 0, 4.84],
    0,
    () => {
      fold(
        b,
        [
          [15.71, 3.79, 4.13, 0.03],
          [18.46, 1.17, 4.97, 0.34],
          [22.86, 1.19, 5.39, 0.41],
          [26.44, 1.71, 3.87, -0.13],
          [29.19, 2.31, 2.97, -0.71],
        ],
        patina,
        bone
      )
      b.beam([2.17, 18.19, 0.49], [2.24, 24.77, 0.42], 0.19, 0.27, brass, BRASS, 0.79)
      b.beam([2.49, 19.23, 0.48], [2.53, 23.17, 0.56], 0.087, 0.17, c, GLOW, 0.66)
      fold(
        b,
        [
          [16.11, 5.41, 6.53, 0.01],
          [19.11, 4.83, 7.79, -0.47],
          [22.37, 4.51, 7.41, -0.87],
          [24.31, 6.11, 6.89, -1.14],
        ],
        alabaster,
        brass
      )
    },
    [s, 1, 1]
  )
  // Offset half-lintel. Its mate is on the other side of the central slit.
  const ledge = [
    [-0.5, 24.81],
    [-0.41, 17.39],
    [-4.37, 15.49],
    [-6.37, 12.54],
    [-8.09, 13.31],
    [-6.54, 22.94],
    [-2.21, 27.97],
  ].map(([x, y]) => [-s * x, y])
  b.plate(ledge, 1.31, 5.41, 0x866232, BRASS, 0.07)
  b.plate(
    ledge.map(([x, y]) => [x * 0.97, y + 0.14]),
    3.79,
    1.73,
    alabaster,
    STONE,
    0.059
  )
  b.beam([s * 0.391, 17.19, 4.16], [s * 0.33, 24.74, 4.11], 0.17, 0.26, c, GLOW)
  b.beam([s * 0.51, 17.14, 4.81], [s * 6.89, 13.89, 4.94], 0.34, 0.48, brass, BRASS)
  b.beam([s * 0.77, 18.29, 4.72], [s * 5.36, 16.12, 4.82], 0.18, 0.21, bronze, BRASS)
  b.beam([s * 4.91, 18.11, 4.71], [s * 5.49, 23.14, 4.43], 0.17, 0.18, bronze, BRASS)
  b.block([s * 3.33, 22.14, 4.87], [0.36, 7.19, 0.31], gold, BRASS, 0.091, 0.76)
  hanging(b, [s * 4.21, 16.58, 5.41], 3.71, 3.61, growth, rng, 7)
  for (let j of sides) {
    piston(b, [s * 3.21, 19.71, j * 3.31], [s * 5.13, 12.47, j * 2.34], 0.53, bronze, true)
  }
}

function fieldRoot(b, s, i, rng) {
  const strands = [
    [
      [-2.6, 19.1, 1.61],
      [-1.7, 16.34, 4.11],
      [1.06, 12.27, 6.31],
      [0.73, 10.6, 9.47],
      [3.74, 7.08, 11.24],
      [5.13, 6.97, 13.72],
      [4.34, 3.41, 17.9],
      [1.7, 0.11, 20.43],
      [-0.97, -1.16, 26.4],
    ],
    [
      [2.36, 14.91, 1.77],
      [3.61, 9.33, 5.16],
      [1.64, 7.81, 7.34],
      [-1.2, 6.6, 9],
      [-2.6, 4.43, 11.71],
      [-0.6, 2.91, 14.72],
      [3.71, 1.39, 16.41],
      [4.69, 0.13, 22.36],
      [4.11, -1.29, 29.2],
    ],
    [
      [0, 12.87, -0.91],
      [0.96, 9.33, 4.14],
      [2.91, 7.21, 5.21],
      [0.64, 4.69, 7.41],
      [-2.21, 3.31, 10.63],
      [-0.91, 2.21, 13.61],
      [1.9, 0.91, 14.89],
      [1.21, 0.54, 17.11],
      [-3.94, -1.94, 19.9],
    ],
  ]
  const path = strands[i].map(([x, y, z]) => [x * s, y, z])
  const tinting = i === 1 ? 0x99805a : rootTone
  timber(b, path, 1.57 + i * 0.16, tinting, rng, { wrap: briar, leaf: growth, taper: 0.33, veins: 4 })
  const [x, y, z] = path[4]
  timber(
    b,
    [
      path[3],
      path[4],
      [x + s * 2, y - 1.26, z - 0.73],
      [x + s * 4.76, y - 2.43, z - 0.14],
      [x + s * 6.51, 0.31, z + 2.9],
      [x + s * 8.57, -0.7, z + 4.71],
    ],
    1.11,
    bone,
    rng,
    { veins: 2 }
  )
  tendril(
    b,
    path.slice(2).map(([x, y, z], i) => [x + 1.96 * sin(i * 2.49), y + 1.17, z + 0.07]),
    0.63,
    briar,
    rng,
    { leaf: 0x697841, taper: 0.46 }
  )
  hanging(b, [x, y + 0.19, z + 0.61], 1.71, 3.81, 0x6d752b, rng, 7)
}

// The transport frame has worn through several stone outer plates. Once
// airborne the asymmetry gives a clear wheel speed and direction.
function armour(b, rng, c) {
  for (let j = 0; j < 9; j++)
    b.at(
      zero,
      0,
      () => {
        b.joint()
        const r = 8.07,
          half = PI / 9 - 0.027
        if (j !== 3 && j !== 7) {
          b.lathe(
            zero,
            [
              [r - 0.91, -1.13],
              [r - 0.43, -1.17],
              [r, -0.93],
              [r, 0.94],
              [r - 0.47, 1.14],
              [r - 0.91, 1.11],
            ],
            [old, brass, bone, brass, old],
            [BRASS, BRASS, STONE, BRASS, BRASS],
            5,
            'x',
            -half,
            half
          )
          b.lathe(
            zero,
            [
              [r - 0.07, -0.37],
              [r + 0.04, -0.32],
              [r + 0.061, 0.29],
              [r, 0.42],
            ],
            [brass, patina, brass],
            BRASS,
            6,
            'x',
            -half,
            half
          )
        }
        b.lathe(
          zero,
          [
            [r - 0.91, -1.2],
            [r - 0.61, -1.21],
            [r - 0.69, -1.44],
          ],
          [c, brass],
          [GLOW, BRASS],
          5,
          'x',
          -half,
          half
        )
      },
      1,
      (j * TAU) / 9
    )
  for (let side of sides) {
    b.joint()
    b.at([side * 5.31, 0, 0], (side * PI) / 2, () => {
      torus(b, 4.81, 0.63, brass, c, 12, 0)
      for (let n = 0; n < 3; n++)
        b.at(
          [0, 0, 0.83],
          0,
          () => {
            fold(
              b,
              [
                [1.61, -0.61, 0.23, 0.04],
                [2.77, -1.14, 0.61, 0.41],
                [3.49, -0.97, 1.16, 0.21],
                [4.61, 0.73, 1.49, -0.49],
              ],
              patina,
              alabaster
            )
          },
          1,
          0,
          (n * TAU) / 3
        )
      lens(b, [0, 0, 1.16], 2.16, patina, c, true)
    })
    const circles = Array.from({ length: 13 }, (_, i) => {
      const a = (i * TAU) / 12
      return [side * (3.51 + 0.74 * cos(a * 4)), cos(a) * 7.1, sin(a) * 7.1]
    })
    timber(b, circles, 0.72, rootTone, rng, { taper: 0.97, steps: 2, veins: 2 })
    tendril(
      b,
      circles.map(([x, y, z], i) => [x + side * 0.72 * sin(i * 2.39), y * 1.09, z * 1.07]),
      0.48,
      briar,
      rng,
      { taper: 0.94 }
    )
    // The escaped chamber carries snapped growth over the brass bands.
    // Alternate angles keep the rolling silhouette asymmetric.
    for (let j = 0; j < 3; j++) {
      b.joint()
      const a = j * 2.11 + side
      const limb = Array.from({ length: 9 }, (_, i) => {
        const u = i / 8,
          phi = a + u * 1.44 - 0.76
        const r = 6.21 + 1.31 * sin(u * PI) + 0.25 * cos(i * 1.8)
        return [side * (6.61 - 7.34 * u), r * cos(phi), r * sin(phi)]
      })
      timber(b, limb, 0.69, rootTone, rng, { steps: 2, veins: 1, taper: 0.42 })
      tendril(
        b,
        limb.map(([x, y, z], i) => [x - 0.44 * side, y * 1.064 + sin(i * 0.981) * 0.28, z * 1.036]),
        0.283,
        briar,
        rng,
        { taper: 0.24 }
      )
      const p = [side * 4, 6.31 * cos(a), 6.24 * sin(a)]
      spray(b, ...p, 1.02, 1.46, 0x6f8023, rng, 6)
    }
  }
}

function lowArch(b, rng, s) {
  // Uneven masonry and loose bronze rails register the immense weight of
  // the central mechanism even from the player camera at ground level.
  const center = s === 1 ? 5.21 : 3.83
  b.at(
    [s * 4.16, 1.96, 6.19],
    s * 0.31,
    () => {
      b.ring(zero, center, 0.78, 1.27, bronze, BRASS, 29, 'z', -1.78, 1.76)
      b.ring([0, 0, 0.67], center - 0.23, 0.137, 0.17, gold, BRASS, 24, 'z', -1.78, 1.76)
      for (let j = 0; j < 7; j++) {
        const a = -1.51 + j * 0.49
        b.at(
          [sin(a) * center, cos(a) * center, 0.11],
          0,
          () => b.block(zero, [0.62, 1.26, 1.43], brass, BRASS, 0.13),
          1,
          0,
          -a
        )
      }
    },
    1,
    s * 0.24,
    -s * 0.4
  )
  for (let j = 0; j < 6; j++) {
    const w = 1.41 + rng() * 1.71
    b.at(
      [s * (1.16 + j * 1.72), 0.16 + rng() * 1.53, 7 + rng() * 2.74],
      rng() * 1.41,
      () => {
        b.block(zero, [w, w * 0.8, w], tint(alabaster, 0.79 + rng() * 0.17), STONE, 0.21, 0.79)
        b.block([0, w * 0.34, 0], [w * 0.91, 0.19, w * 1.06], bronze, BRASS, 0.06)
      },
      1,
      rng() * 0.86,
      s * rng()
    )
  }
  timber(
    b,
    [
      [s * 9.61, 6.11, 3.16],
      [s * 8.11, 4.46, 6.29],
      [s * 5.64, 3.17, 8.29],
      [s * 3.11, 0.99, 10.23],
      [s * 1.71, 0.61, 13.18],
      [s * 0.14, -0.61, 16.46],
    ],
    1.31,
    rootTone,
    rng,
    { veins: 3, taper: 0.28 }
  )
  for (let i = 0; i < 3; i++) {
    const path = Array.from({ length: 10 }, (_, k) => {
      const f = k / 9
      return [
        s * (-1.41 + 18.79 * f),
        -0.69 + sin(f * PI) * (3.91 + 0.89 * i) + 2.41 * sin(f * 8.14 + i * 1.871),
        8.73 + sin(f * 14.1 + i * 3.91) * 1.06 + i * 0.81,
      ]
    })
    tendril(b, path, 0.414 + rng() * 0.16, briar, rng, { taper: 0.45, leaf: i === 1 ? growth : 0 })
  }
}

export function archive(q, c) {
  const rng = random(838311)
  q.supports = []
  q.tall = 29.71
  q.pivot = 10.81
  q.settle = 0.31
  const vault = q.piece(
    [0, 11.01, 0],
    (b) => {
      chamber(b, 8.11, c, rng)
      vaultSeal(b, c)
    },
    (p, a) => {
      // Distance belongs to the observed chassis. The vault comes to
      // rest at exactly the same orientation after pausing or seeking.
      const roll = a.rolled / 7.81
      const lock = 1 - smooth(0.02, 0.83, a.birth)
      p.position.y = 11.36 - 2.74 * lock - a.phase * 3.47 + a.wind * 0.52 - a.fire * 0.31 - a.stun * 0.42
      p.rotation.set(
        0.19 + roll + 0.41 * a.phase + 0.059 * a.wind,
        0.21 * sin(a.t * 0.14) * (1 - a.phase),
        0.051 * sin(a.t * 0.52) + lock * 0.779,
        'YXZ'
      )
      q.pivot = p.position.y
    }
  )
  q.vault = vault
  q.piece(
    zero,
    (b) => armour(b, rng, c),
    (p, a) => {
      const active = smooth(0.16, 0.76, a.change)
      const ratchet = sin(PI * smooth(0.58, 0.86, a.change))
      p.visible = active > 0.014
      p.rotation.x = -active * 0.43 - 0.27 * ratchet
      p.scale.setScalar(0.71 + 0.33 * active)
    },
    vault
  )
  for (let s of sides) {
    q.piece(
      [0, 0, 0],
      (b) => shoulder(b, s, c, rng),
      (p, a) => {
        const k = smooth(s > 0 ? 0.06 : 0.14, s > 0 ? 0.71 : 0.81, a.change)
        const release = sin(PI * smooth(0.0, 0.46, a.change))
        p.rotation.z = -s * (a.wind * 0.034 + k * 0.93 - 0.073 * (1 - smooth(0.26, 0.74, a.birth)))
        p.position.set(
          s * (0.11 + 0.76 * a.wind + 5 * k + 1.54 * sin(PI * smooth(0.21, 0.98, a.birth))),
          release * 1.61 - k * k * 31,
          -0.66 * k + release * 1.13
        )
        p.visible = k < 1
      }
    )
    for (let n = 0; n < 2; n++) {
      const phi = s * (n === 0 ? 0.967 : 2.39)
      const size = n === 0 ? 1 : s > 0 ? 0.84 : 0.91
      const support = q.piece(
        zero,
        (b) => {
          escarpment(b, rng, s, c)
          if (n === 1)
            overgrowth(b, [0.71, 18.61, 3.29], 3.11, 5.11, rng, s === 1 ? 0xcf7b69 : 0x8c962a, old, false)
        },
        (p, a) => {
          const clock = a.change * a.transitionFrames
          const contact = 48 + 9 * n + (s > 0 ? 5 : 0)
          const k =
            0.77 * smooth(9 + 3 * n + (s > 0 ? 2 : 0), contact, clock) + 0.23 * smooth(contact, 76, clock)
          const bevel = 0.034 * a.wind + 0.029 * a.fire
          p.scale.setScalar(size)
          p.rotation.set(-0.143 + bevel + k * 1.54, phi, 0.059 * s * k, 'YXZ')
          p.position.set(...around(phi, 10.91 + 6 * k, -1.47 - 9.91 * k * k))
          p.visible = k < 0.996
        }
      )
      q.supports.push(support)
    }
    q.piece(
      zero,
      (b) => heavyRoots(b, s, rng),
      (p, a) => {
        const h = smooth(0.16, 0.91, a.change)
        p.rotation.z = s * (0.031 * a.wind - 0.081 * a.fire - 0.61 * h)
        p.rotation.x = 0.43 * h
        p.position.y = -16.7 * h * h
        p.visible = h < 0.97
      }
    )
    q.piece(
      zero,
      (b) => lowArch(b, rng, s),
      (p, a) => {
        const k = smooth(0.1, 0.89, a.change)
        p.position.set(0, -0.23 - 7.96 * k * k + 0.77 * a.wind, 2.43)
        p.rotation.z = -s * k * 0.43
        p.visible = k < 0.994
      }
    )
    for (let j = 0; j < 3; j++) {
      const phi = s * [0.868, 1.67, 2.74][j]
      q.piece(
        zero,
        (b) => fieldRoot(b, s, j, rng),
        (p, a) => {
          const k = smooth(0.07 + 0.027 * j, 0.99, a.change)
          const facing = 0.5 + 0.5 * cos(a.aim - phi)
          const pull =
            (0.092 + 0.21 * facing) * a.wind + 0.131 * sin(PI * smooth(0.17 * j, 0.63 + 0.099 * j, a.birth))
          p.rotation.set(
            -pull + 0.181 * a.fire + 0.54 * k,
            phi + 0.039 * sin(a.t + 0.31 * j),
            0.02 * s * sin(3.2 * a.t) * a.wind,
            'YXZ'
          )
          p.position.y = -0.46 - 9.17 * k * k
          p.scale.setScalar(1 - k * 0.77)
          p.visible = k < 0.94
        }
      )
    }
  }
}

export function rootUnit(q, c) {
  const rng = random(6244)
  q.tall = 6.91
  q.pivot = 3.19
  q.piece(
    [0, 3.19, 0],
    (b) => {
      chamber(b, 2.83, c, rng, false)
      torus(b, 3.24, 0.36, brass, c, 10, 0)
      for (let i = 0; i < 4; i++) {
        const p = Array.from({ length: 10 }, (_, j) =>
          around((j * TAU) / 9, 2.99, 0.77 * sin(j * 1.37 + i))
        )
        b.at(zero, i * 0.41, () => tendril(b, p, 0.23, briar, rng, { taper: 0.79 }), 1, i * 0.71)
      }
    },
    (p, a) => {
      p.rotation.y = a.t * 0.39 + a.wind * 0.67
      p.position.y = 3.19 + 0.72 * a.wind
    }
  )
  q.piece(zero, (b) =>
    radial(b, 5, (i) => {
      const path = [
        [0, 2.21, 1.93],
        [0.72, 1.69, 2.03],
        [1.07, 0.97, 2.64],
        [0.49, 0.37, 3.42],
        [1.26, 0.06, 4.33],
      ]
      timber(b, path, 0.47, rootTone, rng, { steps: 3, veins: 2 })
    })
  )
}

// This mechanism jacks the plated floor up, catches neighbouring cables
// with hooked shoes and tensions the axle until its upper collar snaps.
export function clampPost(q, c) {
  q.tall = 4.51
  q.pivot = 2.56
  q.settle = 0.28
  const rng = random(46894)
  q.axle = q.piece(
    zero,
    (b) => {
      b.lathe(
        zero,
        [
          [1.66, -1.58],
          [1.62, 0.13],
          [1.51, 0.27],
          [1.17, 0.42],
          [1.09, 0.79],
          [0.72, 1.24],
          [0.56, 3.04],
          [0.73, 3.14],
          [0.77, 3.34],
          [0.34, 3.75],
          [0, 3.77],
        ],
        [old, brass, patina, bone, old, brass, patina, brass, old, c],
        [STONE, BRASS, BRASS, STONE, BRASS, BRASS, BRASS, BRASS, STONE, FIRE],
        12
      )
      for (let i = 0; i < 7; i++) {
        b.ring([0, 1.26 + i * 0.26, 0], 0.74, 0.18, 0.23, i % 3 === 2 ? brass : briar, BRASS, 16)
      }
      b.ring([0, 2.89, 0], 0.84, 0.21, 0.16, c, FIRE, 24)
      b.ring([0, 2.71, 0], 0.86, 0.26, 0.12, black, BRASS, 24)
      radial(b, 6, (i) => {
        b.block([0, 0.44, 1.08], [0.52, 0.57, 0.63], i % 3 === 0 ? bone : patina, STONE, 0.08, 0.7)
        b.block([0, 0.44, 1.41], [0.26, 0.12, 0.07], c, GLOW, 0.01)
        timber(
          b,
          [
            [0.19, -0.71, 2.12],
            [-0.16, 0.24, 1.48],
            [-0.072, 0.51, 1.16],
            [0.11, 1.16, 0.69],
          ],
          0.236,
          rootTone,
          rng,
          { steps: 3, taper: 0.53 }
        )
      })
    },
    (p, a) => {
      const rise = a.pattern === 'tension' ? smooth(-1, 9, a.elapsed) : 1
      p.position.y = -(1 - rise) * 4.97 + 0.031 * sin(a.t * 13) * a.wind
      p.rotation.y = a.progress * TAU * 0.74
    }
  )
  for (let i = 0; i < 4; i++) {
    const yaw = (i * PI) / 2
    q.piece(
      zero,
      (b) => {
        piston(b, [0, 0.12, 1.24], [0, 1.84, 1.14], 0.19, brass)
        b.beam([0, 0.64, 1.26], [0, 2.98, 1.11], 0.42, 0.29, bone, STONE, 0.71)
        b.beam([0, 2.83, 1.12], [0, 3.57, 0.71], 0.34, 0.24, brass, BRASS, 0.94)
        b.block([0, 2.09, 1.34], [0.147, 1.29, 0.13], c, FIRE)
        const stem = [
          [0.08, -0.36, 1.84],
          [-0.23, 0.42, 1.73],
          [0.12, 1.46, 1.38],
          [-0.14, 2.24, 1.36],
          [0.22, 3.27, 0.93],
          [0.1, 4.31, 0.56],
        ]
        tendril(b, stem, 0.21, briar, rng, { steps: 2, taper: 0.24 })
        if (i % 2 === 1) spray(b, 0.19, 1.93, 1.47, 0.49, 0.39, growth, rng, 5)
      },
      (p, a) => {
        const close = a.pattern === 'tension' ? smooth(0.11, 0.36, a.progress) : 0
        p.position.y = q.axle.position.y
        p.rotation.set(
          0.44 * (1 - close) - 0.081 * close + 0.051 * sin(i + a.t * 3.6) * a.wind,
          yaw,
          0,
          'YXZ'
        )
      }
    )
  }
}

// Half of a buried cable drive comes up as the load rolls away. The
// cheeks telescope first. The drum winds several turns before the loose
// line snaps taut, then pays out as the line cools.
export function returnSpool(q, c) {
  q.tall = 5.03
  q.pivot = 2.81
  q.settle = 0.46
  const rng = random(713955)
  q.rack = q.piece(
    zero,
    (b) => {
      b.lathe(
        zero,
        [
          [1.95, -0.71],
          [1.94, 0.24],
          [1.72, 0.52],
          [1.46, 0.59],
          [1.34, 1.04],
          [0, 1.21],
        ],
        [old, patina, bone, brass, old],
        [STONE, BRASS, STONE, BRASS, BRASS],
        14
      )
      radial(b, 9, (i) => {
        const p = [
          [0, 0.86, 1.06],
          [-0.08, 0.48, 1.61],
          [0.26, 0.19, 2.03],
          [0.19, -0.31, 2.51],
        ]
        timber(b, p, 0.214, i % 2 === 0 ? briar : rootTone, rng, { steps: 2, taper: 0.5 })
        if (i % 2) spray(b, 0.13, 0.34, 1.94, 0.49, 0.36, growth, rng, 5)
      })
      for (const s of sides) {
        b.beam([s * 0.93, 0.63, 0.66], [s * 1.14, 2.88, 0], 0.61, 0.49, patina, BRASS, 0.61)
        piston(b, [s * 1.18, 0.73, -0.68], [s * 1.17, 2.78, 0], 0.23, brass)
        b.beam([s * 1.14, 2.71, 0], [s * 1.37, 4.61, -0.79], 0.51, 0.29, bone, STONE, 0.86)
        b.beam([s * 1.37, 4.61, -0.79], [s * 1.07, 4.97, -1.39], 0.32, 0.04, brass, BRASS)
        b.ring([s * 1.23, 2.84, 0], 0.67, 0.18, 0.31, brass, BRASS, 12, 'x')
        b.disk([s * 1.42, 2.84, 0], 0.35, 0.11, c, GLOW, 16, 'x')
        const vine = [
          [s * 1.14, 0.23, 0.95],
          [s * 1.41, 1.64, 0.59],
          [s * 1.23, 2.31, 0.41],
          [s * 1.51, 3.29, 0.11],
          [s * 1.42, 4.32, -0.71],
          [s * 1.22, 4.78, -1.09],
        ]
        tendril(b, vine, 0.148, briar, rng, { taper: 0.29, steps: 2 })
        spray(b, s * 1.34, 4.26, -0.69, 0.66, 0.44, growth, rng, 7)
      }
      b.ring([0, 0.45, 0], 1.79, 0.18, 0.09, c, FIRE, 24)
    },
    (p, a) => {
      p.position.y = -5.97 * (1 - smooth(0.11, 1, a.lifting))
    }
  )
  q.drum = q.piece(
    [0, 2.84, 0],
    (b) => {
      b.disk(zero, 0.72, 2.29, patina, BRASS, 18, 'x')
      for (let i = 0; i < 7; i++)
        b.ring([-0.63 + 0.21 * i, 0, 0], 0.84, 0.17, 0.19, i % 2 ? brass : old, BRASS, 20, 'x')
      for (const s of sides) {
        b.ring([s * 0.83, 0, 0], 1.29, 0.61, 0.23, bone, STONE, 16, 'x')
        b.ring([s * 0.62, 0, 0], 1.11, 0.31, 0.09, c, FIRE, 24, 'x')
        b.ring([s * 0.86, 0, 0], 1.34, 0.18, 0.25, brass, BRASS, 16, 'x')
        for (let i = 0; i < 7; i++) {
          const arc = (i * TAU) / 7
          b.ring(
            [s * 0.84, 0, 0],
            1.42,
            0.18,
            0.31,
            i % 2 === 0 ? patina : old,
            BRASS,
            3,
            'x',
            arc,
            arc + 0.51
          )
        }
      }
      for (let i = 0; i < 5; i++)
        b.ring(zero, 0.89, 0.14, 1.04, c, FIRE, 2, 'x', (i * TAU) / 5, (i * TAU) / 5 + 0.136)
    },
    (p, a) => {
      const draw = a.operations?.find((h) => h.pattern === 'tripline')
      const lead = draw ? draw.impact - a.frame : 40
      const recoil = smooth(5, 0, Math.abs(lead))
      p.position.y = q.rack.position.y + 2.84 - 0.14 * recoil
      p.rotation.x = -0.94 * a.t - TAU * 2 * smooth(32, 1, lead) + 1.14 * recoil
    }
  )
}
