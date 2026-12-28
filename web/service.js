// Induction hatches. A repair pad is open to traffic from every direction.
// Its three suspended coils share a rotor, with an open sightline down the
// centre. The inset rails share the survey height of the driving surface.
import {
  Form,
  group,
  TAU,
  zero,
  sin,
  tint,
  clamp,
  smooth,
  BRASS,
  GLOW,
  ENAMEL,
  STONE,
  WET,
  GLASS,
} from './form.js'
import { floorAt, deck, pavement } from './ground.js'
import { iron, black, bronze, gold, cream, boulder, copper, standard } from './architecture.js'

function inset(b, lo, hi, y, c, f, n, a = 0, e = TAU) {
  b.lathe(
    zero,
    [
      [hi, 0.009],
      [hi, y - 0.014],
      [hi - 0.014, y],
      [lo, y],
      [lo, 0.01],
    ],
    [iron, tint(c, 1.13), c, black],
    [BRASS, f, f, BRASS],
    n,
    'y',
    a,
    e
  )
}

// Adopt the deck gradient on the high capital crossing. The sculpted
// hillside installations are on level shelves in the elevation survey.
function bed(b, [x, z], flexible) {
  const y = floorAt(x, z),
    raised = Number.isFinite(deck(x, z))
  if (!raised && !flexible) return
  const h = (u, v) => Math.max(pavement(u, v), deck(u, v))
  for (let i = 0; i < b.p.length; i += 3) {
    const u = x + b.p[i],
      v = z + b.p[i + 2]
    b.p[i + 1] += h(u, v) - y
  }
  // Recalculate faceted normals after fitting the individual panel vertices.
  const p = b.p
  for (let i = 0; i < p.length; i += 9) {
    const a = p[i + 3] - p[i],
      c = p[i + 4] - p[i + 1],
      d = p[i + 5] - p[i + 2]
    const e = p[i + 6] - p[i],
      f = p[i + 7] - p[i + 1],
      g = p[i + 8] - p[i + 2]
    const u = c * g - d * f,
      v = d * e - a * g,
      w = a * f - c * e
    const k = 127 / (Math.hypot(u, v, w) || 1)
    for (let j = i; j < i + 9; j += 3) {
      b.n[j] = u * k
      b.n[j + 1] = v * k
      b.n[j + 2] = w * k
    }
  }
}

export function station(base, live, color, rng, site, r) {
  const stone = tint(boulder[r], 1.32),
    metal = copper[r]
  base.lathe(
    zero,
    [
      [4.02, -0.33],
      [4.01, 0.013],
      [3.87, 0.036],
      [3.63, 0.036],
      [3.5, 0.043],
      [0, 0.041],
    ],
    [stone, tint(stone, 1.31), stone, bronze, black],
    [STONE, STONE, STONE, BRASS, WET],
    48
  )
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12,
      e = (TAU * (i + 1)) / 12
    inset(base, 3.06, 3.47, 0.087, tint(metal, 0.83 + rng() * 0.42), BRASS, 4, a + 0.013, e - 0.013)
    inset(base, 0.93, 2.81, 0.088, tint(iron, 0.78 + rng() * 0.67), WET, 4, a + 0.014, e - 0.014)
    inset(base, 1.51, 1.54, 0.101, bronze, BRASS, 4, a + 0.035, e - 0.035)
    base.at(zero, a, () => {
      base.block([0, 0.077, 2.18], [0.066, 0.026, 1.18], metal, BRASS)
      base.block([0, 0.071, 3.17], [0.11, 0.051, 0.34], iron, BRASS)
    })
    inset(live, 2.847, 2.991, 0.119, color, GLOW, 5, a + 0.014, e - 0.014)
    if (i % 4 === 0)
      live.at(zero, a, () => {
        for (let j = 0; j < 3; j++)
          live.block([0, 0.115, 2.54 - j * 0.224], [0.42 - j * 0.101, 0.016, 0.072], color, GLOW)
      })
  }
  base.disk([0, 0.048, 0], 0.92, 0.094, metal, BRASS, 24)
  base.disk([0, 0.089, 0], 0.72, 0.069, black, BRASS, 24)
  live.ring([0, 0.127, 0], 0.65, 0.063, 0.021, color, GLOW, 32)
  live.ring([0, 0.128, 0], 0.39, 0.045, 0.023, color, GLOW, 24)
  bed(base, site.pos, false)
  bed(live, site.pos, false)
}

export function cradle(parent, mat, color, r) {
  const rotary = group(parent)
  const body = new Form(),
    power = new Form()
  const metal = copper[r],
    shell = tint(cream, r === 2 ? 0.61 : r === 0 ? 0.96 : 0.81)
  body.lathe(
    zero,
    [
      [1.41, -0.03],
      [1.73, -0.18],
      [1.91, -0.18],
      [2.18, -0.07],
      [2.18, 0.33],
      [2.08, 0.48],
      [1.7, 0.53],
      [1.51, 0.41],
      [1.41, -0.03],
    ],
    [black, gold, metal, iron, metal, bronze, iron, black],
    BRASS,
    32
  )
  for (let y of [0.021, 0.29]) body.ring([0, y, 0], 2.25, 0.074, 0.093, bronze, BRASS, 36)
  power.ring([0, -0.052, 0], 1.52, 0.135, 0.056, color, GLOW, 36)
  for (let i = 0; i < 3; i++) {
    const a = (i * TAU) / 3
    body.at(zero, a, () => {
      // Ceramic split shell and winding, with a recessed inspection port.
      body.lathe(
        zero,
        [
          [1.83, -0.06],
          [2.56, -0.46],
          [2.92, -0.35],
          [3.2, -0.11],
          [3.25, 0.78],
          [3.07, 1.15],
          [2.65, 1.34],
          [2.39, 1.31],
          [2.08, 0.34],
          [1.8, 0.33],
        ],
        [iron, metal, bronze, iron, black, metal, bronze, iron, metal],
        BRASS,
        9,
        'y',
        -0.47,
        0.47
      )
      for (let sign of [-1, 1]) {
        body.at(zero, 0.269 * sign, () => {
          body.lathe(
            zero,
            [
              [2.37, -0.49],
              [2.61, -0.66],
              [2.81, -0.65],
              [3.36, -0.15],
              [3.48, 0.78],
              [3.19, 1.34],
              [2.69, 1.61],
              [2.45, 1.55],
              [2.14, 0.58],
              [2.17, 0.15],
            ],
            [metal, gold, shell, shell, shell, shell, bronze, iron, metal],
            [BRASS, BRASS, ENAMEL, ENAMEL, ENAMEL, ENAMEL, BRASS, BRASS, BRASS],
            5,
            'y',
            -0.168,
            0.168
          )
          body.ring([0, 0.37, 0], 3.48, 0.14, 0.121, metal, BRASS, 6, 'y', -0.169, 0.169)
          body.ring([0, 0.49, 0], 3.49, 0.13, 0.047, gold, BRASS, 6, 'y', -0.17, 0.17)
          body.at(zero, 0.129 * sign, () => {
            body.disk([0, 0.04, 3.39], 0.115, 0.137, black, BRASS, 8, 'z')
          })
        })
        const q = 0.48 * sign
        body.pipe(
          [
            [q, 1.27, 2.89],
            [q, 1.67, 2.81],
            [q, 1.71, 2.63],
            [q, 1.48, 2.42],
            [q, 0.46, 1.68],
          ],
          0.061,
          bronze,
          BRASS,
          6
        )
      }
      body.ring([0, 0.23, 3.21], 0.427, 0.12, 0.37, metal, BRASS, 17, 'z')
      body.disk([0, 0.23, 3.34], 0.316, 0.095, black, GLASS, 17, 'z')
      body.ring([0, 0.23, 3.39], 0.26, 0.031, 0.056, gold, BRASS, 17, 'z')
      body.lathe(
        [0, 0, 2.63],
        [
          [0.22, -0.89],
          [0.39, -0.73],
          [0.39, -0.56],
          [0.52, -0.51],
          [0.52, -0.25],
        ],
        [metal, black, gold, iron],
        BRASS,
        12
      )
      for (let j = -1; j < 2; j++)
        body.beam(
          [j * 0.17, 0.92, 3.13],
          [j * 0.17, 1.8 + Number(!j) * 0.7, 3.29],
          0.088,
          0.16,
          metal,
          BRASS,
          0.46
        )
      body.ring([0, 0.56, 0], 2.62, 0.38, 0.27, black, BRASS, 8, 'y', 0.44, 1.66)
      body.ring([0, 0.6, 0], 2.66, 0.15, 0.072, gold, BRASS, 8, 'y', 0.412, 1.68)
      for (let j = 0; j < 8; j++)
        body.at(zero, 0.55 + 0.14 * j, () => {
          body.block(
            [0, 0.38, 2.38],
            [0.131, 0.79, 0.59],
            j % 4 ? metal : standard[r],
            j % 4 ? BRASS : ENAMEL,
            0,
            0.68
          )
        })
    })
    power.at(zero, a, () => {
      power.ring([0, -0.697, 2.63], 0.419, 0.063, 0.122, color, GLOW, 16)
      power.disk([0, -0.89, 2.63], 0.211, 0.044, color, GLOW, 12)
      power.disk([0, 0.23, 3.43], 0.153, 0.084, color, GLOW, 12, 'z')
      power.ring([0, 0.133, 0], 2.205, 0.06, 0.089, color, GLOW, 10, 'y', 0.45, 1.645)
      // A broken vertical strip reads as a projection even at a low angle.
      for (let j = 0; j < 4; j++)
        power.beam([0, -1.14 - j * 0.31, 2.63], [0, -1.32 - j * 0.31, 2.63], 0.036, 0.044, color, GLOW)
      power.beam([0, 1.47, 3.44], [0, 2.56, 3.44], 0.055, 0.061, color, GLOW, 0.47)
    })
  }
  body.build(rotary, mat)
  const lit = power.build(rotary, mat, false)
  return (active, cast, t, subTick = 0) => {
    const phase = cast ? clamp((cast.elapsed + subTick) / cast.wind) : 0
    const f = smooth(0, 1, phase)
    lit.visible = active
    rotary.position.y = 6.72 + 0.144 * sin(t * 1.67) - 0.227 * sin(phase * TAU * 0.5)
    rotary.rotation.y = t * 0.179 + (TAU / 3) * f
  }
}

// A recessed magazine. Its rim is fixed to the particular hillside this
// seed picked. The carrier sinks into the hatch as a chassis approaches.
export function cache(base, live, color, rng, site, r) {
  const stone = boulder[r],
    metal = copper[r]
  base.lathe(
    zero,
    [
      [1.96, -0.62],
      [1.96, 0.052],
      [1.85, 0.081],
      [1.55, 0.086],
      [1.49, 0.102],
      [1.23, 0.091],
      [1.07, 0.099],
      [0.85, 0.071],
      [0.61, 0.11],
      [0.31, 0.116],
      [0, 0.122],
    ],
    [stone, stone, metal, bronze, iron, gold, black, iron, black, metal],
    [STONE, STONE, BRASS, BRASS, BRASS, BRASS, WET, BRASS, WET, BRASS],
    32
  )
  for (let j = 0; j < 8; j++) {
    const a = (TAU * j) / 8
    base.at(zero, a, () => {
      base.block([0, 0.092, 1.64], [0.28, 0.064, 0.42], iron, BRASS)
      base.block([0, 0.121, 1.71], [0.103, 0.039, 0.17], bronze, BRASS)
      base.block([0.16, 0.108, 0.84], [0.038, 0.082, 0.56], bronze, BRASS)
    })
    inset(live, 1.27, 1.43, 0.164, color, GLOW, 5, a + 0.044, a + TAU / 8 - 0.044)
    live.at(zero, a, () => live.block([0, 0.152, 0.55], [0.062, 0.06, 0.23], color, GLOW))
  }
  live.disk([0, 0.16, 0], 0.23, 0.042, color, GLOW, 16)
  bed(base, site.pos, true)
  bed(live, site.pos, true)
}

export function magazine(parent, mat, color, r) {
  const b = new Form(),
    metal = copper[r],
    shell = tint(cream, r === 2 ? 0.64 : 0.85)
  b.lathe(
    zero,
    [
      [0.73, -0.91],
      [0.73, 0.54],
      [0.94, 0.62],
      [0.94, 0.77],
      [0.82, 0.83],
      [0.59, 0.83],
      [0.46, 1.14],
      [0.31, 1.32],
      [0, 1.32],
    ],
    [iron, bronze, black, metal, gold, iron, metal, black],
    BRASS,
    20
  )
  b.ring([0, 0.87, 0], 0.617, 0.057, 0.078, color, GLOW, 24)
  b.ring([0, 0.45, 0], 0.91, 0.224, 0.15, metal, BRASS, 20)
  b.ring([0, 0.536, 0], 0.89, 0.093, 0.037, gold, BRASS, 20)
  for (let i = 0; i < 4; i++) {
    const a = (i * TAU) / 4
    b.at(zero, a, () => {
      b.lathe(
        zero,
        [
          [0.87, 0.566],
          [0.99, 0.761],
          [0.98, 1.17],
          [0.763, 1.344],
          [0.57, 1.299],
          [0.52, 0.93],
          [0.6, 0.7],
        ],
        [metal, shell, shell, gold, iron, metal],
        [BRASS, ENAMEL, ENAMEL, BRASS, BRASS, BRASS],
        5,
        'y',
        -0.376,
        0.376
      )
      b.block([0, 0.865, 0.968], [0.27, 0.34, 0.066], iron, BRASS, 0.02)
      b.disk([0, 0.94, 1.017], 0.076, 0.045, color, GLOW, 8, 'z')
      b.at(zero, 0.786, () => {
        b.lathe(
          [0, 0, 0.771],
          [
            [0.13, 0.68],
            [0.197, 0.83],
            [0.19, 1.37],
            [0.14, 1.51],
            [0.107, 1.59],
            [0, 1.59],
          ],
          [metal, color, metal, gold, black],
          [BRASS, GLASS, BRASS, BRASS, BRASS],
          9
        )
        b.ring([0, 1.12, 0.771], 0.206, 0.05, 0.049, color, GLOW, 12)
        b.block([0, 0.494, 0.84], [0.16, 1.29, 0.118], bronze, BRASS, 0.039)
        b.block([0, 0.763, 0.897], [0.059, 0.51, 0.048], color, GLOW)
      })
    })
  }
  b.lathe(
    [0, 1.21, 0],
    [
      [0.25, -0.08],
      [0.414, 0.271],
      [0.4, 0.57],
      [0.35, 0.63],
      [0, 0.63],
    ],
    [iron, metal, bronze, black],
    BRASS,
    12
  )
  b.ring([0, 1.63, 0], 0.418, 0.068, 0.092, color, GLOW, 12)
  for (let i = 0; i < 3; i++)
    b.ring([0, 1.965 + 0.31 * i, 0], 0.36 - i * 0.089, 0.052, 0.051, color, GLOW, 6)
  return b.build(parent, mat)
}

export function present(mover, active, site, team, t, id, subTick, actors) {
  mover.visible = active
  if (!active) return
  let inv = 1
  for (let i = 0; i < team.length; i++) {
    const p = team[i],
      pos = actors?.[i]?.root.position
    const range = Math.hypot((pos?.x ?? p.pos[0]) - site[0], (pos?.z ?? p.pos[1]) - site[1])
    inv = Math.min(inv, smooth(2.52, 5.55, range))
    const c = p.cast
    if (c?.op === 'use' && c.target === id)
      inv = Math.min(inv, 1 - smooth(0.08, 0.96, (c.elapsed + subTick) / c.wind))
  }
  mover.visible = inv > 0.04
  mover.position.y = (inv - 1) * 3.22 + 0.047 * sin(t * 1.71 + id)
  mover.rotation.y = t * 0.29 + (1 - inv) * 0.52
}
