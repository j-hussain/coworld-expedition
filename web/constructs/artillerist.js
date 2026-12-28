import { treads } from '../treads.js'
import { zero, PI, TAU, GLOW } from '../form.js'
import {
  part,
  piston,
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

const radius = 0.257,
  span = 1.064,
  base = 0.308,
  station = 0.698
const pitch = (span * 2 + TAU * radius) / 22

// One batch for both belts. Every shoe traverses the same oval, preserving
// the shape of the steel plates and their normals as they wrap each drum.
function tracks(g, m) {
  const count = 22
  const belt = part(g, m, 'treads', [0, base, 0], (b) => {
    for (let i = 0; i < count; i++)
      for (let s of sides) {
        const x = s * station
        b.block([x, 0, 0], [0.466, 0.081, pitch * 0.964], i % 3 === 1 ? 0x554543 : 0x403735, alloy, 0.014)
        b.block([x, 0.038, 0.017], [0.427, 0.023, 0.087], i % 4 === 0 ? 0x816553 : 0x715a4d, alloy, 0.008)
      }
  })
  treads(belt, count, radius, span, 1.42, true)
}

function bogie(b, s, e) {
  const x = s * station
  b.block([x, base, 0], [0.398, 0.42, 1.074], ink, alloy, 0.084)
  for (const f of sides) {
    b.at([x, base, f * span * 0.5], (s * PI) / 2, () => {
      b.lathe(
        zero,
        [
          [0, -0.191],
          [0.176, -0.191],
          [0.225, -0.152],
          [0.225, 0.127],
          [0.199, 0.211],
          [0.181, 0.215],
          [0.168, 0.206],
          [0.162, 0.188],
          [0.136, 0.19],
          [0.124, 0.233],
          [0.103, 0.249],
          [0, 0.249],
        ],
        [iron, brass, ink, bone, pearl, bronze, e, ink, iron, brass, bronze],
        [alloy, alloy, alloy, glaze, glaze, alloy, GLOW, alloy, alloy, alloy, alloy],
        18,
        'z'
      )
    })
  }
  for (let i = 0; i < 3; i++) {
    b.at([x + s * 0.183, 0.218, 0.241 * (i - 1)], (s * PI) / 2, () =>
      pivot(b, zero, 0.116, iron, bronze, 12)
    )
  }
  b.at([s * 0.914, 0.37, 0], PI / 2, () => {
    b.plate(
      [
        [-0.59, 0.061],
        [-0.445, 0.147],
        [0.43, 0.147],
        [0.59, 0.061],
        [0.37, -0.079],
        [-0.37, -0.079],
      ],
      0,
      0.099,
      bone,
      glaze,
      0.132
    )
    b.plate(
      [
        [-0.39, 0.042],
        [0.39, 0.042],
        [0.33, -0.046],
        [-0.33, -0.046],
      ],
      s * 0.052,
      0.012,
      pearl,
      inlay
    )
    b.block([0, 0.124, s * 0.035], [0.31, 0.061, 0.063], iron, alloy, 0.009)
  })
}

function carriage(b, e) {
  for (let s of sides) bogie(b, s, e)
  b.block([0, 0.403, 0], [1.043, 0.347, 1.458], iron, alloy, 0.079)
  for (const f of sides)
    b.at([0, 0.46, f * 0.74], f === 1 ? 0 : PI, () => {
      const shield = [
        [-0.37, 0.134],
        [0.37, 0.134],
        [0.271, -0.143],
        [0.151, -0.178],
        [-0.151, -0.178],
        [-0.271, -0.143],
      ]
      b.plate(shield, 0, 0.106, bronze, alloy, 0.073)
      b.plate(
        shield.map(([x, y]) => [x * 0.851, y * 0.806]),
        0.064,
        0.094,
        bone,
        glaze,
        0.154
      )
      if (f > 0)
        b.plate(
          [
            [-0.089, 0.073],
            [0.089, 0.073],
            [0.048, -0.098],
            [-0.048, -0.098],
          ],
          0.114,
          0.043,
          brass,
          alloy,
          0.19
        )
      else
        for (let j = 0; j < 3; j++)
          b.block([0, 0.053 - j * 0.066, 0.117], [0.397 - j * 0.058, 0.034, 0.021], iron, alloy, 0.004)
    })
  b.lathe(
    zero,
    [
      [0, 0.537],
      [0.704, 0.537],
      [0.983, 0.636],
      [0.983, 0.733],
      [0.811, 0.86],
      [0.66, 0.86],
      [0.616, 0.899],
      [0.617, 0.995],
      [0.42, 1.022],
      [0, 1.022],
    ],
    [iron, bronze, bone, pearl, bone, brass, iron, bronze, ink],
    [alloy, alloy, glaze, glaze, glaze, alloy, alloy, alloy, alloy],
    12
  )
  for (const s of sides) {
    b.at([0.684 * s, 0.686, 0], (s * PI) / 2, () => {
      const cheek = [
        [-0.813, 0.017],
        [-0.692, 0.232],
        [0.614, 0.232],
        [0.869, 0.027],
        [0.351, -0.028],
        [-0.583, -0.028],
      ]
      b.plate(cheek, 0.051, 0.592, iron, alloy, 0.069)
      b.plate(
        cheek.map(([x, y]) => [x * 0.94, y * 0.91]),
        0.308,
        0.206,
        bone,
        glaze,
        0.069
      )
      b.block([0.051, 0.13, 0.422], [0.732, 0.122, 0.069], bronze, alloy, 0.015)
      for (let j = -2; j <= 2; j++) {
        b.block([0.051 + 0.127 * j, 0.124, 0.449], [0.111, 0.099, 0.036], ink, alloy, 0.009)
        b.block([0.051 + 0.127 * j, 0.138, 0.47], [0.079, 0.029, 0.016], e, GLOW)
      }
      for (let f of sides) {
        b.block([0.094, 0.103, 0.263 * f], [0.701, 0.139, 0.376], iron, alloy, 0.029)
        b.block([0.091, 0.129, 0.478 * f], [0.503, 0.12, 0.099], bronze, alloy, 0.017)
        b.block([0, 0.109, 0.533 * f], [0.643, 0.141, 0.079], ink, alloy, 0.024)
        b.block([0.04, 0.13, 0.575 * f], [0.359, 0.051, 0.024], e, GLOW)
      }
    })
  }
}
// The upper ring carries the trunnions under the casemate. It traverses
// with the bore while the two track frames turn independently below.
function saddle(b, e) {
  b.lathe(
    zero,
    [
      [0.579, 0.957],
      [0.619, 0.989],
      [0.616, 1.017],
      [0.451, 1.033],
      [0.439, 1.014],
    ],
    [iron, brass, bronze, ink],
    [alloy, alloy, alloy, alloy],
    28
  )
  for (let j = 0; j < 24; j++)
    b.at(zero, (j * PI) / 12, () =>
      b.block([0, 1.026, 0.568], [0.038, 0.024, 0.046], j % 3 ? iron : brass, alloy, 0.005)
    )
  for (let s of sides) {
    b.at([s * 0.396, 0.972, 0], -PI / 2, () => {
      const cheek = [
        [-0.39, 0],
        [0.36, 0],
        [0.436, 0.117],
        [0.218, 0.182],
        [0.16, 0.433],
        [0.079, 0.561],
        [-0.102, 0.591],
        [-0.251, 0.519],
        [-0.347, 0.249],
      ]
      b.plate(cheek, 0, 0.203, bone, glaze, 0.092)
      b.plate(
        [
          [-0.301, 0.222],
          [-0.196, 0.409],
          [-0.063, 0.315],
          [0.21, 0.084],
          [-0.258, 0.101],
        ],
        -s * 0.102,
        0.019,
        bronze,
        alloy
      )
      b.plate(
        [
          [-0.272, 0.229],
          [-0.202, 0.358],
          [-0.068, 0.282],
          [0.106, 0.12],
          [-0.216, 0.135],
        ],
        -s * 0.116,
        0.012,
        pearl,
        inlay
      )
    })
    b.at([s * 0.51, 1.35, -0.127], (s * PI) / 2, () => pivot(b, zero, 0.206, e, brass, 20))
  }
}

// Side-mounted outriggers carry two pairs of hydraulic shoes around the
// track envelope. The whole frame slews with the drivetrain.
function stabiliser(b, s, c, e) {
  const end = [s * 0.416, -0.059, 0]
  for (const f of sides) {
    const z = f * 0.371
    b.at([0, 0, z], 0, () => {
      piston(b, zero, end, 0.089, iron)
      b.beam([0, -0.111, 0], [s * 0.424, -0.122, 0], 0.113, 0.243, c, glaze)
      b.disk(end, 0.129, 0.297, bronze, alloy, 10, 'z')
      b.disk([s * 0.416, -0.059, 0.155 * f], 0.085, 0.028, brass, alloy, 8, 'z')
      b.disk([s * 0.416, -0.059, 0.177 * f], 0.062, 0.029, ink, alloy, 8, 'z')
      b.block([s * 0.417, -0.093, 0], [0.161, 0.247, 0.346], iron, alloy, 0.03)
      b.block([s * 0.427, -0.196, 0], [0.227, 0.101, 0.38], ink, alloy, 0.017)
    })
  }
  b.at([s * 0.368, -0.011, 0], (s * PI) / 2, () => {
    const apron = [
      [-0.608, 0.106],
      [-0.511, 0.219],
      [0.434, 0.219],
      [0.622, 0.067],
      [0.473, -0.111],
      [-0.464, -0.111],
    ]
    b.plate(apron, 0, 0.17, iron, alloy, 0.12)
    b.plate(
      apron.map(([x, y]) => [x * 0.938, y * 0.892]),
      0.076,
      0.092,
      c,
      glaze,
      0.114
    )
    b.block([0, 0.053, 0.132], [0.434, 0.154, 0.063], ink, alloy, 0.017)
    for (let j = -1; j <= 1; j++) {
      b.beam(
        [j * 0.098 - 0.019, 0.002, 0.161],
        [j * 0.098 + 0.018, 0.101, 0.161],
        0.043,
        0.021,
        j === 0 ? e : pearl,
        j === 0 ? GLOW : glaze
      )
    }
  })
}

// A rifled ceramic liner runs continuously through the reciprocating
// octagonal jacket. The slots are heat exchangers, with stepped flanges
// and a wide pressure collar that moves back with the shot.
function tube(b, c, e) {
  b.lathe(
    zero,
    [
      [0, -0.941],
      [0.306, -0.941],
      [0.399, -0.866],
      [0.422, -0.782],
      [0.422, -0.611],
      [0.367, -0.562],
      [0.319, -0.514],
      [0.304, -0.454],
      [0.293, 0.593],
      [0.262, 0.732],
      [0.261, 1.423],
      [0.357, 1.542],
      [0.357, 1.78],
      [0.31, 1.872],
      [0.217, 1.872],
      [0.199, 1.795],
      [0.194, 1.646],
      [0.193, 1.62],
      [0.193, 1.204],
      [0, 1.204],
    ],
    [
      iron,
      brass,
      iron,
      c,
      bronze,
      e,
      iron,
      iron,
      bronze,
      ink,
      bronze,
      iron,
      brass,
      bronze,
      ink,
      iron,
      e,
      ink,
      e,
    ],
    [
      alloy,
      alloy,
      alloy,
      glaze,
      alloy,
      GLOW,
      alloy,
      alloy,
      alloy,
      alloy,
      alloy,
      alloy,
      alloy,
      alloy,
      alloy,
      alloy,
      GLOW,
      alloy,
      GLOW,
    ],
    16,
    'z'
  )
  for (let j = 0; j < 8; j++) {
    b.at(
      zero,
      0,
      () => {
        b.block([0, 0.338, 1.642], [0.277, 0.124, 0.346], j % 2 ? iron : c, j % 2 ? alloy : glaze, 0.023)
        b.block([0, 0.389, 1.663], [0.163, 0.039, 0.207], bronze, alloy, 0.009)
        b.block([0, 0.297, 0.938], [0.163, 0.091, 0.681], iron, alloy, 0.016)
        b.block([0, 0.338, 0.98], [0.048, 0.021, 0.52], e, GLOW)
        for (let k = 0; k < 3; k++)
          b.block([0, 0.348, 0.704 + 0.103 * k], [0.179, 0.041, 0.041], brass, alloy, 0.008)
        b.block([0, 0.398, -0.754], [0.279, 0.061, 0.369], iron, alloy, 0.012)
        b.block([0, 0.424, -0.774], [0.191, 0.041, 0.221], j % 2 ? bronze : c, j % 2 ? alloy : glaze, 0.009)
      },
      1,
      0,
      (TAU * j) / 8
    )
  }
  b.ring([0, 0, 1.411], 0.337, 0.128, 0.187, c, glaze, 8, 'z')
  b.ring([0, 0, 1.431], 0.391, 0.044, 0.058, ink, alloy, 8, 'z')
  b.at([0, 0, -0.937], PI, () => {
    b.disk(zero, 0.291, 0.137, iron, alloy, 8, 'z')
    for (let i = -1; i <= 1; i++) {
      b.block([0, 0.101 * i, 0.058], [0.311 - 0.051 * Math.abs(i), 0.093, 0.099], bronze, alloy, 0.021)
      b.block([0, 0.101 * i, 0.11], [0.237 - 0.047 * Math.abs(i), 0.041, 0.017], e, GLOW)
    }
  })
}
export function artillerist(g, m, c, e) {
  e = 0xf5400e
  part(g, m, 'armor', zero, (b) => carriage(b, e))
  tracks(g, m)
  part(g, m, 'saddle', zero, (b) => saddle(b, e))
  const mount = part(g, m, 'mount', [0, 1.35, -0.127], (b) => {
    b.lathe(
      zero,
      [
        [0.301, -0.476],
        [0.349, -0.476],
        [0.39, -0.434],
        [0.39, -0.319],
        [0.365, -0.281],
        [0.351, 0.368],
        [0.378, 0.416],
        [0.378, 0.504],
        [0.337, 0.567],
        [0.279, 0.567],
        [0.279, 0.431],
      ],
      [iron, bronze, brass, bone, bone, pearl, bone, pearl, bronze, ink],
      [alloy, alloy, alloy, glaze, glaze, glaze, glaze, glaze, alloy, alloy],
      18,
      'z'
    )
    for (let z of [-0.273, 0.214])
      b.at([0, 0, z], 0, () => {
        b.ring(zero, 0.401, 0.049, 0.104, bronze, alloy, 24, 'z')
        b.block([0, 0.427, 0], [0.713, 0.216, 0.149], iron, alloy, 0.058)
        for (let s of sides) b.block([s * 0.412, 0.219, 0], [0.116, 0.149, 0.131], bronze, alloy, 0.032)
      })
    for (let s of sides) {
      b.at([s * 0.419, 0.084, -0.06], (s * PI) / 2, () => {
        const cowl = [
          [-0.632, 0.092],
          [-0.409, 0.411],
          [0.196, 0.523],
          [0.576, 0.323],
          [0.67, 0.099],
          [0.516, -0.067],
          [-0.411, -0.129],
        ]
        b.plate(cowl, 0, 0.216, iron, alloy, 0.089)
        b.plate(
          cowl.map(([x, y]) => [x * 0.917, y * 0.887]),
          0.103,
          0.139,
          c,
          glaze,
          0.072
        )
        for (const v of sides) {
          b.disk([0.381 * v, 0.164, 0.176], 0.047, 0.046, bronze, alloy, 6, 'z')
          b.disk([0.381 * v, 0.164, 0.197], 0.021, 0.026, ink, alloy, 6, 'z')
        }
        b.beam([-0.38, 0.343, 0.178], [0.204, 0.452, 0.178], 0.038, 0.041, brass, alloy)
        b.beam([0.204, 0.452, 0.178], [0.513, 0.292, 0.178], 0.038, 0.041, brass, alloy)
        b.block([0.062, 0.217, 0.176], [0.541, 0.118, 0.039], ink, alloy, 0.013)
        for (let j = -1; j <= 1; j++)
          b.beam(
            [0.074 + 0.131 * j, 0.156, 0.194],
            [0.041 + 0.131 * j, 0.282, 0.194],
            0.076,
            0.031,
            pearl,
            glaze
          )
      })
      piston(b, [s * 0.214, -0.354, 0.183], [s * 0.166, -0.226, 0.957], 0.071)
      for (let j = 0; j < 3; j++)
        b.block([s * 0.326, 0.129, 0.297 + j * 0.052], [0.024, 0.11, 0.021], ink, alloy, 0.007)
    }
  })
  part(mount, m, 'barrel', zero, (b) => tube(b, c, e))
  for (const s of sides) {
    part(g, m, 'anchor' + s, [s * 1.017, 0.679, 0], (b) => stabiliser(b, s, c, e))
  }
}
