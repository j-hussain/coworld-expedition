import { zero, PI, sin, smooth, mix, GLOW, BLADE, CLOTH } from '../form.js'
import {
  part,
  shell,
  spline,
  pivot,
  roller,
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

const lacquer = 0x8f1732,
  red = 0xce3442

function longEdge(b, s, light) {
  // A sprung long edge and a shorter hooked return. The broad enamel tang
  // is cut away between the two ribs, exposing the polished edge in profile.
  const points = spline(
    [
      [-0.65, -0.425, -0.419, 0.005],
      [-0.398, -0.185, 0.126, 0.55],
      [-0.136, 0.052, 0.384, 1],
      [0.124, 0.106, 0.478, 1],
      [0.384, 0.234, 0.586, 0.86],
      [0.71, 0.305, 0.63, 0.69],
      [1.048, 0.236, 0.538, 0.54],
      [1.374, 0.112, 0.309, 0.36],
      [1.736, -0.139, -0.137, 0.005],
    ],
    3
  )
  const guide = points.map(([y, x, w, h]) => [[x * s, y, 0], [w * s, y, 0], h])
  const face = [
    [0, 0, ink, alloy],
    [0.061, 0.048, red],
    [0.504, 0.069, brass, alloy],
    [0.544, 0.066, bone],
    [0.793, 0.038, pearl, BLADE],
    [1, 0],
  ]
  for (let sign of sides) shell(b, guide, face, [0, 0, sign], false)
  // A forked rail curves towards the cutting edge, tracking the arc of
  // the long blade. Endpoints coincide with the blade tang and tip.
  const arc = spline(
    [
      [0.001, 0, 0.167, 1],
      [0.26, 0.034, 0.159, 1],
      [0.711, 0.075, 0.229, 0.84],
      [1.162, -0.023, 0.103, 0.69],
      [1.736, -0.139, -0.137, 0.01],
    ],
    4
  )
  const rail = arc.map(([y, x, w, h]) => [[x * s, y, 0], [w * s, y, 0], h])
  shell(b, rail, [
    [0, 0, brass, alloy],
    [0.067, 0.033, pearl],
    [0.78, 0.047, ink, alloy],
    [1, 0.022, light, GLOW],
    [1, -0.022, ink, alloy],
    [0.78, -0.047, pearl],
    [0.067, -0.033, brass, alloy],
  ])
  for (const v of sides) {
    b.plate(
      [
        [0.031, 0.199],
        [0.291, 0.089],
        [0.492, 0.243],
        [0.374, -0.057],
        [0.078, -0.169],
        [-0.135, -0.073],
      ].map(([x, y]) => [s * x, y]),
      0.036 * v,
      0.072,
      bronze,
      alloy,
      0.127
    )
    b.at([0, 0, 0.039 * v], v === 1 ? 0 : PI, () => pivot(b, zero, 0.196, light, bronze, 14))
    b.disk([0, 0, 0.154 * v], 0.083, 0.049, lacquer, glaze, 10, 'z')
  }
}

// Slender guards on the drive casing fold aft while the yoke opens.
function quill(b, s) {
  b.at([s * 0.135, 0.01, -0.112], (s * PI) / 2, () => {
    b.disk(zero, 0.134, 0.159, bronze, alloy, 12, 'z')
    b.disk([0, 0, 0.073], 0.093, 0.053, brass, alloy, 12, 'z')
    b.disk([0, 0, 0.105], 0.064, 0.02, ink, alloy, 10, 'z')
  })
  const path = spline([
    [0, 0.028, 0.281, 0, 0.45],
    [-0.287, 0.044, 0.455, 0.134, 0.97],
    [-0.513, 0.151, 0.575, 0.297, 0.91],
    [-0.894, 0.294, 0.587, 0.588, 0.73],
    [-1.366, 0.579, 0.662, 1.06, 0.34],
    [-1.506, 0.703, 0.705, 1.17, 0],
  ])
  const span = path.map(([z, x, w, h, t]) => [[s * x, h, z], [s * w, h + 0.018, z], t])
  shell(
    b,
    span,
    [
      [0, 0, bronze, alloy],
      [0.078, 0.069, lacquer],
      [0.545, 0.146, brass, alloy],
      [0.592, 0.119, pearl],
      [1, 0, brass, alloy],
      [0.821, -0.069, lacquer],
      [0.076, -0.079, iron, alloy],
    ],
    [0, 1, 0]
  )
}
function frame(b, e) {
  // z, upper deck, keel, half-beam. The upper rails fan out over the mounts
  // and then disappear at the trailing point.
  const loft = spline([
    [-1.57, 1.155, 1.153, 0.004],
    [-1.23, 1.136, 0.97, 0.148],
    [-0.8, 1.095, 0.711, 0.289],
    [-0.404, 1.017, 0.389, 0.416],
    [0, 0.936, 0.355, 0.414],
    [0.65, 0.706, 0.345, 0.33],
    [1.05, 0.514, 0.285, 0.205],
    [1.61, 0.194, 0.189, 0.004],
  ])
  const rows = loft.map(([z, t, k, w]) => {
    const section = [
      [0, 0.94, red],
      [0.39, 0.91, lacquer],
      [0.513, 0.855, brass],
      [0.565, 0.765, iron],
      [0.603, 0.74, pearl],
      [0.815, 0.76, bone],
      [1, 0.51, bone],
      [0.99, 0.236, bronze],
      [0.95, 0.195, iron],
      [0.79, 0, iron],
      [0, 0.07],
    ]
    return section.map(([x, h]) => [w * x, k + h * (t - k), z])
  })
  for (let s of sides) {
    const cols = [red, lacquer, brass, iron, pearl, bone, bone, brass, bronze, iron]
    for (let j = 0; j < cols.length; j++) {
      const paint = cols[j],
        finish = j > 6 || j === 2 || j === 3 ? alloy : glaze
      const guides = rows.map((h) => [h[j], h[j + 1]].map(([x, y, z]) => [x * s, y, z]))
      b.join(guides, paint, finish, false)
    }
    for (const span of [loft.slice(0, 7), loft.slice(-7)]) {
      const opal = span.map(([z, t, k, w]) => [
        [w * 0.854 * s, mix(k, t, 0.731) + 0.003, z],
        [w * 0.96 * s, mix(k, t, 0.583) + 0.003, z],
      ])
      b.join(opal, pearl, inlay, false)
    }
    const tracery = loft.slice(5, -4).map(([z, t, k, w]) => [s * (w + 0.003), mix(k, t, 0.358), z])
    b.pipe(tracery, 0.012, e, GLOW, 6)
    b.at([s * 0.403, 0.665, -0.185], (s * PI) / 2, () => pivot(b, zero, 0.177, e))
    b.at([s * 0.413, 0.553, 0.101], (s * PI) / 2, () => {
      b.disk(zero, 0.073, 0.038, bronze, alloy, 12, 'z')
      b.ring([0, 0, 0.024], 0.062, 0.015, 0.011, e, GLOW, 16, 'z')
    })
  }
  for (let z of [-0.621, 0.707]) {
    const rear = z < 0
    const r = rear ? 0.276 : 0.231
    // Hollow ceramic mudguards.
    b.lathe(
      [0, r, z],
      [
        [r * 1.06, -0.203],
        [r * 1.3, -0.173],
        [r * 1.37, -0.127],
        [r * 1.37, 0.127],
        [r * 1.3, 0.173],
        [r * 1.06, 0.203],
        [r * 1.06, -0.203],
      ],
      [bronze, bone, pearl, bone, bronze, iron],
      [alloy, glaze, glaze, glaze, alloy, alloy],
      12,
      'x',
      -1.32,
      1.34
    )
    b.block([0, 0.405, z], [0.127, 0.275, 0.147], iron, alloy, 0.043)
  }
  b.at([0, 0.758, -0.747], PI, () => {
    b.plate(
      [
        [-0.223, 0.055],
        [-0.116, 0.166],
        [0.116, 0.166],
        [0.223, 0.055],
        [0.146, -0.107],
        [-0.146, -0.107],
      ],
      0,
      0.124,
      bronze,
      alloy,
      0.15
    )
    for (let j = -1; j <= 1; j++) b.block([j * 0.083, 0.009, 0.067], [0.028, 0.107, 0.018], e, GLOW)
  })
  for (let [z, w, h, col] of [
    [-0.897, 0.249, 1.102, bronze],
    [-0.48, 0.347, 1.001, bone],
  ]) {
    b.at(
      [0, h - 0.026, z],
      0,
      () => {
        b.lathe(
          zero,
          [
            [w * 0.745, -0.069],
            [w, -0.05],
            [w, 0.021],
            [w * 0.84, 0.053],
            [w * 0.63, 0.053],
          ],
          [bronze, col, brass, ink],
          [alloy, glaze, alloy, alloy],
          14,
          'y'
        )
        b.disk([0, 0.036, 0], w * 0.63, 0.024, lacquer, glaze, 14)
      },
      [0.73, 0.69, 0.56]
    )
  }
  b.pipe(
    [
      [0, 1.032, -0.903],
      [0, 1.526, -0.972],
    ],
    [0.036, 0.024],
    bronze,
    alloy,
    9
  )
  for (let i = 0; i < 3; i++)
    b.disk([0, 1.096 + i * 0.205, -0.912 - i * 0.028], 0.051, 0.038, brass, alloy, 12)
}

function ribbon(b) {
  const rows = []
  for (let j = 0; j <= 28; j++) {
    const t = j / 28
    const hem = [0, 0.116, 0.158, 0.196, 0.22, 0.54, 0.945, 1].map((v) => {
      const fork = 1 - 0.18 * Math.max(0, 1 - Math.abs(v - 0.55) * 2.6) * smooth(0.62, 1, t)
      const u = t * fork
      const angle = u * 8 - 0.72 + v * 0.62
      return [
        1.32 * (0.281 * sin(angle) + 0.087 * v) * u,
        -0.305 * v +
          u * (0.103 * sin(u * 10 + v * 0.82) + 0.078 * sin(angle * 1.4) - 0.097 + 0.097 * v) +
          0.068 * sin(u * PI),
        -u * 1.363,
      ]
    })
    rows.push(hem)
  }
  for (let j = 0; j < rows.length - 1; j++) {
    const a = rows[j],
      d = rows[j + 1]
    for (let i = 0; i < a.length - 1; i++) {
      b.quad(a[i], a[i + 1], d[i + 1], d[i], [lacquer, 0xf1ba6d, red, brass, red, red, lacquer][i], CLOTH)
    }
  }
}

export function duelist(g, m, c, e) {
  part(g, m, 'armor', zero, (b) => frame(b, e))
  for (let s of sides) {
    const r = s < 0 ? 0.276 : 0.231
    part(g, m, 'roller' + s, [0, r, s < 0 ? -0.621 : 0.707], (b) => roller(b, zero, r, lacquer, e))
    part(g, m, 'quill' + s, [s * 0.167, 0.827, -0.143], (b) => quill(b, s))
    const blade = part(g, m, 'blade' + s, [s * 0.381, 0.665, -0.185], (b) => {
      b.plate(
        [
          [0, -0.068],
          [0.23, -0.069],
          [0.391, 0.123],
          [0.678, 0.104],
          [0.69, 0.274],
          [0.336, 0.298],
          [0.164, 0.074],
          [0, 0.077],
        ].map(([x, y]) => [x * s, y]),
        0,
        0.122,
        bronze,
        alloy,
        0.111
      )
      b.plate(
        [
          [0.066, -0.032],
          [0.211, -0.031],
          [0.36, 0.167],
          [0.613, 0.157],
          [0.59, 0.203],
          [0.347, 0.222],
          [0.185, 0.024],
          [0.036, 0.024],
        ].map(([x, y]) => [x * s, y]),
        0.071,
        0.027,
        iron,
        alloy
      )
      b.pipe(
        [
          [s * 0.163, 0.054, 0.089],
          [s * 0.37, 0.244, 0.089],
          [s * 0.6, 0.234, 0.089],
        ],
        0.009,
        brass,
        alloy,
        6
      )
      b.disk([s * 0.71, 0.184, 0.018], 0.126, 0.17, iron, alloy, 14, 'z')
      b.at([s * 0.71, 0.184, -0.093], PI, () => pivot(b, zero, 0.193, e, bronze, 18))
    })
    part(blade, m, 'edge', [s * 0.71, 0.184, 0.122], (b) => longEdge(b, s, e))
  }
  part(g, m, 'flag', [0, 1.483, -0.966], ribbon)
}
