import { fold } from './fittings.js'
import {
  group,
  zero,
  plus,
  random,
  cos,
  sin,
  PI,
  TAU,
  clamp,
  smooth,
  mix,
  tint,
  GLOW,
  FIRE,
} from '../form.js'
import { iron, bronze, black, gold } from './metals.js'
import { pennant, arch, spire, cable } from '../monuments.js'
import { gilt, radial, lantern, piston, louver, pin, barrel, track, axle, hingeAngle } from './rig.js'
import { shell, spline, glaze, inlay, alloy } from '../constructs/workshop.js'
import { nozzle } from './parts.js'
const sides = [-1, 1]
const lithic = 0x63565a

import {
  broken,
  molding,
  gauge,
  liner,
  ochre,
  chalk,
  silt,
  verdigris,
  blueblack,
  port,
  brick,
  lintel,
  ore,
  quarry,
} from './masonry.js'

// Fold the bronze mounting around a long painted keystone. This section
// repeats on the small escort, the retaining gate and the main battlement.
function key(b, p, s, k) {
  b.at(
    p,
    0,
    () => {
      fold(
        b,
        [
          [-0.71, -0.16, 0.071, -0.04],
          [-0.17, -0.26, 0.28, 0.04],
          [0.9, -0.23, 0.31, 0],
          [1.29, -0.04, 0.37, -0.16],
          [1.41, 0.19, 0.32, -0.22],
        ],
        brick,
        chalk
      )
      b.beam([0.03, -0.36, 0.128], [0.03, 0.71, 0.119], 0.051, 0.054, lintel, alloy, 0.76)
    },
    [s * k, k, k]
  )
}
function gateLeaf(b, c, s) {
  key(b, [s * 1.46, 1.13, 0.56], s, 0.784)
  const edge = [
    [0.027, -1.74],
    [1.326, -1.79],
    [1.761, -1.26],
    [1.879, -1.16],
    [1.879, 1.414],
    [1.632, 1.774],
    [0.827, 2.1],
    [0.029, 2.306],
  ]
  const form = (k, v = 0) => edge.map(([x, y]) => [s * (0.911 + (x - 0.911) * k), k * y + v])
  b.plate(form(1), 0, 0.471, port, alloy, 0.079)
  b.plate(form(0.961), 0.21, 0.119, bronze, alloy, 0.046)
  b.plate(form(0.87), 0.273, 0.139, chalk, quarry, 0.048)
  b.plate(form(0.76, 0.043), 0.336, 0.087, verdigris, alloy, 0.033)
  const rng = random(7731 + s)
  b.at([s * 0.971, 0.036, 0.412], 0, () =>
    broken(b, 1.139, 2.81, 0.161, tint(chalk, s === 1 ? 0.93 : 1.136), rng, true)
  )
  for (let j of [-1, 1]) {
    b.at([s * (0.913 + j * 0.586), 0, 0.467], 0, () => {
      b.block(zero, [0.184, 2.81, 0.207], ore, alloy, 0.032, 0.913)
      b.block([0, 0.191, 0.121], [0.061, 2.19, 0.033], j > 0 ? lintel : c, j > 0 ? inlay : GLOW)
      for (let v of sides) pin(b, [0, 1.216 * v, 0.136], 0.061, bronze)
    })
  }
  for (let j = 0; j < 3; j++)
    b.beam(
      [s * 0.439, 0.31 - j * 0.331, 0.52],
      [s * 1.381, 0.611 - j * 0.331, 0.531],
      0.13,
      0.091,
      j === 1 ? port : gilt,
      alloy,
      0.69
    )
  for (let j = 0; j < (s > 0 ? 3 : 2); j++) {
    const x = s * (0.63 + j * 0.269)
    b.block([x, 1.206 - 0.14 * j, 0.49], [0.173, 0.616, 0.239], j === 0 ? bronze : port, alloy, 0.042, 0.94)
    b.block([x, 1.216 - 0.14 * j, 0.617], [0.081, 0.326, 0.037], j % 2 ? gilt : ochre, alloy)
  }
  b.beam([s * 0.59, -1.373, 0.511], [s * 1.29, -1.371, 0.511], 0.279, 0.103, port, alloy, 0.91)
  pin(b, [s * 1.134, -1.373, 0.581], 0.106, bronze)
  b.block([s * 0.121, 0.031, 0.391], [0.161, 3.773, 0.231], liner, alloy, 0.044)
  b.block([s * 0.049, 0.031, 0.534], [0.068, 3.371, 0.107], c, GLOW)
  b.beam([s * 1.719, -1.19, 0.313], [s * 1.716, 1.286, 0.32], 0.219, 0.231, iron, alloy, 0.86)
  for (let u of sides) {
    b.block([s * 1.677, 1.323 * u, 0.261], [0.397, 0.334, 0.41], bronze, alloy, 0.05)
    pin(b, [s * 1.677, 1.323 * u, 0.473], 0.131, port)
  }
  b.at([s * 0.929, 0, -0.261], PI, () => {
    b.beam([0, -1.66, 0], [0, 1.729, 0], 0.317, 0.36, bronze, alloy, 0.78)
    gauge(b, 0.547, c)
    for (let v of sides)
      b.beam([v * 0.711, -0.997, 0.09], [v * 0.146, -0.12, 0.116], 0.151, 0.143, ore, alloy)
  })
}

export function ward(q, c) {
  q.tall = 4.37
  q.pivot = 1.9
  q.settle = 0.34
  q.piece(zero, (b) => {
    for (let s of sides) track(q, b, [s * 1.071, 0.589, 0], 0.59, 3.28, 1.13, liner)
    b.block([0, 1.21, -0.131], [2.911, 1.207, 2.31], port, alloy, 0.179, 0.79)
    b.block([0, 2.019, -0.411], [1.694, 1.439, 1.829], lithic, quarry, 0.271, 0.841)
    b.at([0, 2.52, -0.411], 0, () => molding(b, 1.63, 1.84, silt))
    b.at([0, 1.68, -0.411], 0, () => molding(b, 2.19, 1.79, silt))
    for (let s of sides) b.block([s * 0.619, 3.16, -0.357], [0.259, 1.247, 0.919], silt, quarry, 0.037)
    b.at([0, 3.03, -0.344], 0, () => arch(b, 1.15, 0.98, 1.31, silt, 1))
    b.at([0, 3.07, -0.391], PI, () => gauge(b, 0.754, c))
    b.at([0, 1.347, -1.379], PI, () => louver(b, zero, 1.47, 0.69, liner, c))
    for (let s of sides) {
      piston(b, [s * 1.471, 1.31, -0.919], [s * 0.569, 2.93, -0.21], 0.127, bronze)
      b.at([s * 0.821, 2.399, 0.691], 0, () => axle(b, 0.427, c, ore))
      pennant(b, [s * 0.942, 2.837, -0.74], 0.623, 1.481, brick, random(376 + s), s * 1.88)
      b.at([s * 1.689, 1.03, 0.11], (s * PI) / 2, () => gauge(b, 0.37, c))
    }
  })
  const bolt = q.piece(
    [0, 1.593, 0.281],
    (b) => {
      b.disk([0, 0, 0.66], 0.427, 1.87, bronze, alloy, 12, 'z')
      b.at([0, 0, 0.596], 0, () => barrel(b, 0.471, 1.83, port, c, true))
    },
    (p, a) => {
      p.position.z = 0.281 + 0.879 * a.wind - 0.431 * a.fire
      p.position.y = 1.593 + 0.39 * a.wind
      p.rotation.z = a.t * 0.76 + a.wind * 1.571
    }
  )
  q.outlet(bolt, [0, 0, 2.39], ['lance'])
  for (let s of sides) {
    const half = q.piece(
      [s * 0.191, 1.987, 1.866],
      (b) => {
        gateLeaf(b, c, s)
        b.disk([s * 0.937, 0, -0.861], 0.239, 1.571, liner, alloy, 8, 'z')
        for (let i = 0; i < 2; i++)
          b.ring([s * 0.937, 0, -0.71 - i * 0.391], 0.31, 0.09, 0.169, bronze, alloy, 9, 'z')
      },
      (p, a) => {
        const flare = a.pattern === 'lance',
          charge = a.pattern === 'barricade'
        p.rotation.order = 'YXZ'
        p.rotation.y = s * (0.293 - (charge ? 0.473 : 0.141) * a.wind + 0.811 * a.stun)
        p.rotation.z = -s * (0.179 * a.wind + 0.39 * a.breakOpen)
        p.position.z = 1.866 + a.wind * 0.317 + a.fire * (flare ? 0.071 : 1.07)
        p.position.x = s * (0.231 + (flare ? 0.61 : 0.346) * a.wind + 0.397 * a.stun)
        p.position.y = 1.987 + (0.239 + (charge ? 0 : 0.533)) * a.wind
      }
    )
    q.outlet(half, [s * 0.917, 0.91, 0.471], ['barricade', 'slam'])
  }
}

function flangedRim(b, r, w, c, n, detail = false) {
  b.at(zero, 0, () => {
    const spans = [
      [0.79, -0.303],
      [0.817, -0.533],
      [0.937, -0.593],
      [0.983, -0.396],
      [0.983, 0.396],
      [0.937, 0.593],
      [0.817, 0.533],
      [0.79, 0.303],
      [0.79, -0.303],
    ]
    b.lathe(
      zero,
      spans.map(([u, v]) => [r * u, w * v]),
      [iron, bronze, silt, iron, bronze, gold, iron, port],
      alloy,
      n * 2,
      'x'
    )
    for (let s of sides) b.ring([s * w * 0.534, 0, 0], r * 0.873, 0.041 * r, w * 0.091, c, GLOW, n * 2, 'x')
    for (let j = 0; j < n; j++)
      b.at(
        zero,
        0,
        () => {
          b.block(
            [0, r * 0.977, 0],
            [w * 0.973, r * 0.071, (4.91 * r) / n],
            j % 3 ? port : liner,
            alloy,
            r * 0.017
          )
          for (let s of sides) {
            b.block([s * 0.553 * w, r * 0.919, 0], [0.136 * w, 0.157 * r, (0.913 * r) / n], bronze, alloy)
            if (detail) pin(b, [s * 0.629 * w, r * 0.913, 0], 0.039 * r, iron, 'x')
          }
          if (j % 2 === 0) {
            b.beam([0, r * 0.234, 0], [0, r * 0.856, 0.097 * r], w * 0.713, 0.127 * r, liner, alloy, 1.14)
            b.beam(
              [0.31 * w, r * 0.369, 0],
              [0.31 * w, 0.834 * r, 0.097 * r],
              0.143 * w,
              0.041 * r,
              ochre,
              alloy,
              0.52
            )
            b.beam(
              [-0.31 * w, r * 0.369, 0],
              [-0.31 * w, 0.834 * r, 0.097 * r],
              0.143 * w,
              0.041 * r,
              ochre,
              alloy,
              0.52
            )
          }
        },
        1,
        (TAU * j) / n
      )
    b.disk(zero, 0.389 * r, w * 1.481, iron, alloy, n, 'x')
    for (let s of sides) b.at([s * w * 0.727, 0, 0], (s * PI) / 2, () => gauge(b, 0.361 * r, c, detail))
  })
}
export function dispatch(q, c) {
  q.tall = 3.33
  q.pivot = 1.371
  q.settle = 0.37
  q.piece(
    [0, 1.47, 0],
    (b) => flangedRim(b, 1.46, 0.693, c, 14),
    (p, a) => {
      p.rotation.x = a.travel / 1.46 + a.power * 0.379
    }
  )
  const gun = q.piece(
    [0, 1.497, 0],
    (b) => {
      for (let s of sides)
        b.at(
          [s * 0.549, 0.11, 0.79],
          0,
          () => {
            fold(
              b,
              [
                [-0.53, 0.01, 0.27, 0.741],
                [0.09, -0.26, 0.39, 0.41],
                [0.79, -0.21, 0.41, -0.42],
                [1.43, -0.11, 0.26, -1.48],
                [1.96, 0.08, 0.19, -2.36],
              ],
              brick,
              chalk
            )
          },
          [s, 1, 1]
        )
      b.at([0, 0, 1.397], 0, () => barrel(b, 0.457, 1.819, port, c, true))
      for (let s of sides) {
        b.at([0.737 * s, 0, 0], (s * PI) / 2, () => {
          const form = [
            [-2.647, -0.036],
            [-1.997, -0.23],
            [-0.541, -0.393],
            [0.126, -0.453],
            [1.89, -0.199],
            [2.337, 0.379],
            [1.786, 0.356],
            [1.11, 0.26],
            [-0.117, 0.5],
            [-1.639, 0.239],
          ]
          b.plate(
            form.map(([u, v]) => [u * s, v]),
            0,
            0.427,
            port,
            alloy,
            0.067
          )
          b.plate(
            form.map(([u, v]) => [u * s * 0.923, v * 0.89]),
            0.217,
            0.143,
            chalk,
            quarry,
            0.081
          )
          b.beam([-0.41 * s, -0.27, 0.298], [-2.39 * s, 0.001, 0.291], 0.096, 0.037, gilt, alloy, 0.47)
          b.beam([-0.401 * s, -0.114, 0.301], [-2.31 * s, 0.073, 0.316], 0.071, 0.038, c, GLOW, 0.331)
          b.beam([1.94 * s, -0.07, 0.299], [0.39 * s, -0.21, 0.317], 0.149, 0.068, bronze, alloy, 0.72)
          b.at([0, 0, 0.351], 0, () => gauge(b, 0.464, c))
          b.plate(
            [
              [0.873 * s, 0.349],
              [1.867 * s, 0.018],
              [2.674 * s, 1.829],
              [2.494 * s, 1.881],
              [1.467 * s, 0.917],
            ],
            -0.173,
            0.129,
            bronze,
            alloy,
            0.09
          )
          b.plate(
            [
              [1.258 * s, 0.329],
              [1.789 * s, 0.211],
              [2.469 * s, 1.734],
              [2.249 * s, 1.48],
            ],
            -0.067,
            0.119,
            brick,
            alloy,
            0.08
          )
          b.beam([s * 1.611, 0.709, 0.114], [s * 2.417, 1.687, 0.099], 0.053, 0.141, lintel, inlay, 0.29)
        })
        b.beam([s * 0.87, -0.09, 1.539], [s * 0.301, -0.08, 2.479], 0.426, 0.613, liner, alloy, 0.63)
        b.beam([s * 0.813, -0.07, -2.011], [s * 0.141, -0.07, -2.434], 0.26, 0.381, bronze, alloy, 0.63)
      }
      b.at([0, 0, -1.579], PI, () => nozzle(b, 0.473, 1.249, c))
    },
    (p, a) => {
      p.rotation.x = (a.rush ? 0.136 : -0.16) * a.wind + 0.19 * a.fire
      p.position.z = a.fire * 0.419 - a.wind * 0.17
    }
  )
  q.outlet(gun, [0, 0, 3.19], ['ricochet', 'arc'])
  q.outlet(gun, [0, 0, -2.691], ['rush'])
}

function shuttle(b, c) {
  b.lathe(
    zero,
    [
      [0, -1.071],
      [0.31, -0.71],
      [0.38, -0.64],
      [0.401, -0.49],
      [0.311, -0.437],
      [0.331, 0.471],
      [0.411, 0.51],
      [0.39, 0.669],
      [0.24, 0.913],
      [0, 1.111],
    ],
    [bronze, ochre, liner, bronze, c, gilt, liner, port, ochre],
    [alloy, alloy, alloy, alloy, FIRE, alloy, alloy, alloy, alloy],
    10
  )
  radial(b, 5, () => {
    b.beam([0, -0.61, 0.33], [0, 0.64, 0.351], 0.114, 0.136, bronze, alloy, 0.67)
    b.block([0, 0, 0.39], [0.187, 0.29, 0.081], port, alloy, 0.03)
  })
  b.ring([0, 0, 0], 0.436, 0.169, 0.139, ore, alloy, 10)
}
// A portable cable loom. Its traveller winds a lattice on the frame. The
// two suspended spools spread apart to feed a repair or a cutting beam.
export function loom(q, c) {
  q.tall = 4.77
  q.pivot = 2.67
  q.float = 0.51
  q.settle = 0.39
  q.thread = []
  q.piece(zero, (b) => {
    for (let s of sides) {
      key(b, [s * 1.126, 3.19, 0.41], s, 1.01)
      b.at([s * 0.981, 2.411, 0], (s * PI) / 2, () => {
        b.plate(
          [
            [-0.412, -1.41],
            [-0.207, -1.77],
            [0.464, -1.013],
            [0.343, 1.39],
            [-0.246, 1.77],
            [-0.576, 1.36],
          ],
          0,
          0.34,
          silt,
          quarry,
          0.091
        )
        b.plate(
          [
            [-0.246, -1.107],
            [0.121, -0.887],
            [0.16, 1.083],
            [-0.271, 1.367],
          ],
          0.173,
          0.13,
          verdigris,
          alloy,
          0.051
        )
        b.beam([0.41, -1.28, 0.179], [0.29, 1.373, 0.196], 0.124, 0.133, gilt, alloy, 0.89)
        for (let u of sides) b.at([0, u * 1.036, 0.21], 0, () => gauge(b, 0.361, c))
      })
      b.block([0, 2.49 + s * 1.239, 0], [2.437, 0.433, 0.97], liner, alloy, 0.072)
      b.at([0, 2.49 + s * 1.391, 0], 0, () => molding(b, 2.438, 1.081, port, 0.91))
      b.at([s * 0.923, 1.311, -0.01], s * PI * 0.61, () =>
        pennant(b, zero, 0.573, 1.49, brick, random(191 + s))
      )
    }
    b.block([0, 2.797, -0.249], [1.747, 2.431, 0.251], blueblack, alloy, 0.079)
    b.at([0, 2.391, -0.41], PI, () => broken(b, 1.59, 2.107, 0.249, chalk, random(271), true))
    b.at([0, 2.617, -0.56], PI, () => gauge(b, 0.46, c))
    for (let j = -3; j <= 3; j++) {
      b.pipe(
        [
          [j * 0.259, 3.94, 0.314],
          [j * 0.241, 3.17, 0.39],
          [j * 0.197, 1.23, 0.497],
        ],
        j % 2 ? 0.027 : 0.036,
        j % 2 ? c : gilt,
        j % 2 ? GLOW : alloy,
        5
      )
    }
    b.at([0, 3.681, -0.092], 0, () => {
      b.ring([0, 0, 0], 0.764, 0.251, 0.581, port, alloy, 16, 'z', -PI / 2, PI / 2)
      b.ring([0, 0, 0.314], 0.621, 0.091, 0.094, bronze, alloy, 16, 'z', -PI / 2, PI / 2)
    })
    b.disk([0, 0.94, 0], 0.622, 0.254, bronze, alloy, 12)
    b.disk([0, 0.64, 0], 0.351, 0.427, c, FIRE, 10)
    b.ring([0, 0.751, 0], 0.69, 0.281, 0.21, port, alloy, 12)
  })
  const reader = q.piece(
    [0, 2.211, 0.619],
    (b) => {
      b.block(zero, [2.07, 0.291, 0.29], bronze, alloy, 0.053)
      b.disk([0, 0, 0.091], 0.61, 0.347, port, alloy, 12, 'z')
      b.at([0, 0, 0.373], 0, () => gauge(b, 0.587, c))
      b.ring([0, 0, 0.47], 0.426, 0.1, 0.097, gold, alloy, 6, 'z')
      for (let s of sides) b.block([s * 0.921, 0, 0.196], [0.217, 0.319, 0.233], silt, quarry, 0.04)
    },
    (p, a) => {
      p.position.y = mix(2.49 + 0.629 * sin(a.t * 2.67), a.pattern === 'mend' ? 3.12 : 2.466, a.power)
      p.position.z = 0.613 + a.wind * 0.411 - 0.233 * a.fire
    }
  )
  q.outlet(reader, [0, 0, 0.539], ['grid', 'beam', 'mend'])
  q.thread.push(group(reader, [0, 0, 0.41]))
  for (let s of sides) {
    const arm = q.piece(
      [s * 1.043, 3.491, 0],
      (b) => {
        b.beam(zero, [s * 0.761, 0.13, 0.173], 0.311, 0.431, ore, alloy, 0.54)
        b.beam([s * 0.127, 0.181, 0.19], [s * 0.729, 0.327, 0.171], 0.066, 0.099, ochre, alloy)
        b.at([s * 0.769, 0.161, 0.164], 0, () => axle(b, 0.227, c, bronze))
        b.pipe(
          [
            [s * 0.769, 0.196, 0.147],
            [s * 0.769, -0.617, 0.129],
          ],
          0.066,
          port,
          alloy
        )
      },
      (p, a) => {
        const mend = a.pattern === 'mend'
        p.rotation.z = s * (0.167 * sin(a.t * 2.68 + s) + a.power * (mend ? 0.79 : 0.517))
        p.rotation.x = -a.wind * (mend ? 0.366 : 0.96) + a.fire * 0.24
      }
    )
    const spool = q.piece(
      [s * 0.769, -1.404, 0.13],
      (b) => shuttle(b, c),
      (p, a) => (p.rotation.y = s * (a.t * 2.716 + 2.59 * a.power)),
      arm
    )
    q.thread.push(group(spool, [0, 0, 0]))
    q.outlet(spool, zero, ['mend', 'grid'])
  }
}

// The ordinary gate shield has just two door leaves. The avenue version
// carries a mobile section of roadway, with a retractable lane separator
// and the red signal vanes from the old freight network.
function signal(b, c, s) {
  const edge = [
    [0.11, -1.411],
    [3.341, -1.417],
    [3.623, -1.211],
    [3.633, -0.44],
    [3.373, 1.383],
    [0.119, 1.253],
  ]
  const shape = (k) => edge.map(([x, y]) => [s * (1.71 + k * (x - 1.71)), y * k])
  b.plate(shape(1), 0, 0.766, port, alloy, 0.079)
  b.plate(shape(0.916), 0.347, 0.174, bronze, alloy, 0.049)
  b.plate(shape(0.847), 0.399, 0.231, silt, quarry, 0.036)
  b.at([s * 1.833, 0, 0.51], 0, () => broken(b, 2.667, 1.94, 0.177, chalk, random(s + 67), true))
  for (let j = 0; j < 3; j++) {
    const x = 0.363 + j * 0.891
    const mark = [
      [x, -0.96],
      [x + 0.491, -0.96],
      [x + 1.141, -0.199],
      [x + 0.719, 0.994],
      [x + 0.271, 0.994],
      [x + 0.601, -0.147],
    ]
    b.plate(
      mark.map(([u, v]) => [s * u, v]),
      0.581,
      0.114,
      brick,
      alloy,
      0.069
    )
  }
  for (let j of sides) {
    b.block([s * 1.829, j * 1.036, 0.57], [3.14, 0.244, 0.246], port, alloy, 0.048)
    b.block([s * 1.829, j * 1.036, 0.721], [2.469, 0.079, 0.07], j === 1 ? c : gilt, j === 1 ? GLOW : alloy)
    for (let x of [0.427, 3.27]) pin(b, [s * x, j * 1.036, 0.727], 0.114, bronze)
  }
  b.block([s * 3.43, -0.07, 0.179], [0.411, 2.83, 0.876], liner, alloy, 0.113, 0.77)
  b.at([s * 3.477, 0, 0.697], 0, () => gauge(b, 0.311, c))
  b.beam([s * 0.231, 0, -0.31], [s * 3.13, 0, -0.44], 0.731, 0.779, liner, alloy, 0.719)
  piston(b, [s * 1.67, -0.47, -0.43], [s * 3.34, -0.517, -0.44], 0.211, bronze)
}

function crossing(q, c) {
  q.tall = 8.63
  q.pivot = 3.83
  q.settle = 0.27
  q.piece(zero, (b) => {
    b.block([0, 2.34, -0.24], [6.01, 1.14, 5.211], silt, quarry, 0.31, 0.86)
    b.at([0, 2.813, -0.24], 0, () => molding(b, 5.231, 4.74, port, 1.66))
    b.at([0, 2.19, -0.74], 0, () => arch(b, 3.11, 4.77, 2.716, chalk, 1))
    b.block([0, 7.133, -0.74], [4.631, 0.831, 3.71], verdigris, alloy, 0.27)
    b.at([0, 7.473, -0.741], 0, () => molding(b, 4.48, 3.191, liner, 1.67))
    b.at([0, 6.571, -2.221], PI, () => gauge(b, 0.911, c, true))
    for (let s of sides) {
      key(b, [s * 1.86, 6.74, 1.28], s, 1.38)
      track(q, b, [s * 2.03, 0.976, 0], 0.97, 5.793, 1.77, liner, true)
      b.at([s * 2.233, 0, -0.716], (s * PI) / 2, () => {
        b.plate(
          [
            [-2.036, 2.21],
            [-0.761, 6.97],
            [1.26, 7.179],
            [1.779, 2.78],
          ],
          0,
          1.471,
          silt,
          quarry,
          0.089
        )
        b.at([0.091, 4.673, 0.716], 0, () => broken(b, 1.63, 3.49, 0.227, chalk, random(s + 280), true))
        b.at([0.231, 3.966, 0.889], 0, () => gauge(b, 0.639, c, true))
        b.beam([-1.671, 2.576, 0.726], [-0.646, 6.591, 0.767], 0.296, 0.252, verdigris, alloy, 0.64)
        b.block([0, 2.621, 0.611], [4.53, 0.441, 0.78], bronze, alloy, 0.063)
      })
      for (let z of [0.63, -2.147]) {
        b.block([s * 1.831, 4.467, z], [0.586, 5.11, 0.777], liner, alloy, 0.116, 0.79)
        b.disk([s * 1.877, 4.41, z * 1.193], 0.187, 4.991, gilt, alloy, 8)
      }
      b.at([s * 2.389, 6.941, -0.714], 0, () => molding(b, 2, 3, liner, 1.31))
      b.at([s * 2.016, 7.211, -0.719], 0, () => lantern(b, zero, 0.47, 1.916, c))
      b.at([s * 2.942, 6.821, -1.917], (s * PI) / 2, () =>
        pennant(b, zero, 1.291, 3.041, brick, random(812 + s))
      )
      b.at([s * 2.23, 3.379, 1.473], 0, () => axle(b, 0.834, c, bronze))
      b.block([s * 2.049, 1.678, 2.061], [1.867, 0.76, 1.371], blueblack, alloy, 0.117, 0.866)
      b.at([s * 2.049, 1.69, 2.73], 0, () => louver(b, zero, 1.171, 0.41, bronze, c, 4))
    }
    b.at([0, 2.717, -1.616], 0, () => arch(b, 2.811, 3.741, 1.33, liner, 1))
    b.block([0, 3.651, -1.441], [3.671, 2.916, 1.334], port, alloy, 0.371)
    b.at([0, 3.841, -2.101], PI, () => louver(b, zero, 2.849, 1.316, bronze, c, 7))
    for (let j = -2; j <= 2; j++)
      b.beam(
        [j * 0.571, 7.09, -0.82],
        [j * 0.571, 8.39 - Math.abs(j * 0.17), -0.99],
        0.319,
        0.344,
        bronze,
        alloy,
        0.61
      )
  })
  const rail = q.piece(
    [0, 4.561, -0.627],
    (b) => {
      b.disk(zero, 1.317, 2.33, bronze, alloy, 16, 'z')
      b.at([0, 0, 0.19], 0, () => barrel(b, 1.23, 2.53, port, c, true))
      for (let j of [-1, 1]) {
        b.beam([j * 1.21, -0.611, -0.37], [j * 0.779, -0.41, 3.31], 0.69, 0.531, chalk, quarry, 0.361)
        b.beam([j * 1.21, -0.361, -0.37], [j * 0.779, -0.239, 3.311], 0.213, 0.177, gold, alloy, 0.67)
        b.beam([j * 1.21, -0.254, 0.13], [j * 0.779, -0.154, 3.311], 0.107, 0.087, c, GLOW, 0.41)
      }
    },
    (p, a) => {
      p.position.y = 4.561 + 0.269 * a.wind
      p.position.z = -0.627 + 1.047 * a.wind - 0.911 * a.fire
      p.rotation.z = (a.pattern === 'crossfire' ? 0.776 : 0.223) * a.wind
    }
  )
  q.outlet(rail, [0, 0, 2.713], ['grid', 'ricochet', 'crossfire'])
  for (let s of sides) {
    const fence = q.piece(
      [s * 0.041, 3.31, 3.01],
      (b) => {
        signal(b, c, s)
        b.disk([s * 1.997, 0, -1.126], 0.243, 1.849, iron, alloy, 12, 'z')
        b.at([s * 2.078, 0, -1.443], 0, () => axle(b, 0.483, c, bronze))
      },
      (p, a) => {
        const block = a.pattern === 'barricade'
        p.rotation.order = 'YXZ'
        p.rotation.y = s * (0.37 + a.wind * (block ? -0.37 : 0.58) + a.stun * 0.59)
        p.rotation.z = s * (0.19 - 0.19 * a.wind)
        p.position.z = 3.01 + (block ? 1.09 : -0.39) * a.fire
        p.position.x = s * (0.041 + 0.231 * a.stun + 0.69 * a.wind)
        p.position.y = 2.491 + (block ? 0.79 : -0.29) * a.wind - (block ? 0.7 : 0) * a.fire - 0.17 * a.stun
      }
    )
    q.outlet(fence, [s * 3.321, 0.079, 0.397], ['barricade'])
  }
}

// A compactor for repairing bridge decks. Most of the drive lies inside a
// stone drum. Fore and aft supports pick up the load as the front roller
// lifts to clear a line of fire for the survey grid.
function drum(b, r, w, c, drive) {
  const n = drive ? 18 : 14
  const p = [
    [0, -0.55],
    [0.638, -0.54],
    [0.811, -0.49],
    [0.879, -0.399],
    [0.91, -0.28],
    [0.966, -0.136],
    [0.966, 0.136],
    [0.91, 0.28],
    [0.879, 0.399],
    [0.811, 0.49],
    [0.638, 0.54],
    [0, 0.55],
  ]
  b.lathe(
    zero,
    p.map(([x, y]) => [x * r, y * w]),
    [port, iron, bronze, liner, iron, port, iron, liner, bronze, iron, port],
    alloy,
    n,
    'x'
  )
  for (let s of sides) {
    for (let k of [0.133, 0.294, 0.416]) {
      const d = k < 0.29 ? 0.984 : k < 0.41 ? 0.94 : 0.893
      b.ring([s * w * k, 0, 0], d * r, 0.124 * r, w * 0.057, k === 0.294 ? bronze : liner, alloy, n, 'x')
      b.ring(
        [s * w * (k + 0.019), 0, 0],
        (d + 0.011) * r,
        0.041 * r,
        w * 0.018,
        k === 0.294 ? ochre : gold,
        alloy,
        n,
        'x'
      )
    }
    b.ring([s * w * 0.501, 0, 0], 0.787 * r, 0.243 * r, 0.087 * w, bronze, alloy, n, 'x')
    b.at([s * w * 0.56, 0, 0], (s * PI) / 2, () => {
      gauge(b, 0.641 * r, c, true)
      for (let j = 0; j < n; j++)
        b.at(
          zero,
          0,
          () => {
            b.block(
              [0, 0.736 * r, 0],
              [0.193 * r, 0.171 * r, 0.167 * r],
              j % 3 ? liner : bronze,
              alloy,
              0.027 * r,
              0.89
            )
            pin(b, [0, 0.721 * r, 0.093 * r], 0.036 * r, iron)
          },
          1,
          0,
          (j * TAU) / n
        )
    })
  }
  for (let j = 0; j < n; j++)
    b.at(
      zero,
      0,
      () => {
        const k = n === 14 ? 1.3 : 1
        const tread = [
          [-0.576 * w, 0.79 * r],
          [-0.417 * w, 0.889 * r],
          [-0.221 * w, 0.956 * r],
          [0, 0.99 * r],
          [0.221 * w, 0.956 * r],
          [0.417 * w, 0.889 * r],
          [0.576 * w, 0.79 * r],
        ]
        shell(
          b,
          tread.map(([x, y], i) => {
            const offset = (1 - Math.abs(i - 3) / 3) * 0.088 * r
            return [
              [x, y, offset - 0.139 * r * k],
              [x, y, offset + 0.139 * r * k],
              1 - Math.abs(3 - i) * 0.074,
            ]
          }),
          [
            [0, -0.012 * r, liner, alloy],
            [0.071, 0.017 * r, drive ? (j % 3 ? silt : chalk) : port, drive ? quarry : alloy],
            [0.713, 0.019 * r, bronze, alloy],
            [0.817, 0.017 * r, j % 3 ? liner : ochre, alloy],
            [1, 0, bronze, alloy],
            [0.977, -0.089 * r, iron, alloy],
            [0.031, -0.081 * r, iron, alloy],
          ],
          [0, 1, 0]
        )
        b.block(
          [0, r * 0.986, r * 0.043],
          [w * 0.081, r * 0.063, 0.326 * r * k],
          j % 3 ? bronze : verdigris,
          alloy,
          r * 0.017
        )
        if (j % 2 === 0) {
          for (let s of sides)
            b.block(
              [s * w * 0.249, r * 0.961, 0.034 * r],
              [w * 0.111, r * 0.044, 0.144 * r * k],
              drive ? bronze : c,
              drive ? alloy : GLOW,
              0.016 * r
            )
        }
      },
      1,
      (j * TAU) / n
    )
}
function brace(b, c, s, z) {
  // The broad end ports are bearings. Both sets of bracing pistons carry
  // the machine on an angled plinth.
  b.beam(zero, [s * 2.361, 2.19, z * 2.621], 1.146, 0.998, liner, alloy, 0.81)
  b.beam([s * 0.21, 0.329, z * 0.417], [s * 2.203, 2.417, z * 2.496], 0.417, 0.411, bronze, alloy, 0.83)
  const head = [s * 2.39, 2.17, z * 2.64]
  b.at(head, (s * PI) / 2, () => {
    axle(b, 0.821, c, ore)
    b.at([0, 0, 0.41], 0, () => gauge(b, 0.596, c))
  })
  const end = [s * 3.156, -3.607, z * 4.84]
  piston(b, head, end, 0.611, bronze, true)
  b.beam(plus(head, [s * 0.113, 0.2, 0]), plus(end, [s * 0.156, 0, 0]), 0.53, 0.676, port, alloy, 0.87)
  b.at(end, 0, () => {
    b.block([0, -0.411, 0], [1.61, 0.946, 2.191], liner, alloy, 0.187, 0.771)
    b.block([0, -0.913, 0], [1.861, 0.277, 2.487], iron, alloy, 0.079, 0.91)
    b.block([0, -0.551, 0], [1.907, 0.319, 2.311], ore, alloy, 0.097, 0.889)
    b.disk([0, 0.143, 0], 0.793, 0.777, port, alloy, 10)
    b.ring([0, 0.301, 0], 0.831, 0.179, 0.149, gilt, alloy, 10)
  })
}

function sweeper(q, c) {
  q.tall = 12.07
  q.frameHeight = 12.341
  q.pivot = 4.61
  q.settle = 0.17
  const center = [0, 4.59, -2.19]
  q.piece(
    center,
    (b) => drum(b, 4.531, 7.346, c, true),
    (p, a) => {
      p.rotation.x = a.travel / 4.53
    }
  )
  q.piece(center, (b) => {
    b.disk(zero, 1.433, 10.711, bronze, alloy, 14, 'x')
    for (let s of sides) {
      b.at([s * 5.094, 0, 0], (s * PI) / 2, () => gauge(b, 1.581, c, true))
      b.beam([s * 5.47, 0.293, 0.731], [s * 5.46, 0.299, 4.44], 0.84, 0.97, liner, alloy, 0.833)
      piston(b, [s * 5.63, 0.766, 0.59], [s * 5.616, 0.39, 3.679], 0.26, bronze)
      b.disk([s * 5.419, 0.267, 4.069], 0.641, 1.919, ore, alloy, 12, 'x')
      b.at([s * 6.391, 0.269, 4.069], (s * PI) / 2, () => gauge(b, 0.511, c))
      b.at([s * 4.381, 0, 0], (s * PI) / 2, () => {
        b.ring(zero, 2.34, 0.414, 0.71, port, alloy, 21, 'z')
        for (let i = 0; i < 8; i++)
          b.at(
            zero,
            0,
            () => {
              b.block([0, 1.831, 0.091], [0.531, 1.836, 0.79], i % 2 ? bronze : liner, alloy, 0.081, 0.81)
              pin(b, [0, 2.331, 0.539], 0.133, ochre)
            },
            1,
            0,
            (i * PI) / 4
          )
      })
      b.beam([s * 4.637, 0.37, -0.11], [s * 3.94, 4.71, -0.69], 1.28, 1.478, port, alloy, 0.751)
      piston(b, [s * 5.088, 0.113, 0.179], [s * 4.36, 4.281, -0.417], 0.37, ochre, true)
      b.pipe(
        spline([
          [s * 4.591, 0.869, -0.471],
          [s * 5.441, 2.071, -1.276],
          [s * 4.536, 4.11, -2.121],
          [s * 3.881, 4.713, -1.19],
        ]),
        0.179,
        bronze,
        alloy,
        9
      )
      b.at([s * 3.64, 4.89, -1.077], 0, () => lantern(b, zero, 0.52, 1.861, c))
      b.at([s * 4.09, 4.89, -1.071], (s * PI) / 2, () =>
        pennant(b, zero, 1.517, 3.534, brick, random(17 + s))
      )
    }
    b.at([0, 4.731, -0.71], 0, () => molding(b, 7.611, 2.49, liner, 2.41))
    b.block([0, 4.783, -0.71], [7.791, 0.612, 2.53], port, alloy, 0.116, 0.91)
    b.lathe(
      [0, 5, -0.717],
      [
        [1.63, -0.119],
        [1.47, 0.391],
        [1.36, 0.47],
        [1.271, 0.916],
        [1.319, 1.116],
        [0.94, 1.331],
        [0.931, 1.631],
        [0.81, 1.889],
        [0, 1.949],
      ],
      [ore, bronze, silt, port, bronze, c, liner, ochre],
      [alloy, alloy, quarry, alloy, alloy, GLOW, alloy, alloy],
      12
    )
    b.ring([0, 5.789, -0.711], 1.447, 0.17, 0.111, c, GLOW, 16)
  })
  for (let s of sides)
    for (let z of sides) {
      q.piece(
        [s * 4.766, 4.64, -2.19],
        (b) => brace(b, c, s, z),
        (p, a) => {
          const stroke = sin(a.travel * 0.813 + PI * (s * z > 0 ? 1 : 0))
          const weight = clamp(a.move) * (1 - a.wind)
          const lift = smooth(-0.03, 0.851, stroke) * weight
          const lean = 0.047 + 0.081 * lift + 0.139 * a.phase
          p.position.y =
            4.655 * cos(lean) - 3.156 * sin(lean) + 0.431 * lift + 0.31 * a.wind - 0.07 * a.fire
          p.rotation.x = -0.127 * z * lift
          p.rotation.y = s * 0.194 * cos(a.travel * 0.813 + PI * (s * z > 0 ? 1 : 0)) * weight
          p.rotation.z = s * lean
        }
      )
    }
  const arms = q.piece(
    center,
    (b) => {
      for (let s of sides) {
        b.at([s * 4.403, 0, 0], (s * PI) / 2, () => {
          const edge = [
            [0.731, -0.61],
            [0.271, 1.031],
            [-3.371, 1.473],
            [-6.796, 1.007],
            [-7.61, 0.81],
            [-7.43, -1.21],
            [-2.83, -0.79],
          ]
          b.plate(
            edge.map(([x, y]) => [s * x, y]),
            0,
            1.23,
            liner,
            alloy,
            0.076
          )
          b.plate(
            edge.map(([x, y]) => [s * (-3.71 + (3.71 + x) * 0.91), y * 0.69]),
            0.62,
            0.31,
            bronze,
            alloy,
            0.081
          )
          b.beam([-s * 1.41, 0.36, 0.779], [-s * 5.97, -0.169, 0.816], 0.317, 0.323, port, alloy, 0.837)
          b.beam([-s * 1.49, 0.381, 0.941], [-s * 6.09, -0.157, 0.976], 0.096, 0.083, c, GLOW)
        })
        b.at([s * 4.989, 0, 7.112], (s * PI) / 2, () => gauge(b, 1.237, c, true))
        piston(b, [s * 4.131, 1.011, 2.741], [s * 3.77, 0.483, 7.164], 0.367, gilt)
        b.ring([s * 4.281, 0, 7.112], 1.523, 0.417, 1.647, port, alloy, 16, 'x')
      }
      b.disk([0, 0, 7.111], 0.757, 9.79, liner, alloy, 12, 'x')
    },
    (p, a) => {
      const up = mix(0.281, -0.747, a.phase)
      p.rotation.x =
        up - a.wind * (a.phase > 0.5 ? 0.329 : 0.517) + a.fire * (a.phase > 0.5 ? 0.294 : 0.019)
    }
  )
  q.piece(
    [0, 0, 7.111],
    (b) => drum(b, 2.486, 6.619, c, false),
    (p, a) =>
      (p.rotation.x = a.travel / 2.484 + hingeAngle(a, -a.t * 2.07, -2.07, a.phase) + a.power * 0.86),
    arms
  )
  for (let s of sides) {
    const port = q.piece(
      [s * 5.117, 4.863, 1.49],
      (b) => {
        barrel(b, 0.867, 3.211, liner, c, true)
        b.at([0, -0.19, 0.54], PI / 2, () => axle(b, 0.814, c, bronze))
        b.beam([s * 0.411, 0.224, 0.31], [s * 0.621, 0.341, 3.38], 0.77, 0.49, chalk, quarry, 0.16)
        b.beam([s * 0.61, 0.013, 0.457], [s * 0.713, 0.211, 3.317], 0.281, 0.267, bronze, alloy, 0.31)
      },
      (p, a) => {
        p.position.x = s * (5.117 + 0.64 * a.phase)
        p.position.z = 1.49 + 0.46 * a.wind - 0.54 * a.fire
        p.rotation.x = -0.371 * a.wind * (a.pattern === 'salvo' ? 1 : 0.29) + 0.094 * a.fire
        p.rotation.y = s * (0.229 - 0.17 * a.power)
      }
    )
    q.outlet(port, [0, 0, 3.16])
  }
}

export function barrier(q, c, field) {
  if (field) sweeper(q, c)
  else crossing(q, c)
}

// Granite flood shutters. The two halves of the retaining ring are fixed
// to separate leaves. They only line up over a closed discharge port.
function retainingGate(b, c, s, rng) {
  key(b, [s * 5.56, 4.14, 1.79], s, 2.46)
  const rock = [
    [0.073, -5.94],
    [4.73, -5.94],
    [5.971, -5.4],
    [6.41, -3.94],
    [6.41, 4.23],
    [5.681, 5.211],
    [2.38, 6.171],
    [0.11, 6.29],
  ]
  const curve = (k) => rock.map(([x, y]) => [s * (3.17 + (x - 3.17) * k), y * k])
  b.plate(curve(1), 0, 1.649, blueblack, alloy, 0.071)
  b.plate(curve(0.971), 0.79, 0.421, gilt, alloy, 0.061)
  b.plate(curve(0.923), 1.01, 0.397, liner, alloy, 0.081)
  for (let i = 0; i < 2; i++) {
    for (let k = 0; k < 3; k++) {
      const h = i === 1 && k === 2 ? 2.78 : 3.52
      b.at([s * (1.957 + i * 2.47), (k - 1) * 3.577, 1.139], 0, () =>
        broken(b, 2.47, h, 0.57, k % 2 ? silt : chalk, rng, true)
      )
    }
    b.block(
      [s * (0.631 + 4.999 * i), 0.07, 1.201],
      [0.491, i === 1 ? 9.856 : 11.71, 0.891],
      port,
      alloy,
      0.11
    )
    b.block(
      [s * (0.631 + 4.999 * i), 0.07, 1.717],
      [0.159, i === 1 ? 9.261 : 11.198, 0.161],
      i ? gilt : c,
      i ? alloy : GLOW
    )
    for (let k of [-1, 1]) {
      b.block([s * (0.631 + 4.999 * i), k * 4.161, 1.611], [0.837, 0.81, 0.63], bronze, alloy, 0.047)
      pin(b, [s * (0.631 + 4.999 * i), k * 4.161, 1.99], 0.217, iron)
    }
  }
  for (let y of [-4.889, 4.671]) {
    b.beam([s * 0.081, y, 1.179], [s * 5.619, y - 0.34, 1.161], 0.437, 1.367, bronze, alloy, 0.751)
    b.beam([s * 0.261, y, 1.917], [s * 5.539, y - 0.34, 1.771], 0.119, 0.181, lintel, inlay, 0.749)
  }
  // The cap is a working bearing through which the shield ram extends.
  const a = 0.041 * s,
    v = (PI - 0.041) * s
  b.lathe(
    zero,
    [
      [0.206, 1.67],
      [1.04, 1.69],
      [1.07, 1.97],
      [1.591, 2.03],
      [1.711, 1.821],
      [1.94, 1.81],
      [2.46, 1.64],
      [3.51, 1.72],
      [3.56, 2.033],
      [3.771, 2.19],
      [4.04, 2.19],
      [4.19, 1.91],
      [4.081, 1.293],
    ],
    [iron, c, bronze, ochre, iron, bronze, verdigris, c, ochre, gilt, liner, bronze],
    [alloy, GLOW, alloy, alloy, alloy, alloy, alloy, GLOW, alloy, alloy, alloy, alloy],
    21,
    'z',
    a,
    v
  )
  b.ring([0, 0, 2.01], 2.81, 0.231, 0.416, bronze, alloy, 20, 'z', a, v)
  b.ring([0, 0, 2.21], 2.71, 0.079, 0.174, c, GLOW, 19, 'z', a, v)
  b.ring([0, 0, 1.993], 1.97, 0.394, 0.364, blueblack, alloy, 16, 'z', a, v)
  for (let k = 0; k < 9; k++)
    b.at(
      zero,
      0,
      () => {
        b.block([0, 3.136, 1.939], [0.364, 2.049, 0.541], k % 2 ? liner : bronze, alloy, 0.072, 0.81)
        pin(b, [0, 3.74, 2.27], 0.14, port)
        b.block([0, 3.017, 2.216], [0.143, 0.791, 0.131], k % 2 ? gilt : chalk, alloy)
      },
      1,
      0,
      ((-(k + 0.5) * PI) / 9) * s
    )
  // Structural bracing visible on the back of each leaf.
  for (let i of [-1, 1]) {
    b.beam([5.68 * s, i * 5.046, -0.716], [1.137 * s, i * 0.67, -1.077], 0.587, 0.794, bronze, alloy, 0.97)
    b.beam([3.14 * s, i * 5.61, -0.697], [3.146 * s, i * 0.16, -1.271], 0.714, 0.91, liner, alloy, 0.731)
  }
  b.at([s * 3.29, 0, -1.491], PI, () => gauge(b, 1.793, c, true))
}
function gatehouse(b, c, rng) {
  b.block([0, 8.63, -1.39], [8.01, 12.89, 6.37], lithic, quarry, 0.39, 0.89)
  b.at([0, 5.39, -0.44], 0, () => arch(b, 6, 9.04, 5.21, chalk))
  b.at([0, 12.71, 1.96], 0, () => gauge(b, 1.49, c, true))
  b.at([0, 14.69, -0.38], 0, () => molding(b, 7.61, 6.944, liner, 3.026))
  b.at([0, 14.83, -0.779], 0, () => arch(b, 4.21, 5.511, 2.23, silt))
  b.block([0, 20.371, -0.751], [6.611, 0.431, 4.73], verdigris, alloy, 0.116, 0.91)
  b.at([0, 20.39, -0.751], 0, () => molding(b, 6.19, 4.39, liner, 2.379))
  b.at([0, 15.63, -2.761], 0, () => broken(b, 3.829, 6.09, 1.239, silt, rng, true))
  for (let s of sides) {
    key(b, [s * 2.67, 18.22, 1.39], s, 3.22)
    b.block([s * 2.399, 16.271, -0.684], [1.371, 7.791, 3.371], silt, quarry, 0.187, 0.711)
    for (let d of sides) {
      b.block([s * 1.949, 16.399, d * 1.709 - 0.779], [0.447, 6.791, 0.587], port, alloy, 0.064)
      b.block([s * 1.949, 16.399, d * 2.016 - 0.779], [0.171, 5.191, 0.061], bronze, alloy)
    }
    b.at([s * 3.34, 14.579, -0.81], (s * PI) / 2, () => pennant(b, zero, 3.711, 7.631, brick, rng))
    b.at([s * 4.83, 3.437, -0.679], 0, () => spire(b, 2.479, 13.673, silt, rng, c, 0))
    b.at([s * 4.939, 14.826, -0.88], 0, () => molding(b, 2.53, 2.707, port, 2.49))
    b.at([s * 5.169, 15.693, -0.836], 0, () => lantern(b, zero, 0.837, 3.69, c))
    b.block([s * 4.942, 7.697, 1.074], [1.469, 8.63, 1.49], port, alloy, 0.16, 0.771)
    b.at([s * 4.942, 8.349, 1.71], 0, () => broken(b, 1.18, 7.719, 0.541, chalk, rng, true))
    b.disk([s * 3.689, 7.61, 1.743], 0.471, 10.18, bronze, alloy, 10)
    b.at([s * 5.97, 9.31, 0], (s * PI) / 2, () => {
      broken(b, 3.41, 6.671, 0.649, chalk, rng, true)
      b.at([0, 0, 0.37], 0, () => gauge(b, 1.451, c, true))
      b.beam([2.08, -3.671, 0.34], [1.16, 2.97, 0.311], 0.467, 0.44, bronze, alloy, 0.711)
    })
    b.at([s * 4.489, 14.579, 1.361], 0, () => pennant(b, zero, 2.08, 6.239, brick, rng))
    b.at([s * 3.496, 11.731, -3.42], PI, () => pennant(b, zero, 1.896, 7.429, brick, rng))
  }
  b.at([0, 8.11, -4.27], PI, () => {
    broken(b, 5.416, 10.777, 0.617, silt, rng, true)
    b.block([0, 0.141, 0.417], [4.43, 9.87, 0.331], port, alloy, 0.169, 0.833)
    b.at([0, 1.991, 0.817], 0, () => gauge(b, 1.926, c, true))
    b.at([0, -1.861, 0.511], 0, () => louver(b, zero, 3.34, 3.781, bronze, c, 7))
  })
  b.at([0, 17.47, -0.42], 0, () => lantern(b, zero, 1.076, 4.413, c))
  // The upper parapet was broken on its left end. A winding drum and
  // cable bridge still span the surviving masonry.
  for (let s of sides) {
    b.block([s * 2.441, 20.76, -0.711], [1.167, 2.91 + s * 0.694, 2.389], silt, quarry, 0.181, 0.916)
    b.at([s * 2.41, 22.04 + s * 0.469, -0.74], 0, () => molding(b, 1.23, 2.397, port, 1.13))
    b.beam(
      [s * 1.44, 20.19, 0.181],
      [s * 1.49, 22.481 + s * 0.753, 0.04],
      0.179,
      0.193,
      bronze,
      alloy,
      0.639
    )
    b.pipe(
      spline(
        [
          [s * 2.39, 20.37, -1.26],
          [s * 3.94, 18.43, -0.813],
          [s * 3.77, 15.38, 0.07],
          [s * 4.97, 13.17, 0.311],
        ],
        4
      ),
      0.181,
      bronze,
      alloy,
      7
    )
    b.beam([s * 2.341, 20.811, 0.21], [s * 4.149, 14.58, 0.79], 0.416, 0.576, verdigris, alloy, 1.349)
    for (let j = 0; j < 3; j++) {
      b.block([s * (1.681 + 0.49 * j), 16.967, 1.389], [0.147, 3.731, 0.311], bronze, alloy, 0.029)
    }
    b.at([s * 6.16, 13.949, 0.879], s * 0.319, () => pennant(b, zero, 1.971, 8.336, brick, rng))
  }
  cable(b, [-2.46, 21.49, 0.16], [2.461, 22.607, 0.13], 1.07, 0.117, black)
  cable(b, [-2.46, 21.49, 0.16], [2.461, 22.607, 0.13], 0.951, 0.063, gold)
}

export function barricade(q, c) {
  q.tall = 22.937
  q.pivot = 8.69
  q.settle = 0.236
  const rng = random(4721)
  q.piece(zero, (b) => {
    b.block([0, 3.891, 0], [10.931, 3.19, 8.261], liner, alloy, 0.361, 0.83)
    for (let s of sides) {
      track(q, b, [s * 3.699, 1.617, 0], 1.61, 10.771, 4.34, verdigris, true)
      b.at([s * 3.66, 3.69, 0], 0, () => molding(b, 4.921, 9.673, liner, 3.196))
      piston(b, [s * 5.86, 2.89, -4.231], [s * 5.691, 7.391, -1.74], 0.58, bronze, true)
      b.at([s * 5.09, 5.38, 3.34], 0, () => axle(b, 1.581, c, liner, 14))
    }
    b.at([0, 2.791, 4.21], 0, () => louver(b, zero, 3.049, 3.366, bronze, c, 6))
    b.at([0, 2.791, -4.21], PI, () => louver(b, zero, 3.049, 3.366, bronze, c, 6))
  })
  const turret = q.piece(
    zero,
    (b) => gatehouse(b, c, rng),
    (p, a) => {
      p.position.y = -a.phase * 1.87 + 0.73 * a.wind - 0.319 * a.fire
      q.frameHeight = 22.935 - a.phase * 1.294
    }
  )
  const breacher = q.piece(
    [0, 7.523, 1.481],
    (b) => {
      barrel(b, 2.441, 6.183, port, c, true)
      b.disk([0, 0, 5.69], 1.269, 0.349, port, alloy, 16, 'z')
      b.ring([0, 0, 5.921], 1.21, 0.119, 0.169, ochre, alloy, 16, 'z')
      b.ring([0, 0, 6.017], 1.091, 0.079, 0.163, c, FIRE, 16, 'z')
      b.disk([0, 0, 5.911], 0.736, 0.136, bronze, alloy, 7, 'z')
      b.disk([0, 0, 6.089], 0.617, 0.38, c, GLOW, 8, 'z')
      for (let k = 0; k < 6; k++)
        b.at(
          zero,
          0,
          () => {
            b.beam([0, 2.138, 1.131], [0, 2.233, 5.79], 0.816, 0.833, silt, quarry, 0.68)
            b.beam([0, 2.51, 1.346], [0, 2.474, 5.63], 0.339, 0.371, bronze, alloy, 0.719)
            b.block([0, 2.691, 3.346], [0.171, 0.161, 3.611], c, GLOW)
          },
          1,
          0,
          (k * PI) / 3
        )
    },
    (p, a) => {
      const exposed = a.pattern === 'lance' || a.pattern === 'grid'
      p.position.z = -2.27 + 3.67 * a.phase + (exposed ? 2.91 : 0.53) * a.wind - 1.39 * a.fire
      p.rotation.z = a.t * 0.239 + a.power * 0.961 + a.phase * 1.03
      p.rotation.x = -0.153 * a.wind
    },
    turret
  )
  q.outlet(breacher, [0, 0, 6.41], ['lance', 'grid', 'split', 'barrage', 'rush', 'lockdown'])
  for (let s of sides) {
    // Vault doors disengage, drop, and hinge perpendicular to the chassis.
    const wing = q.piece(
      [s * 0.09, 6.81, 5.13],
      (b) => {
        retainingGate(b, c, s, rng)
        b.disk([s * 4.69, 0, -2.451], 0.71, 3.83, liner, alloy, 10, 'z')
        b.ring([s * 4.69, 0, -1.239], 1.047, 0.39, 0.87, bronze, alloy, 12, 'z')
      },
      (p, a) => {
        const open = a.pattern === 'lance' || a.pattern === 'grid'
        const breach = a.pattern === 'rush' || a.pattern === 'hammer'
        p.rotation.order = 'YXZ'
        p.rotation.z = s * (0.514 * a.phase + 0.061 * a.wind + (breach ? 0.146 : 0) * a.wind)
        p.rotation.y =
          s *
          (0.094 +
            0.293 * a.phase +
            (open ? 0.781 : 0.036) * a.wind -
            (breach ? 0.38 : 0) * a.fire +
            0.26 * a.stun)
        p.rotation.x = -0.161 * a.phase - 0.081 * a.wind
        p.position.x =
          s * (0.07 + 4.396 * a.phase + (open ? 2.67 : breach ? 1.63 : 0.107) * a.wind + 0.439 * a.stun)
        p.position.z = 5.189 - 0.591 * a.phase + 1.419 * a.fire
        p.position.y = 6.814 + 0.819 * a.wind + 0.491 * a.phase + 0.396 * a.phase * sin(a.t * 1.69 + s)
      }
    )
    q.outlet(wing, [s * 2.036, 1.11, 2.01], ['hammer', 'crush', 'barricade'])
    const tubes = q.piece(
      [s * 4.614, 11.467, 0.49],
      (b) => {
        barrel(b, 1.361, 5.34, liner, brick, true)
        b.disk([0, 0, 5.29], 1.01, 0.137, blueblack, alloy, 14, 'z')
        b.ring([0, 0, 5.421], 1.24, 0.247, 0.239, port, alloy, 14, 'z')
        for (let x of [-0.49, 0, 0.49]) {
          b.block([x, 0, 5.43], [0.267, 1.517, 0.271], liner, alloy, 0.076)
          b.block([x, 0, 5.59], [0.127, 1.087, 0.117], x ? brick : c, x ? alloy : FIRE)
        }
        b.block([0, 0, 1.81], [2.821, 2.936, 4.876], liner, alloy, 0.241, 0.811)
        b.block([0, 0.17, 3.171], [2.621, 2.671, 2.634], silt, quarry, 0.27, 0.941)
        b.block([0, 1.26, 3.441], [1.767, 0.663, 3.931], verdigris, alloy, 0.139, 0.853)
        b.at([0, 1.47, 3.46], 0, () => molding(b, 1.631, 3.617, bronze, 1.31))
      },
      (p, a) => {
        p.rotation.x = -(a.phase * 0.697 + 0.361 * a.wind)
        p.position.y = 11.471 + 0.827 * a.phase
        p.position.z = 0.69 + 0.384 * a.wind - 0.711 * a.fire
      }
    )
    q.outlet(tubes, [0, 0, 5.61], ['grid', 'barrage', 'split', 'crush'])
  }
}

// Two giant flywheels carry a narrow high-speed carriage. The enamel
// fairing is continuous only at the prow. Exposed braking cables and a
// line of empty service bays remain along the damaged underside.
function carriage(b, c, rng) {
  const hull = [
    [1.01, -9.066],
    [1.872, -8.519],
    [2.41, -6.441],
    [2.536, -4.871],
    [2.871, -3.869],
    [2.746, -0.371],
    [3.221, 1.749],
    [3.09, 4.67],
    [2.01, 6.49],
    [1.381, 8.636],
    [0.83, 10.17],
    [0, 10.61],
  ]
  b.lathe(
    zero,
    hull,
    [liner, bronze, silt, port, liner, bronze, verdigris, port, bronze, liner, ochre],
    [alloy, alloy, quarry, alloy, alloy, alloy, alloy, alloy, alloy, alloy, alloy],
    12,
    'z'
  )
  for (let z of [-7.31, -4.41, 1.79, 4.36, 6.17]) {
    const r = z < -6 ? 2.37 : z < 1 ? 2.861 : z > 6 ? 2.49 : 3.281
    b.ring([0, 0, z], r, 0.41, 0.53, bronze, alloy, 14, 'z')
    b.ring([0, 0, z + 0.13], r + 0.061, 0.317, 0.119, z < 1 ? c : ochre, z < 1 ? GLOW : alloy, 14, 'z')
  }
  for (let s of sides) {
    const strips = spline(
      [
        [-9.77, 0.361, 0.214, 1.14, 0.136],
        [-8.186, 0.261, 2.16, 2.79, 0.37],
        [-6.37, 0.091, 2.531, 3.241, 0.441],
        [-3.29, 0.011, 2.819, 3.579, 0.511],
        [0.193, 0.17, 2.986, 3.71, 0.439],
        [2.91, 0.119, 3.341, 3.97, 0.573],
        [5.21, 0.073, 2.973, 3.47, 0.443],
        [7.21, 0.03, 2.491, 2.731, 0.327],
        [9.641, 0.013, 1.531, 1.831, 0.253],
        [11.612, 0.003, 0.297, 0.386, 0.084],
      ],
      4
    ).map(([z, x, u, h, k]) => [[s * x, h, z], [s * u, 0.041, z], k])
    shell(
      b,
      strips,
      [
        [0, 0.171, bronze, alloy],
        [0.07, 0.243, ochre, alloy],
        [0.093, 0.39, chalk, glaze],
        [0.22, 0.81, chalk, glaze],
        [0.361, 0.903, port, alloy],
        [0.41, 0.89, c, GLOW],
        [0.427, 0.871, port, alloy],
        [0.549, 0.79, bronze, alloy],
        [0.57, 0.86, verdigris, alloy],
        [0.806, 0.64, gold, alloy],
        [0.846, 0.713, port, alloy],
        [0.924, 0.419, bronze, alloy],
        [1, 0.169, liner, alloy],
        [0.94, -0.24, iron, alloy],
        [0, -0.19, port, alloy],
      ],
      [s * 0.67, 0.67, 0]
    )
    for (let j = 0; j < 6; j++) {
      const f = strips[5 + 4 * j]
      b.beam(
        plus(f[0], [0.076 * s, 0.151, 0.048]),
        plus(f[1], [0.139 * s, 0.09, 0]),
        0.171,
        0.361,
        bronze,
        alloy
      )
      const z = -7.841 + j * 2.078
      b.at([s * 2.116, -0.397, z], (s * PI) / 2, () => {
        b.plate(
          [
            [-0.817, -0.867],
            [-0.731, 0.171],
            [-0.36, 0.579],
            [0.51, 0.687],
            [0.873, 0.273],
            [0.84, -0.83],
          ],
          0,
          0.84,
          port,
          alloy,
          0.117
        )
        b.block([0, -0.101, 0.426], [1.36, 0.791, 0.196], blueblack, 27, 0.086)
        for (let i of sides)
          b.block([i * 0.413, -0.074, 0.546], [0.129, 0.917, 0.211], bronze, alloy, 0.033)
        b.beam(
          [-0.661, -0.63, 0.51],
          [0.661, -0.631, 0.517],
          0.073,
          0.117,
          j % 2 ? gilt : c,
          j % 2 ? alloy : GLOW
        )
      })
    }
    const fin = [
      [-0.221, -0.377],
      [0.171, 1.14],
      [1.21, 4.73],
      [1.89, 5.41],
      [2.31, 5.18],
      [2.09, 4.371],
      [2.83, 3.417],
      [3.141, 1.47],
      [2.41, -0.79],
      [0.31, -0.94],
    ]
    b.at(
      [s * 1.797, 1.579, -5.871],
      (s * PI) / 2,
      () => {
        b.plate(
          fin.map(([x, y]) => [x * s, y]),
          0,
          0.683,
          bronze,
          alloy,
          0.071
        )
        b.plate(
          fin.map(([x, y]) => [(0.137 + x * 0.91) * s, y * 0.91]),
          0.317,
          0.376,
          port,
          alloy,
          0.036
        )
        b.beam([s * 0.611, 1.37, 0.616], [s * 1.917, 4.461, 0.461], 0.471, 0.144, chalk, quarry, 0.13)
        b.beam([s * 1.161, 1.017, 0.56], [s * 1.926, 3.49, 0.561], 0.14, 0.074, c, GLOW, 0.59)
        b.at([s * 1.89, 0.949, 0.497], 0, () => gauge(b, 0.633, c))
      },
      1,
      0,
      -s * 0.147
    )
    b.pipe(
      spline(
        [
          [s * 2.017, -1.39, -7.96],
          [s * 1.33, -2.61, -3.284],
          [s * 1.267, -3.132, 2.991],
          [s * 0.566, -1.49, 7.34],
        ],
        4
      ),
      0.191,
      bronze,
      alloy,
      7
    )
    b.pipe(
      spline(
        [
          [s * 1.96, -1.519, -7.76],
          [s * 1.717, -2.314, -3.264],
          [s * 1.921, -2.86, 2.99],
          [s * 0.671, -1.19, 7.241],
        ],
        4
      ),
      0.146,
      liner,
      alloy,
      6
    )
    b.at(
      [s * 1.21, 1.471, -7.633],
      PI,
      () => {
        barrel(b, 1.273, 3.46, liner, c, true)
        b.disk([0, 0, 3.399], 0.817, 0.191, port, alloy, 12, 'z')
        for (let j = -1; j <= 1; j++) {
          b.block([0, j * 0.43, 3.509], [j ? 1.119 : 1.382, 0.126, 0.21], bronze, alloy, 0.033)
          b.block([0, j * 0.43, 3.606], [j ? 0.917 : 1.173, 0.077, 0.039], c, GLOW)
        }
      },
      1,
      -0.09
    )
    piston(b, [s * 2.896, 0.27, 5.611], [s * 0.9, -0.47, 10.419], 0.421, gilt, true)
  }
  b.at([0, -0.41, -9.113], PI, () => {
    b.block(zero, [2.49, 1.26, 2.841], verdigris, alloy, 0.231, 0.91)
    b.at([0, 0, 1.341], 0, () => molding(b, 2.41, 0.411, liner, 3.261))
    for (let s of sides) b.at([s * 0.797, -0.537, 1.19], 0, () => pennant(b, zero, 0.871, 1.96, brick, rng))
    b.block([0, 0.087, 1.546], [1.611, 0.373, 0.183], port, alloy)
    b.block([0, 0.067, 1.661], [1.179, 0.113, 0.109], gold, alloy)
  })
  b.at([0, 0.171, 10.576], 0, () => gauge(b, 0.796, c))
  b.block([0, -1.829, -1.369], [2.917, 3.019, 6.87], port, alloy, 0.318, 0.869)
  b.at([0, -2.99, -1.37], 0, () => molding(b, 2.87, 6.49, liner, 2.3))
  b.at([0, 3.437, -0.831], 0, () => molding(b, 2.319, 8.951, liner, 1.631))
  b.block([0, 3.379, -0.916], [2.341, 0.686, 9.34], port, alloy, 0.087)
  for (let i = 0; i < 6; i++)
    b.block(
      [0, 3.701, -4.579 + i * 1.34],
      [1.743, 0.433, 1.137],
      i % 2 ? liner : bronze,
      alloy,
      0.083,
      0.731
    )
  b.at([0, 2.873, 5.491], 0, () => gauge(b, 0.899, c, true), 1, 0.073)
}

export function tram(q, c) {
  q.tall = 13.79
  q.pivot = 6.67
  q.settle = 0.341
  const vehicle = q.piece(
    [0, 6.57, 0],
    (b) => {
      carriage(b, c, random(3601))
      // The tram's swept front shroud divides around the brake linkage.
      for (let s of sides)
        b.at(
          [s * 0.26, 0.36, 10.17],
          0,
          () => {
            fold(
              b,
              [
                [-1.47, 0.11, 0.54, -0.51],
                [-0.46, 0.16, 1.29, -0.01],
                [1.07, 0.01, 1.44, -0.19],
                [2.71, 0.37, 2, -1.84],
                [3.91, 1.43, 2.09, -4.79],
                [4.46, 1.87, 1.99, -7.43],
              ],
              brick,
              chalk
            )
          },
          [s, 1, 1]
        )
      b.disk([0, 0, 0], 1.311, 10.34, bronze, alloy, 12, 'x')
      for (let s of sides) b.at([5.221 * s, 0, 0], (s * PI) / 2, () => gauge(b, 1.21, c, true))
    },
    (p, a) => {
      p.position.z = -a.wind * 1.31 + 0.71 * a.fire
      p.position.y = 6.573 + 0.71 * a.phase - 0.436 * a.fire + 0.151 * sin(a.t * 1.713)
      p.rotation.x = -0.16 * a.wind + 0.109 * a.fire
      p.rotation.z = 0.031 * sin(a.t * 1.631) + a.phase * (0.19 * sin(a.t * 2.711) + 0.281 * a.wind)
    }
  )
  q.outlet(vehicle, [0, 0.16, 11.139], ['lance', 'cut', 'ricochet', 'crossfire'])
  for (let s of sides) {
    q.outlet(vehicle, [s * 1.217, 1.47, -10.93], ['rush', 'wake'])
    const outer = q.piece([s * 4.49, 6.15, 0], null, (p, a) => {
      p.rotation.order = 'YXZ'
      const strike = a.pattern === 'sweep' || a.pattern === 'cut'
      const turn = a.phase * 1.362 + 0.073 * a.wind
      p.rotation.z = s * turn
      p.position.x = s * (4.491 + 0.776 * a.wind + a.phase * 4.969)
      // The rolling radius and flange width both contribute to the
      // vertical projection while tilting, especially at half deployment.
      p.position.y =
        6.19 * cos(turn) +
        1.457 * sin(turn) +
        0.751 * a.phase ** 3 +
        0.244 * a.wind +
        (strike ? 0.66 : 0.136) * a.wind -
        0.076 * a.fire
      p.position.z = a.phase * (s * 1.269 * sin(a.t * 1.417) + a.wind * 1.911)
      p.rotation.y = -s * 0.11 * a.phase
    })
    const wheel = q.piece(
      zero,
      (b) => {
        flangedRim(b, 5.964, 2.39, c, 20, true)
        for (let j = 0; j < 10; j++)
          b.at(
            zero,
            0,
            () => {
              const edge = [
                [0.361, 1.9],
                [0.711, 2.719],
                [1.741, 4.21],
                [1.491, 4.793],
                [0.291, 4.671],
                [-0.261, 2.841],
              ]
              b.at([s * 0.931, 0, 0], (s * PI) / 2, () => {
                b.plate(
                  edge.map(([x, y]) => [s * x, y]),
                  0,
                  1.04,
                  port,
                  alloy,
                  0.081
                )
                b.plate(
                  edge.map(([x, y]) => [s * (x * 0.79 + 0.11), y * 0.869 + 0.461]),
                  0.496,
                  0.297,
                  j % 3 ? chalk : verdigris,
                  j % 3 ? quarry : alloy,
                  0.063
                )
                b.block([0.667 * s, 4.669, 0.447], [1.079, 0.981, 0.761], bronze, alloy, 0.083)
                pin(b, [0.677 * s, 4.735, 0.869], 0.241, liner)
                b.beam(
                  [0.361 * s, 2.417, 0.677],
                  [0.951 * s, 3.937, 0.679],
                  0.149,
                  0.163,
                  j % 3 ? gilt : c,
                  j % 3 ? alloy : GLOW,
                  0.467
                )
              })
            },
            1,
            (j * TAU) / 10
          )
        b.ring([s * 2.039, 0, 0], 2.849, 0.433, 0.413, port, alloy, 24, 'x')
        b.ring([s * 2.217, 0, 0], 2.657, 0.117, 0.171, c, GLOW, 28, 'x')
      },
      (p, a) => {
        const free = hingeAngle(a, a.t * (2.36 * s), 2.36 * s, a.phase)
        p.rotation.x =
          (a.travel - s * 4.51 * a.steering) / 5.963 - 0.517 * a.wind + free + a.phase * a.action * TAU * s
      },
      outer
    )
    q.outlet(wheel, [s * 2.197, 0, 0], ['orbit', 'sweep', 'crossing'])
    // Drive arms fold down towards the horizontal wheels.
    q.piece(
      [s * 2.373, 6.543, 0],
      (b) => {
        b.beam(zero, [s * 6.761, 0, 0], 1.31, 1.46, liner, alloy, 0.571)
        piston(b, [0, 0.287, 0.513], [s * 6.79, 0.391, 0.417], 0.37, gilt, true)
        b.beam([0.01, 0, -0.569], [s * 6.731, 0.011, -0.417], 0.317, 0.149, c, GLOW, 0.73)
        b.at([s * 6.691, 0, 0], 0, () => axle(b, 0.771, c, bronze))
      },
      (p, a) => {
        p.rotation.order = 'YZX'
        p.rotation.z = -s * 0.344 * a.phase
        p.rotation.y = -0.171 * sin(a.t * 1.417) * a.phase - s * 0.26 * a.wind * a.phase
        p.scale.x = 0.33 + 0.741 * a.phase + 0.123 * a.wind
        p.position.y = 6.519 - 0.427 * a.phase - 0.249 * a.fire
      }
    )
  }
}
