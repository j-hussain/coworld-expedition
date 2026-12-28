import { fold } from './fittings.js'
// Curved stone insulation is fitted to eight independently hinged ribs.
// Each slab is broken from a continuous surface, including the mortar,
// worn bevel, binder rods and the thin strip of heat below the fracture.
import {
  zero,
  around,
  plus,
  minus,
  mul,
  blend,
  random,
  cos,
  sin,
  PI,
  TAU,
  smooth,
  mix,
  tint,
  GLOW,
  BRASS,
  FIRE,
} from '../form.js'
import { iron, bronze, gold } from './metals.js'
import { hingeAngle, slate, gilt, radial, band, pin, lens, arcPlate } from './rig.js'
import { torus } from './parts.js'
const sides = [-1, 1]
const stone = 0xfff2d9,
  rim = 0xcd9952,
  carbon = 0x1a2032,
  ceramic = 0x95abb1,
  pale = 0xfff2d1,
  hot = 0xff7622
const R = 16.08,
  offset = [0, 0, -R]
const material = 23

// Convex half-space cut in angular coordinates. Keeping the sheet small
// lets us work in the tangent plane then project the outline to the casing.
function split(poly, normal, c) {
  const out = []
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i],
      b = poly[(i + 1) % poly.length]
    const x = a[0] * normal[0] + a[1] * normal[1] - c
    const y = b[0] * normal[0] + b[1] * normal[1] - c
    if (x <= 0) out.push(a)
    if ((x < 0 && y > 0) || (x > 0 && y < 0))
      out.push([mix(a[0], b[0], x / (x - y)), mix(a[1], b[1], x / (x - y))])
  }
  return out
}
function tessellate(b, rng, outline, sites, radius, tone) {
  for (const s of sites) {
    let region = outline
    for (const p of sites) {
      if (s === p) continue
      const n = [p[0] - s[0], p[1] - s[1]]
      region = split(region, n, 0.5 * (n[0] * (p[0] + s[0]) + n[1] * (p[1] + s[1])))
      if (region.length < 3) break
    }
    if (region.length < 3) continue
    const center = [0, 0]
    for (let p of region) {
      center[0] += p[0] / region.length
      center[1] += p[1] / region.length
    }
    const sample = ([x, y], r) => around(x, cos(y) * r, sin(y) * r)
    const elevation = radius + rng() * 0.134
    const row = (u, d) =>
      region.map(([x, y]) => sample([mix(center[0], x, u), mix(center[1], y, u)], elevation + d))
    const edge = [row(1, -1.19), row(0.999, -0.36), row(0.991, -0.112), row(0.947, -0.01)]
    const col = tint(tone, 0.92 + rng() * 0.12)
    b.join(edge, [iron, rng() > 0.73 ? rim : tint(col, 0.57), tint(col, 1.17)], [BRASS, material, material])
    const face = edge[3]
    const mid = sample(center, elevation + 0.031)
    for (let j = 0; j < face.length; j++) {
      const k = (j + 1) % face.length
      const light = tint(col, 1 + 0.047 * cos(j * 0.71))
      b.tri(mid, face[j], face[k], light, material, col, col)
      const a = blend(edge[2][j], face[j], 0.52)
      const d = blend(edge[2][k], face[k], 0.52)
      const length = Math.hypot(...minus(d, a))
      if (length > 1.71 && rng() < 0.16) {
        const p = blend(a, d, 0.67)
        b.beam(plus(p, mul(mid, 0.003)), blend(p, mid, 0.46), 0.047, 0.061, tint(col, 0.48), material, 0.16)
      }
      if (length > 0.8 && rng() < 0.41) {
        // A very thin leak of orange light on the cracked bevel.
        const p = mul(edge[2][j], 1.002),
          q = mul(edge[2][k], 1.002)
        b.pipe([p, q], [0.042, 0.021], 0xff9b32, FIRE, 4)
      }
    }
    b.cap(edge[0], tint(iron, 0.69), BRASS)
  }
}

function archPlate(b, rng, c) {
  const shell = [
    [-0.356, -0.391],
    [-0.329, -0.622],
    [0.329, -0.622],
    [0.356, -0.391],
  ]
  const sites = [
    [-0.257, -0.472],
    [-0.12, -0.56],
    [0.016, -0.45],
    [0.149, -0.581],
    [0.269, -0.51],
  ]
  tessellate(b, rng, shell, sites, R + 0.061, stone)
  for (let s of sides) {
    // The triangular port occupies the opening, recessed within the skirt.
    const lip = [
      [0.327, -0.619],
      [0.227, -0.846],
      [0.107, -0.97],
      [0.192, -0.678],
    ].map(([u, v]) => [u * s, v])
    tessellate(
      b,
      rng,
      lip,
      [
        [s * 0.27, -0.719],
        [s * 0.14, -0.829],
      ],
      R + 0.063,
      stone
    )
  }
  b.at(
    [0, -11.914, 11.27],
    0,
    () => {
      // Recessed three-sided nozzle. Successively narrower bronze lips
      // mask much of the bright interior until it is seen from underneath.
      const span = 4.21
      const path = [
        [-span, 2.69],
        [span, 2.69],
        [2.74, 0.27],
        [0.43, -4.36],
        [-0.43, -4.36],
        [-2.74, 0.27],
      ]
      const taper = (k, z) => path.map(([x, y]) => [x * k, (y - 0.39) * k + 0.39, z])
      const levels = [
        taper(1, -0.87),
        taper(1, 0.23),
        taper(0.926, 0.54),
        taper(0.866, 0.54),
        taper(0.819, 0.317),
        taper(0.783, 0.12),
        taper(0.68, 0.16),
        taper(0.62, -0.06),
        taper(0.589, -0.14),
        taper(0.537, -0.32),
        taper(0.49, -0.29),
        taper(0.39, -0.52),
      ]
      b.join(
        levels,
        [iron, ceramic, pale, stone, carbon, iron, rim, bronze, iron, hot, gilt],
        [BRASS, material, material, material, BRASS, BRASS, BRASS, BRASS, BRASS, FIRE, BRASS]
      )
      b.cap(levels[0], iron, BRASS)
      b.cap(levels.at(-1), 0xff8528, FIRE)
      for (let j of sides) {
        b.beam([j * 0.71, 0.43, -0.43], [j * 0.43, -0.94, -0.37], 0.21, 0.29, bronze, BRASS)
        b.beam([j * 3.41, 2.4, 0.56], [j * 2.73, 1.37, 0.56], 0.109, 0.106, bronze, BRASS)
        b.block([j * 0.274, 1.23, -0.16], [0.26, 1.29, 0.56], bronze, BRASS, 0.063)
      }
      b.beam([0, 0.61, -0.33], [0, -0.98, -0.31], 0.097, 0.163, 0xffd16d, GLOW)
    },
    1,
    0.73
  )
}

function armour(b, num, c) {
  const rng = random(471 + num * 916)
  const sites = []
  for (let j = 0; j < 6; j++)
    for (let i = 0; i < 3; i++) {
      sites.push([-0.36 + 0.241 * (i + 0.17 + rng() * 0.66), -0.42 + 0.271 * (j + 0.17 + rng() * 0.66)])
    }
  tessellate(
    b,
    rng,
    [
      [-0.36, -0.39],
      [0.36, -0.39],
      [0.361, 0.73],
      [0.27, 1.18],
      [-0.27, 1.18],
      [-0.361, 0.73],
    ],
    sites,
    R,
    stone
  )
  archPlate(b, rng, c)
  // Lap-jointed meridian strips run into the emitter beneath each
  // triangular port. Their different lengths mark the two cutting banks.
  for (const s of sides)
    b.at(
      zero,
      0,
      () => {
        const h = num % 2 ? 10.94 : 13.66
        fold(
          b,
          [
            [-7.81, 0.29, 0.67, 14.83],
            [-5.21, 0.43, 1.51, 15.93],
            [-2.27, 1.16, 2.49, 16.46],
            [0.06, 1.96, 3.27, 16.31],
            [3.91, 2.87, 4.21, 15.73],
            [6.86, 2.69, 3.99, 14.79],
            [10.19, 1.24, 2.83, 12.94],
            [h, 0.21, 0.51, Math.sqrt(R * R - h * h)],
          ],
          carbon,
          rim
        )
        b.beam([0.66, -5.16, 16.11], [1.34, -2.36, 16.56], 0.14, 0.13, c, FIRE, 0.23)
      },
      [s, 1, 1]
    )
  for (let side of sides) {
    b.at(zero, side * 0.369, () => {
      b.ring(zero, R - 0.21, 0.93, 0.61, carbon, BRASS, 24, 'x', 0.446, 2.42)
      b.ring(zero, R - 0.11, 0.29, 0.089, c, FIRE, 31, 'x', 0.46, 2.42)
      for (let j = 0; j < 7; j++) {
        const v = -0.76 + j * 0.24
        b.at(
          [0, sin(v) * 15.89, cos(v) * 15.89],
          0,
          () => {
            b.block(zero, [0.69, 0.82, 0.73], bronze, BRASS, 0.091)
            b.block([0, 0, 0.36], [0.41, 0.59, 0.21], iron, BRASS, 0.074)
          },
          1,
          -v
        )
      }
    })
  }
  for (let [theta, rimWidth] of [
    [-0.351, 1.14],
    [0.278, 0.64],
    [0.826, 0.84],
  ]) {
    const d = cos(theta) * (R + 0.47),
      h = sin(theta) * (R + 0.47)
    b.at([0, h, 0], 0, () => {
      arcPlate(b, -0.388, 0.388, d, 2.07, rimWidth, 0x263144, 14)
      arcPlate(b, -0.392, 0.392, d + 0.076, 0.31, rimWidth * 0.71, slate, 14)
      arcPlate(b, -0.391, 0.391, d + 0.131, 0.27, 0.079, rim, 14)
      for (let side of sides) {
        b.at(zero, side * 0.299, () => {
          b.block([0, 0, d], [1.61, 1.79, 1.07], rim, BRASS, 0.19, 0.96)
          b.block([0, 0.03, d + 0.47], [0.91, 0.92, 0.31], bronze, BRASS, 0.09)
          for (let y of sides) pin(b, [0, 0.26 * y, d + 0.67], 0.119, iron)
        })
      }
    })
  }
  // The interior lining becomes the underside of two stacked discs once
  // the rows swing out and rotate as an independent cutting system.
  for (let side of sides)
    b.at(zero, side * 0.19, () => {
      b.ring(zero, 14.87, 1.05, 0.69, bronze, BRASS, 24, 'x', 0.47, 2.39)
      b.ring(zero, 13.94, 0.27, 0.21, c, FIRE, 24, 'x', 0.47, 2.39)
    })
  for (let j = 0; j < 9; j++) {
    const theta = -0.791 + j * 0.21
    const d = cos(theta) * 14.41
    b.at([0, sin(theta) * 14.41, 0], 0, () => {
      arcPlate(b, -0.36, 0.36, d, 1.23, 0.64, bronze, 9)
      if (j % 2 === 0) arcPlate(b, -0.31, 0.31, d - 1.31, 0.24, 0.19, c, 9, FIRE)
    })
  }
}

function spine(b, c) {
  // Coaxial accelerator, ceramic insulators, old injection shutters and
  // access races. Visible between the seams long before the second phase.
  b.disk(zero, 2.07, 29.71, iron, BRASS, 24)
  b.lathe(
    [0, -12.1, 0],
    [
      [0, -6.36],
      [0.61, -6.36],
      [0.97, -5.97],
      [1.27, -3.79],
      [1.11, -3.01],
      [2.46, -2.1],
      [1.96, 2],
    ],
    [c, hot, gilt, bronze, iron, bronze],
    [GLOW, FIRE, BRASS, BRASS, BRASS, BRASS],
    14
  )
  radial(b, 13, (k) => {
    for (let s of sides) {
      b.beam([0, s * 13.19, 2.16], [0, s * 4.17, 4.83], 0.39, 0.43, bronze, BRASS, 0.93)
      b.beam([0, s * 13.14, 2.41], [0, s * 4.24, 5.11], 0.21, 0.71, c, GLOW, 0.91)
    }
    b.beam([0, -16.11, 1.73], [0, 11.61, 1.87], 0.43, 0.61, k % 2 ? bronze : c, k % 2 ? BRASS : FIRE)
  })
  for (let j = 0; j < 13; j++) {
    const y = (j - 6) * 1.86,
      r = 2.61 + 2.14 * cos(0.23 * (j - 6))
    band(b, [0, y, 0], r, 0.71, j % 2 ? bronze : iron, c, 'y', 23)
  }
  for (let s of sides) {
    for (let t of [0.17, 0.47, 0.81, 1.03]) {
      const r = 12.47 * cos(t)
      b.ring([0, s * 13.16 * sin(t), 0], r, 1.46, 0.61, bronze, BRASS, 48)
      b.ring([0, s * 13.16 * sin(t) - 0.41, 0], r + 0.047, 0.139, 0.091, hot, FIRE, 48)
    }
    b.at([0, s * 11.61, 0], 0, () => {
      b.ring(zero, 6.86, 2.46, 0.91, iron, BRASS, 35)
      radial(b, 16, (i) => {
        const a = [0, 0, 5.86],
          u = [0, -s * 2.97, 9.46]
        b.beam(a, u, 0.57, 0.43, i % 2 ? rim : carbon, BRASS)
        b.block([0, -s * 0.51, 6.41], [1.06, 1.37, 1.19], i % 2 ? bronze : iron, BRASS, 0.13)
      })
    })
  }
  b.at([0, -15.1, 0], 0, () =>
    radial(b, 12, () => {
      b.block([0, 0.12, 1.89], [0.39, 5.19, 0.41], c, FIRE, 0.06)
      b.block([0.29, 0.23, 2.12], [0.21, 3.66, 0.21], gold, BRASS)
    })
  )
}
export function sphere(q, c) {
  q.tall = 37.4
  q.pivot = 12.41
  q.float = 0.36
  q.settle = 0.11
  const carriage = q.piece([0, 19.1, 0], null, (p, a) => {
    const drop = 1 - smooth(0.04, 0.94, a.birth)
    p.position.y =
      20.79 +
      19.41 * drop -
      1.66 * a.phase -
      0.74 * a.stun +
      0.29 * sin(a.t * 0.73) +
      0.81 * a.wind -
      0.56 * a.fire
    p.rotation.set(0.061 * sin(a.t * 0.36), a.t * 0.114 + a.wind * 0.11, 0.053 * sin(a.t * 0.33), 'YXZ')
    q.pivot = p.position.y - 7.44 + 5 * a.phase
  })
  q.emitter = q.piece(
    zero,
    (b) => spine(b, c),
    (p, a) => {
      p.rotation.y = -a.t * 0.34
      p.rotation.x = 0.46 * sin(a.t * 0.81) * a.phase
      p.rotation.z = a.phase * (0.97 + 0.39 * sin(a.t * 1.19))
      p.position.y = 1.21 * a.wind - 1.06 * a.fire
    },
    carriage
  )
  q.ports = []
  for (let i = 0; i < 8; i++) {
    const odd = i % 2 === 1,
      hand = odd ? -1 : 1
    const panel = q.piece(
      zero,
      (b) => b.at(offset, 0, () => armour(b, i, c)),
      (p, a) => {
        const k = smooth(0.079 + (odd ? 0.156 : 0.0), 0.903, a.change)
        const theta = (i * PI) / 4 + hand * (k * 0.24 + hingeAngle(a, a.t * 0.56, 0.56, k))
        const stop = 1 - smooth(0.18, 1, a.birth)
        const distance =
          R +
          0.21 +
          1.04 * a.wind +
          1.29 * a.fire +
          4.63 * k +
          7.49 * stop +
          3.73 * sin(PI * k) +
          1.37 * (1 - k)
        const bank = (0.36 + 0.16 * sin(a.t * 0.74 + i)) * k + 0.52 * sin(PI * k)
        const latch = sin(PI * smooth(0.72, 1, k))
        p.position.set(
          ...around(theta, distance, hand * k * (9.87 + 1.37 * sin(a.t * 1.11) - 0.86 * latch))
        )
        p.rotation.set(-hand * (PI / 2 - bank * 0.43) * k, theta, 0.14 * hand * a.wind + bank * hand, 'YXZ')
      },
      carriage
    )
    q.ports.push(panel)
  }
  for (let j = 0; j < 3; j++)
    q.piece(
      zero,
      (b) => {
        const r = 6.89 + j * 2.29
        torus(b, r, 0.79, j === 2 ? ceramic : bronze, c, 18)
        b.ring(zero, r + 0.29, 0.13, 0.31, hot, FIRE, 48, 'z')
        for (let k = 0; k < 6; k++)
          b.at(
            zero,
            0,
            () =>
              b.at([0, r, 0], 0, () => {
                b.block(zero, [1.79, 1.23, 1.48], carbon, BRASS, 0.22)
                lens(b, [0, 0, 0.71], 0.81, bronze, c, true)
              }),
            1,
            0,
            (k * TAU) / 6
          )
      },
      (p, a) => {
        p.rotation.set(
          PI * 0.5 + j * 0.54 + a.phase * 0.71,
          a.t * (0.29 + j * 0.031) + j * 0.49 * a.wind,
          a.t * 0.41 + j * PI * 0.31
        )
        p.position.y = sin(j * 1.57 + a.t * 0.37) * a.phase * 4.77
      },
      carriage
    )
}
