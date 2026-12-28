import { zero, PI, TAU, cos, sin, blend, around, GLOW } from '../form.js'
import { part, shell, spline, bronze, brass, iron, bone, glaze, alloy, sides } from './workshop.js'

const midnight = 0x282f75,
  oxide = 0x4699ac,
  ice = 0x74d6d2

function chamber(b, e) {
  const n = 6
  b.lathe(
    zero,
    [
      [0.071, -0.561],
      [0.368, -0.046],
      [0.368, 0.046],
      [0.071, 0.561],
    ],
    0x212444,
    glaze,
    n
  )
  for (let s of sides) {
    for (let j = 0; j < n; j++) {
      const edge = (j, v) => around((TAU * (j + 0.026)) / n, 0.381 - 0.296 * v, 0.049 * s + v * 0.515 * s)
      const q = (u, v) => blend(edge(j, v), edge(j + 0.948, v), u)
      const face = [
        [[0, 0], [1, 0], [1, 0.18], [0, 0.49], midnight],
        [[0, 0.49], [1, 0.18], [1, 0.211], [0, 0.52], brass, alloy],
        [[0, 0.52], [1, 0.211], [1, 0.424], [0, 0.767], oxide],
        [[0, 0.767], [1, 0.424], [1, 0.45], [0, 0.798], brass, alloy],
        [[0, 0.798], [1, 0.45], [1, 1], [0, 1], midnight],
      ]
      for (const [a, c, d, f, col, finish = glaze] of face)
        b.quad(q(...a), q(...c), q(...d), q(...f), col, finish)
      b.pipe(
        [edge(j - 0.026, 0), edge(j - 0.026, 1)],
        [0.012, 0.006],
        j % 2 ? e : brass,
        j % 2 ? GLOW : alloy,
        5
      )
    }
    b.disk([0, s * 0.55, 0], 0.116, 0.078, bronze, alloy, 12)
    b.disk([0, s * 0.607, 0], 0.069, 0.044, brass, alloy, 10)
  }
  b.lathe(
    zero,
    [
      [0.341, -0.085],
      [0.396, -0.057],
      [0.404, -0.027],
      [0.401, 0.048],
      [0.366, 0.085],
      [0.329, 0.085],
    ],
    [bronze, brass, bronze, brass, iron],
    alloy,
    12
  )
  for (let j = 0; j < 6; j++)
    b.at(zero, (TAU * j) / 6 + PI / 6, () => {
      b.block([0, 0, 0.389], [0.128, 0.046, 0.026], iron, alloy, 0.006)
      b.block([0, 0, 0.404], [0.104, 0.017, 0.008], e, GLOW)
    })
}

// The surveying scale is split into six enamel sectors. Machined marks
// at 5° intervals remain legible while the larger arc turns.
function limb(b, radius, breadth, enamel) {
  b.ring(zero, radius, breadth, 0.049, bronze, alloy, 60, 'z')
  for (let j = 0; j < 6; j++) {
    const a = (TAU * j) / 6
    b.lathe(
      zero,
      [
        [radius - breadth * 0.49, -0.029],
        [radius - breadth * 0.49, 0.029],
        [radius - breadth * 0.373, 0.043],
        [radius + breadth * 0.391, 0.043],
        [radius + breadth * 0.508, 0.029],
        [radius + breadth * 0.508, -0.029],
        [radius + breadth * 0.391, -0.043],
        [radius - breadth * 0.41, -0.043],
        [radius - breadth * 0.49, -0.029],
      ],
      [brass, brass, j % 2 ? enamel : midnight, brass, bronze, brass, j % 2 ? midnight : enamel, brass],
      [alloy, alloy, glaze, alloy, alloy, alloy, glaze, alloy],
      12,
      'z',
      a + 0.018,
      a + TAU / 6 - 0.018
    )
    for (let i = 0; i < 12; i++) {
      const major = i % 3 === 0
      b.at(
        zero,
        0,
        () => {
          const h = major ? 0.777 : 0.391
          b.block(
            [0, radius + (h - 1) * breadth * 0.36, 0],
            [major ? 0.029 : 0.014, breadth * h, 0.093],
            major ? brass : bone,
            major ? alloy : glaze
          )
        },
        1,
        0,
        a + (i * TAU) / 72
      )
    }
  }
}

function bow(b, e) {
  limb(b, 1.086, 0.119, oxide)
  for (const s of sides) {
    // Paired sliding index scales frame the central gimbal.
    for (const v of sides) {
      const guides = spline([
        [0.004, 1.299, 1.071, 0.46],
        [0.133, 1.272, 1.049, 0.97],
        [0.269, 1.186, 1.019, 1],
        [0.457, 1.066, 0.941, 0.87],
        [0.681, 0.884, 0.815, 0.62],
        [0.813, 0.721, 0.718, 0.01],
      ]).map(([x, y, h, k]) => [[s * x, v * h, 0], [s * x, v * y, 0], k])
      shell(b, guides, [
        [0, -0.058, bronze, alloy],
        [0, 0.058, brass, alloy],
        [0.164, 0.089, midnight],
        [0.771, 0.075, bone],
        [1, 0.021, brass, alloy],
        [1, -0.025, bone],
        [0.771, -0.075, midnight],
        [0.164, -0.089, brass, alloy],
      ])
    }
    b.at([0, 1.128 * s, 0], 0, () => {
      b.disk(zero, 0.122, 0.234, bronze, alloy, 10, 'z')
      for (const v of sides) {
        b.disk([0, 0, 0.123 * v], 0.091, 0.026, brass, alloy, 10, 'z')
        b.disk([0, 0, 0.147 * v], 0.046, 0.024, e, GLOW, 8, 'z')
      }
    })
    b.disk([s * 0.996, 0, 0], 0.041, 0.101, brass, alloy, 10, 'x')
    b.disk([s * 1.077, 0, 0], 0.133, 0.238, bronze, alloy, 12, 'x')
    b.disk([s * 1.17, 0, 0], 0.109, 0.117, bone, glaze, 12, 'x')
    b.disk([s * 1.227, 0, 0], 0.072, 0.039, brass, alloy, 10, 'x')
  }
}

const channels = [0xff6231, 0x53dbff, 0xffc542]
function satellite(b, p, j) {
  // Bright lenses face in both directions. The gilded tang count gives
  // a second, geometric cue to the channel even through coloured light.
  const hue = channels[j]
  b.at(
    p,
    0,
    () => {
      b.lathe(
        zero,
        [
          [0, -0.141],
          [0.073, -0.141],
          [0.116, -0.096],
          [0.144, -0.064],
          [0.162, -0.022],
          [0.162, 0.022],
          [0.144, 0.064],
          [0.116, 0.096],
          [0.073, 0.141],
          [0, 0.141],
        ],
        [hue, brass, midnight, bronze, hue, bronze, midnight, brass, hue],
        [GLOW, alloy, glaze, alloy, GLOW, alloy, glaze, alloy, GLOW],
        10,
        'z'
      )
      for (let k = 0; k <= j; k++)
        b.at(
          zero,
          0,
          () => {
            b.beam([0, 0.126, 0], [0, 0.191, 0], 0.042, 0.087, brass, alloy, 0.42)
          },
          1,
          0,
          (k - j * 0.5) * 0.412
        )
    },
    1,
    0,
    (TAU * j) / 3
  )
}

export function conduit(g, m, c, e) {
  const centre = [0, 1.324, 0]
  part(g, m, 'gem', centre, (b) => chamber(b, e))
  part(g, m, 'orbit', centre, (b) => bow(b, e))
  part(g, m, 'equator', centre, (b) => {
    b.ring(zero, 0.953, 0.036, 0.026, brass, alloy, 56, 'z')
    for (let i = 0; i < 3; i++) {
      const a = (TAU * i) / 3
      b.ring(zero, 0.953, 0.07, 0.049, ice, glaze, 9, 'z', a + 0.119, a + 1.23)
      b.ring(zero, 0.953, 0.068, 0.051, midnight, glaze, 6, 'z', a + 1.25, a + 1.92)
    }
  })
  const nodes = channels.map((_, i) => [-sin((TAU * i) / 3) * 0.723, cos((TAU * i) / 3) * 0.723, 0])
  const solar = part(g, m, 'satellites', centre, (b) => {
    b.ring(zero, 0.722, 0.051, 0.027, brass, alloy, 48, 'z')
    for (let j = 0; j < 3; j++) {
      const a = (TAU * j) / 3
      b.ring(zero, 0.706, 0.041, 0.031, midnight, glaze, 16, 'z', a + 0.192, a + 1.87)
      b.ring(zero, 0.747, 0.019, 0.029, channels[j], GLOW, 6, 'z', a + 0.192, a + 0.611)
      satellite(b, nodes[j], j)
    }
  })
  solar.userData.nodes = nodes
}
