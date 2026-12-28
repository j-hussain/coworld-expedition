import { fold, prism } from './fittings.js'
import {
  group,
  zero,
  around,
  cos,
  sin,
  PI,
  TAU,
  smooth,
  mix,
  tint,
  GLOW,
  BRASS,
  STONE,
  BLADE,
  FIRE,
} from '../form.js'
import { iron, bronze } from './metals.js'
import { gear } from '../monuments.js'
import {
  slate,
  steel,
  char,
  casing,
  pale,
  gilt,
  radial,
  lantern,
  piston,
  band,
  louver,
  pin,
  lens,
  barrel,
  track,
  axle,
  hingeAngle,
} from './rig.js'
import { shell, glaze, alloy } from '../constructs/workshop.js'
import { weight } from './parts.js'
const sides = [-1, 1]
const lithic = 0x505574,
  ink = 0x121321

// The instrument casings are insulated with paired pale ceramic half-shells.
// Broad blue registration stripes break up the axis of a long lens.
export function telescope(b, r, l, lit, detail = false) {
  const n = detail ? 24 : 16
  const band = (profile, col, mat) =>
    b.lathe(
      zero,
      profile.map(([x, y]) => [r * x, l * y]),
      col,
      mat,
      n,
      'z'
    )
  band(
    [
      [0, -0.4],
      [0.61, -0.4],
      [0.83, -0.33],
      [0.79, -0.13],
      [0.91, -0.058],
      [0.85, 0.31],
      [1, 0.47],
      [0.98, 0.59],
      [0.91, 0.61],
      [0, 0.61],
    ],
    [iron, gilt, lapis, bronze, iron, lapis, gilt, bronze, ink],
    [BRASS, alloy, glaze, alloy, BRASS, glaze, alloy, BRASS, BRASS]
  )
  for (let j = 0; j < 6; j++)
    b.at(
      zero,
      0,
      () => {
        b.lathe(
          zero,
          [
            [r * 0.85, -l * 0.07],
            [r * 0.99, -l * 0.034],
            [r * 0.91, l * 0.272],
            [r * 0.87, l * 0.29],
            [r * 0.75, l * 0.29],
          ],
          [bronze, porcelain, wire, iron],
          [alloy, glaze, alloy, BRASS],
          4,
          'z',
          -0.452,
          0.452
        )
        b.lathe(
          zero,
          [
            [r * 0.966, l * 0.061],
            [r * 0.949, l * 0.131],
          ],
          j % 2 ? lapis : patina,
          glaze,
          4,
          'z',
          -0.451,
          0.451
        )
        b.block([0, 0.95 * r, l * 0.109], [0.058 * r, 0.081 * r, 0.21 * l], gilt, alloy)
        b.block([0, 0.913 * r, 0.261 * l], [0.047 * r, 0.068 * r, 0.081 * l], lit, GLOW)
        if (detail)
          b.plate(
            [
              [-r * 0.28, r * 0.82],
              [-r * 0.13, r * 1.18],
              [0.17 * r, 1.18 * r],
              [0.29 * r, 0.83 * r],
            ],
            l * 0.397,
            0.156 * l,
            porcelain,
            glaze,
            0.18
          )
      },
      1,
      0,
      (j * PI) / 3
    )
  for (let v of [-0.29, -0.18, 0.31, 0.47, 0.548])
    b.disk(
      [0, 0, v * l],
      r * (v < 0 ? 0.914 : v < 0.4 ? 0.97 : 1.06),
      l * 0.036,
      v === 0.548 ? iron : bronze,
      alloy,
      n,
      'z',
      0
    )
  for (let side of sides) {
    piston(
      b,
      [side * r * 0.84, -r * 0.1, -l * 0.31],
      [side * r * 1.01, r * 0.07, 0.49 * l],
      r * 0.12,
      bronze,
      detail
    )
    b.pipe(
      [
        [side * 0.51 * r, 0.61 * r, -l * 0.24],
        [side * 0.64 * r, 1.06 * r, -l * 0.16],
        [side * 0.68 * r, 1.06 * r, 0.14 * l],
        [side * 0.63 * r, 0.21 * r, 0.45 * l],
      ],
      r * 0.064,
      lapis,
      BRASS,
      7
    )
  }
  // A long shade and a dark reflective pupil set well behind the rim.
  band(
    [
      [0.4, 0.58],
      [0.6, 0.61],
      [0.91, 0.69],
      [1.09, 0.68],
      [1.146, 0.64],
      [1.09, 0.49],
    ],
    [char, ink, bronze, wire, lapis],
    [BRASS, BRASS, alloy, alloy, glaze]
  )
  b.lathe(
    [0, 0, l * 0.612],
    [
      [0, r * 0.094],
      [0.33 * r, r * 0.081],
      [0.47 * r, 0.016 * r],
      [0.72 * r, 0],
    ],
    [ink, ink, ink],
    [obsidian, obsidian, obsidian],
    n,
    'z'
  )
  // Splayed baffles protect the inset scintillator. The masks sit on
  // the rim, leaving the centre of the firing axis unobstructed.
  prism(b, [0, 0, l * 0.686], r * 0.91, lit, lapis, porcelain)
  for (let s of sides)
    b.at(
      [0, 0, l * 0.571],
      0,
      () => {
        fold(
          b,
          [
            [0.94, -0.34, 0.29, -0.28],
            [1.05, -0.4, 0.32, 0.14],
            [1.39, -0.23, 0.17, 0.2],
            [1.62, -0.19, -0.11, 0.39],
          ],
          lapis,
          porcelain
        )
      },
      r,
      0,
      s * PI * 0.5
    )
  if (detail) indexRing(b, r * 1.065, l * 0.694, 40, porcelain)
  b.at([0, 0, -0.412 * l], PI, () => lens(b, zero, 0.51 * r, gilt, lit))
}

export function receiver(b, r, lit, n = 20) {
  // Double-curved dish built from individually ribbed quadrants. On large
  // receivers the gaps reveal a second dish of tarnished conductive metal.
  const ranges = n >= 24 ? 12 : 8
  b.at(
    zero,
    0,
    () => {
      b.lathe(
        zero,
        [
          [0.23, -0.23],
          [0.66, -0.07],
          [0.91, 0.11],
          [0.94, 0.157],
          [0.53, 0.044],
          [0, -0.09],
        ],
        [lapis, slate, iron, gilt, iron],
        [glaze, BRASS, BRASS, alloy, BRASS],
        n,
        'z'
      )
      for (let j = 0; j < ranges; j++)
        b.at(
          zero,
          0,
          () => {
            const w = PI / ranges
            b.lathe(
              zero,
              [
                [0.94, 0.161],
                [1.065, 0.282],
                [1.051, 0.347],
                [0.86, 0.236],
                [0.43, 0.066],
                [0.19, 0.016],
              ],
              [porcelain, wire, porcelain, j % 4 ? 0x6798b3 : 0xfbe9c5, bronze],
              [glaze, alloy, glaze, glaze, alloy],
              3,
              'z',
              -0.955 * w,
              0.955 * w
            )
            b.beam([0, 0.14, -0.24], [0, 1.03, 0.26], 0.087, 0.072, lapis, glaze, 0.36)
            if (j % (ranges / 4) === 0) {
              b.beam([0, 0.91, 0.32], [0, 0.083, 0.81], 0.032, 0.052, gilt, alloy)
              fold(
                b,
                [
                  [0.89, -0.13, 0.11, 0.19],
                  [1.06, -0.131, 0.14, 0.29],
                  [1.27, -0.02, 0.06, 0.37],
                  [1.39, 0.054, 0.07, 0.53],
                ],
                lapis,
                porcelain
              )
              b.block([0, 0.994, 0.31], [0.14, 0.19, 0.18], bronze, alloy, 0.021)
              pin(b, [0, 0.97, 0.419], 0.038, lit)
            }
          },
          1,
          0,
          (j * TAU) / ranges
        )
      b.ring([0, 0, 0.21], 0.764, 0.037, 0.054, lapis, glaze, n, 'z')
      b.ring([0, 0, 0.18], 0.687, 0.012, 0.047, gilt, alloy, n, 'z')
      lens(b, [0, 0, 0.053], 0.37, bronze, lit)
      b.lathe(
        zero,
        [
          [0.073, 0.59],
          [0.136, 0.66],
          [0.097, 0.84],
          [0.054, 0.894],
          [0, 0.915],
        ],
        [gilt, lapis, wire, lit],
        [alloy, glaze, alloy, GLOW],
        12,
        'z'
      )
      b.at([0, 0, -0.27], PI, () => lens(b, zero, 0.33, bronze, lit))
    },
    r
  )
}

// A folded pier that tracks azimuth on low, exposed brass teeth.
export function emitter(q, c) {
  q.tall = 4.73
  q.pivot = 2.99
  q.settle = 0.23
  q.piece(zero, (b) => {
    b.lathe(
      zero,
      [
        [1.71, 0],
        [1.66, 0.24],
        [1.11, 0.54],
        [0.89, 1.41],
        [1.27, 1.65],
        [0, 1.65],
      ],
      [iron, bronze, lapis, iron, gilt],
      [BRASS, alloy, glaze, BRASS, alloy],
      12
    )
    radial(
      b,
      4,
      () => {
        b.block([0, 0.17, 1.73], [0.89, 0.39, 0.74], iron, BRASS, 0.061, 0.81)
        b.beam([0, 0.29, 1.73], [0, 1.67, 0.96], 0.67, 0.64, porcelain, glaze, 0.71)
        b.beam([0, 0.24, 1.993], [0, 1.57, 1.23], 0.32, 0.17, patina, glaze, 0.71)
        b.beam([0, 0.39, 1.99], [0, 1.06, 1.67], 0.091, 0.12, wire, alloy)
      },
      PI / 4
    )
    gear(b, [0, 1.43, 0], 1.16, 0.32, bronze, 'y', 22)
    band(b, [0, 1.77, 0], 1.11, 0.34, iron, c)
    for (let s of sides) {
      b.plate(
        [
          [s * 0.41, 1.66],
          [s * 1.28, 1.74],
          [s * 1.61, 3.32],
          [s * 1.16, 3.31],
        ],
        0,
        0.89,
        lapis,
        glaze,
        0.11
      )
      b.at([s * 1.26, 3.31, 0], 0, () => axle(b, 0.53, c, bronze, 12, 'x'))
      piston(b, [s, 1.68, -0.64], [s * 1.31, 2.97, -0.21], 0.14, bronze)
    }
  })
  const tube = q.piece(
    [0, 3.29, 0],
    (b) => telescope(b, 1.04, 3.19, c),
    (p, a) => {
      const sweep = a.pattern === 'salvo'
      p.rotation.x = sweep ? -0.37 * a.wind + 0.29 * a.fire : 0.159 * a.wind + 0.26 * a.fire
      p.rotation.x += sin(a.t * 1.8) * 0.1 * (1 - a.power)
      p.rotation.y = 0.34 * sin(a.t * 0.57) * (1 - a.power)
      p.position.z = -a.fire * 0.64 - 0.12
    }
  )
  opticalGate(q, [0, 0, 2.117], tube, 0.58, c)
}

export function spindle(q, c) {
  q.tall = 3.13
  q.pivot = 1.53
  q.float = 0.4
  const axis = q.piece(
    [0, 1.38, 0],
    (b) => {
      b.lathe(
        zero,
        [
          [0, -1.36],
          [0.211, -0.86],
          [0.47, -0.44],
          [0.49, 0.13],
          [0.39, 0.49],
          [0.276, 0.71],
          [0.126, 1.15],
          [0, 1.36],
        ],
        [gilt, porcelain, lapis, patina, porcelain, lapis, wire],
        [alloy, glaze, glaze, glaze, glaze, glaze, alloy],
        9
      )
      band(b, zero, 0.64, 0.271, bronze, c, 'y', 9)
      lens(b, [0, 0.21, 0.466], 0.361, gilt, c)
      for (let y of [-0.73, 0.71, 1.03])
        b.disk([0, y, 0], y < 0 ? 0.32 : y < 1 ? 0.33 : 0.21, 0.077, wire, alloy, 9, 'y', 0)
      radial(b, 3, () => b.beam([0, -0.74, 0.28], [0, -0.36, 0.55], 0.054, 0.092, patina, glaze, 0.43))
    },
    (p, a) => {
      p.rotation.x = 0.21 * a.wind - 0.27 * a.fire + 0.32 * a.move + (a.rush ? 0.61 * a.wind : 0)
      p.position.y = 1.38 + 0.36 * a.wind
    }
  )
  q.piece(
    zero,
    (b) => {
      radial(b, 3, () => {
        b.beam([0, 0, 0.34], [0, 0.07, 1.18], 0.16, 0.13, bronze, alloy)
        shell(
          b,
          [
            [[-0.091, -1.04, 1.21], [-0.062, -0.89, 1.23], 0.1],
            [
              [-0.31, -0.46, 1.09],
              [0.122, -0.57, 1.24],
            ],
            [
              [-0.39, 0.23, 0.91],
              [0.29, 0.13, 1.23],
            ],
            [
              [-0.071, 0.73, 1.11],
              [0.26, 0.68, 1.29],
            ],
            [[-0.236, 0.92, 1.17], [0.32, 1.41, 1.62], 0.12],
          ],
          [
            [0, 0, pale, BLADE],
            [0.17, 0.063, porcelain],
            [0.57, 0.11, lapis],
            [0.69, 0.101, c, GLOW],
            [0.77, 0.081, wire, alloy],
            [1, 0, iron, BRASS],
            [0.83, -0.101, lapis],
            [0.16, -0.069, bronze, alloy],
          ]
        )
        b.block([0, 0, 1.17], [0.53, 0.17, 0.34], bronze, alloy, 0.033)
        pin(b, [0, 0, 1.34], 0.107, gilt)
      })
      b.ring(zero, 0.946, 0.089, 0.09, gilt, alloy, 24)
      b.ring(zero, 0.91, 0.038, 0.12, c, GLOW, 24)
    },
    (p, a) => {
      p.rotation.y = a.t * 2.34 + a.wind * 2.61
      p.rotation.z = 0.23 * cos(a.t)
      p.scale.set(1 + a.fire * 0.62, 1 - a.fire * 0.28, 1 + a.fire * 0.62)
    },
    axis
  )
}
export function finder(q, c) {
  q.tall = 5.13
  q.pivot = 2.67
  q.piece(zero, (b) => {
    for (let s of sides) {
      track(q, b, [1.27 * s, 0.611, 0], 0.61, 3.5, 1.1, bronze, true)
      b.block([s * 1.23, 1.45, 0.071], [1.24, 0.287, 3.24], porcelain, glaze, 0.084, 0.87)
      b.block([s * 1.23, 1.55, 0.094], [0.291, 0.121, 3.14], lapis, glaze)
      piston(b, [s * 0.74, 1.35, 0], [s * 1.42, 2.97, 0], 0.216)
      b.at([s * 1.27, 1.31, 1.69], 0, () => lens(b, zero, 0.19, gilt, c))
    }
    b.block([0, 1.09, 0], [3.21, 0.78, 2.49], lapis, glaze, 0.139, 0.86)
    band(b, [0, 1.66, 0], 1.21, 0.53, bronze, c)
  })
  const crane = q.piece(
    [0, 3.07, 0],
    (b) => {
      receiver(b, 1.68, c)
      for (let s of sides) {
        b.at([s * 1.62, -0.42, -0.17], 0, () => barrel(b, 0.27, 1.77, patina, c))
        b.at([s * 1.61, -0.21, -0.23], 0, () => axle(b, 0.37, c, bronze, 12, 'x'))
      }
      b.beam([0, -0.79, -0.34], [0, 0.87, -0.63], 0.54, 0.47, lapis, glaze, 0.57)
      b.at([0, 0.84, -0.72], PI, () => receiver(b, 0.57, c, 12), 1, -0.46)
    },
    (p, a) => {
      p.rotation.x =
        -0.29 +
        0.23 * sin(a.t) * (1 - a.power) +
        (a.pattern === 'mortar' ? -0.84 : a.pattern === 'beam' ? 0.41 : -1.25) * a.power -
        0.24 * a.fire
      p.rotation.y = 0.69 * sin(a.t * 0.51) * (1 - a.power)
      p.position.y = 3.07 - 0.36 * a.fire
    }
  )
  opticalGate(q, [0, 0, 1.53], crane, 0.31, c)
}
export function satellitePlatform(q, c, field) {
  q.tall = field ? 14.73 : 8.73
  q.pivot = q.tall * 0.57
  q.float = field ? 0.71 : 0
  q.body.scale.setScalar(field ? 1.54 : 1)
  q.piece(zero, (b) => {
    if (field) {
      b.lathe(
        zero,
        [
          [0.49, 0.12],
          [1.82, 0.95],
          [2.36, 1.72],
          [2.09, 2.16],
          [1.62, 2.74],
        ],
        [iron, gilt, lapis, porcelain],
        [BRASS, alloy, glaze, glaze],
        12
      )
      b.ring([0, 1.25, 0], 2.24, 0.13, 0.19, c, GLOW, 24)
      radial(b, 6, () => {
        b.beam([0, 1.69, 2.08], [0, 0.21, 2.89], 0.68, 0.41, bronze, alloy, 0.23)
        b.beam([0, 1.81, 2.23], [0, 0.56, 2.91], 0.41, 0.29, porcelain, glaze, 0.12)
        b.block([0, 1.52, 2.46], [0.52, 0.34, 0.25], lapis, glaze, 0.042)
      })
    } else {
      for (let d of sides) {
        track(q, b, [2.12 * d, 0.79, 0], 0.79, 4.72, 1.72, casing, true)
        b.block([d * 2.25, 1.92, -0.12], [1.64, 0.67, 4.18], lapis, glaze, 0.165, 0.94)
        b.block([d * 2.25, 2.12, -0.63], [1.58, 0.43, 2.17], porcelain, glaze, 0.086, 0.91)
      }
      b.block([0, 1.45, 0], [4.7, 1.63, 3.6], slate, BRASS, 0.41, 0.74)
      b.block([0, 1.39, 1.74], [2.67, 0.99, 0.79], lapis, glaze, 0.17, 0.83)
      louver(b, [0, 1.39, 2.11], 2.26, 0.76, bronze, c, 9)
    }
    band(b, [0, 2.29, 0], 2.3, 0.85, bronze, c)
    gear(b, [0, 2.71, 0], 2.09, 0.31, lapis, 'y', 24)
    for (let d of sides) {
      b.beam([1.47 * d, 2.36, 0], [2.41 * d, 5.52, 0], 0.86, 1.07, porcelain, glaze, 0.77)
      piston(b, [1.44 * d, 2.33, 1.32], [2.46 * d, 5.27, 0.43], 0.37, bronze, true)
      b.at([2.36 * d, 5.51, 0], 0, () => axle(b, 0.84, c, bronze, 14, 'x'))
      b.pipe(
        [
          [1.71 * d, 2.5, -0.45],
          [2.24 * d, 3.36, -1.81],
          [2.71 * d, 4.62, -1.74],
          [2.74 * d, 5.35, 0],
        ],
        0.115,
        bronze,
        alloy
      )
    }
  })
  const head = q.piece(
    [0, 5.49, 0],
    (b) => {
      if (field) {
        receiver(b, 3.23, c, 30)
        b.at([0, 0, -0.71], PI, () => telescope(b, 1.14, 2.91, c))
        b.ring([0, 0, 0.48], 3.58, 0.15, 0.24, bronze, alloy, 32, 'z')
      } else {
        telescope(b, 1.79, 5.56, c, true)
        b.at([0, 0, -1.69], 0, () => course(b, 2.81, 0.46, 9, 0x807275, c))
        for (let s of sides) {
          b.beam([s * 0.91, 0.24, -1.36], [s * 3.03, 1.67, -0.46], 0.56, 0.61, lapis, glaze, 0.61)
          b.at([s * 2.87, 1.54, -0.38], 0, () => receiver(b, 1.33, c, 16), 1, -0.39)
        }
      }
    },
    (p, a) => {
      const up = ['salvo', 'grid', 'barrage', 'crush'].includes(a.pattern)
      p.rotation.x = -0.22 + (up ? -0.71 : 0.41) * a.wind - 0.21 * a.fire + 0.18 * sin(a.t) * (1 - a.power)
      p.rotation.z = field ? 0.24 * a.t + 0.46 * a.wind : 0.24 * sin(a.t * 0.38)
      p.position.z = -a.fire * 0.71
      p.position.y = 5.49 + (field ? 0.93 * a.phase : 0)
    }
  )
  opticalGate(q, [0, 0, field ? 2.98 : 3.71], head, field ? 0.69 : 1.11, c)
  if (field)
    for (let n = 0; n < 3; n++) {
      q.piece(
        [0, 5.61, 0],
        (b) => {
          b.at([0, 0, 3.91], PI * 0.5, () => telescope(b, 0.733, 2.9, c))
          b.beam([0, 0, 2.11], [0, 0, 3.22], 0.09, 0.12, c, GLOW)
          b.ring(zero, 3.79, 0.119, 0.123, bronze, alloy, 16, 'y', 0, 1.67)
          b.ring(zero, 3.79, 0.046, 0.142, c, FIRE, 16, 'y', 0.56, 1.49)
        },
        (p, a) => {
          const v = a.t * 0.73 + (n * TAU) / 3
          p.rotation.order = 'YXZ'
          p.rotation.y = v + a.wind * 0.34
          p.rotation.x = 0.24 * sin(v * 0.71) - a.phase * 0.4
          p.position.y = 5.61 + sin(v * 2.71) * (0.69 + 0.51 * a.phase)
          p.scale.setScalar(1 + a.phase * 0.44 + a.wind * 0.12)
        }
      )
    }
  else
    for (let s of sides)
      q.piece(
        [s * 2.37, 4.41, 0.83],
        (b) => {
          b.beam(zero, [0, -0.41, 1.71], 0.62, 0.77, bronze, alloy)
          b.at([0, -0.41, 1.33], 0, () => barrel(b, 0.53, 1.99, lapis, c, 1))
          b.at([s * 0.34, -0.31, 0.53], 0, () => axle(b, 0.48, c, gilt, 10, 'x'))
        },
        (p, a) => {
          const orbit = a.pattern === 'orbit'
          p.rotation.y = s * (0.29 + 0.17 * sin(a.t) + a.power * (orbit ? 1.04 : -0.26))
          p.rotation.x = a.pattern === 'salvo' ? -0.53 * a.wind : 0.16 * a.power
          p.position.z = 0.83 + a.wind * 0.69 - 0.83 * a.fire
        }
      )
}

// Etched divisions sit on the rim of every optical assembly. Give the eye
// one wide stripe per sector so the direction of rotation remains legible.
const porcelain = 0xe4f3fe,
  lapis = 0x1c4281,
  patina = 0x429caa,
  wire = 0xffcf87,
  basalt = 0x22273e
const obsidian = 27
function indexRing(b, r, z, n, c, weight = 1) {
  for (let i = 0; i < n; i++)
    b.at(
      zero,
      0,
      () => {
        const d = i % 5 === 0 ? 0.147 : i % 2 === 0 ? 0.09 : 0.048
        b.block(
          [0, r * (1 - d * 0.51), z],
          [r * weight * (i % 5 === 0 ? 0.024 : 0.011), r * d, r * 0.015],
          c,
          alloy
        )
      },
      1,
      0,
      (i * TAU) / n
    )
}
function opticalGate(q, p, parent, r, color) {
  q.outlet(parent, p)
  return q.piece(
    p,
    (b) => {
      b.lathe(
        zero,
        [
          [0, 0.18 * r],
          [0.32 * r, 0.141 * r],
          [0.59 * r, 0.091 * r],
          [r, 0],
          [r, -0.044 * r],
          [0, -0.044 * r],
        ],
        [0xfff3cb, color, color, wire, color],
        [GLOW, GLOW, FIRE, alloy, FIRE],
        24,
        'z'
      )
      b.ring(zero, r * 1.22, r * 0.032, r * 0.043, color, GLOW, 36, 'z')
    },
    (g, a) => {
      const fill = a.power + 0.26 * a.breakOpen
      g.visible = fill > 0.015
      g.scale.setScalar(Math.max(0.01, fill))
    },
    parent,
    false
  )
}

// A fragmented limestone circle on an intact bronze track. The bearing
// blocks bridge neighbouring voussoirs. Divisions are visible on both faces.
function course(b, r, w, n, c, lit) {
  const step = TAU / n
  b.ring(zero, r - w * 0.49, w * 0.53, w * 0.89, iron, BRASS, n * 4, 'z')
  for (let s of sides)
    b.ring([0, 0, s * 0.635 * w], r - 0.34 * w, w * 0.092, w * 0.13, gilt, alloy, n * 4, 'z')
  for (let j = 0; j < n; j++)
    b.at(
      zero,
      0,
      () => {
        const shade = tint(c, 0.89 + (0.17 * ((j * 13) % 7)) / 6)
        let a = step * 0.037,
          end = step * (j % 7 === 3 ? 0.641 : 0.944)
        b.lathe(
          zero,
          [
            [r - w, -w * 0.62],
            [r - w * 0.18, -w * 0.62],
            [r, -w * 0.43],
            [r, w * 0.46],
            [r - w * 0.17, w * 0.62],
            [r - w, w * 0.62],
            [r - w, -w * 0.62],
          ],
          [shade, tint(shade, 1.09), shade, tint(shade, 1.13), shade, tint(shade, 0.7)],
          STONE,
          5,
          'z',
          a,
          end
        )
        if (j % 4 === 0)
          b.ring(zero, r - w * 0.77, 0.054 * w, 1.29 * w, lit, GLOW, 5, 'z', a + 0.041, end - 0.041)
        const large = j % 3 === 0
        b.block(
          [0, r - w * 0.41, 0],
          [w * (large ? 0.97 : 0.43), w * 1.26, w * 1.49],
          large ? 0x87603d : bronze,
          alloy,
          w * 0.079
        )
        if (large)
          for (let d of sides) {
            b.block([0, r - w * 0.39, d * w * 0.73], [w * 0.65, w * 0.99, w * 0.16], gilt, alloy, w * 0.08)
            pin(b, [0, r - w * 0.35, d * w * 0.86], w * 0.209, iron)
            pin(b, [0, r - w * 0.35, d * w * 0.919], w * 0.108, wire)
          }
        if (j % 7 === 3) {
          b.block([0, r - w * 0.41, 0], [w * 0.15, w * 1.34, w * 1.61], wire, alloy)
        }
      },
      1,
      0,
      -j * step
    )
}

function bracket(b, c) {
  // Inner slide, external rams, side cheek and lubrication channels.
  b.block([0, 0.49, 0], [4.46, 1.12, 6.43], basalt, STONE, 0.24, 0.93)
  b.block([0, 1.18, 0], [4.08, 0.37, 6.21], bronze, alloy, 0.091)
  b.block([0, 1.99, -0.06], [3.91, 1.58, 5.96], 0x82757c, STONE, 0.29, 0.74)
  b.block([0, 1.92, 2.74], [1.86, 1.33, 0.79], iron, BRASS, 0.14, 0.67)
  louver(b, [0, 1.65, 3.18], 1.41, 0.73, bronze, c, 5)
  for (let s of sides) {
    b.beam([s * 1.39, 0.78, 2.97], [s * 0.92, 3.17, 1.91], 0.63, 0.72, basalt, STONE, 0.81)
    b.beam([s * 1.39, 0.89, 3.29], [s * 0.92, 3.11, 2.26], 0.24, 0.19, gilt, alloy, 0.69)
    b.beam([s * 1.39, 0.78, -2.84], [s * 0.84, 3.17, -1.97], 0.69, 0.81, basalt, STONE, 0.81)
  }
  b.beam([0, 1.53, -0.31], [2.31, 9.26, -0.14], 2.47, 3.11, basalt, STONE, 0.77)
  b.beam([-0.34, 1.79, 1.31], [1.96, 8.98, 1.06], 1.69, 0.61, 0x927e7d, STONE, 0.73)
  b.beam([-0.43, 2.11, 1.64], [1.83, 9.06, 1.31], 0.34, 0.23, gilt, alloy, 0.87)
  b.beam([-0.41, 2.21, 1.77], [1.86, 9.06, 1.44], 0.11, 0.041, c, FIRE, 0.7)
  piston(b, [0.31, 2.26, -2.14], [2.73, 9.61, -0.81], 0.56, bronze, true)
  piston(b, [1.37, 2.14, 1.53], [3.21, 9.34, 0.96], 0.36, bronze, true)
  b.at([2.41, 9.91, 0], 0, () => {
    b.disk(zero, 1.94, 2.89, iron, BRASS, 18, 'z')
    b.disk(zero, 1.67, 3.16, bronze, alloy, 20, 'z')
    for (let s of sides)
      b.at([0, 0, s * 1.61], s === 1 ? 0 : PI, () => {
        b.ring(zero, 1.39, 0.23, 0.38, wire, alloy, 20, 'z')
        lens(b, [0, 0, 0.16], 1.12, bronze, c, 1)
      })
    b.beam([0.31, -0.09, 0], [-3.81, -0.09, 0], 0.94, 1.24, gilt, alloy)
  })
}
export function telescopeBoss(q, c) {
  q.tall = 21.6
  q.pivot = 10.57
  q.settle = 0.12
  q.meridians = []
  // Rigid anchors fold out sideways as the independent rings rise clear.
  for (let s of sides)
    q.piece(
      [s * 5.93, 0, 0],
      (b) => {
        b.at(zero, 0, () => bracket(b, c), [s, 1, 1])
      },
      (p, a) => {
        p.rotation.z = -s * (0.017 * a.wind + 0.11 * a.phase)
        p.position.y = 0.29 * a.phase
        p.position.x = s * (5.93 + 0.52 * a.phase)
      }
    )
  const center = q.piece(
    [0, 10.3, 0],
    (b) => {
      b.lathe(
        zero,
        [
          [0, -1.33],
          [3.47, -1.14],
          [4.47, -0.73],
          [4.99, -0.36],
          [4.99, 0.36],
          [4.47, 0.73],
          [3.47, 1.14],
          [0, 1.33],
        ],
        [ink, ink, bronze, iron, bronze, ink, ink],
        [obsidian, obsidian, alloy, BRASS, alloy, obsidian, obsidian],
        64,
        'z'
      )
      for (let s of sides) {
        b.ring([0, 0, s * 0.76], 4.57, 0.122, 0.133, 0xffb14f, GLOW, 96, 'z')
        b.ring([0, 0, s * 0.69], 4.91, 0.24, 0.264, 0x6c4930, alloy, 80, 'z')
        indexRing(b, 4.912, 0.83 * s, 60, wire, 0.52)
      }
      // Off-axis pick-up prisms around the planar glass, kept clear
      // of the animated aperture at full extension.
      for (let i = 0; i < 6; i++)
        b.at(
          zero,
          0,
          () => {
            fold(
              b,
              [
                [3, -0.04, 0.23, 1.24],
                [3.86, -0.63, 0.31, 1.04],
                [4.83, -0.44, 0.56, 0.82],
                [5.51, -0.16, 0.33, 0.53],
              ],
              lapis,
              porcelain
            )
            b.beam([-0.02, 3.44, 1.24], [0.06, 4.51, 1.06], 0.078, 0.089, c, GLOW)
          },
          1,
          0,
          (i * PI) / 3
        )
      course(b, 5.67, 0.56, 14, patina, c)
    },
    (p, a) => {
      p.position.y = 10.94 + 0.83 * a.phase - 0.51 * a.stun + 0.14 * sin(a.t) - 0.19 * a.fire
      p.rotation.x = 0.079 + 0.29 * a.wind - 0.06 * a.fire
      p.rotation.y = sin(a.t * 0.39) * 0.41 * (1 - a.power)
      p.rotation.z = -0.19 + 0.11 * sin(a.t * 0.291)
    }
  )
  opticalGate(q, [0, 0, 1.37], center, 2.86, c)
  for (let i = 0; i < 3; i++)
    q.piece(
      zero,
      (b) => {
        const r = [7.26, 8.82, 10.51][i]
        course(b, r, [0.89, 1.03, 1.12][i], [12, 17, 16][i], [0xe3e9f4, 0x72a0bc, 0x335284][i], c)
        if (i === 1)
          for (let s of sides) {
            b.beam([s * 5.56, 0, 0], [s * 8.63, 0, 0], 0.54, 0.91, bronze, alloy)
            b.block([s * 6.39, 0, 0], [0.79, 0.79, 1.11], gilt, alloy, 0.12)
          }
      },
      (p, a) => {
        const field = ['grid', 'crossfire', 'satellite', 'split'].includes(a.pattern)
        const close = a.wind * (field ? 0.12 : 0.74)
        p.rotation.order = 'ZXY'
        p.rotation.x =
          [0.33, 1.24, -0.62][i] +
          0.25 * sin(0.47 * a.t + 2.3 * i) -
          close +
          [0.21, -0.41, -0.58][i] * a.phase
        p.rotation.y =
          [-0.41, 0.36, 1.09][i] + 0.31 * sin(0.32 * a.t + i) + a.phase * i * 0.37 + a.fire * 0.23
        p.rotation.z =
          a.t * (0.111 + 0.043 * i) * (i === 1 ? -1 : 1) + a.phase * i + a.wind * (i === 2 ? -0.44 : 0.51)
        p.scale.setScalar(1 + a.phase * (0.046 + i * 0.013) + a.wind * 0.022)
      },
      center
    )
  for (let s of sides) {
    const arm = q.piece(
      [0, 10.8, 0],
      (b) => {
        b.beam([s * 6.31, 0.22, 0], [s * 8.59, 5.73, 0], 0.49, 0.76, bronze, alloy)
        b.beam([s * 6.57, 0.06, 0], [s * 10.31, 5.63, 0], 0.22, 0.31, gilt, alloy)
        b.at([s * 8.81, -0.86, 0], 0, () => {
          const span = PI * 0.593
          for (let r of [6.97, 7.61])
            b.ring(zero, r, 0.23, 0.71, bronze, alloy, 23, 'z', -0.18 * s, span * s)
          for (let j = 0; j < 8; j++) {
            b.at(
              zero,
              0,
              () => {
                if (j > 0 && j < 7)
                  b.at(
                    [0, 7.26, 0.47],
                    0,
                    () => {
                      fold(
                        b,
                        [
                          [-0.4, -0.39, 0.41, 0.03],
                          [0.21, -0.74, 0.44, 0.11],
                          [0.58, -0.51, 0.23, 0.21],
                          [1.46, -0.21, -0.12, 0.05],
                        ],
                        lapis,
                        porcelain
                      )
                    },
                    [s, j < 4 ? 1.17 : 0.69, 1]
                  )
                b.block([0, 7.26, 0], [0.49, 1.19, 1.11], 0xa2bcd4, STONE, 0.094)
                b.block([0, 7.26, 0.57], [0.29, 0.68, 0.16], wire, alloy)
              },
              1,
              0,
              s * (0.13 - (j * (span + 0.11)) / 7)
            )
          }
        })
        b.block([s * 16.02, -1.29, 0], [1.16, 1.59, 1.21], lithic, STONE, 0.17)
        b.at([s * 16.02, -1.27, 0], 0, () => axle(b, 0.71, c, gilt, 12))
      },
      (p, a) => {
        // Suspend the weights before bringing them round. Using an absolute
        // clock times the blend would introduce hundreds of unwanted turns.
        p.rotation.order = 'YXZ'
        p.rotation.y = hingeAngle(a, a.t * 0.62, 0.62, a.phase) + s * (a.wind * 0.29 - 0.12)
        p.rotation.z = s * (0.101 * sin(a.t * 0.81) + a.wind * 0.29 - a.fire * 0.064 + 0.16 * a.phase)
      }
    )
    const prism = q.piece(
      [s * 16.02, -1.32, 0],
      (b) => {
        piston(b, zero, [0, -2.91, 0], 0.221, bronze, true)
        b.at([0, -4.14, 0], 0, () => weight(b, 1.41, 2.96, 0x837172, c, s > 0))
        b.disk([0, -2.88, 0], 1.33, 0.28, wire, alloy, 6)
      },
      (p, a) => {
        p.rotation.z = -s * (0.11 * sin(a.t * 0.81 - 0.48) + a.wind * 0.42 - a.fire * 0.46 - 0.23 * a.phase)
        p.rotation.x = s * 0.51 * a.phase + 0.22 * sin(a.t * 1.52)
      },
      arm
    )
    q.meridians.push(group(prism, [0, -4.17, 0.71]))
  }
}
// A travelling shutter. Its vertical range ring turns down into a horizontal
// rotor, and the iris fans turn outward to cut a passage across the field.
export function transiter(q, c) {
  q.tall = 20.41
  q.pivot = 10.28
  q.settle = 0.107
  const height = 10.64
  const ring = q.piece(
    [0, height, 0],
    (b) => {
      course(b, 8.62, 1.54, 20, 0x82a4bc, c)
      b.ring(zero, 7.11, 0.12, 1.16, gilt, alloy, 52, 'z')
      b.ring(zero, 6.96, 0.07, 1.04, c, GLOW, 52, 'z')
      indexRing(b, 8.21, 1.02, 90, wire)
      for (let i = 0; i < 8; i++)
        b.at(
          zero,
          0,
          () => {
            for (let s of sides) {
              b.at([0, 6.94, 0.26 * s], s === 1 ? 0 : PI, () => barrel(b, 0.62, 1.71, lapis, c, 1))
              b.block([0, 8.91, s * 0.61], [0.76, 1.47, 0.38], iron, BRASS, 0.063, 0.61)
              b.beam([0, 8.11, s * 0.84], [0, 9.61, s * 0.74], 0.063, 0.081, c, GLOW)
            }
            b.plate(
              [
                [-1.26, 7.76],
                [-1.03, 8.61],
                [-0.61, 8.89],
                [-0.26, 10.18],
                [0.81, i % 2 ? 10.43 : 11.19],
                [1.43, 7.58],
              ],
              0,
              1.26,
              porcelain,
              glaze,
              0.1
            )
            b.plate(
              [
                [-0.74, 7.71],
                [-0.28, 9.21],
                [0.46, i % 2 ? 9.59 : 10.26],
                [0.91, 7.89],
              ],
              0,
              1.39,
              patina,
              glaze,
              0.1
            )
            b.block([0, 8.19, 0], [1.46, 0.17, 1.88], bronze, alloy)
          },
          1,
          0,
          (i * PI) / 4
        )
    },
    (p, a) => {
      const flat = a.phase,
        jump = a.pattern === 'crush' || a.pattern === 'pulse'
      p.rotation.order = 'YXZ'
      p.rotation.y = sin(a.t * 0.61) * 0.22 * (1 - a.power)
      p.rotation.x = mix(
        0.14 * sin(a.t * 0.88) - a.wind * (jump ? 0.76 : 0.27),
        -PI / 2 + 0.073 * cos(a.t * 0.91) + 0.13 * a.wind,
        flat
      )
      p.rotation.z = a.t * 0.319 + a.wind * 0.57 - 0.11 * a.fire + hingeAngle(a, a.t * 0.81, 0.81, flat)
      // Drop only after the vertical diameter has cleared the ground.
      p.position.y =
        height -
        smooth(0.42, 1, flat) * 5.37 +
        a.wind * (jump ? 2.91 : 1.02) -
        0.146 * a.fire +
        0.16 * sin(a.t * 0.6)
      q.pivot = p.position.y
      q.frameHeight = height + 10.02 - flat * 6.22
    }
  )
  q.iris = ring
  for (let i = 0; i < 6; i++)
    q.piece(
      zero,
      (b) => {
        shell(
          b,
          [
            [[-0.7, 1.41, 0.66], [-0.68, 1.42, 0.66], 0.13],
            [
              [-1.26, 2.69, 0.36],
              [0.41, 2.08, 0.87],
            ],
            [
              [-1.43, 4.61, 0.24],
              [1.59, 4.11, 0.29],
            ],
            [
              [-1.12, 5.87, 0],
              [1.61, 5.97, 0],
            ],
            [[-0.46, 6.64, 0], [0.68, 6.54, 0], 0.72],
          ],
          [
            [0, 0, wire, alloy],
            [0.11, 0.19, patina],
            [0.201, 0.25, porcelain],
            [0.56, 0.39, lapis],
            [0.61, 0.419, c, GLOW],
            [0.649, 0.36, gilt, alloy],
            [0.83, 0.28, steel, BLADE],
            [1, 0.11, iron, BRASS],
            [0.86, -0.31, lapis],
            [0.39, -0.71, porcelain],
            [0.09, -0.16, bronze, alloy],
          ]
        )
        lens(b, [0, 5.43, 0.42], 0.78, bronze, c, true)
        b.at([0, 5.43, -0.63], PI, () => lens(b, zero, 0.67, bronze, c))
        b.beam([-0.87, 4.57, 0.59], [-0.69, 2.03, 0.71], 0.114, 0.11, gilt, alloy, 0.36)
        b.block([0, 6.12, 0], [2.38, 0.51, 1.24], bronze, alloy, 0.071, 0.82)
      },
      (p, a) => {
        const phi = (i * PI) / 3 + a.t * 0.127
        p.rotation.order = 'ZXY'
        p.rotation.z = phi
        p.rotation.x = -0.069 - 0.195 * a.power
        p.rotation.y = 0.28 * a.wind + 0.36 * a.phase + 0.218 * sin(a.t * 0.63)
        const gap = 0.73 + 0.81 * a.wind + 5.13 * smooth(0.71, 1, a.phase)
        p.position.set(-sin(phi) * gap, cos(phi) * gap, 0.66 * a.fire)
      },
      ring
    )
  const scope = q.piece(
    [0, height, 0],
    (b) => {
      telescope(b, 2.46, 6.89, c, true)
      course(b, 3.38, 0.61, 10, 0x666775, c)
      b.at([0, 0, -3.13], PI, () => receiver(b, 2.09, c, 24))
    },
    (p, a) => {
      p.rotation.x = sin(a.t * 0.69) * 0.18 * (1 - a.wind) + 0.12 + 0.27 * a.power
      p.rotation.z = -a.t * 0.33
      p.position.y = ring.position.y + 3.23 * a.phase
      p.position.z = 1.71 * a.phase - a.fire * 1.19
    }
  )
  opticalGate(q, [0, 0, 4.46], scope, 1.39, c)
}

// Three independent rangefinders cradle an uplink. After the main lift
// sinks, their yokes part and scan in a broad triangle around the mast.
export function triad(q, c) {
  q.tall = 17.92
  q.pivot = 7.41
  q.settle = 0.13
  q.piece(zero, (b) => {
    b.lathe(
      zero,
      [
        [1.51, 0.59],
        [3.23, 2.41],
        [4.13, 3.08],
        [3.64, 4.04],
        [2.47, 5.31],
        [2.81, 6.66],
        [0, 6.66],
      ],
      [iron, bronze, lapis, iron, basalt, gilt],
      [BRASS, alloy, glaze, BRASS, STONE, alloy],
      9
    )
    for (let h of [2.7, 3.2, 5.28]) b.ring([0, h, 0], h > 4 ? 2.91 : 4.11, 0.19, 0.183, c, FIRE, 18)
    radial(
      b,
      3,
      () => {
        b.beam([0, 0.71, 6.21], [0, 4.11, 3.21], 1.72, 2.43, lithic, STONE, 0.87)
        b.beam([0, 0.71, 6.92], [0, 4.61, 3.69], 1.28, 2.22, lapis, glaze, 0.87)
        for (let s of sides) {
          piston(b, [s * 0.91, 0.64, 6.14], [s * 1.03, 4.91, 3.26], 0.39, bronze, true)
          b.beam([s * 1.07, 1.06, 4.94], [s * 0.78, 4.11, 2.61], 0.31, 0.37, wire, alloy)
        }
        b.block([0, 0.56, 5.73], [3.41, 1.17, 3.39], iron, BRASS, 0.19, 0.86)
        b.block([0, 1.21, 5.94], [3.13, 0.47, 2.81], porcelain, glaze, 0.12, 0.81)
        b.block([0, 1.63, 6.13], [1.74, 0.39, 2.51], lapis, glaze, 0.059, 0.63)
        b.at([0, 1.62, 7.36], 0, () => lens(b, zero, 0.39, gilt, c))
      },
      PI / 3
    )
  })
  const mast = q.piece(
    [0, 6.31, 0],
    (b) => {
      gear(b, zero, 3.62, 0.92, bronze, 'y', 24)
      lantern(b, [0, 1.41, 0], 1.54, 3.71, c)
      b.disk([0, 4.11, 0], 0.81, 6.51, iron, BRASS, 12)
      band(b, [0, 4.57, 0], 1.61, 1.84, lapis, c)
      b.at([0, 6.29, 0], 0, () => receiver(b, 3.29, c, 32), 1, -PI / 2)
      b.disk([0, 7.7, 0], 0.219, 3.29, bronze, alloy, 9)
      b.disk([0, 9.31, 0], 0.36, 0.67, c, GLOW, 9)
      radial(
        b,
        3,
        () => {
          b.beam([0, 1.21, 3.14], [0, 6.71, 1.79], 0.53, 0.61, porcelain, glaze, 0.64)
          b.beam([0, 1.26, 3.46], [0, 6.71, 1.98], 0.17, 0.16, gilt, alloy, 0.92)
          b.beam([0, 1.06, 2.92], [0, 7.24, 2.27], 0.13, 0.26, bronze, alloy, 0.67)
          b.ring([0, 2.54, 0], 2.76, 0.24, 0.21, wire, alloy, 11, 'y', -0.81, 0.81)
        },
        PI / 3
      )
    },
    (p, a) => {
      p.rotation.y = 0.32 * sin(a.t * 0.67) * (1 - a.wind) + hingeAngle(a, a.t * 0.51, 0.51, a.phase)
      p.position.y = 6.31 - 1.14 * a.phase - 0.28 * a.stun + 0.42 * a.wind
    }
  )
  q.links = []
  for (let j = 0; j < 3; j++) {
    const arm = q.piece(
      zero,
      (b) => {
        b.beam([0, 0, -3.87], [0, 0, 0.26], 1.21, 1.46, bronze, alloy)
        b.block([0, 0, -2.79], [2.27, 1.34, 1.76], patina, glaze, 0.22, 0.79)
        for (let s of sides) {
          piston(b, [s * 0.71, -0.21, -3.14], [s * 2.27, -0.29, 0.44], 0.38, bronze)
          b.beam([s * 2.11, 0, -0.27], [s * 2.18, 1.44, 0.72], 0.76, 0.91, lapis, glaze)
          b.at([s * 2.18, 1.46, 0.17], 0, () => axle(b, 0.79, c, iron, 10, 'x'))
          b.block([s * 2.12, 0, -0.23], [1.41, 0.93, 2.61], porcelain, glaze, 0.14, 0.86)
        }
        b.disk([0, -0.55, 0], 1.67, 0.61, lapis, glaze, 10)
        b.at([0, -0.87, 0], 0, () => lens(b, zero, 1.51, bronze, c), 1, PI / 2)
      },
      (p, a) => {
        const bearing = [0, TAU / 3, -TAU / 3][j]
        const arc = 7.91 * a.phase + 4.26 + 0.17 * cos(a.t + j) + 0.53 * a.wind
        const altitude =
          0.69 + 0.22 * sin(a.t * 1.41 + j * 2.31) + a.phase * (-0.73 + 1.011 * cos(a.t * 1.83 + j * 2.31))
        p.position.set(...around(bearing, arc, altitude))
        p.rotation.y =
          bearing - a.wind * bearing * (a.pattern === 'lance' ? 0.94 : 0.24) - a.phase * bearing * 0.97
      },
      mast
    )
    const carriage = q.piece(
      [0, 1.48, 0],
      (b) => {
        telescope(b, 1.91, 6.23, c, true)
        b.at([0, 1.96, -0.61], 0, () => receiver(b, 1.21, c, 16), 1, -0.49)
        b.block([0, 1.41, -1.74], [0.27, 1.43, 1.14], gilt, alloy, 0.063)
      },
      (p, a) => {
        const up = a.pattern === 'barrage' || a.pattern === 'collapse'
        p.rotation.x =
          0.116 * sin(a.t + j) * (1 - a.wind) +
          0.177 +
          0.22 * a.phase -
          (up ? 0.97 : -0.17) * a.wind -
          0.29 * a.fire
        p.position.z = 0.17 + 0.51 * a.wind - 0.86 * a.fire
      },
      arm
    )
    opticalGate(q, [0, 0, 4.11], carriage, 1.04, c)
    q.links.push(group(arm, [0, -0.91, 0]))
  }
}
