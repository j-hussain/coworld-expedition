import { zero, sin, PI, TAU, smooth, random, GLOW, FIRE, WET } from '../form.js'
import { bronze } from './metals.js'
import { pennant, arch } from '../architecture.js'
import { louver } from './rig.js'
import { alloy, sides } from '../constructs/workshop.js'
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
  quarry,
} from './masonry.js'

const frost = 0x87e6df,
  wet = 0x387779

function pressure(a) {
  if (a.pattern !== 'sluice') return a.power
  const push = smooth(31, 0, a.until) * smooth(-31, -6, a.until)
  const pull = a.expanded ? smooth(-17, -43, a.until) * smooth(-79, -50, a.until) : 0
  return push + pull
}
// Matching buttresses from the capital's waterworks. A separated gate
// takes its counterweight and its drive with it when the supports yaw open.
function gate(q, c, s, rng) {
  const leaf = q.piece(
    [s * 4.86, 0, -0.21],
    (b) => {
      b.block(zero, [3.1, 0.82, 6.34], port, alloy, 0.17)
      b.block([0, 3.14, 0], [3.046, 3.46, 6.17], blueblack, alloy, 0.36, 0.81)
      b.block([0, 7.03, -0.13], [1.84, 7.89, 3.74], port, alloy, 0.37, 0.74)
      for (let h of [2.71, 3.41, 11.16, 12.03]) {
        b.at([0, h, 0], 0, () => molding(b, h > 10 ? 2.7 : 3.07, h > 10 ? 4.93 : 5.74, chalk, 2.04))
      }
      for (let j = 0; j < 3; j++) {
        b.at([0, 4.94 + 2.41 * j, 1.81], 0, () =>
          broken(b, 2.29, 2.61, 1.04, j === 2 ? chalk : silt, rng, true)
        )
        b.at([0, 4.94 + 2.41 * j, -1.89], PI, () => broken(b, 2.19, 2.51, 0.86, chalk, rng))
      }
      for (let d of sides) {
        b.beam([d * 1.179, 3.77, 2.51], [d * 0.93, 10.97, 2.27], 0.36, 0.42, bronze, alloy, 0.79)
        b.block([d * 0.61, 6.94, 2.333], [0.081, 6.31, 0.124], bronze, alloy)
        b.block([d * 0.36, 7.11, 2.417], [0.121, 5.54, 0.13], s > 0 ? frost : c, FIRE)
      }
      b.disk([0, 7.26, 2.47], 0.864, 0.49, blueblack, alloy, 11, 'z')
      b.at([0, 7.26, 2.76], 0, () => gauge(b, 0.791, c))
      b.pipe(
        [
          [s * 0.64, 3.81, -1.13],
          [s * 1.59, 4.67, -1.76],
          [s * 1.96, 8.21, -1.65],
          [s * 1.72, 10.01, -1.07],
          [s * 0.31, 10.89, 0],
        ],
        [0.44, 0.39, 0.34, 0.33, 0.29],
        verdigris,
        alloy,
        9
      )
      b.pipe(
        [
          [s * 0.71, 4.03, -0.69],
          [s * 2.33, 5.91, -0.46],
          [s * 2.03, 9.46, -0.31],
          [s * 0.17, 10.93, 0.63],
        ],
        0.21,
        bronze,
        alloy,
        8
      )
      // Concrete crown broken in three uneven lifts with a winding drum.
      b.block([0, 12.67, 0], [2.44, 1.71, 4.66], silt, quarry, 0.07, 0.96)
      b.block([0, 13.53, 0], [2.93, 0.34, 5.19], lintel, quarry, 0.076, 0.94)
      for (let i = 0; i < 3; i++)
        b.at([0.197 * s, 13.66, i * 1.73 - 1.77], 0, () => {
          const h = i === 2 ? 2.49 + s * 0.63 : i === 1 ? 1.37 : 0.94
          b.block([0, h * 0.5, 0], [2.31, h, 1.42], chalk, quarry, 0.129, 0.79)
          b.block([0, 0.28, 0], [2.41, 0.23, 1.53], port, alloy)
        })
      b.at([0, 12.74, 2.46], 0, () => gauge(b, 1.08, c))
      pennant(b, [0, 11.801, 2.94], 1.61, 3.72, brick, rng)
      b.at([0, 12.68, -2.46], PI, () => louver(b, zero, 2.04, 1.34, verdigris, frost, 7))
      // Counterweight and fork channel inside the stone housing.
      b.block([s * 1.179, 7.26, 0.917], [0.81, 6.86, 1.49], bronze, alloy, 0.073, 0.87)
      b.at([s * 1.64, 7.537, 0.917], s * PI * 0.5, () => gauge(b, 1.11, c))
    },
    (p, a) => {
      p.position.x = s * (4.86 + 1.46 * a.phase)
      p.rotation.y = s * (0.52 * a.phase + 0.171 * a.wind)
      p.position.y = 0.521 + 0.16 * pressure(a)
      p.rotation.z = -s * 0.071 * a.phase
    }
  )
  for (let z of [-1.59, 1.57]) {
    q.piece(
      [0, 1.19, z],
      (b) => {
        b.disk(zero, 1.54, 3.45, blueblack, alloy, 15, 'x')
        for (let i = 0; i < 12; i++)
          b.at(
            zero,
            0,
            () => {
              b.block([0, 1.51, 0], [3.51, 0.31, 0.52], i % 3 ? verdigris : bronze, alloy, 0.059)
            },
            1,
            (TAU * i) / 12
          )
        b.at([s * 1.83, 0, 0], (s * PI) / 2, () => gauge(b, 1.13, c))
      },
      (p, a) => (p.rotation.x = (a.travel - 4.86 * s * a.steering) / 1.587),
      leaf
    )
  }
  const outlet = q.piece(
    [0, 4.89, 2.79],
    (b) => {
      b.lathe(
        zero,
        [
          [1.51, -0.3],
          [1.34, 0.31],
          [1.1, 0.51],
          [1.09, 0.97],
          [1.31, 1.21],
          [1.28, 1.43],
          [0.93, 1.49],
          [0.81, 0.31],
          [0, 0.21],
        ],
        [port, bronze, verdigris, liner, bronze, ochre, blueblack, wet],
        alloy,
        16,
        'z'
      )
      b.ring([0, 0, 1.49], 1.16, 0.064, 0.13, c, GLOW, 21, 'z')
      for (let j = 0; j < 6; j++)
        b.at(
          zero,
          0,
          () => {
            b.beam([0, 0.11, 0.86], [0, 1.13, 1.31], 0.166, 0.24, bronze, alloy)
          },
          1,
          0,
          (j * PI) / 3
        )
      b.disk([0, 0, 0.81], 0.42, 0.28, frost, FIRE, 10, 'z')
    },
    (p, a) => (p.rotation.z = s * (0.36 * sin(a.t * 0.61) + 1.53 * pressure(a) + 0.87 * a.wind)),
    leaf
  )
  q.spills.push(q.outlet(outlet, [0, 0, 1.34], ['sluice', 'flood', 'barricade', 'ricochet', 'crossfire']))
}

export function regulator(q, c) {
  q.tall = 17.96
  q.pivot = 7.56
  q.settle = 0.18
  const rng = random(443)
  q.spills = []
  for (let s of sides) gate(q, c, s, rng)
  q.piece(zero, (b) => {
    b.block([0, 1.93, 0], [11.61, 1.31, 6.14], blueblack, alloy, 0.31)
    b.block([0, 1.98, 0], [11.851, 0.39, 6.361], bronze, alloy, 0.091)
    b.block([0, 2.364, 0], [10.71, 0.14, 6.36], frost, GLOW)
    b.at([0, 1.2, 0], 0, () => arch(b, 7.14, 12.94, 3.44, silt))
    b.at([0, 14.31, 0], 0, () => molding(b, 9.87, 4.39, chalk, 3.33))
    b.at([0, 14.779, 0], 0, () => {
      for (let j = -1; j <= 1; j++)
        b.at([2.86 * j, 0, 0], 0, () => arch(b, 2.346, 2.071, 2.19, j ? silt : chalk))
      b.block([0, 2.191, 0], [9.131, 0.23, 3.21], port, alloy)
      b.block([0, 2.461, 0], [9.42, 0.274, 3.411], chalk, quarry, 0.057)
    })
    for (let s of sides) {
      b.block([3.74 * s, 7.13, 0], [0.64, 9.21, 3.51], port, alloy, 0.11)
      b.beam([3.21 * s, 2.41, 1.46], [3.21 * s, 11.71, 1.46], 0.28, 0.47, bronze, alloy)
      b.block([4.17 * s, 9.13, -0.86], [3.671, 1.47, 2.291], verdigris, alloy, 0.237)
      b.block([4.17 * s, 7.67, -0.86], [3.71, 0.817, 1.71], bronze, alloy, 0.087)
      b.pipe(
        [
          [0, 12, -1.71],
          [1.72 * s, 10.63, -2.26],
          [2.19 * s, 7.26, -2.64],
          [3.91 * s, 3.43, -2.74],
        ],
        [0.33, 0.41, 0.44, 0.37],
        bronze,
        alloy,
        9
      )
      b.at([s * 2.89, 12.76, 2.01], 0, () => gauge(b, 0.887, c))
      b.at([3.439 * s, 5.66, -2.11], PI, () => pennant(b, zero, 1.47, 3.17, brick, rng))
    }
    // Penstock behind the rising shutter.
    b.lathe(
      [0, 6.44, -0.84],
      [
        [3.141, -1.07],
        [3.36, 0.49],
        [3.117, 0.76],
        [2.91, 0.81],
        [2.71, 0.47],
        [0, 0.42],
      ],
      [port, bronze, verdigris, silt, blueblack],
      alloy,
      24,
      'z'
    )
    b.block([0, 4.46, -1.29], [7.26, 3.54, 1.83], port, alloy, 0.176)
    b.at([0, 6.21, -2.23], PI, () => gauge(b, 2.21, c, true))
    for (let j = -4; j <= 4; j++) {
      b.block([j * 0.631, 5.541, -0.31], [0.49, 4.981, 0.416], wet, WET, 0.081)
      b.block([j * 0.631, 5.541, -0.077], [0.104, 4.76, 0.071], frost, FIRE)
    }
  })
  const shutter = q.piece(
    [0, 2.53, 0.93],
    (b) => {
      b.block([0, 3.34, 0.48], [6.66, 6.77, 0.84], verdigris, alloy, 0.169)
      b.at([0, 6.71, 0.711], 0, () => gauge(b, 1.161, c))
      for (let i = 0; i < 6; i++) {
        b.block([0, 0.46 + 1.021 * i, 1.01], [6.39, 0.91, 0.391], i % 2 ? liner : port, alloy, 0.09)
        b.block([0, 0.961 + 1.021 * i, 1.113], [6.31, 0.093, 0.391], i ? bronze : frost, i ? alloy : FIRE)
      }
      for (let s of sides) {
        b.beam([s * 2.41, 0.26, 1.31], [s * 2.41, 6.271, 1.31], 0.44, 0.38, ochre, alloy)
        b.block([s * 2.413, 3.19, 1.53], [0.073, 4.31, 0.077], c, GLOW)
      }
      b.block([0, 0.281, 1.32], [6.86, 0.61, 0.57], bronze, alloy, 0.069)
    },
    (p, a) => {
      const k = pressure(a)
      const slam = a.pattern === 'barricade' || a.pattern === 'arc'
      p.position.y = 2.53 + 0.81 * a.phase + (slam ? 2.91 * a.wind : 2.67 * k) - 0.39 * a.fire
    }
  )
  const valve = q.piece(
    [0, 3.886, 2.031],
    (b) => {
      gauge(b, 1.96, c, true)
      b.ring(zero, 2.42, 0.236, 0.283, bronze, alloy, 27, 'z')
      for (let j = 0; j < 8; j++)
        b.at(
          zero,
          0,
          () => {
            b.block([0, 2.186, 0], [0.441, 0.935, 0.526], j % 2 ? port : brick, alloy, 0.037)
            b.disk([0, 2.236, 0.184], 0.164, 0.681, ochre, alloy, 8, 'z')
          },
          1,
          0,
          (j * PI) / 4
        )
    },
    (p, a) => (p.rotation.z = 0.291 * sin(a.t * 0.91) + pressure(a) * 3.61 + a.wind * 0.84),
    shutter
  )
  q.valve = q.outlet(valve, [0, 0, 0.71], ['split', 'tractor', 'arc'])
}
