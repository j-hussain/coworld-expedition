import { zero, PI, GLOW } from '../form.js'
import {
  part,
  shell,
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

// Two shallow, canted rangefinders. They draw apart for a longer baseline
// as the rifle charges, exposing the graduated inner glass along the rail.
function sight(b, s, c, e) {
  b.at(
    zero,
    PI / 2,
    () => {
      const cut = (path, z, d, color, finish = glaze) => b.plate(path, z, d, color, finish, 0.078)
      const body = [
        [-0.469, -0.137],
        [-0.233, -0.171],
        [0.495, -0.123],
        [0.992, 0.152],
        [1.124, 0.623],
        [0.707, 0.662],
        [0.586, 0.518],
        [-0.316, 0.257],
      ]
      cut(body, 0.024, 0.234, iron, alloy)
      cut(
        body.map(([x, y]) => [x * 0.961, y * 0.917]),
        0.156,
        0.065,
        c
      )
      cut(
        [
          [-0.352, 0.044],
          [0.445, 0.046],
          [0.741, 0.217],
          [0.632, 0.388],
          [-0.271, 0.21],
        ],
        0.179,
        0.072,
        bone
      )
      cut(
        [
          [0.714, 0.379],
          [0.827, 0.171],
          [0.943, 0.211],
          [1.039, 0.569],
          [0.772, 0.599],
        ],
        0.191,
        0.062,
        0x648053
      )
      cut(
        [
          [0.126, 0.147],
          [0.461, 0.162],
          [0.582, 0.243],
          [0.552, 0.283],
          [0.106, 0.19],
        ],
        0.216,
        0.014,
        bronze,
        alloy
      )
      b.block([-0.321, 0.086, 0.063], [0.306, 0.154, 0.271], ink, alloy, 0.019)
      b.block([-0.481, 0.091, 0.062], [0.019, 0.081, 0.174], e, GLOW, 0.008)
      b.block([0.064, -0.083, 0.185], [0.656, 0.071, 0.031], ink, alloy, 0.009)
      for (let j = 0; j < 8; j++)
        b.block(
          [j * 0.068 - 0.212, -0.082, 0.205],
          [0.023, j % 3 ? 0.022 : 0.047, 0.014],
          j % 3 ? brass : e,
          j % 3 ? alloy : GLOW
        )
      // A ruled brass blade separates the two optical planes.
      cut(
        [
          [-0.251, 0.169],
          [0.182, 0.257],
          [0.53, 0.352],
          [0.824, 0.537],
          [0.747, 0.583],
          [0.435, 0.436],
          [-0.191, 0.224],
        ],
        -0.089,
        0.026,
        0x648053
      )
      b.block([0.816, 0.389, -0.09], [0.166, 0.204, 0.071], bronze, alloy, 0.012)
      b.block([0.816, 0.389, -0.131], [0.113, 0.139, 0.042], c, glaze, 0.009)
      for (let i = 0; i < 4; i++) {
        const x = 0.48 + i * 0.079
        b.beam(
          [x, 0.417 + 0.042 * i, -0.096],
          [x + 0.011, 0.444 + 0.042 * i, -0.096],
          0.024,
          0.023,
          brass,
          alloy
        )
      }
      // Copper leaf contacts and sliding guide pin.
      b.block([0.187, 0.014, -0.201], [0.107, 0.104, 0.343], bronze, alloy, 0.013)
      b.block([0.293, 0.148, -0.135], [0.466, 0.073, 0.14], brass, alloy, 0.009)
      b.beam([0.962, 0.573, -0.006], [1.385, 0.84, -0.012], 0.037, 0.036, bronze, alloy, 0.61)
    },
    [1, 1, s]
  )
}
function foot(b, c, e) {
  b.beam(zero, [0, -0.132, 0.327], 0.104, 0.147, bronze, alloy)
  b.disk([0, -0.12, 0.311], 0.132, 0.21, iron, alloy, 14, 'x')
  for (let side of sides)
    b.at([side * 0.099, -0.125, 0.311], (side * PI) / 2, () => pivot(b, zero, 0.098, e, brass, 11))
  const tracks = [
    [[0, -0.139, 0.198], [0, -0.077, 0.374], 0.86],
    [[0, -0.213, 0.261], [0, -0.133, 0.481], 1],
    [[0, -0.352, 0.416], [0, -0.26, 0.65], 0.94],
    [[0, -0.531, 0.666], [0, -0.524, 0.936], 0.65],
    [[0, -0.646, 0.793], [0, -0.633, 1.026], 0.33],
  ]
  const surface = [
    [0, 0.009, bronze, alloy],
    [0.069, 0.142, c],
    [0.27, 0.149, brass, alloy],
    [0.31, 0.158, c],
    [0.87, 0.129, pearl],
    [1, 0.05, brass, alloy],
    [1, 0.009, ink, alloy],
  ]
  for (const s of sides) shell(b, tracks, surface, [s, 0, 0], false)
  b.join(
    tracks.map(([a, z, h]) => [
      [-0.011, z[1], z[2]],
      [0.011, z[1], z[2]],
    ]),
    c,
    glaze,
    false
  )
  // Armour sleds house a pair of counter-thrust vents.
  b.at(
    [0, -0.34, 0.536],
    0,
    () => {
      b.block(zero, [0.358, 0.164, 0.492], c, glaze, 0.037, 0.895)
      b.block([0, 0.079, 0.019], [0.279, 0.083, 0.376], iron, alloy, 0.012)
      for (const s of sides) {
        b.block([s * 0.079, 0.121, 0.029], [0.076, 0.028, 0.306], 0x648053, glaze, 0.009)
        b.block([s * 0.071, 0.036, 0.232], [0.067, 0.061, 0.071], e, GLOW, 0.009)
      }
      b.block([0, 0.116, 0.224], [0.261, 0.056, 0.047], brass, alloy, 0.009)
    },
    1,
    0.739
  )
  b.beam([0, -0.126, 0.472], [0, -0.58, 0.974], 0.083, 0.019, c, glaze, 0.55)
}

function rail(b, c, e) {
  // Alternating ceramic field guides over a long pair of induction jaws.
  b.disk([0, 0, 0.261], 0.219, 0.172, bronze, alloy, 18, 'z')
  b.disk([0, 0, 0.352], 0.173, 0.081, iron, alloy, 14, 'z')
  b.pipe(
    [
      [0, 0, 0.35],
      [0, 0, 1.978],
    ],
    0.012,
    e,
    GLOW,
    7
  )
  b.disk([0, 0, 1.899], 0.038, 0.134, e, GLOW, 7, 'z')
  for (const s of sides) {
    b.block([0, s * 0.084, 1.23], [0.133, 0.087, 1.779], iron, alloy, 0.016)
    b.block([0, s * 0.116, 1.198], [0.105, 0.026, 1.711], bronze, alloy, 0.009)
    b.block([0, s * 0.047, 1.237], [0.117, 0.011, 1.732], brass, alloy)
    b.block([0, s * 0.039, 0.684], [0.105, 0.016, 0.587], c, glaze)
    const pad = [
      [0.373, 0.479],
      [1.014, 0.419],
      [1.728, 0.372],
    ]
    for (const [z, w] of pad) {
      b.at(
        [0, s * 0.053, z],
        -PI * 0.5,
        () => {
          const guides = [
            [[0.01, 0, 0], [0.102, 0.114, 0], 0.82],
            [[w * 0.62, 0, 0], [w * 0.68, 0.114, 0], 1],
            [[w * 0.91, 0, 0], [w, 0.114, 0], 0.72],
          ]
          const section = [
            [0, 0.02, brass, alloy],
            [0, 0.126, bone],
            [0.61, 0.115, pearl],
            [0.962, 0.075, pearl],
            [1, 0],
          ]
          for (const k of sides) shell(b, guides, section, [0, 0, k], false)
          if (z === 0.373) b.block([0.153, 0.118, 0], [0.187, 0.017, 0.087], c, glaze, 0.004)
        },
        [1, s, 1]
      )
      if (z < 1.7) {
        b.ring(
          [0, 0, z + w * 0.594],
          0.181,
          0.054,
          0.083,
          brass,
          alloy,
          10,
          'z',
          s === 1 ? -0.83 : PI - 0.83,
          s === 1 ? 0.83 : PI + 0.83
        )
      }
    }
  }
  for (const z of [0.671, 1.231]) {
    b.disk([0, 0, z], 0.155, 0.079, bronze, alloy, 8, 'z')
    b.ring([0, 0, z + 0.013], 0.159, 0.022, 0.031, c, glaze, 8, 'z')
  }
}

function magazine(b, c, e) {
  b.lathe(
    zero,
    [
      [0.038, -0.696],
      [0.178, -0.658],
      [0.278, -0.529],
      [0.283, -0.448],
      [0.264, -0.387],
      [0.27, 0.246],
      [0.307, 0.264],
      [0.307, 0.364],
      [0.256, 0.425],
      [0.198, 0.425],
      [0.193, 0.347],
      [0.163, 0.342],
    ],
    [brass, bone, iron, bronze, iron, bronze, bone, pearl, brass, ink, bronze],
    [alloy, glaze, alloy, alloy, alloy, alloy, glaze, glaze, alloy, alloy, alloy],
    18,
    'z'
  )
  b.at([0, 0, -0.644], PI, () => {
    pivot(b, zero, 0.263, e, bronze, 24)
    b.disk([0, 0, 0.14], 0.091, 0.019, ink, alloy, 14, 'z')
    b.disk([0, 0, 0.149], 0.068, 0.012, e, GLOW, 14, 'z')
    b.ring([0, 0, 0.064], 0.227, 0.016, 0.023, c, glaze, 24, 'z')
  })
  for (const s of sides) {
    b.at([s * 0.243, 0, 0], -PI / 2, () => {
      const shape = [
        [-0.566, -0.17],
        [-0.421, -0.244],
        [0.272, -0.205],
        [0.372, -0.115],
        [0.372, 0.122],
        [0.273, 0.219],
        [-0.394, 0.236],
        [-0.573, 0.097],
      ]
      b.plate(shape, 0, 0.182, bone, glaze, 0.084)
      b.plate(
        [
          [-0.335, -0.127],
          [0.226, -0.116],
          [0.246, 0.104],
          [-0.304, 0.13],
        ],
        -s * 0.106,
        0.051,
        ink,
        alloy,
        0.12
      )
      b.plate(
        [
          [-0.542, -0.109],
          [-0.347, -0.131],
          [-0.312, 0.132],
          [-0.483, 0.079],
        ],
        -s * 0.091,
        0.024,
        c,
        glaze,
        0.109
      )
      b.plate(
        [
          [-0.522, -0.083],
          [-0.472, -0.085],
          [-0.411, 0.098],
          [-0.467, 0.079],
        ],
        -s * 0.107,
        0.013,
        pearl,
        inlay
      )
    })
    for (let j = 0; j < 4; j++) {
      b.lathe(
        [s * 0.383, j * 0.061 - 0.093, -0.02],
        [
          [0.002, -0.296],
          [0.027, -0.217],
          [0.027, -0.187],
          [0.019, -0.154],
          [0.024, -0.041],
          [0.024, 0.105],
          [0.021, 0.156],
          [0.002, 0.219],
        ],
        [brass, c, brass, bone, pearl, brass, c],
        [alloy, glaze, alloy, glaze, alloy, alloy, glaze],
        6,
        'z'
      )
    }
    b.beam([s * 0.311, 0.194, -0.494], [s * 0.322, 0.19, 0.23], 0.038, 0.046, brass, alloy, 0.84)
  }
}

export function ranger(g, m, c, e) {
  part(g, m, 'armor', zero, (b) => {
    jet(b, [0, 0.222, 0], 0.398, c, e, 22)
    b.lathe(
      zero,
      [
        [0.29, 0.437],
        [0.453, 0.437],
        [0.543, 0.51],
        [0.525, 0.617],
        [0.427, 0.74],
        [0.278, 0.792],
        [0.206, 0.99],
      ],
      [iron, bronze, c, c, pearl, brass],
      [alloy, alloy, glaze, glaze, glaze, alloy],
      24
    )
    for (const start of [0, PI]) {
      b.lathe(
        zero,
        [
          [0.548, 0.51],
          [0.531, 0.617],
          [0.431, 0.745],
          [0.278, 0.799],
        ],
        [bronze, pearl, c],
        [alloy, inlay, glaze],
        6,
        'y',
        start - 0.33,
        start + 0.33
      )
    }
    for (const s of sides)
      for (const f of sides)
        b.at([s * 0.312, 0.682, f * 0.19], Math.atan2(s, f * 0.71), () => {
          pivot(b, zero, 0.153, e, bronze, 12)
          b.disk([0, 0, -0.077], 0.175, 0.086, brass, alloy, 12, 'z')
        })
  })
  for (const s of sides)
    for (const f of sides) {
      const leg = part(g, m, 'skid' + s + ':' + f, [s * 0.312, 0.682, f * 0.19], (b) => foot(b, c, e))
      leg.rotation.order = 'YXZ'
      leg.rotation.y = Math.atan2(s, f * 0.71)
    }
  const socket = part(g, m, 'socket', [0, 1.012, 0], (b) => {
    magazine(b, c, e)
  })
  for (const s of sides) part(socket, m, 'sight' + s, [s * 0.349, 0.14, 0], (b) => sight(b, s, c, e))
  part(socket, m, 'barrel', zero, (b) => rail(b, c, e))
}
