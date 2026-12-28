// Monuma's six elevated corridors use the original surveyed spring lines.
// Two carried water, two served the traffic lifts and the oldest two have
// been stripped back to the dressed shell. Each breach has a jagged return.
import { PI, sin, cos, random, zero, tint, mix, STONE, BRASS, GLOW, WET } from './form.js'
import { drape } from './pennons.js'
import { ground } from './ground.js'
import { iron, bronze, black, cable, hub } from './architecture.js'
import { cypress, hanging, spray } from './foliage.js'

const lime = 0xb8a285,
  slate = 0x564d49,
  nacre = 0xcdb997,
  green = 0x42574c,
  copper = 0x71402d
const ironwork = 0x453c3b,
  patina = 0x2c4948,
  warm = 0xe48843,
  lamp = 0x76dcdc
const sides = [-1, 1]
const styles = {
  202: { stone: 0x9d8b74, channel: true, drift: 0x64732e, strip: 0x8a201b },
  76: { stone: 0x847267, lift: true, drift: 0xb44b15, strip: 0x7d261a },
  200: { stone: 0x8a715f, drift: 0x794321, strip: 0xab4e21 },
  304: { stone: 0x9f8667, lift: true, drift: 0x663016, strip: 0x8b1e18 },
  328: { stone: 0x817163, channel: true, drift: 0x9c6f24, strip: 0x93421b },
  206: { stone: 0x736964, drift: 0x59581e, strip: 0x802917 },
}

// The contact pad is small enough to remain inside the collision footing.
// Rounded, water-stained buttresses carry a broader yoke at the spring line.
function plinth(b, u, H, style, rng, broken) {
  const top = -0.495 * u
  const w = 0.163 * u,
    d = 0.178 * u
  const color = style.stone
  const reach = Math.max(0.18, H + top)
  const height = reach + 7.4
  const pad = (y, h, a, r, c, f = STONE) => b.block([0, y, 0], [w * a, h, d * r], c, f, 0.067)
  b.block([0, top - height * 0.5, 0], [w, height, d], tint(color, 0.78), STONE, 0.18, 0.86)
  pad(-H + 0.416, 2.67, 1.08, 1.07, slate)
  pad(-H + 1.71, 0.28, 1.08, 1.07, lime)
  pad(top - 0.57, 1.46, 1.1, 1.17, color)
  pad(top - 0.783, 0.29, 1.141, 1.22, slate)
  pad(top + 0.17, 0.46, 1.28, 1.31, lime)
  for (const s of sides) {
    if (reach > 4.7) {
      const h = reach - 3.09
      b.block([0, -H + 1.71 + h * 0.5, s * 0.481 * d], [0.622 * w, h, 0.132 * d], slate, STONE, 0.081, 0.81)
      for (const v of sides) {
        b.beam(
          [s * w * 0.44, -H - 3, v * 0.397 * d],
          [s * w * 0.403, top - 0.28, v * 0.36 * d],
          0.179 * w,
          0.244 * d,
          color,
          STONE,
          0.741
        )
        b.beam(
          [v * 0.243 * w, -H + 1.81, s * 0.55 * d],
          [v * 0.203 * w, top - 1.39, s * 0.51 * d],
          w * 0.077,
          0.082 * d,
          tint(color, 1.2),
          STONE
        )
      }
      const hv = top - reach * 0.48
      if (s > 0) pad(hv, 0.676, 0.997, 1.14, bronze, BRASS)
      if (style.channel) {
        for (let j of [-1, 1]) {
          const x = j * w * 0.149
          b.pipe(
            [
              [x, -H - 1, s * d * 0.498],
              [x, hv, s * 0.533 * d],
              [x, top - 1, s * d * 0.46],
            ],
            0.291,
            j === 1 ? patina : copper,
            BRASS,
            6
          )
          b.block([x, hv, s * 0.573 * d], [0.96, 0.79, 0.43], bronze, BRASS, 0.097)
        }
      }
    }
    b.at([0, top + 0.43, s * 0.62 * d], s === 1 ? 0 : PI, () => {
      b.plate(
        [
          [-0.35 * w, -0.21],
          [0, -1.06],
          [0.35 * w, -0.21],
          [0.27 * w, 0.59],
          [-0.3 * w, 0.71],
        ],
        0,
        0.43,
        bronze,
        BRASS,
        0.1
      )
      if (reach > 4.1 && rng() < 0.67)
        hanging(b, [0.07 * w, 0.79, 0.29], w * 0.81, Math.min(reach * 0.66, 6.21), style.drift, rng, 7)
    })
  }
  // The pier carries the springers on either side, including at both ends.
  b.block([0, top * 0.5, 0], [u * 0.174, -top, u * 0.182], tint(color, 0.967), STONE)
  for (const side of sides)
    b.block([0, top * 0.5, side * u * 0.091], [u * 0.134, -top, u * 0.024], color, STONE, 0.13)
  if (broken) pad(top - 1.47, 0.26, 1.13, 1.23, green, BRASS)
}

// Separate voussoirs and intrados, with exposed keys around a lost bay.
function bay(b, u, style, rng, breach) {
  const col = style.stone
  const cy = -u * 0.495,
    r = u * 0.414
  const count = style.lift ? 19 : 15
  const high = (t, radius, z) => [u * 0.5 - radius * cos(t), cy + radius * sin(t), z]
  const w = u * 0.091
  const n1 = breach ? 2 + Math.floor(3 * rng()) : count
  const n2 = breach ? count - 1 - Math.floor(rng() * 2) : count
  for (let i = 0; i < count; i++) {
    if (i >= n1 && i < n2) continue
    const s = (i * PI) / count,
      t = ((i + 1) * PI) / count
    const c = tint(col, 0.919 + 0.197 * rng())
    const key = i === (count - 1) * 0.5
    const inset = key ? 0.054 : 0.002 * rng()
    const damaged = breach && (i === n1 - 1 || i === n2)
    const depth = damaged ? 1.51 + rng() * 3.41 : 0
    // One pair of depths per sheared edge keeps the crown closed across
    // its width. The next intact stone always meets a level joint.
    const edge = (a, split) => (s0) => {
      const lip = high(a, r + 0.077 * u, s0 * w)
      return [lip[0], split ? -depth * (s0 === 1 ? 0.87 : 0.47) : 0, lip[2]]
    }
    const left = edge(s, damaged && i === n2),
      right = edge(t, damaged && i === n1 - 1)
    b.quad(left(-1), left(1), right(1), right(-1), slate, STONE)
    if (damaged) {
      const a = i === n1 - 1 ? t : s,
        split = i === n1 - 1 ? right : left
      b.quad(high(a, r, -w), high(a, r, w), split(1), split(-1), tint(col, 0.67), STONE)
    }
    for (const s0 of sides) {
      const start = high(s, r + 0.077 * u, w * s0),
        end = high(t, r + 0.077 * u, w * s0)
      const top = right(s0),
        low = left(s0)
      b.quad(start, end, top, low, tint(col, 0.87 + 0.19 * rng()), STONE)
      const lip = (y, d) => [high(s, r + u * y, s0 * d), high(t, r + u * y, s0 * d)]
      b.join(
        [lip(0.076, w), lip(0.071, w * 1.128), lip(0.011, w * 1.128), lip(-inset, w * 1.03)],
        [slate, key ? nacre : c, bronze],
        STONE,
        false
      )
      if (key) {
        b.block(
          [0.5 * u, -0.107 * u, s0 * w * 1.167],
          [0.077 * u, 0.244 * u, 0.039 * u],
          bronze,
          BRASS,
          0.13,
          0.74
        )
        const p = [0.5 * u, -0.121 * u, s0 * w * 1.347]
        b.at(p, s0 > 0 ? 0 : PI, () => hub(b, zero, 0.041 * u, patina, 'z', style.lift ? warm : lamp, 12))
      }
    }
    b.quad(
      high(t, r - u * inset, -w * 1.03),
      high(s, r - u * inset, -w * 1.03),
      high(s, r - u * inset, w * 1.03),
      high(t, r - u * inset, w * 1.03),
      slate
    )
    if (!style.channel || rng() > 0.42) {
      for (let v of [-1, 1]) {
        const A = high(s, r - 0.17, v * 0.74 * w),
          D = high(t, r - 0.17, v * 0.74 * w)
        b.beam(A, D, 0.23, 0.34, style.lift ? bronze : slate, BRASS)
      }
    }
  }
}

function crown(b, u, style, rng, broken, i) {
  if (style.channel) {
    b.block([0, 2, 0], [4.81, 5.83, 6.73], style.stone, STONE, 0.53, 0.71)
    b.block([0, 4.73, 0], [4.63, 1.01, 6.23], lime, STONE, 0.216)
    for (let s of sides) {
      b.beam([0, 2.4, s * 2.03], [0, 6.34, s * 1.71], 2.47, 1.43, patina, BRASS, 0.78)
      hub(b, [0, 2.58, s * 3.211], 1.84, ironwork, 'z', lamp, 12)
    }
    b.ring([0, 6.31, 0], 3.8, 0.541, 0.671, copper, BRASS, 20, 'y')
    b.disk([0, 6.67, 0], 3.791, 0.241, green, BRASS, 20, 'y', 0)
    if (broken)
      for (let j = 0; j < 3; j++) {
        const p = [j - 1, 6.71, j * 0.4 - 1],
          d = [j * 1.37 - 1.31, 8 + rng() * 5, j - 0.81]
        b.beam(p, d, 0.21, 0.21, bronze, BRASS)
      }
  } else if (style.lift) {
    for (let s of sides) {
      b.beam([0, 0.11, s * 3.04], [0, 7.42, s * 1.9], 3.96, 1.65, lime, STONE, 0.56)
      b.block([0, 5.97, s * 2.41], [1.89, 2.31, 1.16], ironwork, BRASS)
      if (s === 1) hub(b, [0, 5.83, 2.96], 1.039, bronze, 'z', warm, 12)
      b.block([0, 8.31, s * 1.81], [1.87, 4.31, 0.68], patina, BRASS)
    }
    b.disk([0, 5.77, 0], 1.71, 4.1, black, BRASS, 12, 'z')
    b.ring([0, 5.77, 0], 2.56, 1.07, 1.33, bronze, BRASS, 12, 'z')
    b.beam([-0.05, 10.31, -1.69], [0, 10.31, 1.69], 1.71, 1.11, lime)
  } else {
    for (let x = -1; x <= 1; x++)
      for (let z = -1; z <= 1; z++) {
        let h = (x === 0 ? 1 : 0.4) * rng() * 6 + 0.71
        b.block(
          [x * 1.71, h * 0.5, z * 1.82],
          [1.67, h, 1.84],
          tint(style.stone, 0.76 + 0.42 * rng()),
          STONE,
          0.164
        )
      }
  }
  if (!broken || i % 3 === 0) {
    const sign = (i + Math.round(u)) % 2 === 0 ? 1 : -1
    b.at([0, 0.843, sign * u * 0.157], sign > 0 ? 0 : PI, () => {
      const cloth = random(Math.floor(16498 * u) + 465 * i)
      drape(b, zero, u * (style.channel ? 0.136 : 0.106), u * (0.417 + 0.329 * cloth()), style.strip, cloth)
    })
  }
  if (i % 3 === 0) cypress(b, [0.74, 1, -2.36], 7.1 + 4 * rng(), 0.94, 0x272f24, rng)
}

function channel(b, u, style, i, rng, broken) {
  if (broken) {
    for (const s of sides) {
      const x = s === 1 ? 0 : u
      const p = x + s * u * (s === 1 ? 0.228 : 0.137)
      for (let j = -1; j <= 1; j++) {
        const r = p + s * (rng() - 0.5) * u * 0.14
        b.block([(r + x) * 0.5, 0.437, j * 2.37], [Math.abs(r - x), 1.21, 2.33], style.stone, STONE, 0.14)
        b.beam([x, 1, j * 2.49], [r + s * 2, 0.16 + rng() * 2.17, j * 2.36], 0.29, 0.23, iron, BRASS)
        const hanging = 0.274 * u * rng()
        b.pipe(
          [
            [r, 0.67, j * 2.24],
            [r + s * 0.931, 0.18, j * 2.28],
            [r + 0.84 * s, -0.41, j * 2.41],
            [r + s * 1.31, -0.61 - hanging, j * 2.83],
          ],
          0.116,
          copper,
          BRASS,
          4
        )
      }
    }
    cable(b, [0, 1.31, 0], [u, 1.74, 0.613], style.channel ? 11.1 : 7.63, 0.264, slate, 27)
    return
  }
  b.block([u * 0.5, 0.43, 0], [u, 1.02, u * 0.242], style.stone, STONE)
  b.block([u * 0.5, 0.956, 0], [u, 0.217, u * 0.248], lime, WET)
  for (const sign of sides) {
    const z = u * 0.112 * sign
    b.block([u * 0.5, -u * 0.081, z], [u * 0.94, 0.71, 0.59], slate, STONE)
    if (style.channel) {
      b.pipe(
        [
          [0, 1.41, z * 0.49],
          [u, 1.41, z * 0.49],
        ],
        0.97,
        green,
        BRASS,
        8
      )
      for (let j = 1; j < 6; j++)
        b.disk([(u * j) / 6, 1.41, z * 0.49], 1.13, 0.68, bronze, BRASS, 8, 'x', 0)
    }
    if (style.lift) {
      cable(b, [0, 7.13, sign * 0.34], [u, 7.13, sign * 0.34], 1.61, 0.184, black, 16)
      b.beam([0.46, 2.18, z], [u - 0.46, 2.18, z], 0.47, 0.42, bronze, BRASS)
      for (let j = 0; j < 9; j++) b.block([(u * j) / 9, 1.43, z], [0.61, 2.27, 0.83], lime)
    } else {
      for (let j = 1; j < 7; j++) {
        if (rng() < 0.159) continue
        const high = rng() * 0.49 + 0.59
        const x = (u * j) / 7
        b.block(
          [x, 1.01 + high * 0.5, z],
          [u * 0.135, high, 0.79],
          tint(style.stone, 0.767 + 0.42 * rng()),
          STONE,
          0.063
        )
      }
    }
    if (rng() < 0.81) {
      const x = (0.17 + rng() * 0.67) * u
      b.block([x, 0.64, z], [0.264 * u, 0.58, 1.66], green)
      b.at([x, 0.72, z + sign * 0.89], sign === 1 ? 0 : PI, () => {
        hanging(b, zero, 0.21 * u, u * (0.159 + 0.16 * rng()), style.drift, rng, 9)
        spray(b, 1.41, 0.21, -0.79, 1.29, 1.4, style.drift, rng, 5)
      })
    }
  }
}

export function capitalSpan(b, span, height) {
  const [x, z, a, c, n, , lost] = span
  const u = Math.hypot(a - x, c - z) / n
  const yaw = -Math.atan2(c - z, a - x),
    style = styles[x]
  const rng = random(184739 * x + z)
  b.at([x, height, z], yaw, () => {
    // Two later mains cut through the old alignments. Inset transfer
    // vaults at these crossings tie both systems to the surviving pier.
    if (x === 328 || x === 304) {
      const lift = x === 304
      const p = lift ? 2.3 : 2.29
      b.at([p * u, lift ? 0.002 * u : -0.173 * u, 0], 0, () => {
        b.block([-0.071 * u, 0, 0], [0.737 * u, 0.311 * u, 0.287 * u], slate, STONE, 0.217, 0.805)
        b.block([-0.071 * u, 0.131 * u, 0], [0.64 * u, 0.051 * u, 0.33 * u], lime, STONE, 0.17)
        for (let s of sides) {
          b.beam(
            [-0.216 * u, -0.29 * u, s * 0.115 * u],
            [0.249 * u, -0.106 * u, s * 0.11 * u],
            0.049 * u,
            0.06 * u,
            green,
            BRASS
          )
          b.block(
            [-0.23 * u, -0.033 * u, s * 0.135 * u],
            [0.11 * u, 0.257 * u, 0.13 * u],
            iron,
            BRASS,
            0.27
          )
          b.at([-0.23 * u, -0.047 * u, s * 0.209 * u], s > 0 ? 0 : PI, () =>
            hub(b, zero, 0.061 * u, bronze, 'z', lamp, 10)
          )
        }
      })
    }
    for (let i = 0; i <= n; i++) {
      const h = height - ground(mix(x, a, i / n), mix(z, c, i / n))
      const broken = lost.includes(i) || lost.includes(i - 1)
      b.at([u * i, 0, 0], 0, () => {
        plinth(b, u, h, style, rng, broken)
        crown(b, u, style, rng, broken, i)
        if (i < n) {
          const missing = lost.includes(i)
          bay(b, u, style, rng, missing)
          channel(b, u, style, i, rng, missing)
        }
      })
    }
  })
}

// Above the avenues, long iron mains rest on a shallow truss. Feed into
// the transverse steel receiver outside each sluice's rotating envelope.
export function feed(desc, q) {
  const [kind, x, z, r, h] = desc
  if (kind !== 'sluice') return [x, ground(x, z) + h * 0.41, z]
  const yaw = Math.atan2(-x, -z) + 0.39,
    dx = cos(yaw),
    dz = -sin(yaw)
  const sign = Math.sign(dx * (q[1] - x) + dz * (q[2] - z))
  return [x + dx * sign * r * 0.941, ground(x, z) + h * 0.56, z + dz * sign * r * 0.941]
}
export function mainLine(b, w, slack) {
  const count = Math.ceil(w / 14.75),
    length = w / count
  b.block([0, 0, 0], [w, 2.41, 5.67], slate, STONE)
  b.block([0, 1.39, 0], [w, 0.48, 6.09], lime, STONE)
  b.block([0, -1.32, 0], [w, 0.34, 5.14], ironwork, BRASS)
  for (const sign of sides) {
    const z = 2.83 * sign
    b.pipe(
      [
        [-w * 0.5, 1.88, z * 0.67],
        [w * 0.5, 1.88, z * 0.67],
      ],
      1.071,
      green,
      BRASS,
      9
    )
    b.pipe(
      [
        [-w * 0.5, -0.517, z],
        [w * 0.5, -0.517, z],
      ],
      0.387,
      copper,
      BRASS,
      7
    )
    const toe = (t) => [(t - 0.5) * w, -1.43 - 4 * t * (1 - t) * slack, z * 0.91]
    cable(b, toe(0), toe(1), slack, 0.292, iron, 32)
    for (let j = 1; j < count; j++) {
      const x = j * length - w * 0.5,
        foot = toe(j / count)
      const deep = j % 3 === 0
      b.disk([x, 1.88, z * 0.67], 1.29, 0.714, bronze, BRASS, 10, 'x', 0)
      b.block([x, 0.21, z], [deep ? 2.09 : 0.78, deep ? 3.76 : 3.07, 1.18], deep ? ironwork : bronze, BRASS)
      b.block([x, -0.49, z * 1.22], [deep ? 1.68 : 1, 0.36, 0.27], deep ? lamp : lime, deep ? GLOW : STONE)
      b.beam(foot, [x, 0.18, z * 0.981], 0.39, 0.48, patina, BRASS)
      b.block(foot, [1.28, 0.94, 1.1], bronze, BRASS)
      if (deep)
        for (let side of sides) {
          b.beam(foot, [x + side * length, -1.1, z * 0.94], 0.33, 0.41, copper, BRASS)
        }
    }
  }
}
