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
  BRASS,
  ROCK,
  FIRE,
} from '../form.js'
import { iron, bronze, black, gold } from './metals.js'
import { pennant, boiler } from '../monuments.js'
import { hingeAngle, gilt, heat, radial, piston, louver, pin, lens, track, anchorChain } from './rig.js'
import { weight } from './parts.js'
import { clearDeck } from './clearance.js'
import { updraft } from './draft.js'
import { vapour } from '../weather.js'
const burnt = 0x69302c,
  ore = 0x2b3040,
  slag = 0x121726,
  stain = 0xac331a,
  smelt = 0xff4e14,
  fierce = 0xffaf3c
const sides = [-1, 1]
export function chamber(b, r, len, detail = true) {
  b.lathe(
    zero,
    [
      [0, -0.56 * len],
      [0.71 * r, -0.56 * len],
      [0.83 * r, -0.41 * len],
      [r, -0.38 * len],
      [r, 0.37 * len],
      [0.79 * r, 0.41 * len],
      [0.72 * r, 0.53 * len],
      [0, 0.53 * len],
    ],
    [ore, slag, bronze, smelt, bronze, slag, iron],
    [1, 1, 1, 14, 1, 1, 1],
    16,
    'z'
  )
  for (let i = 0; i < 14; i++)
    b.at(
      zero,
      0,
      () => {
        b.block([0, r, -len * 0.22], [0.41 * r, 0.29 * r, len * 0.31], i % 3 ? slag : ore, BRASS, 0.041 * r)
        b.block(
          [0, r, len * 0.23],
          [0.43 * r, 0.27 * r, len * 0.29],
          i % 3 ? slag : burnt,
          BRASS,
          0.029 * r
        )
        b.block([0, r * 1.01, 0], [0.398 * r, 0.17 * r, len * 0.149], fierce, FIRE)
        b.block([0, r * 1.13, 0], [0.079 * r, 0.18 * r, len * 0.29], burnt, BRASS)
        for (let v of sides)
          b.block(
            [0.09 * r, r * 1.117, v * 0.23 * len],
            [r * 0.117, 0.096 * r, len * 0.31],
            i % 4 ? ore : stain,
            BRASS,
            0.04 * r
          )
        if (detail && i % 2) for (let s of sides) pin(b, [0, r, s * len * 0.399], r * 0.072, bronze)
      },
      1,
      0,
      (i * TAU) / 14
    )
  for (let s of sides) {
    for (let t of [0.073, 0.29, 0.41])
      b.ring(
        [0, 0, s * len * t],
        r * (t < 0.4 ? 1.16 : 0.98),
        0.23 * r,
        len * (t < 0.1 ? 0.031 : 0.063),
        t < 0.1 ? bronze : iron,
        BRASS,
        16,
        'z'
      )
    b.at([0, 0, s * len * 0.51], s === 1 ? 0 : PI, () => {
      b.ring([0, 0, 0], r * 0.72, 0.19 * r, 0.23 * r, bronze, BRASS, 14, 'z')
      b.disk([0, 0, 0.098 * r], 0.59 * r, 0.216 * r, black, BRASS, 14, 'z')
      lens(b, [0, 0, r * 0.19], r * 0.53, stain, smelt, detail)
    })
  }
}
// Cut from the same mould as the cylindrical crucibles in the ravine,
// but with black refractory plates held apart by strips of liquid material.
const rut = 0x291d1d,
  fired = 0xf95619,
  lining = 0xf9893a,
  plates = [0x483438, 0x2e272a, 0x382529, 0x512d29]

export function stave(b, x0, x1, a, z, id, r, rng, gap = 0.049) {
  const p = (x, t, k = 1) => [x, r * k * cos(t), r * k * sin(t)]
  const hot = tint(fired, 1.03 + rng() * 0.18)
  const split = 0.14 + rng() * 0.13,
    dx = x1 - x0
  const a1 = a + 0.009,
    z1 = z - 0.009
  const x = x0 + dx * (0.37 + rng() * 0.26)
  const line = [
    [x, a1],
    [x + dx * split, a * 0.68 + z * 0.32],
    [x - dx * 0.11, a * 0.32 + z * 0.68],
    [x - 0.21 * dx * split, z1],
  ]
  const c = tint(plates[id % 4], 0.81 + rng() * 0.26)
  for (let s of sides) {
    const face = s < 0 ? x0 + 0.029 : x1 - 0.029
    const mat = s === 1 ? c : tint(c, 1.13)
    const rim = (i, h = 1) => p(line[i][0] + s * gap, line[i][1], h)
    const side = (i, h = 1) => p(face, line[i][1], h)
    for (let i = 0; i < 3; i++) {
      const j = i + 1
      b.quad(side(i), rim(i), rim(j), side(j), mat, ROCK, tint(mat, 0.87 + rng() * 0.29))
      b.quad(rim(i, 0.94), rim(i), rim(j), rim(j, 0.94), hot, BRASS, tint(mat, 1.33))
      if (s < 0) {
        const h = gap > 0.07 ? 0.986 : 0.947
        b.quad(
          rim(i, h),
          rim(j, h),
          p(line[j][0] + gap, line[j][1], h),
          p(line[i][0] + gap, line[i][1], h),
          hot,
          gap > 0.07 ? 29 : FIRE
        )
      }
    }
    b.quad(side(0, 0.91), side(0), side(3), side(3, 0.91), rut, BRASS, bronze)
    for (let i of [0, 3]) b.quad(rim(i, 0.93), rim(i), side(i), side(i, 0.93), mat, BRASS)
  }
}
function pot(b, r, w, seed, cap = false) {
  const rng = random(seed)
  b.lathe(
    zero,
    [
      [0, -w * 0.59],
      [r * 0.71, -w * 0.59],
      [r * 0.86, -w * 0.47],
      [r * 0.94, -w * 0.42],
      [r * 0.94, w * 0.42],
      [r * 0.86, w * 0.47],
      [r * 0.7, w * 0.57],
      [0, w * 0.57],
    ],
    [iron, slag, bronze, smelt, bronze, ore, black],
    [1, 1, 1, 14, 1, 1, 1],
    14,
    'x'
  )
  for (let s of sides) {
    // Wide bronze belts lock the jackets to the ceramic thermal break.
    for (let k of [0.237, 0.405, 0.493]) {
      const d = k < 0.49 ? 1.047 : 0.871
      b.ring([w * k * s, 0, 0], r * d, r * 0.21, w * 0.058, k === 0.237 ? bronze : ore, BRASS, 14, 'x')
      b.ring([w * (k - 0.019) * s, 0, 0], r * (d + 0.012), r * 0.09, w * 0.014, gilt, BRASS, 14, 'x')
    }
    b.at([s * w * 0.546, 0, 0], (s * PI) / 2, () => {
      b.ring(zero, r * 0.78, r * 0.17, r * 0.31, iron, BRASS, 14, 'z')
      b.disk([0, 0, 0.11 * r], r * 0.61, r * 0.16, rut, BRASS, 14, 'z')
      b.disk([0, 0, 0.21 * r], r * 0.44, r * 0.17, ore, BRASS, 8, 'z')
      b.ring([0, 0, 0.21 * r], r * 0.53, r * 0.051, r * 0.07, smelt, FIRE, 14, 'z')
      b.block([0, 0, r * 0.47], [1.09 * r, 1.014 * r, 0.59 * r], tint(ore, 1.09), BRASS, r * 0.071, 0.87)
      if (cap && s === 1) {
        b.block([0, 0, r * 0.74], [1.41 * r, 1.16 * r, 0.39 * r], rut, BRASS, 0.16)
        b.block([0, 0, r * 0.97], [1.53 * r, 1.24 * r, 0.43 * r], iron, BRASS, 0.29)
        b.block([0, 0, r * 1.19], [1.41 * r, 1.16 * r, 0.27 * r], 0x503732, ROCK, 0.14)
      }
    })
  }
  for (let i = 0; i < 14; i++) {
    const phi = (TAU * i) / 14
    for (let s of sides) {
      const x = s * 0.324 * w
      stave(b, x - 0.083 * w, x + 0.083 * w, phi - PI / 14, phi + PI / 14, i, r, rng)
    }
    b.at(
      zero,
      0,
      () => {
        const h = r * 0.224
        b.block([0, 0.953 * r, 0], [0.437 * w, 0.033 * r, 1.9 * h], i % 3 ? lining : smelt, FIRE)
        for (let j = -3; j < 4; j++) {
          const u = j * 0.062 * w
          b.block([u, r, 0], [w * 0.019, 0.11 * r, 1.94 * h], tint(stain, 1.29), BRASS, 0.014 * r)
        }
        b.block([0, r * 1.012, h * 0.97], [w * 0.51, r * 0.124, r * 0.086], ore, BRASS, 0.022 * r)
        for (let s of sides) {
          b.block([s * 0.245 * w, r * 1.044, 0], [w * 0.067, r * 0.087, 0.127 * r], iron, BRASS, 0.023 * r)
          b.disk([s * 0.245 * w, r * 1.091, 0], r * 0.047, r * 0.023, bronze, BRASS, 6, 'y', 0)
        }
      },
      1,
      phi
    )
  }
}
function trestle(b, r, w, seed) {
  const rng = random(seed)
  for (let s of sides) {
    const x = s * 0.37 * w
    b.beam([x, 0.71 * r, -r * 0.63], [x, 1.91 * r, r * 0.33], r * 0.149, r * 0.163, rut, BRASS)
    b.beam([x, r * 0.57, r * 0.69], [x, r * 1.91, r * 0.33], r * 0.166, r * 0.174, ore, BRASS)
    b.beam([x, r * 1.91, r * 0.33], [x, r * 1.89, r * 1.21], 0.17 * r, 0.177 * r, iron, BRASS)
    for (let z of [0.34, 1.21]) {
      const p = [x, r * 1.91, r * z]
      b.block(p, [0.32 * r, 0.31 * r, 0.31 * r], bronze, BRASS, 0.037 * r)
      b.block(plus(p, [0, 0, r * 0.153]), [0.24 * r, 0.21 * r, 0.09 * r], rut, BRASS)
    }
    pennant(b, [s * w * 0.221, 1.86 * r, 1.161 * r], w * 0.34, r * 0.924, 0xb02e1c, rng)
  }
  b.block([0, r * 1.93, r * 1.21], [w * 1.06, r * 0.147, r * 0.17], ore, BRASS, 0.026 * r)
  b.block([0, r * 1.97, r * 1.29], [w * 1.07, r * 0.031, r * 0.037], bronze, BRASS)
  b.block([0, r * 1.93, r * 0.361], [w * 0.89, r * 0.091, r * 0.16], iron, BRASS)
  anchorChain(b, [w * 0.41, r * 1.81, r], [-w * 0.41, r * 1.81, r], 0.41, 0.74, slag)
}
function foundation(b, q, parent) {
  // A twin-track carrier, with a drum hoist in the middle. The bogies
  // articulate together when their alloy turns magnetic in phase two.
  b.block([0, 2.13, 0], [14.29, 1.33, 6.37], ore, BRASS, 0.21, 0.87)
  b.block([0, 2.73, 0], [13.03, 0.31, 7.27], stain, BRASS, 0.047)
  b.block([0, 2.897, 0], [12.31, 0.16, 7.09], bronze, BRASS)
  for (let s of sides) {
    track(q, b, [s * 5.96, 1.459, 0], 1.359, 9.98, 3.72, slag, true, parent)
    for (let k = -1; k <= 1; k++) {
      b.disk([s * 7.56, 1.45, k * 1.92], 0.89, 0.591, ore, BRASS, 10, 'x')
      b.disk([s * 7.89, 1.45, k * 1.92], 0.61, 0.24, bronze, BRASS, 10, 'x')
      b.disk([s * 8.01, 1.45, k * 1.92], 0.27, 0.18, iron, BRASS, 6, 'x')
    }
    b.block([s * 6.01, 3.21, 0], [4.41, 0.61, 8.61], slag, BRASS, 0.19)
    b.block([s * 6.03, 3.44, 0], [4.54, 0.197, 8.69], bronze, BRASS, 0.047)
    b.at([0, 0, 3.51 * s], s < 0 ? PI : 0, () => {
      b.plate(
        [
          [-4.19, 2.39],
          [-3.12, 0.46],
          [-1.87, 0.213],
          [1.87, 0.213],
          [3.12, 0.46],
          [4.19, 2.39],
        ],
        0,
        1.53,
        ore,
        BRASS,
        0.073
      )
      b.block([0, 2.347, 0.31], [8.59, 0.37, 1.31], bronze, BRASS, 0.073)
      b.block([0, 2.53, 0.37], [8.61, 0.14, 1.14], fired, FIRE)
      louver(b, [0, 1.26, 0.771], 4.81, 1.27, iron, fired, 10)
      for (let j of sides) {
        b.beam([j * 3.11, 0.36, 0.919], [j * 4.39, 2.461, 0.817], 0.43, 0.69, stain, BRASS)
        b.beam([j * 3.19, 0.53, 1.24], [j * 4.14, 2.33, 1.13], 0.17, 0.18, bronze, BRASS)
        b.block([j * 3.07, 0.62, 1.27], [0.866, 0.791, 0.316], iron, BRASS, 0.068)
        pin(b, [j * 3.07, 0.62, 1.471], 0.19, gilt)
        piston(b, [j * 5.87, 3.35, -0.54], [j * 7.03, 4.93, -2.34], 0.316, bronze, true)
        b.block([j * 6.11, 3.131, 1.14], [4.31, 0.729, 1.19], stain, BRASS, 0.19, 0.89)
        b.block([j * 6.11, 3.131, 1.741], [3.87, 0.32, 0.14], iron, BRASS)
        b.block([j * 6.11, 3.115, 1.826], [3.56, 0.079, 0.081], smelt, FIRE)
      }
    })
  }
}
function flue(b, p, k) {
  b.at(
    p,
    0,
    () => {
      b.lathe(
        zero,
        [
          [1.21, -1],
          [1.46, 0],
          [1.41, 2.41],
          [1.07, 2.57],
          [0.86, 6.38],
          [1.21, 6.71],
          [1.27, 7.91],
          [0.79, 8.44],
          [0.74, 8.4],
          [0.73, 7.11],
          [0, 7.11],
        ],
        [iron, slag, bronze, ore, bronze, rut, iron, gold, stain, smelt],
        [1, 1, 1, 1, 1, 1, 1, 1, 1, 14],
        10
      )
      b.ring([0, 4.21, 0], 1.14, 0.31, 0.19, stain, BRASS, 10)
      b.ring([0, 6.99, 0], 1.27, 0.36, 0.241, smelt, FIRE, 10)
      for (let i = 0; i < 5; i++)
        b.at(zero, (i * TAU) / 5, () => b.block([0, 7.06, 1.24], [0.24, 1.31, 0.24], iron, BRASS))
    },
    k
  )
}
function cradle(b, r, w, c, seed, end = false) {
  pot(b, r, w, seed, end)
  trestle(b, r, w, seed)
  // Hammered side plates extend above the jackets. Off-centre heat
  // slots make the independent spin of each furnace easy to follow.
  for (let s of sides) {
    const p = [s * w * 0.4, 0.24 * r, 0.87 * r]
    b.at(
      p,
      0,
      () => {
        tooth(b, zero, [0.79, 1.06, 0.69], stain, gilt)
        b.beam([0.06, -0.19, -0.16], [0.14, 0.91, -0.31], 0.311, 0.37, ore, BRASS, 0.71)
        b.beam([0.21, -0.51, 0.16], [0.24, 0.31, 0.16], 0.069, 0.113, smelt, FIRE, 0.83)
      },
      [s * r, r, r],
      -0.38,
      -s * 0.196
    )
  }
  for (let s of sides) {
    b.block([0, -0.791 * r, 0.77 * r * s], [1.071 * w, 0.294 * r, 0.43 * r], ore, BRASS, 0.049 * r)
    b.block([0, -0.67 * r, 0.984 * r * s], [1.11 * w, 0.051 * r, 0.093 * r], bronze, BRASS)
    b.block([0, -0.93 * r, 0.917 * r * s], [1.06 * w, 0.049 * r, 0.111 * r], smelt, FIRE)
    b.beam(
      [-0.69 * w, -0.83 * r, 0.77 * r * s],
      [-0.48 * w, -0.83 * r, 0.77 * r * s],
      0.29 * r,
      0.21 * r,
      slag,
      BRASS,
      0.84
    )
    if (s === -1 || r < 4)
      anchorChain(
        b,
        [-0.421 * w, 0.24 * r, 1.094 * r * s],
        [0.49 * w, 0.57 * r, 1.04 * r * s],
        r * 0.169,
        0.78 * r,
        0x4b3731,
        true
      )
    anchorChain(
      b,
      [-0.47 * w, 0.96 * r, s * 0.44 * r],
      [-0.47 * w, 0.17 * r, s * 1.08 * r],
      0.173 * r,
      0.31 * r,
      ore,
      true
    )
  }
  if (end) flue(b, [-w * 0.26, 0.41 * r, -0.54 * r], 0.74)
  else {
    for (let s of sides) flue(b, [s * 0.29 * w, r * 0.69, -r * 0.49], s < 0 ? 0.81 : 1.07)
  }
}
// The winch pays out whole interlocked links. Only a fractional link
// of correction is distributed over the span, so the iron keeps its shape.
function drawChain(q) {
  const size = 0.46,
    length = 105
  const count = Math.ceil(length / (1.43 * size)),
    step = length / count
  const place = (p, pos, theta, h) => {
    const x = pos[0] - q.root.position.x,
      z = pos[1] - q.root.position.z,
      yaw = q.root.rotation.y
    p.rotation.y = theta - yaw
    p.position.set(x * cos(yaw) - z * sin(yaw), h - q.root.position.y, z * cos(yaw) + x * sin(yaw))
  }
  const wire = q.piece(
    zero,
    (b) => anchorChain(b, zero, [0, 0, length], size, 0, 0x9b6234),
    (p, state) => {
      const h = state.haul
      p.visible = !!h
      if (!h) return
      const x = h.b[0] - h.a[0],
        z = h.b[1] - h.a[1],
        span = Math.hypot(x, z)
      const n = clamp(Math.round(span / step), 1, count)
      const mesh = p.children[0].geometry
      mesh.setDrawRange(0, (mesh.attributes.position.count / count) * n)
      p.scale.z = Math.max(0.01, span / (n * step))
      place(p, h.a, Math.atan2(x, z), 0.94 - 0.58 * smooth(h.impact - 5, h.impact + 2, state.frame))
    },
    q.root
  )
  q.drawChain = wire
  wire.visible = false
  for (let j = 0; j < 2; j++) {
    q.piece(
      zero,
      (b) => {
        b.disk(zero, 0.51, 0.43, slag, BRASS, 8)
        b.ring(zero, 0.63, 0.13, 0.31, gilt, BRASS, 12)
        b.ring(zero, 0.71, 0.057, 0.15, smelt, FIRE, 12)
        for (const s of sides)
          b.at([s * 0.56, 0, 0], s * 0.26, () => {
            b.block([0, 0, -0.24], [0.44, 0.61, 0.89], iron, BRASS, 0.08, 0.67)
            b.block([0, 0.31, -0.14], [0.23, 0.061, 0.51], bronze, BRASS)
            b.block([0, 0.341, -0.24], [0.16, 0.053, 0.22], fierce, FIRE)
          })
      },
      (p, state) => {
        const h = state.haul
        p.visible = !!h
        if (!h) return
        const theta = Math.atan2(h.b[0] - h.a[0], h.b[1] - h.a[1]) + j * PI
        place(p, j ? h.b : h.a, theta, 0.94 - 0.58 * smooth(h.impact - 5, h.impact + 2, state.frame))
      },
      q.root
    ).visible = false
  }
}

// A mobile foundry. The furnace jackets stay strapped to one load-bearing
// spindle until the blast tears the articulated wings apart.
export function cinder(q, c) {
  q.tall = 19.4
  q.pivot = 7.11
  q.settle = 0.39
  const spindle = q.piece(
    [0, 7.11, 0],
    (b) => {
      cradle(b, 5.31, 12.11, c, 729)
      for (let s of sides) {
        b.block([s * 4.31, 1.31, 4.91], [1.16, 2.74, 1.29], slag, BRASS, 0.14, 0.86)
        for (let j of sides)
          b.block([s * 4.31, 1.46 + j * 0.54, 5.604], [0.93, 0.71, 0.21], tint(iron, 1.29), BRASS, 0.09)
        b.at([s * 4.56, -0.27, -5.04], PI, () => louver(b, zero, 1.71, 2.64, iron, smelt, 5))
        anchorChain(b, [s * 4.14, 1.13, 5.36], [s * 5.36, -4.41, 3.79], 1.061, 2.41, ore, true)
      }
      b.at([0, 2.49, -3.74], 0, () => boiler(b, 2.34, 6.91, burnt, true))
    },
    (p, a) => {
      p.position.y =
        7.58 + a.phase * (5.4 + 1.42 * sin(a.t * 1.61)) + 1.16 * a.wind - 1.03 * a.fire - 0.86 * a.stun
      p.rotation.set(
        -0.129 * a.wind + 0.11 * a.fire + a.phase * (0.81 * sin(a.t * 0.88)),
        0.061 * sin(a.t * 1.32) + hingeAngle(a, a.t * 0.57, 0.57, a.phase),
        0.016 * sin(a.t * 1.61) + a.phase * 1.14,
        'YXZ'
      )
      p.position.z = -34.19 * (1 - smooth(0.0, 0.96, a.birth))
      if (a.birth < 1) a.travel += p.position.z
      clearDeck(p, 0.48 + 1.04 * a.phase)
      q.pivot = p.position.y
      q.frameHeight = 19.69 + 10.79 * a.phase
    }
  )
  q.foundry = spindle
  drawChain(q)
  updraft(q)
  const light = { u: q.material.uniforms }
  const exhaust = vapour(
    spindle,
    light,
    sides.map((s) => ({
      p: [s * 3.51, s === 1 ? 12.1 : 10.1, -2.61],
      count: 11,
      dye: 0x221e20,
      scale: 1.57,
    })),
    1,
    [-0.72, -0.93]
  )
  const steam = vapour(
    q.body,
    light,
    Array.from({ length: 6 }, (_, j) => ({
      p: [(j - 2.5) * 3.14, 0.19, 3.91],
      count: 5,
      dye: 0xc5835f,
      hot: false,
      scale: 1.09,
    })),
    0.43,
    [0.54, 0.31]
  )
  q.actions.push((a) => {
    steam.visible = a.phase < 0.41
    steam.position.z = spindle.position.z
    exhaust.visible = a.phase < 0.41
  })
  q.bogies = q.piece(
    zero,
    (b, p) => foundation(b, q, p),
    (p, a) => {
      const k = smooth(0.021, 0.79, a.change)
      const spin = hingeAngle(a, a.t * 0.52, 0.52, k)
      p.position.set(
        k * 3.06 * cos(spin),
        k * (24.9 + 1.87 * sin(a.t * 0.61)),
        spindle.position.z + 4.91 * k * sin(spin)
      )
      p.rotation.set(-0.61 * k, spin, -0.47 * k, 'YXZ')
      p.scale.setScalar(1 - 0.29 * k)
    },
    q.root
  )
  q.drum = []
  for (let i = 0; i < 4; i++) {
    const s = i % 2 === 0 ? 1 : -1,
      k = i < 2 ? 1 : -1,
      end = k < 0
    const orbit = q.piece(
      zero,
      (b) => {
        const r = end ? 2.86 : 3.58
        const w = end ? 6.36 : 7.11
        b.at(zero, s === 1 ? 0 : PI, () => cradle(b, r, w, c, 141 + i * 183, end))
        if (!end) {
          const x = s * w * 0.41
          const z = r * 1.03
          b.block([x, 0.44, z], [1.13, 1.47, 1.26], iron, BRASS, 0.17)
          anchorChain(b, [x, 0.42, z], [x + s * 2.13, -2.17, z], r * 0.19, 1.16, iron)
        }
      },
      (p, a) => {
        const theta = (i * PI) / 2 + a.t * 0.79
        const dist = (end ? 16.06 : 12.91) + 1.86 * cos(theta * 2.3) + a.wind * 2.36
        const t = smooth(0.09 + i * 0.039, 0.997, a.change)
        // A pressure surge first heaves each jacket up and outwards.
        // Cross the old rail bed only after the links are slack.
        const kick = sin(PI * smooth(0.02 + i * 0.031, 0.59 + i * 0.047, a.change))
        const hitch = a.wind * (end ? 4.9 : 2.27) - a.fire * (end ? 3.21 : 1.86)
        const toss = a.fire * (end ? 4.61 : 1.94) - a.wind * 1.17
        const lift = a.stun * (end ? 2.21 : 1.69)
        const origin = (end ? 19.79 : 11.24) * s
        const twist = s * (end ? 0.63 : 0.41)
        const z = (end ? -6.47 : -1.81) + spindle.position.z + 0.84 * sin(a.t * 1.38 + i) + toss
        const y = (end ? 6.31 : 6.86) + sin(1.79 * a.t + i) * 0.56 + hitch - lift
        p.position.set(
          mix(origin, dist * sin(theta), t) + s * kick * 1.87,
          kick * (end ? 4.19 : 2.13) +
            mix(y, (end ? 17.81 : 15.8) + 6.93 * sin(a.t * 1.15 + i * 1.87) + a.wind * 2.64, t),
          mix(z, dist * cos(theta), t)
        )
        p.rotation.set(
          0.029 * k + t * (0.76 * sin(a.t + i) + 0.94) + a.wind * 0.26,
          twist + s * 0.09 * sin(a.t + 0.73 * i) - a.fire * s * 0.23 + hingeAngle(a, theta, 0.79, t),
          s * (hitch * 0.067 + kick * 0.41) + t * 1.19 * sin(a.t + i + 0.1),
          'YXZ'
        )
        clearDeck(p, 0.76 + 3.66 * t)
      }
    )
    q.drum.push(orbit)
    if (!end) {
      const column = vapour(
        orbit,
        light,
        [{ p: [s * 1.9, 11.26, -1.89 * s], count: 9, scale: 1.32, dye: 0x28191b }],
        1,
        [-0.72, -0.93]
      )
      q.actions.push((a) => {
        column.visible = a.phase < 0.4
      })
    }
    q.piece(
      zero,
      (b) => {
        anchorChain(b, [0, 0, 0.19], [0, 0, 10.49], 0.92, 1.93, ore, true)
        anchorChain(b, [0.19, 1.37, 0.61], [0.01, 0.31, 9.34], 0.54, 2.73, bronze)
        for (let j of sides) {
          b.block([j * 1.93, 0, 5.17], [0.91, 0.91, 10.84], slag, BRASS, 0.16, 0.73)
          b.block([j * 1.97, 0.51, 5.13], [0.34, 0.19, 10.87], bronze, BRASS)
          b.beam([j * 1.93, 0, 1.21], [j * 1.93, -1.36, 8.11], 0.34, 0.43, iron, BRASS)
        }
      },
      (p, a) => {
        const src = end ? q.drum[i - 2] : spindle
        p.position.copy(src.position)
        const d = orbit.position,
          len = d.distanceTo(p.position)
        p.position.y -= 0.93
        p.rotation.set(
          -Math.asin(clamp((d.y - p.position.y) / len, -1, 1)),
          Math.atan2(d.x - p.position.x, d.z - p.position.z),
          0,
          'YXZ'
        )
        p.scale.set(1, 1, ((1 - smooth(0.16, 0.66, a.change)) * len) / 10)
        p.visible = a.change < 0.64
      }
    )
  }
  for (let s of sides)
    q.piece(
      [0, 0, 0],
      (b) => {
        anchorChain(b, [0.76 * s, 0, 0], [s * 11.41, -4.41, 3.67], 0.84, 1.39, iron, true)
        b.at([s * 11.41, -4.51, 3.61], 0, () => {
          weight(b, 1.91, 3.47, ore, c, false)
          radial(b, 5, () => b.beam([0, 0, 1.26], [0, -1.31, 3.16], 0.79, 0.91, gilt, BRASS, 0.31))
        })
      },
      (p, a) => {
        p.position.copy(spindle.position)
        p.position.y += 1.41
        p.rotation.z = s * (0.19 + 0.11 * sin(a.t + s) + 0.48 * a.wind - 0.27 * a.fire + 0.31 * a.phase)
        p.rotation.y =
          s * (-0.37 + 0.18 * sin(a.t) + a.wind * 0.64 - a.fire * 0.81) +
          hingeAngle(a, a.t * 1.13, 1.13, a.phase)
        clearDeck(p, 0.16)
      }
    )
  let rng = random(538)
  for (let i = 0; i < 4; i++)
    q.piece(
      [0, 0, 0],
      (b) => {
        for (let j = 0; j < 36; j++) {
          let a = rng() * TAU,
            r = 5.31 + 2.23 * i + 4.41 * rng()
          b.at(
            around(a, r, rng() * 4.19),
            -a,
            () => {
              const x = 0.24 + rng() * 0.89
              if (j % 5 === 0) b.ring(zero, x, 0.24, 0.46, bronze, BRASS, 7, 'z')
              else
                b.block(
                  zero,
                  [x * 1.63, x * 0.69, x * 0.54],
                  j % 4 === 0 ? heat : ore,
                  j % 4 === 0 ? FIRE : ROCK,
                  0.091
                )
            },
            1,
            a
          )
        }
      },
      (p, a) => {
        p.visible = a.phase > 0.021
        p.rotation.y = a.t * (0.91 + 0.19 * i)
        p.position.y = 3.73 + i * 4.21 + 1.54 * sin(i + a.t)
        p.scale.setScalar(a.phase * (1 + 0.23 * a.wind))
      },
      q.body,
      false
    )
}
