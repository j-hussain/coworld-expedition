// The casting yard on the south rim. One inclined drawbridge joins the
// open moulding bays. Secondary pipes and their hangers share its slope.
import {
  PI,
  TAU,
  cos,
  sin,
  tint,
  random,
  zero,
  plus,
  blend,
  minus,
  BRASS,
  STONE,
  FIRE,
  CLOTH,
} from './form.js'
import { iron, black, bronze, cable, hub, boiler } from './architecture.js'
import { POUR } from './converters.js'

const stone = 0x594747,
  metal = 0x382f34,
  rust = 0x754433,
  coal = 0x29242b,
  copper = 0xa66945
const sides = [-1, 1]

// A chain in a vertical plane. Tangents follow the parabolic load curve.
// Alternating segments meet through their voids, even at the lowest point.
function span(b, start, end, drop, links) {
  const point = (t) => plus(blend(start, end, t), [0, -drop * 4 * t * (1 - t), 0])
  let lengths = [0]
  for (let i = 1; i <= 96; i++)
    lengths.push(lengths.at(-1) + Math.hypot(...minus(point(i / 96), point((i - 1) / 96))))
  const pitch = lengths.at(-1) / links
  let next = 1
  for (let i = 0; i <= links; i++) {
    while (next < 96 && lengths[next] < i * pitch) next++
    const t = (next - 1 + (i * pitch - lengths[next - 1]) / (lengths[next] - lengths[next - 1])) / 96
    const d = minus(point(t + 0.001), point(t - 0.001))
    b.at(
      point(t),
      -Math.atan2(d[2], d[0]),
      () => {
        b.at(
          zero,
          0,
          () =>
            b.lathe(
              zero,
              [
                [0.286, -0.109],
                [0.513, -0.109],
                [0.513, 0.109],
                [0.286, 0.109],
                [0.286, -0.109],
              ],
              i % 2 ? coal : metal,
              BRASS,
              7,
              'z'
            ),
          [1.57 * pitch, 0.81 * pitch, pitch],
          i % 2 ? 0.276 : 1.36
        )
      },
      1,
      0,
      Math.atan2(d[1], Math.hypot(d[0], d[2]))
    )
  }
}

function chimney(b, r, h, tone, seed) {
  // Cast in courses. The joints taper towards the soot-blackened rim.
  b.lathe(
    zero,
    [
      [r * 1.91, -61],
      [r * 1.86, h * 0.27],
      [r * 1.027, h * 0.46],
      [r * 0.814, h * 0.94],
      [r * 0.971, h],
      [r * 0.727, h],
      [r * 0.684, h * 0.86],
    ],
    [metal, stone, tone, metal, rust, black],
    [STONE, STONE, BRASS, BRASS, BRASS, BRASS],
    11
  )
  for (let j = 0; j < 9; j++)
    b.at(zero, (TAU * j) / 9, () => {
      b.beam([0, h * 0.334, r * 1.32], [0, h * 0.94, r * 0.811], r * 0.115, r * 0.128, metal, BRASS, 0.81)
      if (j % 3 === 0) {
        b.beam(
          [0, h * 0.122, r * 1.824],
          [0, h * 0.522, r * 1.041],
          r * 0.34,
          r * 0.384,
          tint(tone, 1.24),
          BRASS,
          0.67
        )
        b.beam([0, h * 0.168, r * 1.98], [0, h * 0.409, r * 1.557], r * 0.082, r * 0.127, 0xfd6322, FIRE)
      }
    })
  for (let v of [0.44, 0.768, 0.93]) {
    const w = r * (1.24 - 0.33 * v)
    b.lathe(
      [0, h * v, 0],
      [
        [w * 0.84, -1.3],
        [w * 1.066, -1.18],
        [w * 1.091, 0.12],
        [w * 0.92, 1.19],
      ],
      [black, seed % 3 && v === 0.891 ? 0xee5724 : rust, copper],
      [BRASS, seed % 3 && v === 0.891 ? FIRE : BRASS, BRASS],
      11
    )
  }
  for (let s of sides) {
    const a = [s * 0.86 * r, h * 0.693, 0.11 * r],
      c = [s * 1.37 * r, h * 0.33, 0.81 * r]
    b.pipe(
      [a, [a[0] * 1.29, a[1] - 0.43 * r, a[2] * 4], c, [c[0], 0, 0.93 * r]],
      r * 0.118,
      bronze,
      BRASS,
      6
    )
  }
}

function channel(b, p, q, width, color) {
  const dx = q[0] - p[0],
    dy = q[1] - p[1],
    length = Math.hypot(dx, dy)
  b.at(
    p,
    0,
    () => {
      b.block([length * 0.5, 0, 0], [length + 1, 5.3, width], color, BRASS)
      const n = Math.round(length / 17)
      for (let side of sides) {
        const z = width * 0.493 * side
        for (let y of [-2.89, 2.98, 5.66]) {
          b.block([length * 0.5, y, z], [length, 1.16, 2.24], y > 4 ? rust : coal, BRASS)
        }
        for (let j = 0; j < n; j++) {
          const x = (j * length) / n
          b.block([x, 1, z], [1.53, 9.71, 2.81], metal, BRASS)
          b.beam([x, 5.34, z], [x + length / n, 2.6, z], 0.71, 0.96, bronze, BRASS)
          if (j % 4 === 3) {
            b.block([x + 2.9, 0.29, z + side * 0.71], [4.16, 2, 1.48], black, BRASS)
            b.block([x + 2.9, 0.29, z + side * 1.61], [2.78, 0.63, 0.51], 0xff8134, FIRE)
          }
        }
      }
    },
    1,
    0,
    Math.atan2(dy, dx)
  )
}
function spills(b, x, y, rng, failed) {
  b.at([x, y, 26], 0, () => {
    b.plate(
      [
        [-14, -127],
        [-13, 6],
        [-10, 14],
        [10, 14],
        [13, 6],
        [14, -137],
      ],
      -14,
      22,
      stone,
      STONE,
      0.046
    )
    b.block([0, -2, 0], [23, 11, 22], metal, BRASS, 0.69)
    b.block([0, -3, 10.7], [19, 8, 6.7], coal, BRASS, 0.66)
    for (let k of sides) {
      b.block([k * 10, -0.48, 8], [4.3, 22, 15], rust, BRASS, 0.71, 0.82)
      b.block([k * 9, -3, 14], [2.1, 9, 4], bronze, BRASS)
      b.beam([k * 7, -39, 1], [k * 14, -4, 11], 2.84, 4.51, iron, BRASS)
      b.pipe(
        [
          [k * 9, 6, 6],
          [k * 11, 22, 2],
          [k * 14, 26, -12],
          [k * 14, 16, -43],
        ],
        1.71,
        iron,
        BRASS,
        7
      )
    }
    b.block([0, 5, 1], [34, 3.1, 9.38], rust, BRASS)
    for (let j = 0; j < 7; j++) {
      if (failed && j % 3 !== 1) continue
      const u = j * 2.1 - 6.3,
        v = 14 + rng() * 1.7
      const width = rng() * 1.6 + 0.71
      const reach = 3.6 + 2.11 * sin(u)
      const col = j % 3 ? 0xf16818 : 0xf73413
      b.pipe(
        [
          [u, -1, v - 2.76],
          [u, -1.46, v],
          [u, -4.5, v + reach],
          [u, -12, v + reach + 1.33],
          [u, -42, v + reach + 2.79],
          [u - 1.31, -136, v + reach + 2],
        ],
        [width, width, width * 0.813, width * 0.68, width * 0.57, width * 0.41],
        col,
        POUR,
        5
      )
    }
  })
}

function trestle(b, x, y, z, crown) {
  b.at([x, y, z], 0, () => {
    const w = crown ? 21 : 11.3
    const top = crown ? 48 : 8.43
    for (let k of sides) {
      b.beam([k * w, -147, -23], [k * w * 0.49, top, -4], w * 0.56, 18, metal, BRASS, 0.69)
      b.beam([k * w, -138, 10], [k * w * 0.51, top, 8], w * 0.49, 12, stone, STONE, 0.77)
      b.beam([k * w, -49, 6.6], [k * 2, -2.76, 6.6], 2.34, 2.5, oxideColor, BRASS, 0.78)
      b.block([k * w * 0.497, -1, 0], [w * 0.683, 13, 22], rust, BRASS, 0.74)
      if (crown) {
        b.block([k * w * 0.491, top - 7, 1], [w * 0.71, 11.6, 28], black, BRASS, 0.86)
        b.block([k * w * 0.491, top - 4.64, 1], [w * 0.73, 1.239, 29], bronze, BRASS)
        b.beam([k * 12, 4, 12], [k * 9.8, 34.1, 12], 1.721, 2.06, bronze, BRASS)
      }
    }
    b.block([0, -8, 0], [w * 2.11, 7.03, 31.7], metal, BRASS, 1.36, 0.891)
    b.block([0, -5, 0], [w * 2.14, 1.8, 32.17], copper, BRASS)
    b.block([0, -11.27, 0], [w * 1.981, 1.903, 29], black, BRASS)
    if (crown) {
      b.block([0, top, 0], [41, 8, 21], bronze, BRASS, 0.67)
      b.block([0, top + 4, 0], [39, 2.67, 24], coal, BRASS)
      hub(b, [0, top - 3, 13], 8.62, iron, 'z', 0xff9952, 11)
      for (let j of [-9, 2, 9]) b.block([j, top + 8.61, 0], [3.18, 11.39, 6.201], metal, BRASS)
      for (let s of sides) {
        const x = s * 17
        const a = (k, t) => [x + k * 1.518, top - 3 - 25 * t, 11 + sin(k + 0.414 * t) * 0.877]
        for (let k = -3; k < 3; k++)
          b.quad(
            a(k, 0),
            a(k + 1, 0),
            a(k + 1, 0.92 + cos(k) * 0.14),
            a(k, 0.893),
            0x8f2816,
            CLOTH,
            0x401b1c
          )
      }
    }
  })
}
const oxideColor = 0x915036

// The western furnaces run hottest. They stand clear of the idle
// eastern bank and leave a long break in the middle above the chains.
const stacks = [
  [-245, 101, 16, -47],
  [-179, 162, 15, -63],
  [-149, 136, 12, -87],
  [-88, 102, 12, -55],
  [98, 132, 17, -78],
  [140, 186, 18, -63],
  [176, 223, 21, -91],
  [214, 163, 14, -67],
  [277, 74, 12, -47],
]
export function hazeFromWorks(emitters) {
  for (let [x, h, r, z] of stacks) {
    if (r < 15) continue
    emitters.push({ p: [-249 - x, h, 591 - z], scale: 1.45 * r, count: 8, dye: 0x453236 })
  }
}
export function yard(b) {
  const rng = random(533182)
  // Three casting lines have different heights and idle stacks between.
  for (let [i, [x, h, r, z]] of stacks.entries()) {
    b.at([x, 0, z], 0, () => chimney(b, r, h, i % 2 ? metal : stone, i))
  }
  for (let [x, h, z] of [
    [-192, 113, -17],
    [-121, 127, -29],
    [166, 125, -12],
  ]) {
    b.at([x, -29, z], PI * 0.09, () => boiler(b, 27, h, metal, true, 0))
  }
  const point = (x) => [x, 67 + 0.086 * x, 16]
  channel(b, point(-313), point(311), 23, steel)
  channel(b, [-286, 88, -32], [132, 113, -32], 19, metal)
  for (let [index, x] of [-294, -232, -137, -77, 11, 89, 164, 244, 296].entries()) {
    trestle(b, ...point(x), [1, 4, 6].includes(index))
    if ([1, 2, 4, 6].includes(index)) {
      const high = 88 + 0.0598 * (x + 286)
      if (x < 140) trestle(b, x, high, -31, false)
      spills(b, x + 11, point(x)[1] - 6, rng, index % 4 === 0)
    }
  }
  for (let [lo, hi, drop] of [
    [-232, 11, 38],
    [11, 164, 52],
  ]) {
    const a = point(lo),
      d = point(hi)
    const u = plus(a, [0, 47, 16]),
      v = plus(d, [0, 47, 16])
    const count = Math.ceil((hi - lo + drop * 0.78) / 6.2)
    span(b, u, v, drop, count)
    cable(b, plus(u, [3, 0.6, -23]), plus(v, [-3, 0, -23]), drop * 0.86, 0.631, black, 21)
    cable(b, plus(u, [6, 2.2, -16]), plus(v, [-4, 1.2, -16]), drop * 1.03, 0.69, rust, 21)
  }
}
const steel = 0x483b36

export function frameWest(b) {
  // Hoist return on the furnace jacket. The outer load chain and the
  // heat-darkened inner jaw of the bridge share the old anchor points.
  for (let s of sides) {
    const x = s * 67
    for (let k of sides) {
      b.beam([x + k * 12, -28, 11], [x + k * 8, 133, 17], 3.36, 4.16, rust, BRASS)
      b.block([x + k * 12, 104, 18], [6.29, 23, 10], metal, BRASS)
    }
    b.block([x, 129, 0], [43, 7, 41], iron, BRASS)
    b.block([x, 126, 0], [46, 2, 43], bronze, BRASS)
    hub(b, [x, 108, 21], 11.3, metal, 'z', 0xff8a3f, 12)
    b.beam([x, 64, 16], [x * 0.52, 97, 15], 4.19, 5.1, copper, BRASS)
    b.block([x, 52, 19], [17.39, 43.71, 3.51], metal, BRASS)
    for (let j = -1; j <= 1; j++) b.block([x + 4 * j, 57, 21], [2, 24, 2], 0xff8f41, FIRE)
    span(b, [s * 67, 124, 18], [s * 31, 72, 15], 4, 17)
  }
  b.block([0, 112, 0], [206, 7, 31], coal, BRASS)
  for (let s of sides) {
    for (let i = -11; i <= 11; i++) {
      const x = i * 9
      b.block([x, 118, s * 11], [0.931, 7.12, 1.36], iron, BRASS)
      if (i % 3 === 0) b.block([x, 103, s * 16], [5.81, 1.37, 1.8], 0xff8a25, FIRE)
    }
    b.block([0, 121, s * 11], [201, 1.23, 1.37], bronze, BRASS)
  }
}
