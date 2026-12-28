import { fold } from './fittings.js'
// Compression column at the head of the municipal water network. Paired
// chains run through the balance wheels and down to ashlar counterweights.
// Worn shutters slide free when the pressure column telescopes.
import { zero, around, sin, cos, PI, TAU, random, mix, tint, GLOW, FIRE } from '../form.js'
import { bronze, gold, iron } from './metals.js'
import { radial, axle, pin, arcPlate, anchorChain, hingeAngle } from './rig.js'
import { alloy } from '../constructs/workshop.js'
import { broken, molding, gauge } from './masonry.js'
const sides = [-1, 1],
  limestone = 23
const rim = 0xdea251,
  copper = 0xac602d,
  port = 0x16243b,
  chalk = 0xf5e9d5,
  calcite = 0xffddad,
  seal = 0x772633,
  hot = 0xff912c,
  white = 0xffc24b,
  oxide = 0x983247

function plinth(b, c) {
  const steps = [
    [0, 0.039],
    [5.6, 0.047],
    [6.14, 0.41],
    [6.18, 0.87],
    [5.79, 1.19],
    [6.17, 1.36],
    [6.439, 1.94],
    [6.41, 2.04],
    [5.74, 2.57],
    [5.773, 3.09],
    [4.54, 3.46],
    [4.239, 3.91],
    [3.26, 4.344],
    [3.27, 5.57],
    [0, 5.57],
  ]
  b.lathe(
    zero,
    steps,
    [port, iron, oxide, bronze, iron, seal, rim, bronze, port, iron, bronze, oxide, hot, port],
    [alloy, alloy, alloy, alloy, alloy, alloy, alloy, alloy, alloy, alloy, alloy, alloy, FIRE, alloy],
    32
  )
  radial(b, 16, (j) => {
    b.beam([0, 0.187, 5.969], [0, 1.81, 7.21], 1.311, 1.173, oxide, alloy, 0.711)
    b.block(
      [0, 0.49, 6.497],
      [1.74, 0.69, 0.911],
      j % 2 ? limestoneColor(j) : port,
      j % 2 ? limestone : alloy,
      0.137
    )
    b.block([0, 1.71, 7.271], [0.791, 1.411, 0.413], bronze, alloy, 0.097, 0.89)
    pin(b, [0, 1.913, 7.491], 0.18, seal)
    b.at([0, 2.111, 5.389], 0, () => arcPlate(b, -0.161, 0.161, 1.841, 0.6, 1.04, bronze, 4))
    if (j % 2 === 0) {
      b.block([0, 2.046, 6.979], [0.241, 0.893, 0.531], c, FIRE, 0.041)
      b.beam([0, 2.161, 6.373], [0, 4.311, 3.17], 1.431, 1.091, port, alloy, 0.611)
    }
  })
}
function limestoneColor(i) {
  return i % 3 === 0 ? chalk : 0x867268
}

function generator(b, c) {
  b.disk([0, 11.47, 0], 1.739, 15.97, hot, 29, 24)
  b.disk([0, 8.41, 0], 1.989, 8.06, white, FIRE, 24)
  b.ring([0, 6.94, 0], 2.39, 0.46, 1.24, hot, 29, 24)
  b.ring([0, 5.61, 0], 2.674, 0.69, 0.611, hot, 29, 24)
  for (let y of [4.81, 5.49, 7.41, 9.711, 11.531, 12.227, 14.241, 15.679, 17.13, 17.917]) {
    const r = y > 12 ? 2.046 : 2.219
    b.ring([0, y, 0], r, 0.391, 0.187, bronze, alloy, 22)
    if (y % 1 > 0.5) b.ring([0, y + 0.179, 0], r + 0.149, 0.416, 0.096, gold, alloy, 22)
  }
  radial(b, 12, (i) => {
    b.beam([0, 4.301, 2.016], [0, 18.43, 1.673], i % 2 ? 0.103 : 0.214, 0.233, seal, alloy, 0.79)
    b.block([0, 14.361, 1.768], [0.243, 4.86, 0.173], i % 2 ? c : bronze, i % 2 ? FIRE : alloy)
    b.beam([0, 11.73, 3.129], [0, 17.88, 2.47], 0.613, 0.741, port, alloy, 0.721)
    if (i % 2 === 0) b.beam([0, 11.73, 3.541], [0, 17.69, 2.817], 0.179, 0.149, rim, alloy, 0.714)
  })
}
function tier(b, r, w, c, n, large = false) {
  const h = w * 0.54
  const profile = [
    [r - w, -h],
    [r, -h],
    [r, 0.61 * h],
    [r - 0.132 * w, h],
    [r - w, h],
    [r - w, -h],
  ]
  b.lathe(zero, profile, [port, seal, gold, bronze, iron], alloy, 3 * n)
  for (let s of sides) {
    b.ring([0, s * h * 0.74, 0], r + 0.07 * w, 0.419 * w, 0.23 * w, bronze, alloy, 3 * n)
    b.ring([0, s * h * 0.68, 0], r + 0.116 * w, 0.18 * w, 0.071 * w, rim, alloy, 3 * n)
  }
  radial(b, n, (j) => {
    const cap = PI / n - 0.009
    b.lathe(
      zero,
      [
        [r - 0.086 * w, -0.591 * h],
        [r + 0.066 * w, -0.573 * h],
        [r + 0.066 * w, 0.427 * h],
        [r - 0.043 * w, 0.521 * h],
      ],
      [gold, j % 3 ? bronze : copper, port],
      alloy,
      3,
      'y',
      -cap,
      cap
    )
    const spec = [
      [-0.411, 0.087],
      [-0.129, 0.087],
      [-0.129, -0.177],
      [0.31, -0.177],
      [0.31, 0.179],
      [0.41, 0.179],
    ]
    const pattern = spec.map(([x, y]) => around((x * TAU) / n, r + 0.073 * w, y * w))
    for (let i = 0; i < 5; i++) {
      b.beam(
        pattern[i],
        pattern[i + 1],
        0.084 * w,
        0.072 * w,
        j % 4 === 0 ? c : seal,
        j % 4 === 0 ? GLOW : alloy
      )
    }
    b.at([0, 0, 0], cap, () => {
      b.block(
        [0, 0.011, r - 0.021 * w],
        [w * 0.289, h * 2.14, 0.416 * w],
        j % 3 ? port : oxide,
        alloy,
        0.053 * w
      )
      if (large || j % 2 === 0) pin(b, [0, 0, r + 0.21 * w], w * 0.101, bronze)
    })
  })
}

function shield(b, rng, i) {
  // Staggered lengths expose the drive from selected directions. Interior
  // faces carry the runner and locking pins instead of decorative stone.
  const width = 4.713 - rng() * 0.391
  const h = 7.19 + rng() * 1.97
  const pts = [
    [-width * 0.46, -h * 0.5],
    [width * 0.47, -h * 0.47],
    [width * 0.51, h * 0.461],
    [0, h * 0.51],
    [-width * 0.51, h * 0.46],
  ]
  b.plate(pts, -0.31, 0.916, seal, alloy, 0.059)
  b.plate(
    pts.map(([x, y]) => [x * 1.016, y * 0.997]),
    0.144,
    0.294,
    bronze,
    alloy,
    0.038
  )
  b.plate(
    pts.map(([x, y]) => [x * 0.941, y * 0.963]),
    0.281,
    0.191,
    iron,
    alloy,
    0.077
  )
  for (let s of sides) {
    b.at([s * 0.239 * width, 0, 0.393], 0, () =>
      broken(
        b,
        width * 0.461,
        0.91 * h,
        0.516,
        tint(i % 3 ? chalk : calcite, 0.826 + rng() * 0.247),
        rng,
        true
      )
    )
    b.block([s * width * 0.487, -0.139, 0.168], [0.21, h * 0.963, 0.751], copper, alloy, 0.053)
    b.beam(
      [s * width * 0.47, -0.43 * h, 0.484],
      [s * width * 0.481, 0.431 * h, 0.54],
      0.184,
      0.316,
      gold,
      alloy,
      0.473
    )
    b.block([s * width * 0.31, 0.007, -0.811], [0.573, 0.837 * h, 0.611], port, alloy, 0.119)
    for (let j = 0; j < 5; j++) {
      const y = h * (j - 2) * 0.193
      pin(b, [s * 0.437 * width, y, 0.644], 0.103, iron)
      b.block([s * width * 0.31, y, -1.057], [0.237, 0.244, 0.346], bronze, alloy, 0.051)
    }
  }
  const m = h * (rng() - 0.5) * 0.341
  b.beam([-0.462 * width, m, 0.698], [0.456 * width, m + 0.191, 0.717], 0.141, 0.216, bronze, alloy)
  for (let s of sides)
    b.block([s * width * 0.351, m + 0.091, 0.739], [0.419, 0.416, 0.249], port, alloy, 0.046)
  b.at([0, -0.183 * h, -1.031], PI, () => gauge(b, 0.861, hot))
}
function counterweight(b, rng, c) {
  const w = 2.976,
    h = 5.371
  b.block(zero, [w, h, w], 0x9e917c, limestone, 0.136, 0.91)
  for (let i = 0; i < 4; i++)
    b.at(zero, (i * PI) / 2, () => {
      b.at([0, 0, w * 0.471], 0, () =>
        broken(b, 2.471, h * 0.931, 0.277, tint(chalk, 0.853 + 0.183 * rng()), rng, true)
      )
      b.block([w * 0.47, 0, w * 0.501], [0.211, h * 0.97, 0.269], bronze, alloy, 0.031, 0.913)
      b.block([0, 0, w * 0.543], [0.14, h, 0.147], rim, alloy, 0.027)
      pin(b, [0, -1.547, w * 0.591], 0.167, bronze)
      b.at([0, 0, w * 0.547], 0, () => gauge(b, 0.372, c))
    })
  for (let s of sides) {
    b.at([0, s * h * 0.473, 0], 0, () => molding(b, w, w, port, 1.846))
    b.block([0, s * 2.797, 0], [2.879, 0.471, 2.776], liner, alloy, 0.143, 0.813)
    b.disk([0, s * 3.043, 0], 1.131, 0.191, c, GLOW, 8)
    b.ring([0, s * 3.119, 0], 1.307, 0.539, 0.326, bronze, alloy, 8)
  }
  b.ring([0, 3.279, 0], 0.783, 0.283, 0.411, seal, alloy, 12, 'z')
}
const liner = 0x75624d

function axleRing(b, r, i, c) {
  tier(b, r, [0.739, 0.931, 1.04][i], c, [15, 21, 24][i], true)
  tier(b, 3.126, 0.746, c, 10)
  const count = i === 2 ? 4 : 6
  radial(b, count, () => {
    const start = 2.041
    b.beam([0, 0, start], [0, 0, r - 0.329], 0.837, 0.539, port, alloy, 0.834)
    b.beam([0, -0.196, start], [0, -0.233, r - 0.331], 0.279, 0.317, bronze, alloy, 0.691)
    b.block([0, 0.04, r - 0.761], [1.374, 0.941, 1.19], copper, alloy, 0.087)
    for (let x of [-0.553, 0.553])
      b.beam([0, 0.141, start], [x, 0.39, r - 0.416], 0.123, 0.119, rim, alloy, 0.839)
    if (i !== 2) {
      b.beam([0, -0.086, r - 0.531], [0, -1.337, r + 0.794], 1.191, 0.716, seal, alloy, 0.717)
      b.at([0, -0.831, r + 0.179], 0.5 * PI, () => axle(b, 0.627, c, bronze))
    } else {
      b.beam([0, -0.137, r - 1.441], [0, -0.423, 15.741], 0.987, 0.916, port, alloy, 0.833)
      b.beam([0.411, 0.09, r - 0.881], [0.317, 0.126, 15.66], 0.141, 0.219, bronze, alloy, 0.851)
      b.beam([-0.411, 0.09, r - 0.881], [-0.317, 0.126, 15.66], 0.141, 0.219, bronze, alloy, 0.851)
      b.at([0, -0.391, 15.311], PI / 2, () => axle(b, 0.911, c, bronze, 14))
    }
  })
}

export function exchange(q, c) {
  q.tall = 24.631
  q.pivot = 8.961
  q.settle = 0.239
  const rng = random(704434)
  q.piece(
    zero,
    (b) => plinth(b, c),
    (p, a) => {
      p.rotation.y = -0.216 * a.t - 0.259 * a.wind
    }
  )
  q.piece(
    zero,
    (b) => generator(b, c),
    (p, a) => {
      p.rotation.y = 0.279 * a.t + 0.891 * a.power + TAU * a.action
      p.scale.y = 1 + 0.181 * a.phase + 0.083 * a.wind - 0.036 * a.fire
      q.frameHeight = 24.69 + 3.46 * a.phase
    }
  )
  const mantle = q.piece(
    [0, 19.69, 0],
    (b) => {
      b.lathe(
        zero,
        [
          [2.171, -3.31],
          [2.64, -2.91],
          [2.839, -2.31],
          [3.113, -2.19],
          [3.37, -1.141],
          [3.36, -0.811],
          [2.87, -0.433],
          [2.931, 1.143],
          [3.691, 1.467],
          [3.691, 2.141],
          [2.43, 2.291],
          [1.56, 3.816],
          [1.47, 4.276],
          [0, 4.433],
        ],
        [iron, bronze, iron, c, port, bronze, oxide, gold, iron, bronze, seal, rim, iron],
        [alloy, alloy, alloy, FIRE, alloy, alloy, alloy, alloy, alloy, alloy, alloy, alloy, alloy],
        20
      )
      radial(
        b,
        5,
        () =>
          fold(
            b,
            [
              [-0.16, -0.74, 0.57, 3.36],
              [1.91, -1.26, 1.17, 3.96],
              [3.43, -1.16, 1.28, 4.39],
              [5.26, -0.51, 0.86, 3.96],
              [5.78, 0.49, 0.69, 3.48],
            ],
            seal,
            chalk
          ),
        PI / 10
      )
      b.ring([0, 4.314, 0], 1.619, 0.811, 0.313, c, FIRE, 16)
      radial(b, 10, () => {
        b.beam([0, -2.77, 2.831], [0, 1.96, 3.817], 0.883, 0.939, port, alloy, 0.633)
        b.beam([0, -1.719, 3.471], [0, 1.83, 4.181], 0.211, 0.159, rim, alloy, 0.719)
        b.beam([0, 1.51, 3.63], [0, 3.641, 1.73], 0.621, 0.71, bronze, alloy, 0.471)
        b.block([0, 1.469, 3.876], [0.984, 0.856, 0.819], seal, alloy, 0.067)
        pin(b, [0, 1.471, 4.327], 0.211, gold)
      })
      tier(b, 4.191, 0.81, c, 14)
    },
    (p, a) => {
      p.position.y = 19.69 + 3.17 * a.phase + 1.03 * a.wind - 0.76 * a.fire
      p.rotation.y = -0.41 * a.t
    }
  )
  q.outlet(mantle, [0, 2.26, 0], ['satellite', 'salvo', 'grid'])
  const shouldFall = (a) => a.pattern === 'collapse' || a.pattern === 'tractor'
  for (let i = 0; i < 3; i++) {
    const r = [6.416, 9.21, 11.419][i],
      sign = i === 1 ? -1 : 1
    const ring = q.piece(
      [0, 10.37 + i * 3.061, 0],
      (b) => axleRing(b, r, i, c),
      (p, a) => {
        p.rotation.order = 'YXZ'
        const speed = [0.391, -0.331, 0.221][i]
        p.rotation.y =
          a.t * speed +
          hingeAngle(a, a.t * speed * 1.36, speed * 1.36, a.phase) +
          sign * (i === 2 ? 0.179 : 0.441) * a.power
        p.rotation.x =
          i < 2 ? (i === 1 ? 0.047 : 0.07) * sin(a.t * 1.7 + i) + a.phase * (i === 1 ? 0.141 : -0.089) : 0
        p.position.y = [11.29, 14.03, 17.71][i] + 0.91 * a.wind + [1.64, 2.37, 2.06][i] * a.phase
      }
    )
    if (i === 0) {
      for (let j = 0; j < 3; j++) {
        q.outlet(ring, around((j * TAU) / 3, r, -0.29), [
          'split',
          'tractor',
          'arc',
          'surge',
          'barricade',
          'cascade',
        ])
      }
    }
    if (i !== 2) continue
    for (let j = 0; j < 4; j++) {
      const theta = (TAU * j) / 4
      const clasp = q.piece(
        around(theta, 15.311, -0.39),
        null,
        (p, a) => {
          p.rotation.set(
            0.046 * sin(a.t * 1.71 + j) - 0.087 * a.wind - 0.109 * a.phase,
            theta,
            0.076 * cos(a.t * 1.367 + j * 2.1) + 0.043 * a.phase,
            'YXZ'
          )
        },
        ring
      )
      const reach = (a) => {
        const high = 9.319 + 1.46 * sin(a.t * 1.201 + j * 1.57) + a.phase * 1.17
        const low = 13.96 + 1.89 * a.phase
        const crush = shouldFall(a)
        return mix(high - (crush ? 3.43 : 1.33) * a.wind, low, (crush ? 1 : 0.21) * a.fire)
      }
      q.piece(
        zero,
        (b) => {
          anchorChain(b, zero, [0, -6.077, 0], 0.641, 0, iron, true)
          b.pipe(
            [
              [0.286, -0.091, 0],
              [0.28, -6.03, 0],
            ],
            0.061,
            bronze,
            alloy,
            7
          )
        },
        (p, a) => (p.scale.y = (reach(a) - 3.419) / 6.077),
        clasp
      )
      const weight = q.piece(
        [0, -9.69, 0],
        (b) => counterweight(b, rng, c),
        (p, a) => {
          p.position.y = -reach(a)
          p.rotation.y = -a.t * 0.196 - 0.631 * a.wind + 0.16 * sin(j + a.t)
        },
        clasp
      )
      q.outlet(weight, [0, -3.174, 0], ['collapse'])
    }
  }
  for (let i = 0; i < 7; i++) {
    const angle = (i * TAU) / 7
    const off = i % 2 === 0 ? 0.77 : -0.76
    q.piece(
      [0, 5.381, 0],
      (b) => shield(b, rng, i),
      (p, a) => {
        const open = a.phase * (i % 2 === 0 ? 1 : 0.14)
        const y = 5.514 + 0.611 * sin(i * 2.41) + open * 4.871 + 0.841 * a.wind - 0.31 * a.fire
        const r = 7.481 + off * 0.49 + open * 2.413 + 0.434 * a.wind + 0.31 * a.stun
        const yaw = angle - 0.121 * a.t + 0.171 * a.wind + hingeAngle(a, a.t * 0.39, 0.39, a.phase)
        p.position.set(...around(yaw, r, y))
        p.rotation.order = 'YXZ'
        p.rotation.y = yaw
        p.rotation.x = 0.166 + off * 0.217 + 0.093 * a.wind - 0.549 * open
        p.rotation.z = 0.181 * sin(i * 8.79) + 0.293 * open
      }
    )
  }
}
