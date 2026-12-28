// The two processing sites below the casting works have rotary drums.
// The five vertical furnaces load through a rotating collar. All shafts
// sit inside the circular footprint used by the authoritative survey.
import { PI, TAU, sin, random, tint, STONE, BRASS, FIRE, GLOW, CLOTH, zero, around, plus } from './form.js'
import { iron, black, bronze, boiler, hub } from './architecture.js'
const steel = 0x493935,
  oxide = 0x91482d,
  slag = 0x3f3032,
  graphite = 0x201d22
const cool = 0x525153,
  warped = 0x736054,
  amber = 0xff8c2f,
  hot = 0xff5411
const pair = [-1, 1]
export const POUR = 32

function shroud(b, w, y, z, rng, open) {
  const r = 0.56 * w,
    face = z + 0.14
  b.plate(
    [
      [-r, -4],
      [-r, y * 0.78],
      [-0.71 * r, y],
      [0.71 * r, y],
      [r, y * 0.78],
      [r, -4],
    ],
    z - 0.067,
    0.39,
    slag,
    STONE,
    0.039
  )
  b.block([0, y * 0.58, face + 0.021], [w * 0.73, y * 0.79, 0.164], black, BRASS, 0.05, 0.74)
  const n = open ? 5 : 3
  for (let j = 0; j < n; j++) {
    const x = ((j + 0.5) / n - 0.5) * w * 0.58
    const top = y * (0.58 + 0.18 * rng()),
      base = open ? -0.32 : y * 0.38
    b.block(
      [x, (base + top) * 0.5, face + 0.137],
      [w * (open ? 0.054 : 0.096), top - base, 0.16],
      open ? hot : cool,
      open ? POUR : BRASS,
      0.067
    )
  }
  for (let k of pair) {
    b.beam(
      [k * r * 0.917, -1, face],
      [k * r * 0.73, y * 0.92, face],
      0.13 * w,
      0.217 * w,
      steel,
      BRASS,
      0.88
    )
    b.beam(
      [k * r * 0.915, y * 0.15, face + w * 0.11],
      [k * r * 0.734, y * 0.81, face + w * 0.096],
      0.041 * w,
      0.06 * w,
      oxide,
      BRASS
    )
    b.block([k * 0.36 * w, y * 0.81, face + w * 0.11], [0.173 * w, 0.11 * y, 0.071 * w], bronze, BRASS)
  }
  for (let y0 of [0.29, 0.76, 0.91]) {
    const v = y * y0
    b.block([0, v, face + 0.23], [w * (1.08 - 0.17 * y0), 0.068 * y, 0.29], y0 < 0.8 ? iron : warped, BRASS)
    if (y0 > 0.9)
      b.block(
        [0, v, face + 0.419],
        [0.23 * w, 0.044 * y, 0.103],
        open ? amber : bronze,
        open ? FIRE : BRASS
      )
  }
}

export function footing(b, r, h, kind, x, z) {
  const rng = random(z * 3837 - x),
    deck = h * 0.087
  const y = Math.max(2.37, deck)
  b.lathe(
    zero,
    [
      [r * 0.934, y - 0.731],
      [r * 0.995, y - 0.386],
      [r * 1.003, y + 0.034],
      [r * 1.002, y + 0.42],
      [r * 0.917, y + 0.53],
      [r * 0.907, y - 0.12],
    ],
    [iron, bronze, steel, oxide, black],
    BRASS,
    24
  )
  b.lathe(
    zero,
    [
      [r * 0.783, y + 1.27],
      [r * 0.989, y + 0.639],
      [r * 0.994, y + 0.391],
    ],
    [graphite, warped],
    [STONE, BRASS],
    24
  )
  for (let j = 0; j < 12; j++)
    b.at(zero, (TAU * (j + 0.5)) / 12, () => {
      const w = Math.min(8.81, r * 0.33)
      shroud(b, w, y, r * 0.961, rng, kind !== 'crane' && j % 3 !== 0)
      if (j % 3 === 0) {
        // Encased flux taps descend alongside the shutter. The sleeves
        // are deliberately discontinuous where a repair has been made.
        for (let s of pair) {
          b.pipe(
            [
              [s * w * 0.46, y * 0.23, r * 0.98],
              [s * w * 0.46, y * 0.94, r * 0.991],
              [s * w * 0.46, y + 0.644, r * 0.982],
              [s * w * 0.46, y + 1.36, r * 0.83],
            ],
            0.16,
            bronze,
            BRASS,
            5
          )
          b.block([s * w * 0.46, y + 0.49, r * 0.985], [0.43, 0.513, 0.516], forgeColor(j), BRASS, 0.043)
        }
      }
    })
}
const forgeColor = (j) => (j % 2 ? black : steel)

function crown(b, h, r, rng) {
  const light = 0xff7832
  for (let i = 0; i < 10; i++) {
    const a = (TAU * i) / 10
    const span = r * (0.44 + rng() * 0.073)
    b.at(zero, a, () => {
      const y = h * (0.774 + rng() * 0.096)
      b.beam(
        [0, y, span],
        [0, h + 0.17 * r, 0.537 * r],
        0.142 * r,
        0.106 * r,
        i % 4 === 1 ? oxide : steel,
        BRASS,
        0.83
      )
      b.beam(
        [0, y + 0.029 * h, span + 0.061 * r],
        [0, h - 0.093 * r, 0.59 * r],
        0.038 * r,
        0.047 * r,
        bronze,
        BRASS,
        0.73
      )
      b.block([0, 0.942 * h, 0.566 * r], [0.203 * r, 0.084 * h, 0.123 * r], iron, BRASS, 0.11)
      if (i % 2) b.block([0, 0.936 * h, 0.636 * r], [0.117 * r, 0.013 * h, 0.031 * r], light, GLOW)
      b.block([0, h + 0.106 * r, 0.519 * r], [0.168 * r, 0.071 * r, 0.177 * r], tint(steel, 1.31), BRASS)
      if (i % 5 === 0) {
        // Flags were inspection streamers. A few trailing strips remain.
        const high = h + 0.397 * r
        b.beam([0, h, 0.52 * r], [0, high, 0.52 * r], 0.13, 0.144, iron, BRASS)
        const pt = (u, v) => [(u - 0.063) * r, high + v * r, 0.524 * r + r * 0.043 * sin(u * 13.41)]
        for (let k = 0; k < 7; k++) {
          let l = k * 0.067
          b.quad(
            pt(l, 0),
            pt(l + 0.067, 0),
            pt(l + 0.067, -0.143 + rng() * 0.033),
            pt(l, -0.13),
            0x962b1d,
            CLOTH,
            tint(oxide, 0.86)
          )
        }
      }
    })
  }
}

function race(b, r, h) {
  const y = h * 0.701
  // Hanger bolts for the stationary skirt stop below the loading race.
  b.lathe(
    [0, y, 0],
    [
      [r * 0.491, r * -0.151],
      [0.647 * r, r * -0.172],
      [r * 0.87, r * -0.159],
      [r * 0.877, r * -0.121],
      [0.593 * r, r * -0.106],
    ],
    [iron, black, oxide, bronze],
    BRASS,
    30
  )
  for (let j = 0; j < 15; j++)
    b.at(zero, (TAU * j) / 15, () => {
      const z = 0.84 * r
      b.beam(
        [0, h * 0.561, 0.647 * r],
        [0, y - 0.164 * r, z],
        0.121 * r,
        0.081 * r,
        tint(warped, 1.08),
        BRASS,
        0.477
      )
      b.block([0, y - 0.183 * r, z], [0.123 * r, 0.113 * r, 0.069 * r], steel, BRASS)
    })
}

function feed(b, r, rng) {
  b.lathe(
    zero,
    [
      [0.652, -0.069],
      [0.811, -0.067],
      [0.896, -0.049],
      [0.897, 0.058],
      [0.824, 0.084],
      [0.657, 0.068],
      [0.652, -0.069],
    ].map(([x, y]) => [x * r, y * r]),
    [black, bronze, iron, warped, steel, graphite],
    BRASS,
    40
  )
  for (let j = 0; j < 30; j++)
    b.at(zero, (TAU * j) / 30, () => {
      const edge = j % 3 === 2
      b.block(
        [0, 0, 0.901 * r],
        [r * (edge ? 0.114 : 0.086), r * (edge ? 0.181 : 0.141), r * 0.193],
        tint(edge ? oxide : warped, 0.91 + rng() * 0.19),
        BRASS,
        0.11,
        0.849
      )
      b.block(
        [0, 0.013 * r, 0.994 * r],
        [0.054 * r, 0.064 * r, 0.034 * r],
        edge ? amber : black,
        edge ? GLOW : BRASS
      )
      if (edge) {
        b.plate(
          [
            [-0.057 * r, 0],
            [-0.067 * r, 0.16 * r],
            [0.071 * r, 0.16 * r],
            [0.071 * r, 0.03 * r],
          ],
          r * 0.819,
          0.17 * r,
          steel,
          BRASS,
          0.09
        )
        b.block([0, 0.118 * r, r * 0.907], [0.094 * r, 0.033 * r, 0.071 * r], bronze, BRASS)
      }
    })
}

function rails(b, r, h) {
  const level = 0.572 * h
  const rings = 24
  b.lathe(
    [0, level, 0],
    [
      [0.56 * r, -0.19],
      [0.859 * r, -0.51],
      [0.867 * r, 0.14],
      [0.564 * r, 0.23],
    ],
    [iron, bronze, cool],
    BRASS,
    rings
  )
  for (let j = 0; j < rings; j++) {
    const t = (TAU * j) / rings
    const u = (TAU * (j + 1)) / rings
    if (j % 11 === 3 || j % 8 === 6) continue
    const p = around(t, 0.859 * r, level),
      end = around(u, 0.859 * r, level)
    b.beam(p, plus(p, [0, 1.33, 0]), 0.136, 0.149, oxide, BRASS)
    for (let h of [0.713, 1.278])
      b.beam(plus(p, [0, h, 0]), plus(end, [0, h, 0]), 0.13, 0.18, h < 1 ? iron : bronze, BRASS)
  }
}
export function kiln(b, ring, r, h, x, z) {
  const rng = random(x * 7373 + z)
  boiler(b, r * 0.74, h, iron)
  crown(b, h, r, rng)
  if (r > 14) rails(b, r, h)
  for (let i = 0; i < 3; i++) {
    const a = (i * TAU) / 3,
      height = h * (0.306 + rng() * 0.181)
    b.at(around(a, r * 0.717), a, () => {
      boiler(b, r * 0.275, height, steel, true, 0)
      b.pipe(
        [
          [0, 0.923 * height, 0],
          [0, height + 1.17, 0],
          [0, height + 2.64, -r * 0.124],
          [0, height + 3.11, -0.341 * r],
        ],
        0.079 * r,
        oxide,
        BRASS,
        9
      )
      for (let j of pair)
        b.beam(
          [j * 0.131 * r, 0.55 * height, 0.191 * r],
          [j * 0.111 * r, height, 0.174 * r],
          0.058 * r,
          0.071 * r,
          iron,
          BRASS
        )
    })
    const k = a + PI / 3
    // Broken furnace cladding reveals narrow waterfalls of molten feed.
    b.at(zero, k, () => {
      const low = h * 0.145,
        top = h * 0.497
      const back = 0.734 * r
      b.block([0, (low + top) * 0.5, back], [r * 0.323, top - low, 0.153 * r], black, BRASS, 0.16)
      const start = top - 0.04 * r
      for (let j = -3; j <= 3; j++) {
        const w = 0.039 * r * (0.71 + rng() * 0.72)
        const u = j * 0.032 * r
        const end = low + 0.39 * rng()
        b.beam(
          [u, start, back + 0.087 * r],
          [u * 0.96, end, back + 0.096 * r],
          w,
          0.017 * r,
          j % 2 ? 0xff5c0e : 0xf98f1a,
          POUR,
          0.72
        )
      }
      for (let s of pair) {
        b.block(
          [s * 0.181 * r, low + 0.39 * (top - low), back + 0.034 * r],
          [0.069 * r, 1.19 * (top - low), 0.191 * r],
          tint(warped, 0.89),
          BRASS,
          0.114,
          0.741
        )
        b.block(
          [s * 0.167 * r, low + 0.49 * (top - low), back + 0.132 * r],
          [0.036 * r, 0.96 * (top - low), 0.049 * r],
          iron,
          BRASS
        )
      }
      for (let y of [low + 0.031 * r, top - 0.049 * r, top, top + 0.093 * r]) {
        b.block(
          [0, y, back + 0.076 * r],
          [0.506 * r, 0.058 * r, 0.306 * r],
          y === top ? oxide : steel,
          BRASS,
          0.086
        )
      }
      for (let t of [0.34, 0.77]) {
        const y = low + (top - low) * t
        b.block([0, y, back + 0.147 * r], [0.357 * r, 0.044 * r, 0.096 * r], iron, BRASS)
        for (let s of pair)
          b.block([s * 0.129 * r, y, back + 0.196 * r], [0.036 * r, 0.061 * r, 0.042 * r], bronze, BRASS)
      }
      b.block(
        [0, low - 0.053 * r, back + 0.13 * r],
        [0.427 * r, 0.173 * r, 0.26 * r],
        oxide,
        BRASS,
        0.097,
        1.33
      )
      b.block([0, low + 0.034 * r, back + 0.171 * r], [0.369 * r, 0.019 * r, 0.21 * r], hot, FIRE)
    })
  }
  race(b, r, h)
  feed(ring, r, rng)
}

// A horizontal drum empties into an open catch pit. The cage and its
// stock rotate as a unit in two fixed bearings. No moving scenery
// crosses the space used by the party.
export function drumFrame(r, h) {
  return { rise: Math.max(h * 0.558, h * 0.091 + r * 0.858), hub: 0.57 * r }
}
export function foundryPit(b, drum, r, h, x, z) {
  const { rise: y, hub: d } = drumFrame(r, h)
  const rng = random(x * 33109 - z)
  const pool = h * 0.087 + 0.34
  b.disk([0, pool + 0.06, 0], r * 0.82, 0.39, graphite, BRASS, 24)
  b.disk([0, pool + 0.29, 0], r * 0.776, 0.096, 0xff5a17, POUR, 24)
  b.lathe(
    [0, pool, 0],
    [
      [r * 0.79, 0.31],
      [0.849 * r, 0.41],
      [0.92 * r, 0.377],
      [0.93 * r, 0.051],
      [0.827 * r, -0.146],
    ],
    [oxide, bronze, slateColor, iron],
    BRASS,
    20
  )
  for (let side of pair)
    b.at(zero, side > 0 ? 0 : PI, () => {
      // End frames stand beyond the drum, leaving a real gap at the pivot.
      for (let k of pair) {
        b.beam(
          [k * 0.547 * r, 0, 0.521 * r],
          [k * 0.276 * r, y, 0.651 * r],
          r * 0.191,
          0.218 * r,
          steel,
          BRASS,
          0.79
        )
        b.beam(
          [k * 0.592 * r, 0, 0.639 * r],
          [k * 0.292 * r, y, 0.749 * r],
          r * 0.073,
          0.068 * r,
          bronze,
          BRASS,
          0.846
        )
        b.pipe(
          [
            [k * 0.391 * r, 0.14 * h, 0.757 * r],
            [k * 0.357 * r, 0.387 * h, 0.763 * r],
            [k * 0.24 * r, y, 0.796 * r],
            [0, y, 0.796 * r],
          ],
          0.042 * r,
          oxide,
          BRASS,
          7
        )
        b.block([k * r * 0.41, 0.401 * h, 0.691 * r], [0.176 * r, 0.217 * h, 0.151 * r], iron, BRASS, 0.174)
        b.block([k * r * 0.41, 0.38 * h, 0.773 * r], [0.039 * r, 0.123 * h, 0.032 * r], amber, FIRE)
      }
      b.plate(
        [
          [-r * 0.356, y - 0.113 * r],
          [-0.331 * r, y + 0.196 * r],
          [-0.206 * r, y + 0.289 * r],
          [0.194 * r, y + 0.289 * r],
          [0.351 * r, y + 0.191 * r],
          [0.37 * r, y - 0.131 * r],
        ],
        d + 0.115 * r,
        0.174 * r,
        warped,
        BRASS,
        0.083
      )
      hub(b, [0, y, d + 0.223 * r], 0.241 * r, bronze, 'z', amber, 18)
      b.block([0, 0.077 * h, 0.936 * r], [0.541 * r, h * 0.28, 0.081 * r], iron, BRASS, 0.219, 0.783)
      for (let i = 0; i < 4; i++)
        b.block(
          [(i - 1.5) * r * 0.066, 0.129 * h, 0.984 * r],
          [r * 0.041, h * 0.114, 0.041 * r],
          i === 0 && side < 0 ? black : hot,
          FIRE
        )
    })
  b.disk([0, y, 0], 0.151 * r, 1.445 * r, black, BRASS, 14, 'z')
  drum.at(
    zero,
    0,
    () => {
      drum.lathe(
        zero,
        [
          [0.18, -0.47],
          [0.43, -0.436],
          [0.566, -0.357],
          [0.601, -0.276],
          [0.601, 0.29],
          [0.56, 0.374],
          [0.41, 0.448],
          [0.18, 0.457],
        ],
        [bronze, iron, oxide, graphite, bronze, iron, bronze],
        BRASS,
        18,
        'z'
      )
      for (let s of pair) {
        drum.lathe(
          [0, 0, s * 0.314],
          [
            [0.581, -0.065],
            [0.661, -0.049],
            [0.689, -0.041],
            [0.694, 0.031],
            [0.61, 0.056],
          ],
          [black, bronze, steel, warped],
          BRASS,
          18,
          'z'
        )
        drum.ring([0, 0, s * 0.438], 0.417, 0.114, 0.039, oxide, BRASS, 14, 'z')
      }
      for (let j = 0; j < 18; j++)
        drum.at(
          zero,
          0,
          () => {
            const c = tint(j % 3 ? warped : oxide, rng() * 0.31 + 0.81)
            drum.block([0, 0.606, 0], [0.156, 0.094, 0.451], c, BRASS, 0.032, 0.77)
            drum.block([0.097, 0.612, 0], [0.041, 0.031, 0.506], j % 3 ? hot : amber, FIRE)
            for (let k of pair) {
              drum.block([0, 0.696, k * 0.316], [0.097, 0.073, 0.143], j % 2 ? iron : bronze, BRASS)
              drum.block([0, 0.743, k * 0.316], [0.037, 0.026, 0.041], c, BRASS)
              drum.beam([0, 0.279, k * 0.459], [0, 0.591, k * 0.357], 0.04, 0.076, steel, BRASS)
            }
            if (j % 3 === 2) drum.block([0, 0.677, 0], [0.071, 0.054, 0.714], black, BRASS)
          },
          1,
          0,
          (j * PI) / 9
        )
    },
    r
  )
  for (let k of pair)
    b.at([k * 0.599 * r, 0, -0.654 * r], k * 0.331, () => {
      const high = h * (k > 0 ? 0.946 : 1.174)
      b.disk([0, 0.47 * high, 0], 0.161 * r, 1.06 * high, steel, BRASS, 10, 'y', 0)
      for (let dy of [0.18, 0.43, 0.61, 0.87, 0.953])
        b.disk([0, high * dy, 0], 0.187 * r, 0.07 * r, dy === 0.87 ? oxide : bronze, BRASS, 10, 'y', 0)
      for (let i of pair)
        b.block([i * 0.07 * r, 0.643 * high, 0.151 * r], [0.041 * r, 0.417 * high, 0.037 * r], hot, FIRE)
      b.disk([0, high, 0], 0.139 * r, 0.049 * r, hot, POUR, 10)
    })
  return y
}
const slateColor = 0x453437
