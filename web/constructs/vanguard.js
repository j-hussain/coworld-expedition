import { zero, PI, GLOW } from '../form.js'
import {
  part,
  shell,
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

const amber = 0xa03622
// Each half of the barricade has a fixed steel back, laminated ceramic
// facing and a replaceable central impact shoe. Keep the seam at x=0.
function shield(b, s, e) {
  const silhouette = [
    [0.008, 1.063],
    [0.367, 1.003],
    [0.44, 0.903],
    [0.962, 0.818],
    [1.074, 0.613],
    [0.918, -0.486],
    [0.762, -0.728],
    [0.208, -0.954],
    [0.081, -1.006],
    [0.008, -0.931],
  ]
  function plate(path, z, d, col, f = glaze, bevel = 0.08) {
    b.plate(
      path.map(([x, y]) => [s * x, y]),
      z,
      d,
      col,
      f,
      bevel
    )
  }
  const inset = (k) => silhouette.map(([x, y]) => [0.47 + (x - 0.47) * k, y * k])
  plate(silhouette, -0.01, 0.197, bronze, alloy, 0.042)
  plate(inset(0.958), 0.043, 0.153, ink, alloy, 0.036)
  plate(inset(0.89), 0.108, 0.115, amber)
  plate(
    [
      [0.083, 0.898],
      [0.358, 0.858],
      [0.395, 0.786],
      [0.931, 0.695],
      [0.99, 0.576],
      [0.929, 0.158],
      [0.774, 0.249],
      [0.748, 0.452],
      [0.071, 0.595],
    ],
    0.16,
    0.12,
    bone
  )
  plate(
    [
      [0.136, 0.506],
      [0.661, 0.398],
      [0.686, 0.252],
      [0.129, 0.335],
    ],
    0.167,
    0.053,
    brass,
    alloy
  )
  plate(
    [
      [0.123, 0.444],
      [0.616, 0.355],
      [0.627, 0.302],
      [0.12, 0.371],
    ],
    0.196,
    0.026,
    pearl,
    inlay
  )
  // Deep tumblehome along the bottom leaves visual space under a ram.
  plate(
    [
      [0.125, 0.219],
      [0.35, 0.155],
      [0.412, 0.022],
      [0.719, 0.046],
      [0.927, 0.136],
      [0.799, -0.421],
      [0.699, -0.624],
      [0.104, -0.865],
    ],
    0.183,
    0.117,
    bone
  )
  plate(
    [
      [0.106, -0.025],
      [0.35, -0.174],
      [0.696, -0.136],
      [0.685, -0.229],
      [0.323, -0.281],
      [0.09, -0.141],
    ],
    0.242,
    0.027,
    bronze,
    alloy
  )
  plate(
    [
      [0.119, -0.181],
      [0.308, -0.31],
      [0.631, -0.29],
      [0.62, -0.33],
      [0.303, -0.393],
      [0.12, -0.266],
    ],
    0.244,
    0.03,
    amber
  )
  plate(
    [
      [0.009, 0.84],
      [0.121, 0.776],
      [0.239, 0.073],
      [0.094, -0.821],
      [0.009, -0.934],
    ],
    0.202,
    0.167,
    bronze,
    alloy
  )
  plate(
    [
      [0.009, 0.681],
      [0.13, 0.08],
      [0.008, -0.583],
    ],
    0.288,
    0.03,
    brass,
    alloy
  )
  plate(
    [
      [0.009, 0.346],
      [0.069, 0.06],
      [0.009, -0.256],
    ],
    0.302,
    0.021,
    e,
    GLOW
  )
  for (let i = 0; i < 3; i++) {
    const x = 0.348 + 0.093 * i,
      y = -0.513 + 0.019 * i
    plate(
      [
        [x, y],
        [x + 0.043, y + 0.019],
        [x + 0.032, y - 0.112],
        [x - 0.029, y - 0.149],
      ],
      0.251,
      0.037,
      bronze,
      alloy
    )
  }
  for (const v of sides) {
    b.at([s * 0.39, v * 0.288, -0.124], PI, () => pivot(b, zero, 0.142, e, bronze, 12))
    b.beam([s * 0.386, v * 0.312, -0.135], [s * 0.786, v * 0.483, -0.11], 0.119, 0.089, iron, alloy)
    b.beam([s * 0.39, v * 0.26, -0.126], [s * 0.166, v * 0.129, -0.12], 0.104, 0.09, brass, alloy)
  }
}

// Split pauldrons open along a pair of guides in the pressure housing.
function mantle(b, s, e) {
  const courses = [
    [0.507, 0.346, 0.499, -0.313, 0.343],
    [0.624, 0.305, 0.599, -0.49, 0.453],
    [1.241, 0.187, 0.631, -0.696, 0.447],
    [1.604, 0.13, 0.608, -0.711, 0.433],
    [1.968, 0.045, 0.51, -0.659, 0.307],
    [2.251, 0.124, 0.418, -0.467, 0.094],
  ]
  const spans = courses.map(([y, x, w, back, front]) => [
    [s * x, y - 1, back],
    [s * (x + w), y - 1, back + 0.089],
    front - back,
  ])
  shell(
    b,
    spans,
    [
      [0, 0, bronze, alloy],
      [0.1, -0.052, amber],
      [0.823, -0.054, brass, alloy],
      [1, 0.058, bone],
      [1, 0.656, pearl],
      [0.827, 0.904, brass, alloy],
      [0.701, 1, bone],
      [0.101, 1, iron, alloy],
      [0, 0.713, iron, alloy],
    ],
    [0, 0, 1]
  )
  // Layered vanes retain narrow shadow lines between broad porcelain facets.
  const bands = [
    [1.172, 1.663, 0.848, 0.724],
    [1.438, 1.926, 0.803, 0.704],
    [1.761, 2.284, 0.751, 0.629],
  ]
  for (const [y, h, x, z] of bands) {
    b.at([s * x, y - 1, 0], (s * PI) / 2, () => {
      const path = [
        [-0.39, -0.048],
        [0.468, -0.131],
        [z, 0.076],
        [z - 0.067, h - y],
        [0.218, h - y + 0.067],
        [-0.238, h - y - 0.085],
        [-0.471, 0.087],
      ]
      b.plate(path, 0, 0.199, bronze, alloy, 0.086)
      b.plate(
        path.map(([a, k]) => [a * 0.921, k * 0.916]),
        0.074,
        0.112,
        h > 2 ? bone : amber,
        glaze,
        0.073
      )
      b.beam([-0.233, 0.061, 0.131], [0.382, 0.013, 0.131], 0.029, 0.026, brass, alloy)
    })
  }
  // Outer bearing carries the weight of the shroud during a strike.
  b.at([s * 0.859, -0.129, -0.052], (s * PI) / 2, () => {
    b.disk(zero, 0.246, 0.231, iron, alloy, 12, 'z')
    b.disk([0, 0, 0.121], 0.217, 0.046, bronze, alloy, 12, 'z')
    b.disk([0, 0, 0.153], 0.117, 0.101, brass, alloy, 8, 'z')
    b.disk([0, 0, 0.207], 0.071, 0.023, ink, alloy, 6, 'z')
    b.beam([-0.279, -0.117, 0.073], [-0.491, -0.271, 0.046], 0.142, 0.109, bronze, alloy)
  })
  b.at([s * 0.486, 0.729, -0.69], PI, () => {
    for (let i = 0; i < 3; i++) {
      b.block([0, 0.083 * i - 0.078, -0.036 * i], [0.273, 0.067, 0.146], iron, alloy, 0.009)
      b.block(
        [0, 0.083 * i - 0.075, 0.074 - 0.036 * i],
        [0.199, 0.018, 0.031],
        i === 2 ? e : brass,
        i === 2 ? GLOW : alloy
      )
    }
  })
}
function trunk(b, c, e) {
  b.lathe(
    zero,
    [
      [0, 0.19],
      [0.578, 0.19],
      [0.731, 0.265],
      [0.811, 0.343],
      [0.844, 0.436],
      [0.71, 0.57],
      [0.598, 0.604],
      [0.573, 0.666],
      [0.628, 0.747],
      [0.667, 0.831],
      [0.593, 1.594],
      [0.546, 1.686],
      [0.454, 1.794],
      [0.339, 1.836],
      [0.297, 1.964],
      [0.244, 1.988],
      [0, 1.997],
    ],
    [
      iron,
      bronze,
      iron,
      bone,
      pearl,
      bronze,
      brass,
      iron,
      bronze,
      iron,
      bronze,
      bone,
      pearl,
      iron,
      bronze,
      bronze,
    ],
    [
      alloy,
      alloy,
      alloy,
      glaze,
      glaze,
      alloy,
      alloy,
      alloy,
      alloy,
      alloy,
      alloy,
      glaze,
      glaze,
      alloy,
      alloy,
      alloy,
    ],
    20
  )
  b.ring([0, 0.292, 0], 0.773, 0.091, 0.031, e, GLOW, 28)
  for (let j = 0; j < 4; j++) {
    const a = PI * 0.5 * j
    b.lathe(
      zero,
      [
        [0.821, 0.469],
        [0.735, 0.554],
      ],
      pearl,
      inlay,
      6,
      'y',
      a - 0.241,
      a + 0.241
    )
    b.at(zero, a, () => {
      b.pipe(
        [
          [-0.196, 1.707, 0.478],
          [0, 1.812, 0.36],
          [0.196, 1.707, 0.478],
        ],
        0.039,
        bronze,
        alloy,
        8
      )
      b.lathe(
        zero,
        [
          [0.627, 1.569],
          [0.648, 1.661],
          [0.492, 1.797],
          [0.426, 1.814],
        ],
        amber,
        glaze,
        6,
        'y',
        -0.281,
        0.281
      )
    })
    // Wheel covers float just clear of the differential.
    b.at(zero, a + PI * 0.25, () => {
      b.lathe(
        zero,
        [
          [0.633, 0.426],
          [0.783, 0.376],
          [0.855, 0.401],
          [0.753, 0.575],
          [0.584, 0.637],
          [0.584, 0.536],
        ],
        [iron, bronze, bone, pearl, bronze],
        [alloy, alloy, glaze, glaze, alloy],
        6,
        'y',
        -0.331,
        0.331
      )
      b.block([0, 0.456, 0.747], [0.282, 0.149, 0.197], bone, glaze, 0.047, 0.911)
    })
  }
  for (let s of sides) {
    // Each flank wraps a heavy longitudinal brace.
    b.at([s * 0.553, 0.637, 0.091], -PI / 2, () => {
      const casing = [
        [-0.493, 0],
        [-0.281, -0.022],
        [-0.178, 0.066],
        [0.063, 0.066],
        [0.144, 0.006],
        [0.396, 0.006],
        [0.394, 0.245],
        [0.227, 0.321],
        [0.215, 0.534],
        [0.281, 0.637],
        [0.432, 0.631],
        [0.446, 0.827],
        [0.271, 0.951],
        [-0.214, 0.951],
        [-0.403, 0.831],
        [-0.507, 0.526],
      ]
      const decal = (path, z, h, col, mat = glaze) => b.plate(path, -s * z, h, col, mat, 0.066)
      decal(casing, 0, 0.252, bone)
      decal(
        [
          [-0.472, 0.388],
          [-0.296, 0.421],
          [-0.192, 0.749],
          [-0.067, 0.864],
          [0.246, 0.864],
          [0.371, 0.779],
          [0.371, 0.742],
          [0.032, 0.753],
          [-0.085, 0.676],
          [-0.128, 0.397],
          [-0.287, 0.24],
          [-0.461, 0.249],
        ],
        0.126,
        0.079,
        pearl
      )
      decal(
        [
          [-0.505, 0.177],
          [-0.307, 0.177],
          [-0.174, 0.322],
          [-0.171, 0.445],
          [-0.297, 0.587],
          [-0.481, 0.583],
        ],
        0.143,
        0.116,
        amber
      )
      b.pipe(
        [
          [-0.421, 0.557, -0.174 * s],
          [-0.266, 0.576, -0.174 * s],
          [-0.133, 0.803, -0.174 * s],
          [-0.039, 0.86, -0.174 * s],
          [0.17, 0.86, -0.174 * s],
        ],
        0.016,
        e,
        GLOW,
        6
      )
    })
    b.at([s * 0.724, 0.973, -0.294], s * PI * 0.5, () => {
      pivot(b, zero, 0.202, e, brass, 10)
      b.disk([0, 0, 0.128], 0.096, 0.219, bronze, alloy, 6, 'z')
      b.disk([0, 0, 0.218], 0.1, 0.074, brass, alloy, 6, 'z')
    })
    b.at([s * 0.327, 1.112, -0.444], PI - s * 0.37, () => {
      b.plate(
        [
          [-0.19, -0.416],
          [0.053, -0.447],
          [0.223, -0.26],
          [0.181, 0.304],
          [0.107, 0.437],
          [-0.15, 0.421],
        ],
        0,
        0.216,
        bone,
        glaze,
        0.116
      )
      b.block([0, 0.009, 0.107], [0.141, 0.624, 0.082], c, glaze, 0.038)
    })
    for (const v of sides) {
      const p = [s * 0.341, 1.067 + v * 0.288, 0.387]
      b.at(p, (s * PI) / 2, () => pivot(b, zero, 0.13, e, brass, 12))
      b.block([s * 0.343, p[1], 0.621], [0.178, 0.144, 0.516], iron, alloy, 0.017)
      b.block([s * 0.434, p[1], 0.603], [0.038, 0.045, 0.47], brass, alloy)
    }
  }
  b.at([0, 1.132, -0.642], PI, () => {
    pivot(b, zero, 0.356, e, bronze, 20)
    b.ring([0, 0, 0.152], 0.196, 0.039, 0.057, e, GLOW, 18, 'z')
    b.disk([0, 0, 0.185], 0.13, 0.069, ink, alloy, 10, 'z')
    b.disk([0, 0, 0.22], 0.068, 0.031, e, GLOW, 10, 'z')
    b.block([0, -0.329, 0], [0.471, 0.12, 0.174], bone, glaze, 0.039)
  })
  b.lathe(
    zero,
    [
      [0.326, 1.886],
      [0.399, 1.922],
      [0.399, 1.979],
      [0.34, 2.02],
      [0.24, 2.031],
      [0.234, 1.989],
      [0.194, 1.992],
      [0.164, 2.019],
      [0, 2.019],
    ],
    [bronze, bone, pearl, bone, bronze, e, brass, c],
    [alloy, glaze, glaze, glaze, alloy, GLOW, alloy, glaze],
    24
  )
}

export function vanguard(g, m, c, e) {
  part(g, m, 'armor', zero, (b) => trunk(b, c, e))
  for (const s of sides) {
    for (const v of sides) {
      part(g, m, 'roller' + s + ':' + v, [s * 0.471, 0.214, v * 0.463], (b) => roller(b, zero, 0.214, c, e))
    }
    part(g, m, 'mantle' + s, [s * 0.314, 1, 0], (b) => mantle(b, s, e))
    part(g, m, 'guard' + s, [s * 0.022, 1.067, 1.003], (b) => shield(b, s, e))
    part(g, m, 'slide' + s, [s * 0.348, 1.067, 0.592], (b) => {
      for (const v of sides) {
        b.block([0, v * 0.288, 0.149], [0.12, 0.098, 0.298], 0xb69773, alloy, 0.011)
        b.block([s * 0.061, v * 0.288, 0.152], [0.014, 0.023, 0.275], e, GLOW)
      }
    })
  }
}
