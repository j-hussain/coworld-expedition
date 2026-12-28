import { tooth } from './fittings.js'
import {
  zero,
  around,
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
  BLADE,
  FIRE,
} from '../form.js'
import { iron, bronze, black } from './metals.js'
import { rust, cable } from '../monuments.js'
import {
  steel,
  char,
  casing,
  gilt,
  heat,
  radial,
  piston,
  band,
  louver,
  pin,
  lens,
  cutter,
  track,
  axle,
  anchorChain,
  hingeAngle,
} from './rig.js'
import { spline, alloy } from '../constructs/workshop.js'
import { weight } from './parts.js'
import { vapour } from '../weather.js'
import { stave } from './crucible.js'
const sides = [-1, 1]
function fume(q, part, sources, speed, dir) {
  if (q.material?.uniforms?.clockTime) vapour(part, { u: q.material.uniforms }, sources, speed, dir)
}

const ember = 0xff7d31

const clink = 0x212939,
  oxide = 0xb03119,
  fired = 0xe96221,
  ochre = 0xffac33,
  liner = 0x677087
// The mine used two grades of cast iron. Heat blued edges remain around
// each replacement die. Broad bands of ochre identify sliding surfaces.
function cast(b, p, s, c = clink, slot = null) {
  b.at(
    p,
    0,
    () => {
      const edge = [
        [-0.5, -0.36],
        [-0.38, -0.5],
        [0.38, -0.5],
        [0.5, -0.36],
        [0.5, 0.32],
        [0.34, 0.5],
        [-0.38, 0.5],
        [-0.5, 0.37],
      ]
      b.plate(edge, 0, 0.26, c, alloy, 0.093)
      b.plate(
        edge.map(([x, y]) => [x * 0.83, y * 0.78]),
        0.119,
        0.057,
        tint(c, 0.63),
        alloy,
        0.081
      )
      if (slot) {
        b.plate(
          [
            [-0.37, -0.086],
            [0.27, -0.086],
            [0.35, 0.086],
            [-0.29, 0.086],
          ],
          0.151,
          0.021,
          slot,
          GLOW
        )
        for (let i = -1; i <= 1; i++)
          b.beam([0.17 * i - 0.041, -0.15, 0.168], [0.17 * i + 0.061, 0.15, 0.168], 0.062, 0.074, c, alloy)
      } else {
        b.plate(
          edge.map(([x, y]) => [x * 0.776, y * 0.71]),
          0.143,
          0.049,
          tint(c, 1.18),
          alloy,
          0.061
        )
        for (let x of [-0.23, 0, 0.23])
          b.plate(
            [
              [x - 0.13, -0.27],
              [x - 0.016, -0.27],
              [x + 0.13, 0.27],
              [x + 0.016, 0.27],
            ],
            0.176,
            0.019,
            x === 0 ? ochre : clink,
            alloy
          )
      }
      for (let s of sides) for (let u of sides) pin(b, [s * 0.397, u * 0.312, 0.144], 0.037, ochre)
    },
    s
  )
}

function stack(b, r, h, c) {
  const p = [
    [0.66, 0],
    [1.01, 0.12],
    [1.08, 0.18],
    [0.82, 0.19],
    [0.77, 0.355],
    [0.76, 0.64],
    [1.071, 0.73],
    [0.96, 0.79],
    [0.78, 0.8],
    [1.13, 0.92],
    [1.28, 0.93],
    [1.28, 1],
    [0.71, 1],
    [0.49, 0.71],
    [0, 0.68],
  ]
  b.lathe(
    zero,
    p.map(([u, v]) => [r * u, h * v]),
    [iron, bronze, ochre, char, c, clink, iron, bronze, fired, black, ochre, steel, black, c],
    [alloy, alloy, alloy, alloy, FIRE, alloy, alloy, alloy, alloy, alloy, alloy, alloy, alloy, GLOW],
    10
  )
  radial(b, 8, () => {
    b.beam([0, h * 0.18, 0.816 * r], [0, h * 0.72, r * 0.87], 0.469 * r, 0.264 * r, clink, alloy, 0.7)
    b.block([0, h * 0.612, 0.948 * r], [0.259 * r, 0.084 * h, 0.114 * r], bronze, alloy)
  })
}
// Reinforced helical flight with separate carbide picks at the outer edge.
function screw(b, r, w, c, rows = 2, count = 27) {
  b.lathe(
    zero,
    [
      [0.78, 0],
      [0.79, 0.14],
      [0.62, 0.21],
      [0.47, 0.638],
      [0.29, 0.83],
      [0.16, 0.94],
      [0, 0.995],
    ].map(([x, z]) => [x * r, z * w]),
    [iron, c, clink, bronze, steel, ochre],
    [alloy, FIRE, alloy, alloy, alloy, alloy],
    16,
    'z'
  )
  for (let j = 0; j < rows; j++) {
    const point = (t, u, edge = 0) => {
      const a = (j * TAU) / rows + t * TAU * 1.19,
        limit = (1 - 0.28 * t - 0.71 * smooth(0.6, 1, t)) * r
      return [sin(a) * u * limit, cos(a) * u * limit, w * (0.087 + t * 0.91 + edge * (1 - 0.54 * t))]
    }
    const section = [
      [0.52, -0.061, clink],
      [0.961, -0.031, iron],
      [0.998, -0.017, ochre],
      [1, 0.001, steel],
      [0.94, 0.014, liner],
      [0.71, 0.069, clink],
      [0.57, 0.069, c, FIRE],
      [0.51, 0.041, iron],
    ]
    const rings = Array.from({ length: count + 1 }, (_, i) =>
      section.map(([u, z]) => point(i / count, u, z))
    )
    for (let i = 0; i < count; i++)
      for (let k = 0; k < section.length - 1; k++) {
        const a = rings[i],
          d = rings[i + 1]
        b.quad(a[k], a[k + 1], d[k + 1], d[k], section[k][2], section[k][3] ?? alloy)
      }
    b.cap(rings[0], c, alloy)
    for (let i = 0; i < count * 0.89; i += 2) {
      const t = (i + 0.35) / count,
        a = (j * TAU) / rows + t * TAU * 1.19
      b.at(
        point(t, 0.98),
        0,
        () => {
          b.plate(
            [
              [-0.18, -0.118],
              [0.143, -0.117],
              [0.114, 0.118],
              [-0.062, 0.143],
            ],
            0,
            0.29,
            clink,
            alloy,
            0.07
          )
          b.plate(
            [
              [-0.043, 0.139],
              [0.109, 0.093],
              [0.118, 0.211],
              [-0.13, 0.217],
            ],
            0.013,
            0.211,
            i % 4 ? steel : ochre,
            alloy,
            0.08
          )
          pin(b, [0.019, 0.039, 0.167], 0.047, black)
        },
        r * (1 - 0.47 * t),
        -0.24,
        -a
      )
    }
  }
}

function spool(b, r, w, c, n = 10) {
  b.at(
    zero,
    0,
    () => {
      b.disk(zero, 0.73, 1, iron, alloy, 16, 'x')
      for (let i = 0; i < n; i++)
        b.disk(
          [((i + 0.5) * 0.78) / n - 0.39, 0, 0],
          0.789,
          0.739 / n,
          i % 4 ? liner : bronze,
          alloy,
          14,
          'x'
        )
      for (let s of sides) {
        b.disk([s * 0.437, 0, 0], 1, 0.12, clink, alloy, 14, 'x')
        b.ring([s * 0.495, 0, 0], 0.873, 0.147, 0.051, ochre, alloy, 14, 'x')
        b.ring([s * 0.525, 0, 0], 0.63, 0.079, 0.052, c, FIRE, 16, 'x')
        b.disk([s * 0.49, 0, 0], 0.39, 0.141, bronze, alloy, 8, 'x')
        b.disk([s * 0.581, 0, 0], 0.25, 0.069, iron, alloy, 6, 'x')
        for (let j = 0; j < 6; j++) {
          const a = (j * TAU) / 6
          b.beam(
            [s * 0.537, 0.32 * cos(a), 0.32 * sin(a)],
            [s * 0.511, 0.75 * cos(a), 0.75 * sin(a)],
            0.136,
            0.067,
            bronze,
            alloy,
            1.36
          )
        }
      }
    },
    [w, r, r]
  )
}

export function auger(q, c) {
  q.tall = 4.14
  q.pivot = 1.72
  q.settle = 0.47
  q.piece(zero, (b) => {
    b.block([0, 1.09, -0.24], [3.29, 1.37, 2.47], clink, alloy, 0.12, 0.86)
    b.block([0, 1.78, -0.49], [2.74, 0.96, 2.51], oxide, alloy, 0.212, 0.86)
    for (let s of sides) {
      track(q, b, [1.49 * s, 0.73, 0], 0.73, 3.82, 1.15, clink, true)
      tooth(b, [s * 1.59, 1.51, 1.29], [s * 0.86, 0.91, 1.49], fired)
      b.at([s * 1.23, 1.77, -1.16], 0, () => stack(b, 0.539, 1.96 + s * 0.37, c))
      b.at([s * 2.039, 1.46, 0], s * PI * 0.5, () => cast(b, zero, [2.19, 0.57, 1.06], oxide, c))
      b.at([s * 1.56, 1.58, 1.43], s * 0.12, () => cast(b, zero, [1.11, 0.64, 1.17], fired))
      piston(b, [s * 1.76, 1.68, 0.04], [s * 0.91, 2.33, 0.86], 0.143, ochre)
      b.pipe(
        spline([
          [s * 0.43, 2.07, 0.61],
          [s * 0.51, 2.74, 0.24],
          [s * 0.78, 2.61, -0.77],
          [s * 1.32, 2.33, -1.23],
        ]),
        0.093,
        bronze,
        alloy,
        6
      )
    }
    axleAt(b, [0, 2.02, 0.746], 1.119, c)
    b.at([0, 1.45, -1.743], PI, () => cast(b, zero, [1.71, 1.16, 1.06], liner, c))
  })
  const head = q.piece(
    [0, 2.02, 0.96],
    (b) => {
      b.disk(zero, 0.818, 1.71, clink, alloy, 16, 'z')
      for (let i of [0, 0.32, 0.6]) b.ring([0, 0, i], 0.91, 0.32, 0.17, bronze, alloy, 12, 'z')
      b.at([0, 0, 0.54], 0, () => screw(b, 1.21, 2.83, c))
    },
    (p, a) => {
      const strike = a.pattern === 'drill'
      p.rotation.order = 'YXZ'
      p.rotation.z = a.t * 2.29 + a.power * 3.34 + a.action * TAU
      p.rotation.x = 0.18 - a.wind * (strike ? 0.36 : 0.9) + a.fire * (strike ? 0.211 : 0.42)
      p.position.z = 0.96 - a.wind * 0.37 + a.fire * (strike ? 1.41 : 0.74)
      p.position.y = 2.02 + a.wind * 0.26
    }
  )
  q.outlet(head, [0, 0, 3.11])
}

function axleAt(b, p, r, c) {
  b.at(p, 0.5 * PI, () => axle(b, r, c, fired, 12))
}

export function pump(q, c) {
  q.tall = 4.13
  q.pivot = 2.33
  q.settle = 0.56
  q.piece(zero, (b) => {
    for (let s of sides) track(q, b, [1.07 * s, 0.47, 0], 0.47, 2.94, 0.76, liner)
    b.lathe(
      zero,
      [
        [0, 0.23],
        [0.95, 0.23],
        [1.13, 0.49],
        [1.17, 0.87],
        [1.37, 1.03],
        [1.37, 1.17],
        [1.25, 1.33],
        [1.29, 1.47],
        [1.31, 1.6],
        [0, 1.6],
      ],
      [black, clink, liner, clink, bronze, ochre, c, iron, clink],
      [alloy, alloy, alloy, alloy, alloy, alloy, FIRE, alloy, alloy],
      12
    )
    radial(b, 10, () => b.block([0, 1.21, 1.26], [0.231, 0.61, 0.381], clink, alloy, 0.063))
    cast(b, [0, 0.698, 1.21], [1.38, 0.71, 1.9], oxide, c)
  })
  const g = q.piece(
    [0, 1.61, 0],
    (b) => {
      b.lathe(
        zero,
        [
          [1.09, -0.06],
          [1.07, 0.37],
          [0.98, 0.54],
          [0.964, 1.18],
          [0.71, 1.67],
          [0.69, 1.85],
          [0.94, 1.94],
          [0.93, 2.09],
          [0.56, 2.18],
          [0.47, 1.91],
          [0, 1.83],
        ],
        [iron, liner, ember, oxide, iron, bronze, clink, gilt, black, c],
        [alloy, alloy, FIRE, alloy, alloy, alloy, alloy, alloy, alloy, GLOW],
        12
      )
      radial(b, 10, () => {
        b.beam([0, 0.36, 1.08], [0, 1.47, 0.91], 0.428, 0.209, clink, alloy, 0.63)
        b.block([0, 1.07, 1.08], [0.124, 0.47, 0.091], bronze, alloy)
      })
      axleAt(b, [0, 0.77, 0.91], 0.641, c)
      for (let s of sides) {
        const path = spline(
          [
            [s * 0.63, 0.22, -0.71],
            [s * 1.31, 0.21, -0.47],
            [s * 1.56, 0.54, -0.301],
            [s * 1.56, 1.49, 0],
            [s * 1.23, 1.81, 0.05],
            [s * 0.53, 1.83, 0],
          ],
          4
        )
        b.pipe(path, 0.174, fired, alloy, 9)
        for (let k of [1, 6, 10, 13, 17])
          b.pipe(path.slice(k, k + 3), [0.187, 0.227, 0.198], k === 10 ? ochre : iron, alloy, 8)
        b.at([s * 1.17, 0.91, -0.91], -0.42, () => stack(b, 0.36, 1.97, c))
      }
    },
    (p, a) => {
      p.rotation.y = 0.19 * sin(a.t * 1.66) * (1 - a.power)
      p.position.y = 1.61 + 0.21 * a.wind
    }
  )
  const barrel = q.piece(
    [0, 0.83, 0.69],
    (b) => {
      b.lathe(
        zero,
        [
          [0.48, -0.17],
          [0.67, 0.26],
          [0.63, 0.52],
          [0.37, 0.71],
          [0.384, 1.17],
          [0.71, 1.37],
          [0.731, 1.63],
          [0.47, 1.67],
          [0.29, 1.29],
          [0, 1.27],
        ],
        [iron, fired, ochre, clink, oxide, clink, ochre, black, ember],
        [alloy, alloy, alloy, alloy, alloy, alloy, alloy, alloy, FIRE],
        14,
        'z'
      )
      for (let s of sides)
        b.at(
          [s * 0.54, 0, 1.51],
          s * 0.07,
          () => tooth(b, zero, [0.86, 0.391, 1.3], oxide),
          1,
          0,
          (-s * PI) / 2
        )
      b.ring([0, 0, 1], 0.411, 0.11, 0.47, c, FIRE, 10, 'z')
      for (let k = 0; k < 6; k++)
        b.at(
          zero,
          0,
          () => {
            b.beam([0, 0.46, 0.31], [0, 0.641, 1.41], 0.213, 0.193, bronze, alloy)
            b.block([0, 0.69, 1.416], [0.141, 0.196, 0.231], iron, alloy)
          },
          1,
          0,
          (k * PI) / 3
        )
    },
    (p, a) => {
      p.rotation.x = -0.16 - a.wind * (a.pattern === 'vents' ? 0.99 : 0.27) + a.fire * 0.11
      p.position.z = 0.69 + 0.16 * a.wind - 0.31 * a.fire
    },
    g
  )
  q.outlet(barrel, [0, 0, 1.58])
}

export function winch(q, c) {
  q.tall = 3.47
  q.pivot = 1.69
  q.settle = 0.47
  q.piece(
    [0, 0.92, 0],
    (b) => {
      spool(b, 0.93, 2.23, c, 11)
      for (let s of sides)
        for (let i = 0; i < 13; i++)
          b.at(
            zero,
            0,
            () => {
              b.block([s * 0.91, 0.899, 0], [0.46, 0.127, 0.217], i % 3 ? clink : bronze, alloy, 0.043)
            },
            1,
            (TAU * i) / 13
          )
    },
    (p, a) => (p.rotation.x = a.travel / 0.93)
  )
  q.piece(zero, (b) => {
    for (let s of sides) {
      tooth(b, [s * 1.231, 1.73, 0.79], [s * 0.639, 1.51, 1.36], ochre)
      b.at([s * 1.239, 0, 0], (s * PI) / 2, () => {
        b.plate(
          [
            [-0.47, 0.89],
            [-0.13, 0.57],
            [0.37, 0.91],
            [0.76, 2.46],
            [0.42, 2.79],
            [-0.19, 2.53],
          ],
          0,
          0.294,
          oxide,
          alloy,
          0.091
        )
        b.plate(
          [
            [-0.112, 1.31],
            [0.29, 1.39],
            [0.571, 2.211],
            [0.11, 2.179],
          ],
          0.141,
          0.049,
          clink,
          alloy,
          0.076
        )
        pin(b, [0, 0.94, 0.13], 0.33, bronze)
        pin(b, [0, 0.94, 0.24], 0.175, iron)
        pin(b, [0, 0.94, 0.29], 0.1, c)
      })
      piston(b, [s * 1.29, 1.36, -0.56], [s * 0.79, 2.71, 1.31], 0.18, liner)
      b.beam([s * 1.18, 2.27, -0.41], [s * 0.87, 2.91, 1.79], 0.389, 0.46, clink, alloy, 0.66)
      b.beam([s * 1.18, 2.53, -0.31], [s * 0.87, 3.07, 1.79], 0.201, 0.111, ochre, alloy, 0.63)
      b.at([s * 0.843, 2.89, 1.71], 0.5 * PI, () => axle(b, 0.424, c, iron))
    }
    b.disk([0, 2.91, 1.71], 0.114, 2.07, bronze, alloy, 10, 'x')
    b.at([0, 2.11, -0.94], PI, () => cast(b, zero, [1.94, 0.83, 1.07], fired, c))
  })
  q.piece(
    [0, 2.24, -0.34],
    (b) => spool(b, 0.733, 1.86, c, 10),
    (p, a) => (p.rotation.x = 0.39 * a.travel - a.wind * 2.05 + a.fire * 1.096)
  )
  const flail = q.piece(
    [0, 2.91, 1.71],
    (b) => {
      b.ring(zero, 0.281, 0.105, 0.357, ochre, alloy, 10, 'x')
      anchorChain(b, [0, -0.12, 0], [0, -1.51, 0], 0.229, 0, liner)
      b.at([0, -1.86, 0], 0, () => weight(b, 0.69, 1.21, oxide, c))
      for (let i = 0; i < 5; i++) {
        b.at(zero, (TAU * i) / 5, () => {
          b.beam([0, -2.06, 0.61], [0, -1.64, 0.879], 0.31, 0.26, ochre, alloy, 0.49)
          b.beam([0, -2.11, 0.69], [0, -1.42, 0.927], 0.078, 0.123, steel, alloy, 0.13)
        })
      }
    },
    (p, a) => {
      const forward = a.pattern === 'scorch' ? -1.53 : a.pattern === 'pulse' ? -2.09 : 0.91
      p.rotation.x =
        0.16 * cos(a.t * 3.7) + a.wind * forward - a.fire * (a.pattern === 'pulse' ? 0.29 : 1.43)
      p.rotation.z = 0.081 * cos(a.t * 2.1)
    }
  )
  q.outlet(flail, [0, -1.91, 0.39])
}
// An opposed pair of corrugated forging dies. The bottom shoe stays
// behind the player while the top die travels on exposed sliders.
function shoe(b, c, upper = false) {
  b.at(
    zero,
    0,
    () => {
      b.block(zero, [4.69, 0.847, 3.59], clink, alloy, 0.213, 0.89)
      b.block([0, 0.41, 0], [4.19, 0.38, 3.31], liner, alloy, 0.131, 0.94)
      for (let k = -3; k <= 3; k++)
        b.block([k * 0.553, 0.64, 0], [0.37, 0.27, 3.12], k % 2 ? steel : casing, alloy, 0.067, 0.69)
      for (let s of sides) {
        cast(b, [s * 1.47, -0.01, 1.74], [1.37, 0.78, 1.12], fired)
        for (let j of [-1, 0, 1])
          b.block([s * 2.28, 0.029, j], [0.34, 0.81, 0.71], bronze, alloy, 0.093, 0.73)
      }
      b.at([0, 0, 1.78], 0, () => cast(b, zero, [1.59, 0.68, 1.09], clink, c))
    },
    1,
    0,
    upper ? PI : 0
  )
}
function stamp(q, c) {
  q.tall = 8.72
  q.pivot = 3.68
  q.settle = 0.28
  q.piece(zero, (b) => {
    for (let s of sides) {
      track(q, b, [s * 2.36, 0.994, 0], 0.991, 6.11, 2.01, clink, true)
      const x = s * 2.61
      b.at([x, 1.79, -2.05], 0, () => stack(b, 0.734, s === 1 ? 6.63 : 5.28, c))
      b.at([x, 0, -0.46], (s * PI) / 2, () => {
        b.plate(
          [
            [-1.78, 1.81],
            [1.6, 1.81],
            [1.63, 5.17],
            [0.81, 6.73],
            [-0.61, 6.1],
          ],
          0,
          1.22,
          oxide,
          alloy,
          0.12
        )
        b.plate(
          [
            [-1.34, 2.31],
            [0.88, 2.61],
            [1.446, 4.87],
            [0.77, 6.21],
            [-0.31, 5.91],
          ],
          0.61,
          0.26,
          clink,
          alloy,
          0.077
        )
        lens(b, [0.3, 4.82, 0.75], 0.827, bronze, c)
        b.beam([-1.23, 2.44, 0.76], [-0.34, 4.32, 0.76], 0.26, 0.127, bronze, alloy, 0.64)
      })
      b.pipe(
        spline(
          [
            [x, 4.41, 0.29],
            [x, 4.77, -1.99],
            [x, 6.34, -1.17],
            [x, 6.81, -0.081],
            [s * 1.7, 6.07, 1.09],
          ],
          4
        ),
        0.148,
        fired,
        alloy,
        9
      )
      b.disk([s * 2.569, 3.48, 1.03], 0.306, 5.21, steel, BLADE, 10)
      b.disk([s * 2.569, 3.81, 1.93], 0.217, 5.04, bronze, alloy, 10)
      for (let j of [-1, 1]) b.disk([s * 2.569, 3.78 + j * 1.74, 1.31], 0.56, 0.73, clink, alloy, 9)
      piston(b, [s * 1.91, 1.45, -2.11], [s * 1.053, 5.73, -0.33], 0.36, ochre, true)
    }
    b.block([0, 3.09, -1.24], [4.73, 4.06, 2.33], clink, alloy, 0.41, 0.77)
    b.at([0, 3.82, -2.47], PI, () => cast(b, zero, [3.28, 2.41, 1.63], oxide, c))
    b.block([0, 6.09, 0.427], [6.49, 1.28, 3.09], liner, alloy, 0.179, 0.86)
    b.at([0, 3.21, 0.027], 0, () => louver(b, zero, 3.17, 3.19, iron, ember, 11))
    b.at([0, 0.55, 1.53], 0, () => shoe(b, c))
    b.disk([0, 6.11, 1.27], 1.47, 1.976, iron, alloy, 12)
    for (let i of [5.61, 6.69]) b.ring([0, i, 1.27], 1.56, 0.54, 0.224, ochre, alloy, 12)
    for (let s of sides) cast(b, [s * 2.33, 6.11, 1.96], [1.49, 1.31, 1.7], clink, c)
  })
  const ram = q.piece(
    [0, 4.06, 1.53],
    (b) => {
      shoe(b, c, true)
      for (let s of sides) {
        b.block([s * 2.37, 0, 0.012], [1.36, 0.791, 2.32], bronze, alloy, 0.116, 0.79)
        for (let v of [1.03, 1.93]) b.disk([s * 2.569, 0, v - 1.53], 0.391, 0.871, iron, alloy, 8)
      }
      b.lathe(
        [0, 0, -0.26],
        [
          [1.73, 0.19],
          [1.46, 0.89],
          [1.34, 1.09],
          [1.39, 1.21],
          [1.011, 1.296],
          [0.917, 1.46],
          [0.921, 4.37],
          [1.21, 4.48],
          [1.21, 4.79],
          [0.971, 4.879],
          [0, 4.88],
        ],
        [oxide, iron, c, bronze, black, steel, iron, bronze, ochre, liner],
        [alloy, alloy, GLOW, alloy, alloy, BLADE, alloy, alloy, alloy, alloy],
        16
      )
      radial(b, 8, () => b.block([0, 1.931, 0.71], [0.19, 3.98, 0.28], clink, alloy), PI * 0.125)
    },
    (p, a) => {
      const slam = a.pattern === 'drill' || a.pattern === 'slam'
      p.position.y =
        4.064 +
        0.076 * sin(a.t * 2.7) +
        a.wind * (slam ? 1.14 : 0.37) -
        a.fire * (slam ? 2.17 : 1.01) -
        0.76 * a.stun
    }
  )
  q.outlet(ram, [0, -0.19, 1.96])
}

function mill(q, c) {
  q.tall = 12.41
  q.pivot = 4.73
  q.settle = 0.39
  q.piece(zero, (b) => {
    for (let s of sides) {
      track(q, b, [s * 3.07, 1.32, -0.82], 1.31, 8.81, 3.91, iron, true)
      b.at([s * 2.76, 2.31, -2.81], 0, () => stack(b, 1.27, 6.47 + s * 0.79, c))
      b.at([s * 4.32, 4.37, -0.992], (s * PI) / 2, () => {
        b.plate(
          [
            [-3.1, -1.71],
            [2.94, -1.6],
            [2.46, 1.51],
            [0.58, 3.39],
            [-1.73, 2.36],
            [-3.19, 1.11],
          ],
          0,
          1.39,
          oxide,
          alloy,
          0.14
        )
        b.plate(
          [
            [-2.64, -1.17],
            [2.44, -1.23],
            [2.12, 1.21],
            [0.41, 2.79],
            [-1.2, 2.11],
            [-2.67, 0.84],
          ],
          0.691,
          0.296,
          liner,
          alloy,
          0.11
        )
        lens(b, [0.431, 0.61, 0.777], 1.363, bronze, c, true)
        cast(b, [-1.789, -0.44, 0.796], [1.49, 1.239, 1.31], clink, c)
      })
      for (let j of [0, 1])
        b.pipe(
          spline(
            [
              [s * 2.87, 4.04, -2.41],
              [s * (4 + 0.66 * j), 6.71, -1.86],
              [s * (3.14 + 0.59 * j), 8.14, 0.14],
              [s * 1.37, 9.641, -0.121],
            ],
            5
          ),
          0.239,
          j ? clink : bronze,
          alloy,
          8
        )
      piston(b, [s * 4.11, 2.67, 1.93], [s * 2.88, 7.36, 0.34], 0.527, fired, true)
      b.at([s * 3.11, 6.68, 0.18], 0, () => cast(b, zero, [2.31, 1.77, 1.82], fired))
    }
    b.at([0, 2.98, -0.731], 0, () => stack(b, 2.47, 9.63, c))
    b.block([0, 3.74, -1.53], [7.97, 4.76, 5.51], clink, alloy, 0.47, 0.784)
    b.at([0, 5.17, -4.139], PI, () => louver(b, zero, 5.73, 2.63, iron, c, 13))
    b.at([0, 7.16, 0.869], 0, () => cast(b, zero, [5.81, 1.581, 2.47], oxide, c))
    b.at([0, 4.93, 1.36], PI / 2, () => axle(b, 2.43, c, bronze, 16))
  })
  const head = q.piece(
    [0, 4.93, 1.38],
    (b) => {
      b.disk([0, 0, 0.37], 1.68, 3.46, steel, BLADE, 16, 'z')
      b.ring([0, 0, 1.21], 1.97, 0.48, 0.37, liner, alloy, 16, 'z')
      b.ring([0, 0, 1.56], 1.861, 0.53, 0.193, c, GLOW, 14, 'z')
      b.at([0, 0, 1.61], 0, () => screw(b, 1.97, 4.26, c, 3, 32))
    },
    (p, a) => {
      p.rotation.order = 'YXZ'
      p.rotation.z = a.t * 3.72 + 2.33 * a.power + TAU * a.action
      p.rotation.x = 0.061 + 0.217 * a.phase + 0.47 * a.fire - 0.33 * a.wind
      p.position.z = 1.38 + 1.23 * a.fire - 0.56 * a.wind
      p.position.y = 4.93 - 1.08 * a.phase + 0.61 * a.wind
    }
  )
  q.outlet(head, [0, 0, 5.37], ['drill', 'rush', 'furnace', 'collapse'])
  for (let s of sides) {
    const linkage = q.piece(
      [s * 1.67, 4.92, 0.17],
      (b) => {
        b.beam(zero, [s * 2.21, -0.91, 3.39], 1.691, 1.47, iron, alloy, 0.754)
        piston(b, [s * 0.47, 1.02, -0.41], [s * 2.36, -0.71, 3.16], 0.51, ochre, true)
        piston(b, [s * 0.38, -1.071, 0.22], [s * 2.04, -1.23, 3.24], 0.391, clink)
        b.at([s * 2.19, -0.83, 3.33], PI / 2, () => axle(b, 1.28, c, liner, 16))
        b.at([s * 2.01, -0.81, 3.32], 0, () => cast(b, zero, [1.81, 2.01, 2.03], fired))
      },
      (p, a) => {
        p.rotation.order = 'YXZ'
        p.rotation.y = s * (0.09 + 0.91 * a.phase - 0.193 * a.fire + 0.19 * a.wind)
        p.rotation.x = -0.144 - 0.47 * a.wind + 0.331 * a.fire
      }
    )
    const wheel = q.piece(
      [s * 2.24, -0.83, 3.93],
      (b) => {
        cutter(b, 3.29, 0.97, liner, c, 'z', 17)
        b.ring([0, 0, 0.51], 2.47, 0.311, 0.17, oxide, alloy, 22, 'z')
        b.at(
          zero,
          0,
          () =>
            radial(b, 9, () => {
              b.beam([0, 0.39, 1.71], [0, 0.69, 2.91], 0.411, 0.46, fired, alloy, 0.51)
              b.beam([0, 0.69, 2.77], [0.27, 0.73, 3.19], 0.31, 0.34, steel, BLADE, 0.16)
            }),
          1,
          PI / 2
        )
      },
      (p, a) => {
        p.rotation.order = 'YXZ'
        p.rotation.z = s * (a.t * 2.09 + a.power * 3.01 + a.action * TAU)
        p.rotation.y = s * (0.19 - 0.481 * a.phase)
        p.rotation.x = 0.61 * a.phase
      },
      linkage
    )
    q.outlet(wheel, [0, 0, 1.29], ['hammer', 'scorch', 'chains', 'vents'])
  }
}
export function press(q, c, field) {
  if (field) mill(q, c)
  else stamp(q, c)
}

// Replaceable cutting discs. One row of deep flutes carries the next
// through the broken strata. The two cutting edges turn in opposition.
function rockBit(b, r, w, c, n, large = true) {
  const contour = [
    [0, -0.52],
    [0.461, -0.49],
    [0.537, -0.41],
    [0.753, -0.37],
    [0.831, -0.26],
    [0.84, 0.04],
    [0.921, 0.19],
    [0.91, 0.391],
    [0.861, 0.49],
    [0, 0.49],
  ]
  b.lathe(
    zero,
    contour.map(([u, v]) => [u * r, v * w]),
    [iron, liner, c, oxide, iron, clink, bronze, ochre, clink],
    [alloy, alloy, FIRE, alloy, alloy, alloy, alloy, alloy, alloy],
    n * 2
  )
  b.ring([0, 0.316 * w, 0], r * 0.935, 0.13 * r, 0.061 * w, c, FIRE, n * 2)
  radial(b, n, (i) => {
    const profile = [
      [-0.293, -0.42],
      [-0.261, -0.69],
      [0.44, -0.54],
      [0.86, 0.364],
      [-0.11, 0.28],
    ]
    const width = (TAU * r) / n
    b.at(
      [0, 0, 0.817 * r],
      0,
      () => {
        b.plate(profile, 0.02, 0.338, i % 4 === 1 ? liner : clink, alloy, 0.089)
        b.plate(
          [
            [-0.26, -0.64],
            [0.387, -0.49],
            [0.431, -0.374],
            [-0.128, -0.43],
          ],
          0.057,
          0.318,
          i % 5 ? steel : ochre,
          alloy,
          0.071
        )
        b.plate(
          [
            [-0.136, -0.43],
            [0.174, -0.427],
            [0.54, 0.19],
            [0.161, 0.24],
          ],
          0.189,
          0.081,
          i % 3 ? liner : rust,
          alloy,
          0.051
        )
        if (large) {
          pin(b, [0.324, 0.037, 0.231], 0.071, iron)
          b.beam([0.51, -0.31, 0.23], [0.691, 0.106, 0.23], 0.046, 0.031, c, FIRE)
        }
      },
      [width, w, r * 0.91]
    )
  })
}
function girder(b, x, s, c) {
  b.block([x, 1.82, 0], [5.11, 2.37, 7.39], clink, alloy, 0.31, 0.784)
  b.block([x, 3.27, 0], [3.59, 1.66, 5.39], oxide, alloy, 0.33, 0.911)
  cast(b, [x, 1.61, 3.682], [3.81, 1.416, 2.31], liner, c)
  for (let d of sides)
    b.at([x + 2.22 * d, 2.08, 0], (d * PI) / 2, () => cast(b, zero, [4.71, 1.58, 1.86], clink))
  b.at([x, 4.03, 0], 0, () => axle(b, 1.94, c, liner, 16))
  for (let v of sides)
    b.at([0, 0, 0], v < 0 ? PI : 0, () => {
      const j = s * v,
        outline = [
          [5.48, 4.13],
          [6.48, 2.77],
          [9.16, 3.37],
          [6.49, 14.75],
          [3.69, 14.6],
        ]
      b.plate(
        outline.map(([u, y]) => [u * j, y]),
        1.61,
        1.19,
        bronze,
        alloy,
        0.061
      )
      b.plate(
        [
          [6.08, 4.41],
          [8.65, 3.71],
          [6.136, 14.03],
          [4.26, 13.87],
        ].map(([u, y]) => [u * j, y]),
        2.14,
        0.57,
        clink,
        alloy,
        0.051
      )
      b.beam([7.47 * j, 5.83, 2.44], [5.36 * j, 13.48, 2.44], 0.444, 0.37, liner, alloy, 0.79)
      b.at([7.46 * j, 4.18, 2.36], 0, () => {
        lens(b, zero, 1.452, bronze, c)
        b.disk([0, 0, 0.371], 0.667, 0.47, clink, alloy, 8, 'z')
        b.ring([0, 0, 0.61], 0.549, 0.179, 0.083, steel, alloy, 10, 'z')
      })
      for (let k = 0; k < 3; k++) {
        const d = k * 0.33
        b.at(
          [(7.214 - 2.39 * d) * j, 6.17 + 8.81 * d, 2.49],
          0,
          () => cast(b, zero, [2.99, 0.64, 1.71], k % 2 ? oxide : fired),
          1,
          0,
          0.235 * j
        )
      }
    })
  b.beam([x, 3.96, 0], [s * 4.59, 14.31, 0], 2.16, 2.83, clink, alloy)
  piston(b, [x + s * 1.31, 2.64, 0], [7.34 * s, 14.31, 0], 0.791, fired, true)
  for (let y of [0, 0.391])
    b.pipe(
      spline(
        [
          [x, 4.77, -1.03],
          [x * 1.46 + y, 6.3, -1.087 - y],
          [x * 1.29 + y, 10.61 + y, -1.31],
          [s * 5.71, 13.34, -1.99],
        ],
        5
      ),
      0.206,
      y ? liner : bronze,
      alloy,
      8
    )
}

export function digger(q, c) {
  fume(
    q,
    q.body,
    sides.map((s) => ({ p: [s * 6.36, 22.47, -0.31], count: 9, dye: 0x301d1d, scale: 1.13 })),
    0.66,
    [0.61, -0.59]
  )
  q.tall = 24.03
  q.frameHeight = 25.2
  q.pivot = 8.47
  q.settle = 0.21
  q.piece(zero, (b) => {
    for (let s of sides) {
      const x = 7.46 * s
      track(q, b, [x, 0.74, 0], 0.75, 8.19, 4.48, iron)
      girder(b, x, s, c)
      // Twin removable carbide cutters lock to the press frame.
      for (let j = 0; j < 2; j++) {
        const p = [s * (7.11 + j * 1.47), 13.99 - j * 1.26, 2.53]
        b.at(
          p,
          0,
          () => tooth(b, zero, [s * 2.73, 5.61 - j * 0.87, 4.11], j === 0 ? fired : ochre),
          1,
          0,
          -s * 0.39
        )
      }
      b.at([s * 6.36, 17.61, -0.31], 0, () => stack(b, 1.618, 4.89, c))
      b.at([s * 7.84, 17.61, -1.13], 0, () => stack(b, 0.76, 6.54, c))
    }
    b.block([0, 15.57, -0.12], [16.69, 4.37, 7.19], clink, alloy, 0.57, 0.89)
    b.block([0, 13.63, -0.12], [17.36, 1.13, 7.38], oxide, alloy, 0.21)
    b.block([0, 17.74, -0.12], [17.19, 1.06, 7.41], liner, alloy, 0.21)
    for (let s of sides)
      b.at(zero, s === 1 ? 0 : PI, () => {
        const p = [
          [-4.1, 18.37],
          [-3.51, 13.182],
          [-2.34, 12.24],
          [2.34, 12.24],
          [3.51, 13.182],
          [4.51, 18.37],
          [3.51, 19.91],
          [-3.11, 19.91],
        ]
        b.plate(p, 3.41, 1.114, liner, alloy, 0.097)
        b.at([0, 16.21, 4.01], 0, () => {
          lens(b, zero, 2.61, bronze, c, true)
          b.ring([0, 0, 0.17], 2.84, 0.29, 0.86, iron, alloy, 20, 'z')
          b.ring([0, 0, 0.631], 2.741, 0.097, 0.116, ochre, alloy, 26, 'z')
        })
        for (let j of sides) {
          cast(b, [j * 6.16, 15.51, 3.46], [4.73, 4.69, 4.39], clink, c)
          b.block([j * 8.24, 16.08, 0.03], [1.519, 3.31, 6.04], oxide, alloy, 0.269, 0.77)
          for (let r of [-1, 1]) {
            const x = j * (6.19 + r * 1.34)
            b.block([x, 15.49, 4.08], [0.517, 5.28, 0.91], bronze, alloy, 0.11)
            for (let d of [13.5, 17.75]) pin(b, [x, d, 4.53], 0.206, iron)
          }
        }
      })
    b.disk([0, 17.74, 0], 3.46, 2.68, clink, alloy, 18)
    b.ring([0, 18.95, 0], 3.71, 0.91, 0.44, ochre, alloy, 18)
    b.disk([0, 19.27, 0], 3.21, 0.39, iron, alloy, 18)
  })
  const stem = q.piece(
    [0, 5.59, 0],
    (b) => {
      b.disk([0, 6.39, 0], 2.41, 15.61, steel, alloy, 20)
      for (let y of [0.213, 3.43, 7.29, 10.48, 14.36])
        band(b, [0, y, 0], y > 5 ? 2.79 : 3.36, 1.29, bronze, c, 'y', 22)
      b.disk([0, -1.41, 0], 1.31, 7.92, clink, alloy, 8)
      b.disk([0, -5.27, 0], 1.08, 0.49, c, FIRE, 8)
      radial(b, 12, (k) => {
        b.beam([0, 0.19, 2.41], [0, 14.37, 2.29], 0.911, 0.51, k % 4 ? liner : oxide, alloy)
        if (k % 2 === 1) piston(b, [0, 0.64, 2.66], [0, 9.17, 2.49], 0.34, gilt)
        else b.block([0, 3.41, 2.697], [0.29, 6.21, 0.078], c, GLOW)
        cast(b, [0, 0.181, 3.41], [1.27, 1.107, 1.19], k % 3 ? oxide : clink, k % 3 ? null : c)
      })
    },
    (p, a) => {
      const hit = ['hammer', 'slam', 'drill', 'crush', 'collapse'].includes(a.pattern)
      p.position.y =
        6.91 +
        a.wind * (hit ? 4.42 : 2.03) -
        1.91 * a.fire -
        1.23 * a.stun +
        sin(a.t * 1.01) * 0.18 +
        a.phase * 0.86
      p.rotation.x = -a.phase * (0.171 + 0.31 * a.wind - 0.051 * a.fire)
      p.position.z = -sin(p.rotation.x) * (14.9 - p.position.y)
    }
  )
  q.outlet(
    stem,
    [0, -5.16, 0],
    ['drill', 'slam', 'crush', 'vents', 'furnace', 'collapse', 'tractor', 'compactor']
  )
  for (let s of sides) {
    q.piece(
      [0, -1.48, 0],
      (b) => {
        rockBit(b, s > 0 ? 4.18 : 4.41, 2.29, c, s > 0 ? 14 : 16)
      },
      (p, a) => {
        p.position.y = s > 0 ? -1.43 - 0.619 * a.phase : -3.64 - 0.39 * a.phase
        p.position.x = s * a.phase * 0.416
        p.rotation.y = s * (a.t * (s > 0 ? 1.78 : 1.34) + a.power * 3.69 + a.action * TAU)
        p.rotation.z = s * a.phase * 0.124
      },
      stem
    )
    const gate = q.piece(
      [s * 0.11, 16.19, 4.49],
      (b) => {
        const edge = [
          [0.061, -3.27],
          [3.51, -2.63],
          [4.029, 1.939],
          [3.24, 3.69],
          [0.173, 3.01],
        ]
        b.plate(
          edge.map(([x, y]) => [x * s, y]),
          0.193,
          1.291,
          iron,
          alloy,
          0.107
        )
        b.plate(
          edge.map(([x, y]) => [(0.18 + x * 0.84) * s, y * 0.81]),
          0.789,
          0.377,
          oxide,
          alloy,
          0.124
        )
        for (let i = 0; i < 3; i++) {
          b.beam(
            [0.39 * s, -1.34 + i * 1.38, 1.01],
            [3.17 * s, -1.71 + i * 1.38, 1.01],
            0.411,
            0.274,
            liner,
            alloy,
            0.76
          )
          b.beam(
            [0.39 * s, -1.34 + i * 1.38, 1.18],
            [3.17 * s, -1.71 + i * 1.38, 1.18],
            0.141,
            0.061,
            i === 1 ? c : bronze,
            i === 1 ? GLOW : alloy
          )
        }
        for (let j of [0, 1])
          for (let r of sides) pin(b, [s * (0.54 + 2.34 * j), r * 1.96, 1.07], 0.139, ochre)
      },
      (p, a) => {
        p.position.x = s * (0.11 + 4.39 * a.phase + 0.671 * a.wind + 0.47 * a.breakOpen)
        p.rotation.z = s * (0.19 * a.phase + 0.041 * a.wind)
      }
    )
    q.outlet(gate, [s * 2.19, 0, 1.26], ['hammer'])
    q.piece(
      [s * 7.91, 15.17, 1.77],
      (b) => {
        anchorChain(b, zero, [0, -8.19, 0], 0.76, 0, bronze, true)
        b.at([0, -9.343, 0], 0, () => weight(b, 1.23, 3.018, iron, c))
      },
      (p, a) => {
        const whip = a.pattern === 'hammer'
        p.position.x = s * (9.63 + 0.51 * a.phase)
        p.rotation.order = 'ZXY'
        p.rotation.x =
          -0.33 +
          0.19 * sin(a.t * 1.73 + s) -
          a.phase * 0.59 -
          a.wind * (whip ? 1.541 : 0.36) +
          0.24 * a.fire
        p.rotation.z = s * (0.32 + 0.147 * sin(a.t * 1.616) - a.phase * 0.51)
      }
    )
  }
}
function treadFrame(q, b, c) {
  b.block([0, 2.87, 0], [8.64, 3.28, 8.63], clink, alloy, 0.479, 0.841)
  b.block([0, 4.53, 0], [8.93, 0.851, 8.06], oxide, alloy, 0.247)
  for (let s of sides) {
    track(q, b, [3.77 * s, 1.36, 0], 1.36, 11.19, 3.32, iron, true)
    b.at([s * 3.39, 2.713, -3.27], 0, () => stack(b, 1.07, 3.53 + s * 0.611, c))
    b.at([s * 4.711, 3.77, -0.079], (s * PI) / 2, () => cast(b, zero, [5.47, 1.691, 1.28], liner, c))
    b.at([s * 4.47, 3.611, 2.53], 0, () => cast(b, zero, [1.88, 1.419, 3.391], oxide))
    piston(b, [s * 4.77, 3.1, 4.53], [s * 2.94, 5.09, 0.813], 0.48, ochre, true)
  }
  b.at([0, 2.99, 4.19], 0, () => louver(b, zero, 4.37, 2.91, liner, c, 9))
  b.at([0, 3.179, -4.097], PI, () => cast(b, zero, [4.57, 2.461, 2.42], oxide, c))
  b.disk([0, 5.06, 0], 4.677, 0.551, iron, alloy, 26)
  b.ring([0, 5.39, 0], 4.691, 0.611, 0.147, heat, FIRE, 28)
  radial(b, 16, () => b.block([0, 5.09, 4.56], [0.737, 0.811, 0.517], bronze, alloy, 0.091))
}
function capstan(b, s, c) {
  b.at([s * 4.16, 0, 0], (s * PI) / 2, () => {
    b.disk(zero, 2.64, 1.31, clink, alloy, 22, 'z')
    b.ring([0, 0, 0.67], 2.71, 0.41, 0.49, oxide, alloy, 20, 'z')
    b.ring([0, 0, 0.61], 2.19, 0.11, 0.169, c, FIRE, 18, 'z')
    b.ring([0, 0, 0.57], 1.14, 0.21, 0.329, ochre, alloy, 24, 'z')
    lens(b, [0, 0, 0.71], 0.94, liner, c)
    for (let i = 0; i < 14; i++)
      b.at(
        zero,
        0,
        () => {
          b.beam([0, 1.07, 0.813], [0.279, 2.46, 0.811], 0.26, 0.32, bronze, alloy, 1.61)
          b.block([0, 2.791, 0.133], [0.616, 0.581, 0.96], liner, alloy, 0.103)
          pin(b, [0.141, 2.44, 0.99], 0.11, iron)
        },
        1,
        0,
        (TAU / 14) * i
      )
  })
}
function hanger(b, c) {
  b.disk([0, 1.68, 0], 1.41, 1.59, clink, alloy, 12)
  b.ring([0, 2.26, 0], 1.53, 0.51, 0.31, ochre, alloy, 10)
  b.lathe(
    zero,
    [
      [0, -2.07],
      [1.13, -2.07],
      [1.39, -2.06],
      [2.47, -1.91],
      [2.81, -1.46],
      [2.81, -1.01],
      [2.44, -0.74],
      [2.31, 0.53],
      [2.681, 0.86],
      [2.68, 1.11],
      [2.26, 1.68],
      [0, 1.68],
    ],
    [iron, c, liner, clink, oxide, ochre, iron, bronze, oxide, liner, clink],
    [alloy, GLOW, alloy, alloy, alloy, alloy, alloy, alloy, alloy, alloy, alloy],
    10
  )
  radial(b, 5, () => b.block([0, -1.979, 1.841], [0.549, 0.344, 0.981], iron, alloy, 0.049))
  b.ring(zero, 2.41, 0.36, 0.77, c, FIRE, 10)
  radial(b, 10, (i) => {
    b.block([0, 0.32, 2.331], [0.857, 2.41, 0.671], clink, alloy, 0.199, 0.71)
    b.beam([0, -1.27, 2.34], [0, -2.49, 3.22], 0.841, 0.794, i % 2 ? bronze : liner, alloy, 0.41)
    b.beam([0, -1.23, 2.81], [0, -2.621, 3.337], 0.47, 0.52, steel, alloy, 0.061)
    b.block([0, -1.1, 2.768], [0.723, 0.6, 0.416], bronze, alloy, 0.104)
    pin(b, [0, -1.13, 3.01], 0.189, clink)
    b.block([0, 0.279, 2.67], [0.217, 1.139, 0.189], oxide, alloy)
  })
}

// A folding lattice girder, built around the trunnion at its inner end.
function jib(b, s, c) {
  const dir = (j) => [s * 7.991 * j, 4.586 * j, 3.42 * j]
  // Reinforced counter-jib. The lower truss stays open so the cable
  // sweep is visible against distant structures.
  b.at(
    dir(0.57),
    -s * 0.4,
    () => {
      tooth(b, [0, 0.06, 0.09], [s * 3.01, 2.16, 5.11], fired)
      tooth(b, [s * 2.79, 0.01, 0.07], [s * 2.71, 1.61, 4.7], ochre)
    },
    1,
    0,
    s * 0.47
  )
  for (let k of [0, 1]) {
    const u = (k ? 1 : -1) * 0.97
    b.beam(
      plus(dir(0), [0, u, 0]),
      plus(dir(1), [0, u * 0.5, 0]),
      0.73,
      0.937,
      k ? ochre : clink,
      alloy,
      0.64
    )
    b.beam(
      plus(dir(0.05), [0, u, 0.514]),
      plus(dir(0.91), [0, u * 0.54, 0.311]),
      0.21,
      0.194,
      k ? bronze : liner,
      alloy,
      0.94
    )
  }
  for (let i = 0; i < 7; i++) {
    const a = i / 7,
      d = (i + 1) / 7,
      k = i % 2 ? 1 : -1
    b.beam(
      plus(dir(a), [0, (1 - a * 0.51) * k, 0]),
      plus(dir(d), [0, -(1 - d * 0.51) * k, 0]),
      0.36,
      0.391,
      i % 2 ? oxide : bronze,
      alloy
    )
    if (i === 2 || i === 5) {
      b.at(dir(a), s * 0.19, () => cast(b, zero, [1.31, 2.81 - a, 3.32], oxide), 1, 0, s * 0.39)
    }
  }
  const anchor = dir(1)
  b.at(anchor, 0, () => axle(b, 1.56, c, bronze, 16))
  for (let v of [-1, 1])
    b.at(plus(anchor, [0, 0, v * 0.823]), v > 0 ? 0 : PI, () => {
      b.ring(zero, 1.68, 0.173, 0.329, liner, alloy, 16, 'z')
      b.ring([0, 0, 0.01], 1.37, 0.108, 0.27, ochre, alloy, 16, 'z')
      b.disk([0, 0, 0.203], 0.71, 0.219, iron, alloy, 10, 'z')
      b.disk([0, 0, 0.39], 0.46, 0.159, c, GLOW, 8, 'z')
      for (let j = 0; j < 8; j++)
        pin(b, [sin((j * PI) / 4) * 1.16, cos((j * PI) / 4) * 1.16, 0.153], 0.123, clink)
    })
  // Two cable runs over each pulley, a straight tension member and a
  // looser return that hangs just below the upper spar.
  for (let j of [-1, 1])
    cable(
      b,
      [s * 0.039, 5.38, j * 0.493],
      [anchor[0], 5.81, anchor[2] + j * 0.491],
      j < 0 ? 0.811 : 0.166,
      0.141,
      black
    )
  b.beam([0, 0.14, 0], [0, 5.69, 0], 0.791, 0.871, liner, alloy, 0.721)
  piston(b, [s * 0.57, 1.03, 0.079], [s * 0.41, 5.18, 0.019], 0.326, bronze)
  b.at([0, 5.36, 0], 0, () => axle(b, 0.871, c, bronze, 10))
}

export function hoist(q, c) {
  q.tall = 22.69
  q.frameHeight = 22.31
  q.pivot = 8.82
  q.settle = 0.264
  q.piece(zero, (b) => treadFrame(q, b, c))
  // A return blow crosses the forward and reverse headings 14 ticks
  // apart. Spool out between hits, keeping the idle weight on the deck.
  const line = (a) => (a.pattern === 'sweep' ? smooth(36, 8, a.until) * smooth(-55, -21, a.until) : 0)
  const stretch = (a) => smooth(-3, -12, a.until)
  const yaw = (t) => 0.34 * sin(t * 0.94) + t * 0.936
  const swing = (a) => {
    const u = -a.until,
      t = a.t
    const idle = 0.34 * sin(t * 0.94) + hingeAngle(a, t * 0.936, 0.936, a.phase)
    if (!line(a)) return idle
    const desired = (dt) => mix(-1.286, -1.36, smooth(3, 12, dt)) + (PI * clamp(dt, -8, 22)) / 14
    const ref = u < 0 ? -8 : 22
    const k = Math.round((yaw(t + (ref - u) / 30) - desired(ref)) / TAU)
    // The facing used by the sweep is frozen on creation. Its marker
    // is still available through the far rim of the second active arc.
    const bearing = Math.atan2(sin(a.rear), cos(a.rear)) * smooth(19, 15, u)
    return mix(idle, desired(u) + k * TAU + bearing, line(a))
  }
  const g = q.piece(
    [0, 8.791, 0],
    (b) => {
      b.disk([0, -3.037, 0], 4.32, 0.721, liner, alloy, 24)
      b.ring([0, -2.711, 0], 4.01, 0.511, 0.241, bronze, alloy, 22)
      for (let s of sides) {
        const edge = [
          [-2.36, -3.11],
          [3.16, -3.11],
          [1.41, 2.93],
          [-1.13, 3.28],
          [-2.41, 0.719],
        ]
        b.at([s * 3.13, 0, 0], (s * PI) / 2, () => {
          b.plate(edge, 0, 0.93, oxide, alloy, 0.11)
          b.plate(
            edge.map(([x, y]) => [x * 0.81, y * 0.79]),
            0.417,
            0.31,
            liner,
            alloy,
            0.093
          )
        })
        b.beam([s * 1.99, 0.619, -1.913], [s * 1.81, 11.69, -2.811], 1.19, 1.763, clink, alloy, 0.83)
        for (let k = 0; k < 3; k++)
          cast(
            b,
            [s * 1.96, 4.23 + k * 3.11, -1.39],
            [1.27, 2.762, 1.61],
            k === 1 ? fired : liner,
            k === 0 ? c : null
          )
        piston(b, [s * 3.11, -1.366, -3.81], [s * 2.01, 10.17, -2.77], 0.419, gilt, true)
        b.at([s * 2.53, 2.56, -4.49], 0, () => stack(b, 1.081, 3.91 + s * 0.863, c))
        b.at([s * 3.36, 2.49, 0.097], 0, () => axle(b, 1.367, c, bronze))
      }
      b.block([0, 0.572, -4.31], [7.09, 4.28, 4.46], clink, alloy, 0.46, 0.88)
      b.block([0, 2.336, -4.572], [7.38, 0.87, 4.311], oxide, alloy, 0.18, 0.86)
      b.at([0, 1.19, -6.437], PI, () => cast(b, zero, [5.94, 2.07, 2.09], liner, c))
      b.block([0, 11.49, -2.41], [6.61, 1.23, 2.719], liner, alloy, 0.189, 0.81)
      for (let y of [5.11, 7.69, 10.11]) b.block([0, y, -2.19], [4.53, 0.411, 1.47], bronze, alloy, 0.091)
      b.at([0, 11.63, -2.04], 0, () => spool(b, 1.56, 6.47, c, 9))
      for (let i = 0; i < 5; i++)
        b.block(
          [(i - 2) * 1.081, 11.67, -0.99],
          [0.716, 0.611, 0.673],
          i % 2 ? liner : bronze,
          alloy,
          0.113
        )
      b.at([-1.64, 12.71, -2.28], 0, () => stack(b, 0.701, 2.461, c))
      cable(b, [-1.54, 13.06, -2.24], [3.81, 0.77, -1.79], 3.01, 0.116, black)
      b.pipe(
        spline([
          [-1.54, 13.06, -2.24],
          [-2.48, 11.87, -3.19],
          [-3.19, 10.39, -3.79],
          [-3.91, 4.07, -4.36],
          [-2.33, 2.71, -4.64],
        ]),
        0.237,
        bronze,
        alloy,
        8
      )
      b.at([0, 6.89, -0.97], 0, () => louver(b, zero, 2.73, 6.26, liner, heat, 5))
    },
    (p, a) => {
      p.rotation.y = swing(a)
      p.position.y = 8.791 - 0.576 * a.stun
    }
  )
  q.piece(
    zero,
    (b) => {
      spool(b, 2.971, 7.87, c, 14)
      for (let s of sides) capstan(b, s, c)
    },
    (p, a) => (p.rotation.x = -a.t * 0.419 - 1.27 * a.power + TAU * a.action),
    g
  )
  fume(
    q,
    g,
    sides.map((s) => ({ p: [s * 2.53, 6.47 + s * 0.863, -4.49], count: 7, dye: 0x23191c, scale: 0.931 })),
    0.74,
    [0.53, -0.88]
  )
  q.outlet(g, [0, 0, 2.13], ['chains', 'split', 'tractor', 'wake', 'furnace', 'trawl'])
  const angle = (a) => -0.504 * a.phase + 0.089 * a.wind - 0.081 * line(a)
  for (let s of sides) {
    const arm = q.piece(
      [s * 2.136, 1.71, 0.741],
      (b) => jib(b, s, c),
      (p, a) => {
        p.rotation.z = s * angle(a)
      },
      g
    )
    const load = q.piece(
      [s * 7.991, 4.586, 3.42],
      null,
      (p, a) => {
        const fast = a.pattern === 'chains' || a.pattern === 'rush'
        const flare = 0.22 + 0.171 * sin(a.t * 1.46 + s) + a.wind * (fast ? 0.21 : 0.091)
        const centrifuge = 1.294 + 0.047 * sin(a.t * 1.86 + s)
        const tilt = s === 1 ? mix(0.464, 0.968, stretch(a)) : 0.68
        p.rotation.order = 'ZXY'
        p.rotation.x = mix(
          mix(
            -0.34 + 0.25 * sin(a.t * 1.71 + s) - a.wind * (fast ? 1.12 : 0.37) + a.fire * 0.292,
            -0.23 * s + 0.063 * sin(a.t * 3.1),
            a.phase
          ),
          0,
          line(a)
        )
        p.rotation.z = s * (mix(mix(flare, centrifuge, a.phase), tilt, line(a)) - angle(a))
        p.rotation.y = a.t * 0.231 * s + 0.261 * a.wind
      },
      arm
    )
    const drop = (a) => mix(10.071, s === 1 ? mix(6.38, 9.952, stretch(a)) : 3.96, line(a))
    q.piece(
      zero,
      (b) => anchorChain(b, zero, [0, -8.66, 0], 0.884, 0, iron, true),
      (p, a) => (p.scale.y = (drop(a) - 1.41) / 8.661),
      load
    )
    const weight = q.piece(
      [0, -10.071, 0],
      (b) => hanger(b, c),
      (p, a) => (p.position.y = -drop(a)),
      load
    )
    q.outlet(weight, zero, s === 1 ? ['sweep', 'rush', 'scorch'] : ['rush', 'scorch'])
    if (s === 1) q.flail = weight
  }
}

// A walking blast chamber. Fractured bricks are held just clear of the
// molten wall. The same refractory lining survives in the cinder engine.
function kiln(b, r, h, n, seed) {
  const rng = random(seed)
  b.disk(zero, 0.908 * r, h, 0xfa4113, FIRE, n * 2)
  b.at(
    zero,
    0,
    () => {
      for (let j = 0; j < n; j++)
        stave(b, -h / 2, h / 2, ((j - 0.5) * TAU) / n, ((j + 0.5) * TAU) / n, j, r, rng, h * 0.061)
    },
    1,
    0,
    PI / 2
  )
  for (let s of sides) {
    b.ring([0, h * 0.47 * s, 0], 1.02 * r, 0.17 * r, 0.136 * h, iron, alloy, n)
    b.ring([0, h * 0.47 * s, 0], 1.041 * r, 0.09 * r, 0.064 * h, bronze, alloy, n)
  }
}
function tap(b, c) {
  b.lathe(
    zero,
    [
      [1.37, 0],
      [1.231, 0.19],
      [1.13, 0.681],
      [1.07, 0.79],
      [0.85, 0.811],
      [0.718, 0.69],
      [0.29, 0.38],
      [0, 0.39],
    ],
    [clink, oxide, bronze, liner, clink, c, 0xff9d21],
    [alloy, alloy, alloy, alloy, alloy, FIRE, GLOW],
    16,
    'z'
  )
  b.ring([0, 0, 0.796], 0.961, 0.109, 0.139, ochre, alloy, 16, 'z')
  for (let j = 0; j < 8; j++)
    b.at(
      zero,
      0,
      () => {
        b.block([0, 1.16, 0.417], [0.391, 0.34, 0.779], clink, alloy, 0.083, 0.817)
        pin(b, [0, 1.16, 0.839], 0.121, bronze)
        b.beam([0, 0.691, 0.664], [0, 0.473, 0.78], 0.12, 0.18, iron, alloy, 0.66)
      },
      1,
      0,
      (TAU * j) / 8
    )
}
function manifold(b, c) {
  b.lathe(
    zero,
    [
      [0, 0.244],
      [4.41, 0.161],
      [5.81, 0.929],
      [6.019, 1.71],
      [5.49, 2.67],
      [5.183, 4.61],
      [4.38, 5.67],
      [3.71, 7.36],
      [0, 7.36],
    ],
    [black, iron, liner, oxide, iron, clink, bronze, liner],
    alloy,
    18
  )
  b.at([0, 2.34, 0], 0, () => kiln(b, 5.71, 2.06, 16, 861))
  b.disk([0, 4.587, 0], 5.34, 1.71, ember, FIRE, 24)
  b.ring([0, 5.41, 0], 5.97, 0.849, 0.931, iron, alloy, 24)
  radial(b, 6, () => {
    b.at([0, 3.36, 5.632], 0, () => tap(b, c), 1.31, -0.239)
    b.at([0, 0.98, 4.854], 0, () => louver(b, zero, 3.31, 0.834, clink, c))
    b.block([0, 5.38, 5.17], [2.74, 0.89, 2.01], oxide, alloy, 0.184)
    for (let s of sides) {
      b.pipe(
        spline([
          [s * 0.97, 3.26, 5.293],
          [s * 1.93, 3.631, 5.16],
          [s * 1.74, 5.434, 4.961],
          [s * 0.947, 5.91, 3.36],
        ]),
        0.213,
        bronze,
        alloy,
        7
      )
    }
  })
}
function bonnet(b, c) {
  b.at([0, 2.37, 4.74], 0, () => {
    b.block(zero, [3.11, 4.68, 1.739], clink, alloy, 0.239, 0.78)
    const outline = [
      [-1.718, -0.737],
      [-1.13, -2.42],
      [1.13, -2.42],
      [1.718, -0.737],
      [1.52, 2.31],
      [1.01, 3.31],
      [-1.01, 3.31],
      [-1.52, 2.31],
    ]
    b.plate(outline, 0.886, 1.18, iron, alloy, 0.093)
    b.plate(
      outline.map(([x, y]) => [x * 0.84, y * 0.86]),
      1.381,
      0.411,
      oxide,
      alloy,
      0.08
    )
    b.at([0, 0.69, 1.57], 0, () => louver(b, zero, 2.31, 3.186, clink, 0xff7b13, 5))
    cast(b, [0, -1.51, 1.54], [2.53, 0.796, 1.44], liner, c)
    for (let s of sides) {
      piston(b, [s * 1.09, -2.47, 0.11], [s * 1.46, 1.81, 0.49], 0.244, liner)
      b.block([s * 1.21, -0.183, 1.74], [0.209, 4.43, 0.296], bronze, alloy, 0.081)
      for (let k of [-1, 1]) pin(b, [s * 1.21, -0.183 + 1.87 * k, 1.918], 0.139, iron)
    }
    for (let s of sides)
      b.at([s * 1.16, 1.37, 1.44], 0, () => tooth(b, zero, [s * 1.11, 3.79, 2.07], fired), 1, 0, -s * 0.17)
    b.at([0, 2.87, 0.317], 0, () => stack(b, 1.14, 4.37, c))
    b.disk([0, 7.049, 0.317], 0.691, 0.19, ember, 29, 14)
    b.ring([0, 7.173, 0.317], 0.793, 0.153, 0.069, 0x301d1c, alloy, 14)
    b.disk([0, -2.01, 0.443], 0.743, 3.23, liner, alloy, 10, 'x')
  })
}

export function blast(q, c) {
  q.tall = 21.02
  q.pivot = 8.13
  q.settle = 0.33
  const vessel = q.piece(
    zero,
    (b) => {
      manifold(b, c)
      b.at([0, 8.31, 0], 0, () => kiln(b, 4.59, 4.847, 18, 76196))
      b.at([0, 12.71, 0], 0, () => kiln(b, 3.91, 3.913, 16, 61791))
      b.ring([0, 10.739, 0], 4.879, 0.89, 0.984, bronze, alloy, 18)
      b.ring([0, 10.511, 0], 4.971, 0.61, 0.439, iron, alloy, 18)
      radial(b, 12, () => {
        b.beam([0, 5.47, 4.81], [0, 10.41, 4.48], 0.431, 0.851, liner, alloy, 0.731)
        b.beam([0, 10.47, 4.56], [0, 11.63, 4.019], 0.741, 0.603, clink, alloy, 0.78)
        b.beam([0, 11.72, 3.949], [0, 16.29, 3.717], 0.356, 0.393, bronze, alloy)
      })
    },
    (p, a) => {
      p.rotation.y = 0.12 * sin(a.t * 0.64)
      p.position.y = 0.331 * (1 + a.wind * 0.91 - a.fire)
    }
  )
  for (let i = 0; i < 6; i++) {
    const angle = (i * TAU) / 6 + PI / 6
    q.piece(
      around(angle, 5.49, 3.79),
      (b) => {
        const outline = [
          [-1.22, -2.895],
          [-0.71, 1.071],
          [1.63, 2.327],
          [3.17, -0.641],
          [3.891, -2.713],
          [3.971, -3.641],
          [0.37, -3.698],
        ]
        b.at(zero, PI / 2, () => {
          b.plate(
            outline.map(([x, y]) => [-x, y]),
            0,
            1.72,
            clink,
            alloy,
            0.08
          )
          for (let s of sides)
            b.plate(
              outline.map(([x, y]) => [-x * 0.81 - 0.31, y * 0.93]),
              s * 0.827,
              0.39,
              liner,
              alloy,
              0.096
            )
        })
        b.block([0, -3.19, 2.139], [2.79, 1.11, 4.791], clink, alloy, 0.227, 0.87)
        b.block([0, -2.73, 2.026], [2.36, 0.417, 4.98], bronze, alloy, 0.113, 0.966)
        b.beam([0, -2.77, 3.83], [0, 1.749, 1.91], 1.09, 0.711, oxide, alloy, 0.81)
        piston(b, [0, -2.67, 3.93], [0, 1.458, 2.093], 0.416, ochre)
        b.at([0, 0.51, 2.22], PI / 2, () => axle(b, 1.111, c, liner, 14))
        cast(b, [0, -2.967, 4.391], [2.29, 1.17, 1.589], clink, c)
      },
      (p, a) => {
        const turn = a.t * 5.63 + i * PI
        const fire = a.pattern === 'surge' || a.pattern === 'furnace'
        p.rotation.order = 'YXZ'
        p.rotation.y = angle
        p.rotation.x = -Math.max(0, sin(turn)) * 0.199 * a.move - 0.29 * a.wind * (fire ? 1 : 0.31)
        p.position.set(
          ...around(
            angle,
            5.49 + 0.393 * cos(turn) * a.move,
            3.791 + 0.227 * a.move * Math.max(0, sin(turn))
          )
        )
      }
    )
    q.outlet(vessel, around((i * TAU) / 6, 6.63, 3.56), ['scorch', 'crossfire', 'grid', 'vents'])
  }
  for (let i = 0; i < 8; i++) {
    const angle = (i * PI) / 4
    const jacket = q.piece(
      [0, 6.14, 0],
      (b) => bonnet(b, c),
      (p, a) => {
        const gate = 0.073 * sin(a.t * 2.13 + (i * PI) / 4)
        p.rotation.order = 'YXZ'
        p.rotation.y = angle + a.t * 0.139 + hingeAngle(a, a.t * 0.427, 0.427, a.phase)
        p.rotation.x =
          0.038 +
          0.869 * a.phase +
          a.wind * (a.pattern === 'barrage' ? 0.144 : 0.239) -
          0.113 * a.fire +
          gate * a.phase
        p.position.y = 6.149 + a.wind * 1.388 + a.phase * 5.19
      }
    )
    if (i % 2 === 0) q.outlet(jacket, [0, 9.339, 5.051], ['salvo', 'barrage', 'flashover'])
  }
  // A rotating register opens air slots in the brick jacket.
  q.piece(
    [0, 12.49, 0],
    (b) => {
      b.disk(zero, 4.09, 3.141, 0xff8126, 29, 22)
      for (let s of sides) b.ring([0, 1.47 * s, 0], 4.211, 0.431, 0.257, clink, alloy, 22)
      radial(b, 18, (k) => {
        b.beam(
          [0, -1.51, 4.119],
          [0.167, 1.59, 4.119],
          k % 3 ? 0.58 : 1.11,
          0.231,
          k % 3 ? liner : clink,
          alloy,
          0.671
        )
        b.block([0, -0.16, 4.24], [0.341, 0.367, 0.167], bronze, alloy, 0.056)
      })
    },
    (p, a) => {
      p.scale.setScalar(0.879 + 0.123 * a.phase + 0.101 * a.power)
      p.position.y = 12.49 + 0.49 * a.phase
      p.rotation.y = 0.379 * a.t + 0.21 * a.wind
    }
  )
  const stackTop = q.piece(
    [0, 13.94, 0],
    (b) => {
      b.lathe(
        zero,
        [
          [3.679, -3.51],
          [3.491, -0.331],
          [3.891, 0.316],
          [4.371, 0.447],
          [4.371, 1.149],
          [4.17, 1.31],
          [3.07, 2.679],
          [3.07, 3.621],
          [4.16, 5.312],
          [4.517, 5.481],
          [4.517, 6.21],
          [3.927, 6.471],
          [2.88, 6.471],
          [2.241, 3.428],
          [0, 3.41],
        ],
        [iron, bronze, liner, clink, bronze, oxide, ember, iron, bronze, clink, ochre, liner, c, ember],
        [alloy, alloy, alloy, alloy, alloy, alloy, FIRE, alloy, alloy, alloy, alloy, alloy, FIRE, FIRE],
        22
      )
      b.ring([0, 5.71, 0], 4.717, 0.519, 0.234, bronze, alloy, 22)
      radial(b, 11, () => {
        b.beam([0, 1.19, 3.928], [0, 3.11, 3.23], 0.879, 0.81, liner, alloy, 0.71)
        b.beam([0, 3.01, 3.33], [0, 5.56, 4.25], 0.571, 0.719, clink, alloy, 1.31)
        cast(b, [0, 5.974, 4.51], [1.077, 1.49, 1.27], oxide, c)
        b.pipe(
          [
            [0, 1.4, 3.76],
            [0, 3.149, 3.679],
            [0, 4.67, 4.36],
          ],
          0.146,
          bronze,
          alloy,
          7
        )
      })
    },
    (p, a) => {
      p.rotation.y = -0.163 * a.t - a.power * 0.39
      p.position.y = 13.24 + 0.81 * a.wind - 0.41 * a.fire + a.phase * 2.37 + 0.219 * sin(a.t)
      q.frameHeight = 20.71 + a.phase * 2.31
    }
  )
  q.outlet(stackTop, [0, 6.59, 0], ['furnace', 'surge'])
  fume(q, stackTop, [{ p: [0, 6.14, 0], count: 19, dye: 0x261718, scale: 2.61 }], 0.56, [0.67, -0.41])
}
