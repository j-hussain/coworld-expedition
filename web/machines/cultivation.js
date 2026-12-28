import { fold } from './fittings.js'
import {
  group,
  zero,
  around,
  plus,
  random,
  cos,
  sin,
  PI,
  TAU,
  smooth,
  tint,
  GLOW,
  BRASS,
  BLADE,
  GLASS,
  FIRE,
  CLOTH,
} from '../form.js'
import { iron, bronze, gold } from './metals.js'
import { hub, gear, pennant } from '../monuments.js'
import {
  steel,
  casing,
  gilt,
  radial,
  lantern,
  piston,
  band,
  louver,
  pin,
  lens,
  track,
  axle,
  arcPlate,
  hingeAngle,
} from './rig.js'
import { shell, glaze, alloy } from '../constructs/workshop.js'
import { drill } from './parts.js'
const sides = [-1, 1]

const orchard = 0x198274,
  brick = 0xbe4422,
  berry = 0x78232d,
  reed = 0xffb62c,
  eggshell = 0xffedbc,
  garnet = 0x741f20,
  coal = 0x141828,
  hose = 0x30242d,
  brine = 0x2bafad

// A cast fluid reservoir, from the small pressurised seed canisters to
// the two-storey tank in the irrigation basin.
function tank(b, p, r, h, c, paint = orchard, n = 12) {
  b.at(
    p,
    0,
    () => {
      b.lathe(
        zero,
        [
          [0, -0.5],
          [0.54, -0.48],
          [0.87, -0.41],
          [1, -0.29],
          [1, 0.21],
          [0.96, 0.27],
          [0.91, 0.34],
          [0.76, 0.41],
          [0.58, 0.46],
          [0.27, 0.49],
          [0, 0.49],
        ],
        [iron, gilt, paint, paint, bronze, wire, paint, paint, paint, bronze],
        [BRASS, alloy, glaze, glaze, alloy, alloy, glaze, glaze, glaze, alloy],
        n
      )
      for (let y of [-0.29, 0.19]) {
        b.disk([0, y, 0], 1.06, 0.048, bronze, alloy, n, 'y', 0)
        b.disk([0, y + 0.034, 0], 1.014, 0.018, coal, BRASS, n, 'y', 0)
      }
      radial(
        b,
        Math.floor(n / 3),
        (j) => {
          b.block([0, -0.05, 0.96], [0.24, 0.52, 0.14], bronze, alloy, 0.05)
          b.block([0, -0.072, 1.026], [0.164, 0.37, 0.051], coal, BRASS)
          b.block([0, -0.099, 1.062], [0.076, 0.276, 0.029], c, GLOW)
        },
        PI / n
      )
      // Raised split ceramic cap reaches down over the pressure
      // cylinder, leaving a sight line to every level indicator.
      radial(
        b,
        4,
        () =>
          fold(
            b,
            [
              [0.14, -0.16, 0.21, 1],
              [0.24, -0.39, 0.35, 0.98],
              [0.38, -0.38, 0.29, 0.78],
              [0.46, -0.13, 0.22, 0.51],
            ],
            eggshell,
            paint
          ),
        PI / 4
      )
      b.disk([0, 0.487, 0], 0.39, 0.061, gilt, alloy, 8)
    },
    [r, h, r]
  )
}
const wire = 0xffd171
function manifold(b, a, r, len, c) {
  b.at(
    a,
    0,
    () => {
      b.lathe(
        zero,
        [
          [0.61, 0],
          [1.1, 0.13],
          [0.78, 0.24],
          [0.61, 0.54],
          [0.69, 0.73],
          [1, 0.91],
          [1.06, 0.98],
          [0.86, 1.04],
          [0.64, 1.04],
          [0.39, 0.85],
          [0, 0.81],
        ],
        [gilt, bronze, brick, berry, brick, bronze, wire, bronze, coal, coal],
        [alloy, alloy, glaze, glaze, glaze, alloy, alloy, alloy, BRASS, BRASS],
        16,
        'z'
      )
      for (let u of [0.31, 0.59, 0.88])
        b.disk([0, 0, u], u < 0.38 ? 0.81 : u < 0.81 ? 0.74 : 1.014, 0.069, bronze, alloy, 12, 'z', 0)
      // Flat spray nozzle with a ceramic lip and four nozzle slots.
      b.disk([0, 0, 0.942], 0.638, 0.116, eggshell, glaze, 12, 'z')
      for (let x of [-0.396, -0.132, 0.132, 0.396]) {
        b.block([x, 0, 1.011], [0.207, 0.816 - Math.abs(x) * 0.56, 0.094], coal, alloy, 0.026)
        b.block([x, 0, 1.066], [0.091, 0.634 - Math.abs(x) * 0.61, 0.027], c, GLOW)
      }
      for (let s of sides) b.beam([s * 0.86, 0, 0.19], [s * 0.73, 0, 0.84], 0.19, 0.26, reed, alloy)
    },
    [r, r, len]
  )
}

// A row of backward-curving sickles. Each cutting edge follows an
// independent cambered section, protected by a high carmine guard.
function sickles(b, r, c, n = 6) {
  b.at(
    zero,
    0,
    () => {
      b.disk(zero, 0.52, 0.173, bronze, alloy, 16)
      b.ring([0, 0.078, 0], 0.47, 0.068, 0.071, iron, BRASS, 21)
      b.ring([0, 0.111, 0], 0.43, 0.021, 0.04, c, GLOW, 21)
      b.disk([0, 0.112, 0], 0.29, 0.091, garnet, glaze, 12)
      b.disk([0, 0.161, 0], 0.136, 0.051, reed, alloy, 8)
      radial(b, n, (j) => {
        const section = []
        for (let k = 0; k <= 8; k++) {
          const t = k / 8,
            w = ((0.83 + 0.16 * sin(t * PI)) * (1 - t ** 3)) / n
          const v = around(0.8 * t * t - 0.36 * t, 0.364 + t * 0.641, 0.051 * sin(t * PI))
          section.push([
            plus(v, [-w * 0.961, -w * 0.24, w * 0.36]),
            plus(v, [1.24 * w, w * 0.09, -0.52 * w]),
            1 - t * 0.93,
          ])
        }
        shell(
          b,
          section,
          [
            [0, 0, 0xd5ccaa, BLADE],
            [0.18, 0.041, steel, BRASS],
            [0.66, 0.067, bronze, alloy],
            [0.77, 0.063, j % 3 ? brick : reed],
            [1, 0.041, coal, BRASS],
            [1, -0.034, orchard],
            [0.68, -0.056, steel, BLADE],
          ],
          [0, 1, 0]
        )
        b.block([0, 0.051, 0.526], [1.29 / n, 0.104, 0.23], brick, glaze, 0.018, 0.87)
        pin(b, [0, 0.059, 0.646], 0.036, reed, 'y')
      })
    },
    r
  )
}

export function shear(q, c) {
  q.tall = 3.14
  q.pivot = 1.4
  q.piece(zero, (b) => {
    for (let s of sides) {
      b.at(
        [s * 1.12, 1.06, 1.09],
        0,
        () => {
          fold(
            b,
            [
              [0, -0.43, 0.44, 0.23],
              [0.37, -0.4, 0.61, 0.13],
              [0.73, -0.26, 0.52, -0.23],
              [1.47, 0.11, 0.29, -1.3],
            ],
            reed,
            eggshell
          )
        },
        [s, 1, 1]
      )
      track(q, b, [s * 1.13, 0.47, 0], 0.47, 2.56, 0.82, casing)
      b.pipe(
        [
          [s * 1.09, 0.71, -0.71],
          [s * 1.39, 1.17, -0.81],
          [s * 1.29, 2.31, -0.56],
          [s * 0.68, 2.66, -0.39],
        ],
        0.13,
        gilt,
        alloy,
        6
      )
      b.block([s * 1.14, 1.03, 0], [0.91, 0.28, 2.51], brick, glaze, 0.071, 0.87)
      b.block([s * 1.14, 1.16, -0.37], [0.83, 0.078, 0.42], reed, glaze)
      piston(b, [s * 1.19, 1.16, -0.47], [s * 0.84, 1.61, 1.13], 0.139, orchard)
    }
    band(b, [0, 1.07, -0.14], 0.91, 0.69, orchard, c)
    b.block([0, 1.67, -0.27], [1.83, 1.07, 1.69], brick, glaze, 0.17, 0.79)
    b.block([0, 2.12, -0.27], [1.67, 0.34, 1.69], reed, glaze, 0.077, 0.86)
    louver(b, [0, 1.76, 0.64], 1.36, 0.62, gilt, c)
    tank(b, [0, 2.6, -0.29], 0.46, 0.94, c)
    for (let i of [-1, 0, 1])
      b.beam([0.39 * i, 1.86, -1.14], [0.39 * i, 1.31, -1.32], 0.19, 0.21, bronze, alloy)
  })
  const bar = q.piece(
    [0, 1.14, -0.06],
    (b) => {
      b.beam([0, 0, 0], [0, -0.48, 1.85], 0.42, 0.48, iron, BRASS)
      for (let s of sides) b.beam([s * 0.51, 0, 0.36], [s * 0.29, -0.51, 1.79], 0.23, 0.25, bronze, alloy)
      b.disk([0, -0.46, 1.87], 0.46, 0.68, brick, glaze, 11)
    },
    (g, a) => {
      g.rotation.x = -a.wind * (a.pattern === 'cut' ? 0.49 : 0.26)
      g.rotation.y = a.pattern === 'sweep' ? a.wind * 0.87 - a.fire * 0.69 : 0.19 * sin(a.t * 0.69)
      g.position.z = 0.43 * a.fire
    }
  )
  q.piece(
    [0, -0.56, 1.87],
    (b) => sickles(b, 2.17, c, 7),
    (p, a) => {
      p.rotation.order = 'ZXY'
      p.rotation.z = 0.037 * sin(a.t)
      p.rotation.y = a.t * 3.54 + 1.76 * a.power
      p.scale.setScalar(1 + 0.29 * a.fire)
    },
    bar
  )
}

export function irrigator(q, c) {
  q.tall = 4.26
  q.pivot = 2.21
  q.piece(zero, (b) => {
    for (let s of sides) {
      b.disk([s * 0.91, 0.98, 0], 0.94, 0.44, iron, BRASS, 18, 'x')
      b.ring([s * 1.079, 0.98, 0], 0.83, 0.23, 0.17, bronze, alloy, 18, 'x')
      b.pipe(
        [
          [s * 1.12, 1.33, 0],
          [s * 1.15, 2.41, -0.23],
          [s * 0.78, 2.81, -0.27],
          [s * 0.55, 2.83, 0],
        ],
        0.16,
        gilt,
        alloy,
        8
      )
      b.pipe(
        [
          [s * 0.68, 1.31, 0.62],
          [s * 1.13, 1.73, 0.69],
          [s * 1.36, 2.18, 0.79],
          [s * 1.29, 2.39, 0.66],
          [s * 0.81, 2.43, 0.31],
        ],
        0.094,
        berry,
        BRASS,
        7
      )
    }
    tank(b, [0, 1.58, 0], 0.89, 2.59, c, brine)
    b.block([0, 1.87, 0.91], [0.78, 0.83, 0.19], brick, glaze, 0.134, 0.87)
    b.at([0, 1.91, 1.03], 0, () => lens(b, zero, 0.31, gilt, c))
    b.disk([0, 2.87, 0], 0.44, 1.46, bronze, alloy, 9)
  })
  for (let s of sides)
    q.piece(
      [s * 1.19, 0.98, 0],
      (b) => {
        b.at(zero, (s * PI) / 2, () => {
          b.ring(zero, 0.873, 0.081, 0.08, reed, glaze, 14, 'z')
          b.disk(zero, 0.29, 0.36, brick, glaze, 7, 'z')
          for (let j = 0; j < 7; j++)
            b.at(
              zero,
              0,
              () => {
                b.beam([0, 0.17, 0], [0.14, 0.82, 0], 0.161, 0.17, bronze, alloy, 0.5)
                b.block([0.1, 0.68, 0.09], [0.171, 0.29, 0.11], j ? reed : eggshell, glaze)
              },
              1,
              0,
              (j * TAU) / 7
            )
        })
      },
      (g, a) => {
        g.rotation.x = (a.travel - s * 1.19 * a.steering) / 0.98
      }
    )
  const head = q.piece(
    [0, 3.14, 0],
    (b) => {
      band(b, zero, 0.61, 0.61, orchard, c)
      tank(b, [0, 0.39, 0], 0.46, 0.45, c, brick)
      radial(b, 3, () => b.at([0, 0, 0.21], 0, () => manifold(b, zero, 0.46, 1.93, c), 1, -0.19))
    },
    (p, a) => {
      p.rotation.y = sin(a.t * 1.77) * 1.15 * (1 - a.power)
      p.rotation.x = 0.057 - a.wind * (a.pattern === 'mortar' ? 0.87 : 0.37) + a.fire * 0.19
      p.position.y = 3.14 + a.wind * 0.71
    }
  )
  q.outlet(head, [0, 0.37, 2.17])
}

export function pollinator(q, c) {
  q.tall = 4.04
  q.pivot = 1.86
  q.float = 0.52
  const hull = q.piece(
    [0, 1.61, 0],
    (b) => {
      tank(b, zero, 0.74, 2.31, c, brick)
      b.lathe(
        zero,
        [
          [0, -1.41],
          [0.33, -1.19],
          [0.52, -1.11],
          [0.69, -0.71],
          [0.72, -0.53],
          [0.57, -0.49],
        ],
        [c, bronze, orchard, gilt, bronze],
        [GLOW, alloy, glaze, alloy, BRASS],
        12
      )
      radial(b, 6, () => {
        b.pipe(
          [
            [0, -0.61, 0.71],
            [0, -0.11, 0.89],
            [0, 0.79, 1.02],
            [0, 1.34, 0.72],
            [0, 1.5, 0.22],
          ],
          0.062,
          bronze,
          alloy,
          7
        )
        b.beam([0, -0.48, 0.79], [0, 0.31, 0.93], 0.093, 0.13, eggshell, glaze, 0.64)
      })
      b.disk([0, 1.45, 0], 0.32, 0.26, c, GLOW, 9)
      b.ring([0, 0.47, 0], 0.91, 0.26, 0.21, gilt, alloy, 18)
    },
    (p, a) => {
      p.position.y = 1.61 + a.wind * 0.64
      p.rotation.y = a.t * 0.47
      p.rotation.z = -a.move * 0.21
    }
  )
  q.outlet(hull, [0, 1.52, 0])
  for (let j = 0; j < 4; j++)
    q.piece(
      zero,
      (b) => {
        b.beam([0, 0.41, 0.61], [0, 0.49, 1.72], 0.17, 0.21, gilt, alloy)
        tank(b, [0, 0.56, 1.71], 0.286, 0.91, c, orchard, 9)
        b.disk([0, 0.31, 1.71], 0.31, 0.092, c, GLOW, 10)
        shell(
          b,
          [
            [
              [-0.27, 0.51, 0.72],
              [0.23, 0.51, 0.76],
            ],
            [
              [-0.39, 0.89, 1.53],
              [0.54, 0.93, 1.46],
            ],
            [
              [-0.42, 1.28, 1.71],
              [0.34, 1.31, 1.81],
            ],
            [[-0.41, 1.57, 2.41], [0.19, 1.61, 2.24], 0.36],
          ],
          [
            [0, 0, reed, alloy],
            [0.17, 0.046, brick, CLOTH],
            [0.51, 0.16, berry, CLOTH],
            [0.86, 0.036, reed, alloy],
            [1, 0, brick, CLOTH],
          ],
          [0, 1, 0],
          false
        )
      },
      (p, a) => {
        p.rotation.order = 'YXZ'
        p.rotation.y = (j * PI) / 2 + a.t * 0.34
        p.rotation.x =
          0.83 - 0.21 * cos(a.t * 2.08 + j * 1.57) - a.wind * (a.pattern === 'mend' ? 1.31 : 0.87)
      },
      hull
    )
}

// A rotating belt of stitched canvas scoops the prevailing wind.
// A brass strip running down the crown catches the raking light.
function scoop(b, len, span, cloth, salt) {
  const at = (u, t) => {
    const w = span * (0.31 + 0.86 * sin(t * 2.83)) * (0.91 + 0.12 * sin(t * 12.14))
    return [
      (u - 0.93) * w + len * t * t * 0.09,
      len * (0.083 * sin(t * PI) + u * 0.142 + 0.09 * sin(u * PI)) * (1 - t * 0.26),
      len * (0.29 + 0.71 * t - 0.116 * u * t * t),
    ]
  }
  for (let j = 0; j < 7; j++) {
    const v = j / 7,
      z = (j + 1) / 7
    for (let i = 0; i < 4; i++) {
      const c = i === 0 || j === 5 || (i === 1 && j < 4) ? eggshell : j === 4 ? garnet : cloth
      b.quad(
        at(i / 4, v),
        at((i + 1) / 4, v),
        at((i + 1) / 4, z),
        at(i / 4, z),
        tint(c, 0.91 + 0.069 * sin(salt + j)),
        CLOTH,
        c
      )
    }
    for (let d of [0, 1]) b.beam(at(d, v), at(d, z), len * 0.018, len * 0.019, bronze, alloy)
    if (j % 2 === 0) b.pipe([at(0, v), at(0.5, v), at(1, v)], len * 0.0092, gilt, alloy, 5)
  }
  b.beam([0, 0, len * 0.11], at(1, 0.97), len * 0.063, len * 0.058, bronze, alloy, 0.43)
  b.beam([0, 0, len * 0.126], at(0, 0.46), len * 0.047, len * 0.043, orchard, glaze, 0.61)
}

export function glasshouse(q, c) {
  q.tall = 14.79
  q.pivot = 5.86
  q.float = 0.59
  q.settle = 0.49
  // First a suspended greenhouse. The crown folds back and the lower
  // cutters extend to the circumference once the outer belt parts.
  const core = q.piece(
    [0, 4.79, 0],
    (b) => {
      b.lathe(
        zero,
        [
          [0, -4.31],
          [1.29, -4.03],
          [1.67, -3.61],
          [2.68, -1.17],
          [2.83, 0.41],
          [2.69, 1.58],
          [2.27, 2.61],
          [1.32, 3.48],
          [0.56, 3.67],
          [0, 4.49],
        ],
        [c, gilt, orchard, 0x388183, 0x45655d, orchard, reed, bronze, c],
        [FIRE, alloy, glaze, GLASS, GLASS, glaze, alloy, BRASS, GLOW],
        16
      )
      for (let y of [-3.19, -1.8, 1.41, 2.23])
        band(b, [0, y, 0], y < -2 ? 2.16 : y > 2 ? 2.79 : 3.02, 0.53, brick, c, 'y', 16)
      radial(
        b,
        8,
        (j) => {
          b.beam([0, -3.41, 1.73], [0, -0.79, 3.31], 0.28, 0.51, bronze, alloy)
          b.beam([0, -0.91, 3.21], [0, 1.47, 3.147], 0.34, 0.49, j % 2 ? reed : brick, glaze, 0.86)
          b.pipe(
            [
              [0, -2.91, 2.32],
              [0, -1.31, 3.48],
              [0, 0.11, 3.68],
              [0, 1.61, 3.38],
              [0, 2.47, 2.89],
              [0, 3.13, 2.11],
              [0, 3.86, 0.57],
            ],
            0.144,
            gilt,
            alloy,
            7
          )
          b.block([0, -0.77, 3.61], [0.54, 0.49, 0.31], brick, glaze, 0.064)
          b.beam([0, 0.29, 3.81], [0, 1.17, 3.64], 0.097, 0.09, c, GLOW)
          b.pipe(
            [
              [0.28, -2.16, 2.06],
              [0.44, -1.64, 3.21],
              [0.44, 0.04, 3.11],
              [0.26, 1.91, 3.14],
            ],
            0.078,
            coal,
            BRASS,
            6
          )
        },
        PI / 8
      )
      b.disk([0, 4.27, 0], 0.52, 2.21, bronze, alloy, 10)
      manifold(b, [0, 0, 2.85], 1.01, 2.76, c)
    },
    (p, a) => {
      p.rotation.x = (a.pattern === 'seeds' ? -0.59 : 0.24) * a.wind + a.phase * 0.84
      p.rotation.z = 0.079 * sin(a.t * 1.11)
      p.position.y = 4.79 + 1.27 * a.phase + 0.41 * a.wind
    }
  )
  q.outlet(core, [0, 0, 5.71])
  const hub = q.piece(
    [0, 4.03, 0],
    (b) => {
      gear(b, zero, 2.16, 0.49, bronze, 'y', 21)
      tank(b, [0, 1.04, 0], 1.01, 2.67, c, brick)
      band(b, [0, 1.91, 0], 1.17, 0.331, bronze, c)
      b.lathe(
        zero,
        [
          [0.79, 2.11],
          [0.61, 2.67],
          [0.21, 3.37],
          [0, 4.39],
        ],
        [orchard, reed, gilt],
        [glaze, alloy, alloy],
        8
      )
    },
    (p, a) => {
      p.rotation.y = a.t * 1.18 + 0.74 * a.wind
      p.position.y = 4.08 + 0.64 * a.phase
    },
    core
  )
  for (let i = 0; i < 6; i++)
    q.piece(
      zero,
      (b) => {
        scoop(b, 7.03, 2.68, i % 2 ? brick : orchard, i)
      },
      (p, a) => {
        p.rotation.order = 'YXZ'
        p.rotation.y = (i * TAU) / 6
        p.rotation.x = -0.36 + 0.11 * sin(a.t + 0.31 * i) + 0.39 * a.phase - 0.19 * a.wind
      },
      hub
    )
  for (let j = 0; j < 3; j++) {
    const arm = q.piece(
      zero,
      (b) => {
        b.beam([0, 0, 2.31], [0, -1.63, 5.87], 0.63, 0.49, bronze, alloy, 0.47)
        piston(b, [0, 0.71, 2.79], [0, -1.32, 5.89], 0.24, brick, true)
        b.disk([0, -1.54, 5.93], 0.61, 1.39, orchard, glaze, 9)
      },
      (p, a) => {
        p.rotation.order = 'YXZ'
        p.rotation.y =
          (j * TAU) / 3 - a.t * 1.24 - 0.69 * a.wind + hingeAngle(a, -a.t * 0.84, -0.84, a.phase)
        p.rotation.x = -a.phase * (0.23 + 0.33 * sin(a.t * 2.74 + j * 2.09)) - 0.23 * a.wind
        p.position.y = 4.36 + 0.74 * a.phase
        p.scale.z = 1 + 0.29 * a.phase + 0.18 * a.fire
      }
    )
    q.piece(
      [0, -1.81, 5.93],
      (b) => sickles(b, 2.04, c, 7),
      (p, a) => {
        p.rotation.order = 'ZXY'
        p.rotation.z = 0.91 * a.phase + 0.084 * sin(a.t * 1.39)
        p.rotation.y = a.t * 4.32
      },
      arm
    )
  }
}

// The sweepers' flywheel retains its grain paddles and toothed rim.
function thresh(b, r, c, paint) {
  b.at(
    zero,
    0,
    () => {
      gear(b, zero, 0.96, 0.13, bronze, 'z', 29)
      b.ring(zero, 0.83, 0.069, 0.17, paint, glaze, 28, 'z')
      b.ring(zero, 0.89, 0.062, 0.19, reed, alloy, 28, 'z')
      for (let j = 0; j < 14; j++)
        b.at(
          zero,
          0,
          () => {
            b.plate(
              [
                [-0.04, 0.19],
                [0.13, 0.36],
                [0.17, 0.64],
                [0.07, 0.81],
                [-0.13, 0.81],
                [-0.02, 0.57],
              ],
              0,
              0.19,
              j % 2 ? paint : bronze,
              glaze,
              0.11
            )
            b.beam([0, 0.26, 0.1], [0.069, 0.67, 0.11], 0.023, 0.019, c, GLOW)
            b.block([0, 0.86, 0], [0.081, 0.14, 0.23], iron, BRASS, 0.016)
            pin(b, [0, 0.86, 0.11], 0.031, wire)
          },
          1,
          0,
          (TAU * j) / 14
        )
      axle(b, 0.29, c, bronze, 12)
    },
    r
  )
}
export function combine(q, c) {
  q.tall = 7.29
  q.pivot = 3.74
  q.piece(zero, (b) => {
    for (let s of sides) {
      track(q, b, [s * 2.22, 0.91, 0], 0.91, 5.21, 1.51, garnet, true)
      b.block([s * 2.19, 2.31, -0.11], [1.33, 0.53, 4.311], brick, glaze, 0.091, 0.73)
      for (let j of [-1, 0, 1])
        b.block([s * 2.24, 2.57, 0.86 - j * 0.29], [1.07, 0.069, 0.109], reed, glaze)
      // Reinforced pivot covers sit directly above the two cutting decks.
      b.block([s * 2.21, 2.23, 1.99], [1.21, 0.46, 0.27], bronze, alloy, 0.08)
      for (const k of [-0.35, 0, 0.35])
        b.beam([s * (2.125 + k), 2.05, 2.124], [s * (2.29 + k), 2.39, 2.124], 0.15, 0.055, reed, glaze)
      piston(b, [s * 1.69, 1.32, -2.29], [s * 2.84, 4.71, -1.97], 0.29, bronze, true)
      tank(b, [s * 1.46, 3.11, -0.21], 0.67, 2.44, c, orchard)
    }
    b.block([0, 1.82, -0.12], [4.59, 1.43, 4.1], brick, glaze, 0.46, 0.81)
    b.block([0, 3.26, -0.46], [2.83, 1.41, 2.76], orchard, glaze, 0.29, 0.81)
    b.block([0, 3.99, -0.41], [2.63, 0.32, 2.48], gilt, alloy, 0.08, 0.88)
    // The tall feed hopper sits to starboard of the over-under projectors.
    b.block([0.84, 4.2, -0.19], [1.07, 0.37, 1.61], brick, glaze, 0.11, 0.79)
    b.lathe(
      [0.83, 4.07, 0.12],
      [
        [0.32, 0],
        [0.39, 0.34],
        [0.78, 0.98],
        [0.78, 1.57],
        [0.87, 1.6],
        [0.87, 1.77],
        [0.69, 1.77],
        [0.69, 1.46],
        [0, 1.46],
      ],
      [bronze, brick, orchard, bronze, gilt, wire, iron, coal],
      [alloy, glaze, glaze, alloy, alloy, alloy, BRASS, BRASS],
      8
    )
    for (let i of [0, 1, 2])
      b.disk([0.83, 5.1 + 0.17 * i, 0.12], 0.808, 0.055, i === 0 ? reed : bronze, alloy, 8)
    b.pipe(
      [
        [1.31, 4.83, 0.24],
        [1.88, 4.69, 0.51],
        [1.88, 3.41, 0.78],
        [1.34, 2.97, 0.84],
      ],
      0.136,
      gilt,
      alloy
    )
    b.block([-0.78, 4.54, -0.51], [1.26, 1.58, 0.86], brick, glaze, 0.17, 0.82)
    b.disk([-0.78, 4.78, -0.53], 0.68, 1.59, bronze, alloy, 12, 'x')
    b.plate(
      [
        [-1.31, 2.91],
        [0.11, 2.91],
        [0.61, 3.97],
        [-0.98, 3.97],
        [-1.31, 3.63],
      ],
      0.93,
      0.25,
      gilt,
      alloy,
      0.047
    )
    for (const x of [-0.89, -0.56, -0.23])
      b.beam([x, 3.09, 1.063], [x + 0.36, 3.81, 1.063], 0.16, 0.048, berry, glaze)
    louver(b, [0.94, 3.4, 0.95], 0.63, 1.09, bronze, c, 3)
    for (let s of sides)
      b.pipe(
        [
          [s * 2.16, 2.41, -0.37],
          [s * 2.17, 3.34, -0.89],
          [s * 1.57, 4.61, -1.01],
          [s * 0.69, 4.64, -1.13],
        ],
        0.103,
        gilt,
        alloy
      )
  })
  q.piece(
    [0, 3.83, -2.14],
    (b) => thresh(b, 3.41, c, brick),
    (p, a) => {
      p.rotation.z = a.t * 0.411 + 0.97 * a.wind
      p.position.y = 3.83 + a.wind * 0.69
    }
  )
  for (let s of sides) {
    const bar = q.piece(
      [s * 1.13, 1.84, 1.34],
      (b) => {
        piston(b, zero, [s * 0.89, -0.77, 2.33], 0.297, orchard, true)
        b.beam([s * 0.71, 0, 0.041], [s * 0.94, -0.53, 2.34], 0.34, 0.61, bronze, alloy)
        b.disk([s * 0.91, -0.57, 2.33], 0.52, 0.91, brick, glaze, 10)
      },
      (p, a) => {
        p.rotation.order = 'YXZ'
        p.rotation.y = s * (0.191 + 0.91 * a.wind - 0.21 * a.fire)
        p.rotation.x = -(a.pattern === 'sweep' ? 0.79 : 0.39) * a.wind
      }
    )
    q.piece(
      [s * 0.91, -0.91, 2.33],
      (b) => sickles(b, 2.28, c),
      (p, a) => {
        p.rotation.order = 'ZXY'
        p.rotation.y = s * (a.t * 2.64 + 1.31 * a.power)
        p.rotation.z = s * (0.091 + 0.49 * a.wind)
      },
      bar
    )
  }
  const eject = q.piece(
    [-0.78, 4.84, -0.51],
    (b) => {
      for (const s of sides) {
        manifold(b, [0, 0.468 * s, 0], s > 0 ? 0.37 : 0.51, s > 0 ? 2.01 : 3.27, c)
        b.beam([s * 0.51, -0.76, 0.32], [s * 0.33, 0.69, 0.32], 0.17, 0.46, gilt, alloy)
      }
      b.block([0, 0.87, 0.75], [0.81, 0.15, 1.42], brick, glaze, 0.04)
    },
    (p, a) => {
      const loft = a.pattern === 'seeds' || a.pattern === 'surge'
      p.rotation.x = -0.113 - (loft ? 0.91 : 0.091) * a.wind + 0.119 * a.fire
      p.position.z = -0.51 - a.fire * 0.54
    }
  )
  q.outlet(eject, [0, -0.468, 3.31], ['seeds', 'surge'])
  q.outlet(eject, [0, 0.468, 2.05], ['seeds', 'surge'])
}

// Each half of the cultivation drum is a separate axle on the same yoke.
// The scarred cutting shoes interleave along the seam. In the second
// configuration a furrowing screw slides out between the inclining halves.
function drum(b, c) {
  b.lathe(
    zero,
    [
      [0, -2.87],
      [1.71, -2.87],
      [2.96, -2.57],
      [3.54, -2.46],
      [3.44, 2.46],
      [3.06, 2.59],
      [1.71, 2.87],
      [0, 2.87],
    ],
    [bronze, brick, gilt, coal, gilt, brick, bronze],
    [alloy, glaze, alloy, BRASS, alloy, glaze, alloy],
    24,
    'x'
  )
  for (let s of sides) {
    for (let x of [0.47, 1.06, 2.17]) {
      b.disk([s * x, 0, 0], 3.69, 0.27, bronze, alloy, 24, 'x', 0.07)
      if (x !== 1.06) b.disk([s * (x + 0.18), 0, 0], 3.57, 0.19, c, FIRE, 24, 'x', 0)
    }
    b.at([s * 2.66, 0, 0], (s * PI) / 2, () => {
      b.ring(zero, 3.29, 0.28, 0.43, wire, alloy, 22, 'z')
      b.ring(zero, 2.79, 0.21, 0.47, iron, BRASS, 22, 'z')
      for (let j = 0; j < 12; j++)
        b.at(
          zero,
          0,
          () => {
            b.beam([0, 0.87, 0.13], [0, 2.86, 0.11], 0.31, 0.44, bronze, alloy, 1.19)
            pin(b, [0, 2.43, 0.36], 0.131, iron)
          },
          1,
          0,
          (j * PI) / 6
        )
      hub(b, [0, 0, 0.14], 1.51, bronze, 'z', c, 18)
    })
  }
  for (let j = 0; j < 12; j++)
    b.at(
      zero,
      0,
      () => {
        b.block([0, 3.71, 0], [5.12, 0.51, 0.83], j % 2 ? garnet : orchard, glaze, 0.114)
        for (let x of [-2.31, -0.79, 0.79, 2.31]) {
          b.block([x, 3.83, -0.03], [0.36, 0.48, 1.04], bronze, alloy, 0.071)
          pin(b, [x, 4.09, 0], 0.134, gilt, 'y')
        }
        for (let v of [-1, 0, 1])
          b.at([1.58 * v, 0, 0], 0, () => {
            const r = j % 2 && v === 0 ? 5.07 : 4.71
            shell(
              b,
              [
                [
                  [-0.61, 3.94, -0.29],
                  [0.69, 3.94, -0.29],
                ],
                [
                  [-0.69, 4.18, -0.23],
                  [0.69, 4.18, -0.23],
                ],
                [
                  [-0.46, 4.43, 0.12],
                  [0.58, 4.51, 0.12],
                ],
                [[-0.16, 4.32, 0.31], [0.54, r, 0.61], 0.26],
              ],
              [
                [0, 0, wire, alloy],
                [0.18, 0.17, j % 3 ? steel : eggshell, BLADE],
                [0.76, 0.23, j % 3 ? reed : brick, glaze],
                [0.93, 0.17, steel, BLADE],
                [1, 0.04, steel, BLADE],
                [0.71, -0.127, iron, BRASS],
                [0.07, -0.11, bronze, alloy],
              ]
            )
          })
      },
      1,
      (j * PI) / 6
    )
}

export function harvester(q, c) {
  q.tall = 15.19
  q.pivot = 6.48
  q.settle = 0.19
  const rand = random(198)
  q.piece(zero, (b) => {
    for (let s of sides) {
      track(q, b, [s * 5.28, 1.66, -1.41], 1.61, 9.49, 3.14, casing, true)
      b.block([s * 5.18, 3.76, -1.43], [3.56, 0.74, 8.69], orchard, glaze, 0.23, 0.87)
      b.beam([s * 5.09, 2.68, -3.91], [s * 5.87, 6.19, 1.41], 2.14, 2.41, bronze, alloy, 0.68)
      piston(b, [s * 5.69, 2.76, 1.86], [s * 7.35, 9.33, -1.39], 0.81, casing, true)
      b.at([s * 6.81, 6.13, 1.57], PI * 0.5 * s, () => hub(b, zero, 2.26, bronze, 'z', c))
      b.at([s * 6.74, 3.76, -2.13], (s * PI) / 2, () => {
        for (let j = 0; j < 3; j++) {
          b.plate(
            [
              [-2.07 + j * 1.49, 0],
              [-1.29 + j * 1.49, 1.31],
              [-0.29 + j * 1.49, 1.31],
              [-1.01 + j * 1.49, 0],
            ],
            0,
            0.31,
            reed,
            glaze,
            0.11
          )
        }
      })
      tank(b, [s * 4.76, 7.69, -4.17], 1.93, 8.41, c, orchard, 16)
      b.pipe(
        [
          [s * 1.81, 9.63, -3.77],
          [s * 2.48, 11.86, -4.91],
          [s * 3.19, 12.42, -4.42],
          [s * 4.47, 12.29, -4.19],
          [s * 4.76, 11.27, -4.17],
        ],
        0.31,
        bronze,
        alloy
      )
      b.pipe(
        [
          [s * 4.21, 9.89, -0.26],
          [s * 5.51, 10.63, 0.29],
          [s * 7.03, 10.37, 0.37],
          [s * 7.91, 8.14, 0.39],
          [s * 7.29, 6.16, 1.53],
        ],
        0.37,
        hose,
        BRASS
      )
      // Tall sloped grain elevators bracket the two exposed drums.
      b.at(
        [s * 5.61, 9.84, -0.61],
        0,
        () => {
          fold(
            b,
            [
              [0, -0.93, 0.51, 1.29],
              [0.48, -1.44, 0.95, 1.34],
              [2.51, -0.72, 1.37, 0.62],
              [4.29, 0.59, 1.87, -0.89],
              [4.73, 0.87, 1.19, -1.98],
            ],
            reed,
            eggshell
          )
          b.beam([0.66, 0.19, -0.84], [1.3, 3.83, -1.27], 0.41, 0.46, bronze, alloy)
        },
        [s, 1, 1]
      )
      b.block([s * 5.61, 9.84, -0.61], [3.76, 1.11, 3.09], brick, glaze, 0.29, 0.69)
      pennant(b, [s * 4.79, 8.71, -6.17], 1.53, 3.87, brick, rand, PI)
    }
    b.block([0, 4.31, -2.87], [10.82, 4.25, 5.39], iron, BRASS, 0.47, 0.86)
    b.block([0, 7.84, -2.49], [8.29, 3.4, 4.16], brick, glaze, 0.44, 0.73)
    louver(b, [0, 8.16, -0.48], 6.57, 1.74, bronze, c, 12)
    b.at([0, 5.32, -5.69], PI, () => {
      b.block(zero, [6.53, 5.72, 0.93], brick, glaze, 0.29, 0.73)
      louver(b, [0, 1.23, 0.47], 4.69, 1.31, bronze, c, 11)
      b.block([0, 2.31, 0], [5.79, 0.41, 2.43], reed, glaze, 0.17, 0.93)
      for (let h of [-1.91, -1.36, -0.96, -0.49])
        b.block([0, h, 0.47], [5.57, 0.31, 0.51], bronze, alloy, 0.11, 0.86)
      for (let s of sides) piston(b, [s * 3.17, -2.41, 0.31], [s * 1.89, 2.31, 0.74], 0.27, iron, true)
    })
  })
  // Rear elevator shutters kick open on the return stroke. The rear
  // sector lands fourteen ticks after the forward sweep.
  for (let s of sides)
    q.piece(
      [s * 2.19, 4.19, -5.89],
      (b) => {
        b.beam(zero, [s * 3.57, 0, 0], 1.21, 0.46, bronze, alloy)
        for (let j = 0; j < 5; j++) {
          b.plate(
            [
              [0, 0],
              [0.91, -0.09],
              [0.81, 2.39],
              [0.07, 2.71],
            ].map(([x, y]) => [s * (x + j * 0.73), y]),
            -0.31,
            0.43,
            j % 2 ? orchard : brick,
            glaze,
            0.09
          )
          b.beam(
            [s * (0.44 + j * 0.73), 0.16, -0.57],
            [s * (0.44 + j * 0.73), 2.31, -0.57],
            0.14,
            0.14,
            c,
            FIRE,
            0.39
          )
          b.block([s * (0.44 + j * 0.73), 2.47, -0.34], [0.84, 0.27, 0.69], wire, alloy, 0.061)
        }
      },
      (p, a) => {
        const impact = a.until + 14
        const sweep = a.pattern === 'sweep' ? smooth(33, 4, impact) * smooth(-21, -6, impact) : 0
        p.rotation.order = 'YXZ'
        p.rotation.y =
          s * (0.21 + 0.98 * sweep) + Math.atan2(sin(a.rear), cos(a.rear)) * smooth(0.21, 0.77, sweep)
        p.rotation.x = sweep * (-0.31 - 0.74 * smooth(4, 0, impact))
        p.position.z = -5.91 - 2.84 * sweep
      }
    )
  const yoke = q.piece(
    [0, 5.67, 3.29],
    (b) => {
      for (let s of sides) {
        b.at([s * 6.36, 0, 0], 0, () => axle(b, 1.99, c, iron, 14, 'x'))
        b.beam([s * 6.45, 0, 0], [s * 5.41, 1, -5.04], 1.76, 1.67, bronze, alloy)
        piston(b, [s * 6.72, 0.6, -0.31], [s * 6.47, 3.98, -4.71], 0.44, brick, true)
      }
    },
    (p, a) => {
      const lever = ['sweep', 'cut', 'drill', 'rush'].includes(a.pattern)
      p.position.y = 5.71 + a.wind * (lever ? 2.51 : 0.44) - 0.16 * a.fire + 0.74 * a.phase
      p.position.z = 3.29 - a.wind * 0.67 + (lever ? 1.87 : 0.19) * a.fire
      p.rotation.y = a.pattern === 'sweep' || a.pattern === 'cut' ? -0.46 * a.wind + 0.41 * a.fire : 0
    }
  )
  for (let s of sides) {
    q.piece(
      [s * 2.74, 0, 0],
      (b) => drum(b, c),
      (p, a) => {
        p.rotation.order = 'ZXY'
        p.rotation.x = a.t * (s === 1 ? 1.24 : 1.19) + a.power * 1.07 + TAU * a.action
        p.rotation.z = s * a.phase * (1.012 + 0.28 * a.wind)
        p.position.x = s * (2.87 + a.phase * 3.21 + a.fire * 0.68)
      },
      yoke
    )
    const pipe = q.piece(
      [s * 2.16, 10.44, -2.71],
      (b) => {
        for (let j of [-1, 1]) manifold(b, [j * 1.09, 0, 0], 1.01, 4.53, c)
        b.disk(zero, 1.26, 4.61, bronze, alloy, 16, 'x')
        for (let z of [2.21, 3.03]) b.block([0, 0, z], [3.63, 0.63, 0.29], reed, glaze, 0.13)
        b.pipe(
          [
            [1.48, 0, 0.64],
            [2.01, 0.69, 1.56],
            [1.81, 1.13, 2.27],
            [1.11, 1.04, 3.94],
          ],
          0.163,
          bronze,
          alloy
        )
      },
      (p, a) => {
        const high = ['seeds', 'surge', 'flood', 'wake', 'windrow'].includes(a.pattern)
        p.rotation.order = 'YXZ'
        p.position.y = 10.64 + 1.79 * a.phase + 0.81 * a.wind
        p.rotation.x = -0.42 - (high ? 0.68 : 0.04) * a.power + a.fire * 0.27
        p.rotation.y = s * (0.147 + 0.26 * a.phase)
      }
    )
    for (let j of [-1, 1]) q.outlet(pipe, [j * 1.09, 0, 4.71], ['seeds', 'surge', 'flood', 'wake'])
  }
  q.piece(
    [0, 6.12, 0],
    (b) => {
      b.disk([0, 0, -1.17], 1.77, 4.93, garnet, glaze, 14, 'z')
      band(b, zero, 2.021, 0.91, iron, c, 'z', 16)
      drill(b, 1.99, 6.12, c, true)
    },
    (p, a) => {
      p.rotation.z = a.t * 3.12
      p.rotation.x = (a.pattern === 'drill' ? 0.43 : 0.12) * a.power
      p.position.z = -1.19 + a.phase * (5.29 + a.fire * 1.86)
      p.visible = a.phase > 0.12
    }
  )
}
// Hand wheels, coupled feed lines and a pressure regulator. Two slotted
// half-shells turn independently around the liquid-filled main receiver.
const fluid = 28
function handle(b, r, c) {
  b.at(
    zero,
    0,
    () => {
      b.ring(zero, 1, 0.123, 0.133, brick, glaze, 20, 'z')
      for (let i = 0; i < 5; i++)
        b.at(
          zero,
          0,
          () => {
            b.beam([0, 0.13, 0], [0.27, 0.93, 0], 0.143, 0.12, bronze, alloy, 0.64)
            b.block([0.24, 0.89, 0], [0.16, 0.31, 0.19], gilt, alloy)
          },
          1,
          0,
          (i * TAU) / 5
        )
      axle(b, 0.31, c, gilt, 9)
    },
    r
  )
}
function regulatorBox(b, c) {
  b.block([0, 0.31, 0], [2.51, 4.64, 1.73], orchard, glaze, 0.261, 0.87)
  for (let y of [-1.29, 1.34, 1.74]) b.block([0, y, 0], [2.61, 0.23, 1.93], bronze, alloy, 0.07, 0.93)
  b.at([0, 0.31, 0.99], 0, () => handle(b, 1.06, c))
  for (let s of sides)
    b.pipe(
      [
        [s * 1.09, 0.29, 0],
        [s * 1.48, 0.21, -0.27],
        [s * 1.57, -0.31, -0.87],
        [s * 1.31, -2.31, -1.91],
      ],
      0.27,
      bronze,
      alloy
    )
  louver(b, [0, -1.06, 0.97], 1.89, 0.44, gilt, c, 7)
}
export function reservoir(q, c) {
  q.spills = []
  q.tall = 21.2
  q.pivot = 8.41
  q.settle = 0.234
  q.piece(zero, (b) => {
    b.lathe(
      zero,
      [
        [2.41, 0.14],
        [4.77, 0.79],
        [5.51, 2.34],
        [5.49, 3.21],
        [4.31, 4.41],
        [3.69, 6.33],
        [3.84, 13.51],
        [3.04, 15.21],
        [0, 15.21],
      ],
      [gilt, iron, brick, bronze, orchard, coal, iron, casing],
      [alloy, BRASS, glaze, alloy, glaze, BRASS, BRASS, alloy],
      24
    )
    band(b, [0, 1.47, 0], 5.39, 0.87, iron, c, 'y', 24)
    band(b, [0, 3.36, 0], 5.56, 0.51, brick, c, 'y', 24)
    radial(b, 8, (i) => {
      const odd = i % 2
      b.pipe(
        [
          [0, 0.61, 5.21],
          [0, 1.03, 5.81],
          [0, 3.93, 6.16],
          [0, 4.51, 5.84],
          [0, 4.83, 4.57],
        ],
        0.51,
        bronze,
        alloy,
        9
      )
      if (odd)
        for (let s of sides)
          b.at(
            [s * 1.11, 1.36, 5.46],
            0,
            () => {
              fold(
                b,
                [
                  [-0.49, -0.66, 0.45, -0.48],
                  [0.54, -0.74, 0.83, 0.66],
                  [2.76, -0.72, 0.41, 0.21],
                  [4.17, -0.14, 0.12, -0.99],
                ],
                brine,
                eggshell
              )
            },
            [s, 1, 1]
          )
      for (let h of [1.72, 3.57]) b.disk([0, h, 5.73 + h * 0.09], 0.64, 0.39, gilt, alloy, 9)
      b.block([1.83, 2.21, 5.23], [0.47, 3.13, 0.69], bronze, alloy, 0.071, 0.82)
      b.at([0, 2.42, 6.33], 0, () => (odd ? handle(b, 0.93, c) : lens(b, zero, 0.96, bronze, c)))
    })
    b.disk([0, 13.39, 0], 2.21, 9.71, bronze, alloy, 18)
    radial(b, 4, () => {
      b.beam([0, 11.79, 3.21], [0, 16.97, 2.24], 0.83, 0.94, iron, BRASS)
      piston(b, [0, 11.11, 3.9], [0, 17.81, 2.69], 0.41, gilt, true)
    })
  })
  // Recess the moving glass slightly behind its brass meridians. A change
  // in charge drops the ballast toward the intake before the water hammer.
  q.piece(
    [0, 8.64, 0],
    (b) => {
      b.lathe(
        zero,
        [
          [3.63, -3.44],
          [4.31, -3.03],
          [4.92, -1.74],
          [5.031, 0.36],
          [4.91, 1.77],
          [4.53, 3.07],
          [3.42, 3.77],
        ],
        [brick, gilt, 0x31a4be, 0x419d97, 0x469d9f, gilt],
        [glaze, alloy, fluid, fluid, fluid, alloy],
        32
      )
      for (let y of [-3.17, -0.81, 1.98, 3.11]) {
        const r = Math.abs(y) > 3 ? 4.76 : 5.23
        b.ring([0, y, 0], r, 0.91, 0.27, bronze, alloy, 32)
        b.ring([0, y + 0.12, 0], r + 0.027, 0.28, 0.034, wire, alloy, 32)
      }
      radial(b, 12, (i) => {
        b.pipe(
          [
            [0, -3.69, 3.96],
            [0, -2.71, 4.97],
            [0, -1.41, 5.31],
            [0, 0.21, 5.46],
            [0, 2.14, 5.22],
            [0, 3.38, 4.36],
          ],
          0.194,
          bronze,
          alloy,
          8
        )
        if (i % 3 === 0) {
          b.block([0, 0.46, 5.39], [1.43, 4.77, 0.56], iron, BRASS, 0.11, 0.79)
          b.block([0, 0.19, 5.68], [0.54, 3.96, 0.19], brine, glaze, 0.046)
          b.block([0, 0.19, 5.79], [0.19, 3.31, 0.096], c, GLOW)
          for (let j = 0; j < 7; j++)
            b.block([0.31, -1.21 + j * 0.49, 5.81], [j % 2 ? 0.24 : 0.39, 0.061, 0.11], eggshell, glaze)
        }
      })
    },
    (p, a) => {
      p.position.y = 8.62 - 0.7 * a.power + 1.64 * a.phase
      p.rotation.y = a.t * 0.127 + a.wind * 0.223
    }
  )
  q.piece(
    [0, 16.39, 0],
    (b) => {
      b.lathe(
        zero,
        [
          [2.36, -2.81],
          [3.61, -2.56],
          [4.16, -2.11],
          [3.91, -1.27],
          [3.41, 0.69],
          [2.34, 1.13],
          [2.67, 1.79],
          [2.76, 2.21],
          [0.36, 2.23],
          [0, 1.67],
        ],
        [iron, bronze, brick, orchard, bronze, brick, gilt, reed, coal],
        [BRASS, alloy, glaze, glaze, alloy, glaze, alloy, alloy, BRASS],
        19
      )
      for (let h of [-1.41, -0.97, 0.53, 1.97])
        b.ring([0, h, 0], h < 0 ? 4.09 : h < 1 ? 3.63 : 2.99, 0.57, 0.256, h < 0 ? wire : gilt, alloy, 20)
      radial(b, 6, (i) => {
        tank(b, [0, -0.24, 3.71], 0.71, 3.59, c, i % 2 ? brick : orchard, 9)
        b.pipe(
          [
            [0, -0.74, 4.11],
            [0, 0.66, 4.11],
            [0, 1.71, 3.79],
            [0, 2.49, 3.22],
            [0, 2.71, 2.01],
            [0, 2.01, 1.56],
          ],
          0.251,
          bronze,
          alloy,
          7
        )
      })
      gear(b, [0, 2.34, 0], 1.66, 0.29, bronze, 'y', 16)
      b.disk([0, 2.83, 0], 0.59, 1.23, c, FIRE, 12)
      b.disk([0, 3.51, 0], 0.76, 0.47, gilt, alloy, 12)
    },
    (p, a) => {
      p.position.y = 16.33 + 2.97 * a.phase + (a.pattern === 'crush' ? 4.17 : 2.11) * a.wind - 1.31 * a.fire
      p.rotation.y = 0.53 * a.wind + a.t * 0.18
    }
  )
  const rim = q.piece(
    [0, 12.67, 0],
    (b) => {
      gear(b, zero, 5.84, 1.19, bronze, 'y', 30)
      b.ring(zero, 5.14, 2.51, 1.47, brick, glaze, 24)
      b.ring(zero, 4.71, 1.19, 1.54, gilt, alloy, 26)
    },
    (p, a) => {
      p.rotation.y = sin(a.t * 0.52) * (1 - a.power) + hingeAngle(a, a.t * 1.07, 1.07, a.phase)
      p.position.y = 12.61 - 0.52 * a.fire + 1.43 * a.wind - 5.69 * a.phase
    }
  )
  for (let i = 0; i < 6; i++) {
    const ram = q.piece(
      zero,
      (b) => {
        manifold(b, [0, 0, 4.71], 1.21, 3.89, c)
        b.beam([0, 1.04, 4.74], [0, 1.16, 7.81], 0.29, 0.41, gilt, alloy)
        for (let s of sides) piston(b, [s * 1.26, 0.41, 4.68], [s * 1.16, 0, 7.91], 0.23, bronze)
      },
      (p, a) => {
        const loft = ['seeds', 'mortar'].includes(a.pattern)
        p.rotation.order = 'YXZ'
        p.rotation.y = (i * PI) / 3
        p.rotation.x = 0.31 + 0.11 * sin(a.t * 1.7 + i) - a.wind * (loft ? 0.64 : 0.13) + a.fire * 0.17
        p.position.set(...around((i * PI) / 3, a.phase * 2.26 + 0.62 * a.power))
      },
      rim
    )
    q.spills.push(q.outlet(ram, [0, 0, 8.84]))
  }
  for (let i = 0; i < 4; i++) {
    const beta = (i * PI) / 2 + PI / 4
    q.piece(
      zero,
      (b) => {
        b.at([0, 0, 6.39], 0, () => regulatorBox(b, c))
        b.beam([0, -0.71, 3.17], [0, -0.11, 6.42], 0.83, 0.89, bronze, alloy)
        b.pipe(
          [
            [0, -0.13, 6.78],
            [0, 1.87, 6.78],
            [0, 3.13, 6.47],
            [0, 3.67, 6.21],
            [0, 3.84, 4.27],
            [0, 4.14, 3.21],
          ],
          0.47,
          bronze,
          alloy,
          9
        )
        for (let s of sides) {
          b.beam([s * 0.91, -1.49, 6.43], [s * 1.32, -3.21, 6.12], 0.66, 0.81, brick, glaze, 0.74)
          b.at([s * 1.32, -3.14, 6.21], 0, () => axle(b, 0.73, c, iron, 9, 'x'))
          piston(b, [s * 0.91, -1.62, 6.36], [s * 1.31, -3.31, 6.73], 0.24, bronze)
        }
        b.at([0, 2.54, 6.61], 0, () => handle(b, 1.29, c))
      },
      (p, a) => {
        p.rotation.order = 'YXZ'
        const yaw = beta - hingeAngle(a, a.t * 0.31, 0.31, a.phase)
        p.rotation.y = yaw
        p.rotation.x = -0.14 * a.wind - 0.49 * a.phase
        p.position.set(...around(yaw, 1.64 * a.phase, 4.61 + a.phase * 5.41 + a.wind * 1.17))
      }
    )
  }
}
// A wind governor mounted between two independent windlasses. The drive
// mast tilts bodily until the axial wind runs through both sets of sails.
function windShaft(b, c) {
  b.lathe(
    zero,
    [
      [0.18, -8.69],
      [1.33, -7.93],
      [2.24, -6.47],
      [1.95, -5.63],
      [1.71, -3.91],
      [3.76, -2.17],
      [3.02, -1.1],
      [3.74, 0.13],
      [3.31, 1.91],
      [2.41, 3.17],
      [1.31, 4.81],
      [1.12, 7.94],
      [0, 9.71],
    ],
    [gilt, brick, gold, garnet, orchard, bronze, coal, brine, gilt, orchard, bronze, wire],
    [alloy, glaze, alloy, glaze, glaze, alloy, BRASS, glaze, alloy, glaze, alloy, alloy],
    16
  )
  for (let y of [-6.89, -5.61, -3.87, -1.81, 2.31, 5.61, 6.43]) {
    const r = y < -5 ? 2.17 : y > 4 ? 1.94 : y < -3 ? 2.41 : 3.76
    b.ring([0, y, 0], r, 0.81, 0.461, bronze, alloy, 24)
    b.ring([0, y - 0.11, 0], r + 0.12, 0.28, 0.127, reed, alloy, 24)
  }
  radial(b, 8, (j) => {
    const z = 3.51
    b.pipe(
      [
        [0, -5.9, 1.861],
        [0, -4.17, 2.36],
        [0, -1.78, 4.02],
        [0, -0.71, 4.09],
        [0, 1.31, 4.16],
        [0, 3.71, 2.41],
        [0, 5.32, 1.69],
      ],
      0.163,
      gilt,
      alloy,
      7
    )
    b.block([0, 0.24, z], [1.26, 3.76, 0.91], coal, BRASS, 0.112, 0.61)
    b.block([0.31, 0.04, 4.03], [0.136, 2.74, 0.091], c, GLOW)
    b.block([-0.31, 0.04, 4.03], [0.136, 2.74, 0.091], c, GLOW)
    b.beam([0, -4.14, 1.67], [0, -1.87, 3.67], 0.669, 0.41, orchard, glaze, 0.83)
    b.at([0, -2.94, 2.96], 0, () => lens(b, zero, 0.51, bronze, c), 1, 0.63)
    if (j % 2 === 0)
      for (let s of sides)
        b.beam([s * 0.29, 3.29, 2.69], [s * 0.19, 5.89, 1.57], 0.27, 0.31, brick, glaze, 0.51)
  })
  for (let s of sides)
    b.at(
      [0, s * 7.84, 0],
      0,
      () => {
        b.ring(zero, 1.98, 0.49, 0.93, bronze, alloy, 15)
        b.ring(zero, 1.51, 0.19, 0.71, c, GLOW, 15)
        b.at([0, 0.4, 0], 0, () => lens(b, zero, 1.61, bronze, c, true), 1, -PI * 0.5)
        radial(b, 8, () => {
          b.beam([0, 0.097, 1.79], [-0.47, 1.31, 1.51], 0.61, 0.71, brick, glaze, 0.34)
        })
      },
      1,
      s === 1 ? 0 : PI
    )
}
function canvas(b, s, c) {
  const r = s > 0 ? 10.78 : 8.73
  b.ring(zero, 3.26, 1.79, 0.83, bronze, alloy, 23)
  b.ring(zero, 2.83, 0.21, 0.97, c, GLOW, 23)
  b.ring(zero, 3.91, 0.191, 0.51, iron, BRASS, 32)
  b.ring(zero, r * 0.71, 0.091, 0.123, gilt, alloy, 48)
  radial(b, 7, (j) => {
    scoop(b, r, 3.61, (j + 1) % 3 === 0 ? orchard : s === 1 ? brick : garnet, j)
    b.beam([0, 0, 2.19], [r * 0.17, 0.71, r * 0.81], 0.24, 0.31, bronze, alloy, 0.49)
    const p = [0.29, 0.43, r * 0.709]
    b.block(p, [0.57, 0.97, 0.49], brick, glaze, 0.11, 0.86)
    b.disk(plus(p, [0, 0.47, 0]), 0.219, 0.131, wire, alloy, 7)
    b.block([0.41, 0.16, 3.11], [1.04, 1.49, 1.16], iron, BRASS, 0.151)
    b.at([0.41, 0.861, 3.16], 0, () => lens(b, zero, 0.52, bronze, c), 1, -PI / 2)
    b.at([0.41, -0.49, 3.12], 0, () => lens(b, zero, 0.49, bronze, c), 1, PI / 2)
    b.beam([0, 0.39, r * 0.37], [0.47, 0.77, r * 0.94], 0.081, 0.096, c, GLOW, 0.51)
    b.beam([0.37, 0.69, r * 0.69], [1.81, -0.13, r * 1.04], 0.34, 0.18, steel, BLADE, 0.13)
  })
}
export function regulator(q, c) {
  q.tall = 20.39
  q.pivot = 9.54
  q.float = 0.91
  q.settle = 0.071
  const mast = q.piece(
    [0, 9.63, 0],
    (b) => windShaft(b, c),
    (p, a) => {
      p.rotation.order = 'YXZ'
      p.rotation.z = 0.11 * sin(a.t * 0.87) - 0.21 * a.wind + 0.17 * a.fire
      p.rotation.x = 0.079 + 0.086 * sin(a.t * 0.61) + 1.33 * a.phase + 0.081 * a.power
      p.position.y = 9.64 + 3.53 * smooth(0.11, 0.73, a.phase) + 0.69 * a.wind
      q.frameHeight = q.tall + 6.03 * a.phase
    }
  )
  // The drive platform transmits torque to the suspended windlass.
  // Its rim sits at the mechanical hit boundary, in reach of melee tools
  // even when the sail assembly is tilted into its upper position.
  const base = q.piece(
    [0, 1.07, 0],
    (b) => {
      b.ring(zero, 7.49, 0.66, 0.69, iron, BRASS, 42)
      b.ring(zero, 7.59, 0.14, 0.11, gilt, alloy, 42)
      b.ring(zero, 6.97, 0.13, 0.76, c, GLOW, 42)
      b.ring(zero, 4.46, 0.56, 0.63, bronze, alloy, 28)
      radial(b, 7, (i) => {
        for (let d of [-1, 1]) {
          b.beam([d * 0.29, 0, 4.23], [d * 1.1, 0, 6.91], 0.29, 0.43, bronze, alloy, 0.76)
          b.block([d * 0.34, 0.51, 6.81], [0.17, 1.69, 0.29], orchard, glaze, 0.066, 0.64)
        }
        b.block([0, 0, 7.37], [1.11, 1.31, 1.12], brick, glaze, 0.14, 0.79)
        b.block([0, 0.23, 7.39], [1.29, 0.18, 1.07], wire, alloy)
        lens(b, [0, -0.11, 7.93], 0.37, bronze, c)
        lantern(b, [0, 0.97, 6.89], 0.27, 1.19, c)
        arcPlate(b, 0.122, 0.737, 7.69, 0.74, 0.89, i % 2 === 0 ? brick : bronze, 5, glaze)
      })
    },
    (p, a) => {
      p.rotation.y = -a.t * 0.19 - 0.16 * a.wind
      p.position.y = 1.07 + 0.06 * sin(a.t * 2.71) + 0.21 * a.power
    },
    q.root
  )
  q.stays = Array.from({ length: 7 }, (_, i) => group(base, around((i * TAU) / 7, 6.89, 1.49)))
  q.shaft = mast
  for (let s of sides) {
    const vanes = q.piece(
      [0, s * 5.11, 0],
      (b) => canvas(b, s, c),
      (p, a) => {
        p.rotation.order = 'ZXY'
        p.position.y = s * (5.11 + 0.46 * a.wind - 0.41 * a.fire)
        p.rotation.y = s * (a.t * (s === 1 ? 0.83 : 1.21) + 0.71 * a.power + TAU * a.action)
        p.rotation.x = s * (0.061 * sin(a.t) + 0.137 * a.wind)
        p.rotation.z = 0.131 * sin(a.t * 0.49) + s * a.phase * 0.052
      },
      mast
    )
    // Each rack has its own launch ports mounted on the rotating race.
    for (let j = 0; j < 3; j++)
      q.outlet(vanes, around((TAU * (j * 2)) / 7, 3.11, 0.86 * s), [
        'salvo',
        'barrage',
        'arc',
        'chains',
        'downburst',
      ])
  }
}
