// Distant optical works in Precipia. A catwalk reaches the rear of a
// slotted telescope. The index scale is incomplete and several of the
// sighting panels have been removed from its brass carriage.
import { PI, sin, random, zero, BRASS, STONE, GLASS, GLOW } from './form.js'
import { hub, cable, iron, bronze, spire, black, gold, viaduct } from './architecture.js'
import { pennon } from './pennons.js'

const pair = [-1, 1]
const stone = 0x655f5d,
  ironstone = 0x544f56,
  granite = 0x3a3943,
  porcelain = 0xc4ba9f
const gilding = 0xab7248,
  bright = 0xefad4e,
  blue = 0x3e5161,
  pulse = 0x91dcf6

function slottedCircle(b) {
  for (let i = 0; i < 2; i++) {
    let d = 74 - i * 11
    b.ring(zero, d, 4.92, 10.6, bronze, BRASS, 64, 'z')
    b.ring([0, 0, 4.96], d - 2.94, 1.48, 1.96, i ? pulse : gilding, i ? GLOW : BRASS, 64, 'z')
  }
  b.ring([0, 0, -1], 56.4, 1.52, 5.1, gilding, BRASS, 56, 'z', 0.28, 5.36)
  b.ring([0, 0, -2.61], 49, 1.97, 4.32, iron, BRASS, 56, 'z')
  b.ring([0, 0, -0.238], 49, 0.81, 1.12, bright, GLOW, 56, 'z')
  for (let j = 0; j < 16; j++)
    b.at(
      zero,
      0,
      () => {
        if (j % 4 === 0) {
          b.block([0, 72.16, 0], [8.97, 14, 14.6], granite, BRASS, 0.6, 0.93)
          b.block([0, 72.1, 0], [4.87, 15.9, 15.4], bronze, BRASS)
          b.beam([-2.41, 69.1, 0], [0, 83.9, 0], 2.11, 13.1, iron, BRASS, 0.42)
          hub(b, [0, 68.1, 8.97], 3.69, bronze, 'z', bright, 10)
        } else if (![1, 9, 11, 14].includes(j)) {
          b.ring(
            [0, 0, 2.46],
            76.1,
            6.47,
            8.15,
            j % 3 === 0 ? granite : porcelain,
            STONE,
            5,
            'z',
            0.021,
            PI / 8 - 0.029
          )
          for (let i = 0; i < 4; i++)
            b.at(
              zero,
              0,
              () => {
                b.block([0, 74.28, 6.81], [0.59, i ? 2.16 : 4.36, 0.532], iron, BRASS)
              },
              1,
              0,
              -(i + 0.47) * 0.094
            )
        }
        if (j % 2 === 0) b.block([0, 59.7, -1.43], [3.06, 24.7, 8.1], ironstone, BRASS, 0.49, 0.84)
        else b.block([0, 66, 0], [2.7, 13.6, 13.7], iron, BRASS)
        if (j % 4 === 2) {
          b.beam([0, 11.7, 0], [0, 73.11, 0], 1.95, 4.46, iron, BRASS, 1.96)
          b.beam([0, 13.37, 0], [0, 48.13, 0], 4.36, 3.41, gilding, BRASS, 0.57)
          b.beam([1.73, 43, 0], [13, 60.41, 0], 1.26, 2.94, bronze, BRASS, 0.69)
        }
      },
      1,
      0,
      (-j * PI) / 8
    )
}

function chamber(b) {
  // Split truss supporting the primary mirror. A large gap in the tube
  // shows the length of the ray path and the relative scale of the mirrors.
  b.lathe(
    zero,
    [
      [0, -82],
      [11, -82],
      [13, -73],
      [13, -42],
      [16, -36],
      [16, -13],
      [21, -7],
      [21, 8],
      [14, 13],
      [6, 15],
      [0, 15],
    ],
    [granite, gilding, ironstone, ironstone, blue, granite, bronze, iron, gilding, blue],
    BRASS,
    20,
    'z'
  )
  for (let [z, r] of [
    [-82, 14],
    [-68, 17],
    [-46, 17],
    [-31, 18],
    [-11, 21],
    [9, 23],
    [19, 18],
    [51, 23],
    [57, 23.8],
    [74, 25.3],
  ]) {
    b.ring([0, 0, z], r, 3.38, 3.26, bronze, BRASS, 24, 'z')
    b.ring([0, 0, z + 1.41], r + 0.05, 1.65, 0.617, gold, BRASS, 24, 'z')
  }
  b.disk([0, 0, 11.8], 13, 3.11, bright, GLOW, 20, 'z')
  b.disk([0, 0, 16], 7.96, 4.79, black, BRASS, 16, 'z')
  b.disk([0, 0, 18.38], 3.91, 2.84, pulse, GLOW, 16, 'z')
  for (let j = 0; j < 12; j++)
    b.at(
      zero,
      0,
      () => {
        b.beam([0, 15.34, 6.21], [0, 22.4, 53.2], 1.79, 2.63, j % 2 ? gilding : granite, BRASS, 0.89)
        b.beam([0, 16.3, -66], [0, 22.7, -7.66], 1.7, 1.79, bronze, BRASS, 0.667)
        if (j % 3 === 0) {
          b.block([0, 18.3, -30.71], [5.54, 6, 34.1], ironstone, STONE, 1.21, 0.83)
          b.block([0, 20.8, -31.61], [2.69, 1.16, 32.61], porcelain, STONE)
          b.beam([0, 22.11, 51], [0, 25.91, 79.3], 2.03, 3.22, iron, BRASS)
          b.beam([0, 16.83, 21], [10, 18, 51], 0.91, 1.1, black, BRASS)
        }
      },
      1,
      0,
      (j * PI) / 6
    )
  b.lathe(
    zero,
    [
      [21, 49],
      [22, 63],
      [23.4, 77],
      [19.5, 77],
      [19, 72],
      [17, 69],
      [14, 69],
      [9, 70],
      [0, 70.3],
    ],
    [ironstone, blue, gilding, black, bright, blue, 0x21303f, 0x172133],
    [BRASS, BRASS, BRASS, BRASS, GLOW, GLASS, GLASS, GLASS],
    40,
    'z'
  )
  for (let j = 0; j < 8; j++) {
    const a = j * PI * 0.25 + 0.06
    if (j !== 2 && j !== 5) {
      b.lathe(
        zero,
        [
          [22.97, 57],
          [25, 69],
          [25.7, 75],
          [22, 75],
        ],
        [j % 2 === 0 ? porcelain : stone, bronze, iron],
        STONE,
        4,
        'z',
        a,
        a + 0.67
      )
    }
  }
  b.ring([0, 0, 72], 18.31, 0.66, 0.66, pulse, GLOW, 36, 'z')
}

// Receiving heads in the parallel survey towers. External ducts and
// the hoisting slots give their direction away even on the distant ridge.
function head(b, s, rng) {
  b.at([s * 122, 0, 0], 0, () => {
    for (let v of pair) {
      const t = s === v
      const h = t ? 204 : 172
      b.beam([v * 17, 76, -2], [v * 14, h, 0], 14.9, 24, stone, STONE, 0.77)
      b.beam([v * 18, 76, 12], [v * 14, h - 8, 11], 4, 5, bronze, BRASS, 0.73)
      b.beam([v * 17, 73, 15], [v * 14, h - 42, 14], 1.8, 3.41, black, BRASS, 0.61)
      b.beam([v * 14, h - 3, 0], [v * 13, h + 17, 0], 1.6, 1.58, bronze, BRASS, 0.54)
      pennon(b, [v * 13, h + 16, 0], 18.64, 5.1, 0x8e2927, rng)
      b.block([v * 14, h - 9, 0], [15, 5, 25], copper, BRASS, 0.68)
      for (let h of [86, 93, 126, 135]) {
        b.block([v * 17, h, 12.61], [17.1, 2.6, 7.61], granite, BRASS)
      }
    }
    b.block([0, 103, 19], [54, 6, 11], bronze, BRASS, 0.7)
    b.block([0, 96, 17], [49, 8, 12], black, BRASS, 0.7)
    b.block([0, 87, 17], [52, 9, 10], granite, STONE, 0.69)
    for (let j = -6; j <= 6; j++) {
      b.block([j * 3.61, 97, 23], [1.08, 7.63, 2.26], j % 3 ? gilding : bright, j % 3 ? BRASS : GLOW)
    }
    b.block([0, 163, -7], [37, 9, 12], slate, BRASS, 0.78)
    b.block([0, 161, 6], [29, 3.52, 16], bronze, BRASS, 0.64)
    b.disk([-s * 6, 119, 23], 18.39, 14.6, black, BRASS, 28, 'z')
    b.ring([-s * 6, 119, 29], 17.92, 3.41, 6.86, bronze, BRASS, 28, 'z')
    hub(b, [-s * 6, 119, 32], 14.3, ironstone, 'z', pulse)
    b.ring([-s * 6, 119, 34.4], 10.74, 0.83, 2.46, gilding, BRASS, 28, 'z')
    for (let v of pair) {
      b.block([v * 7.9, 144, 9.67], [6.41, 25.21, 7.63], granite, BRASS, 0.67)
      b.block([v * 7.9, 144, 13.64], [1.64, 22.1, 0.91], pulse, GLOW)
      b.beam([v * 13, 168, 0], [v * 28, 49, 0], 2.41, 4.13, iron, BRASS, 2.1)
    }
  })
}
const copper = 0x8d6444,
  slate = 0x4e4847
export function transit(b, rng) {
  const col = 0x645a56
  const local = random(71731)
  for (let s of pair) {
    b.at([s * 122, -64, 0], 0, () => spire(b, 46, s < 0 ? 229 : 251, col, rng, 0x8fedff, 0))
    const off = -s * sin(0.44) * 70
    b.beam([s * 122, 49, 0], [s * 62, 163, off], 22, 34, stone, STONE, 0.63)
    b.beam([s * 124, 78, 18], [s * 62, 167, off + 11], 6, 5, bronze, BRASS, 0.86)
    for (let a of pair) {
      b.beam([s * 112, 63, 11 * a], [s * 84, 145, off * 0.71 + a * 9], 3.46, 6.83, black, BRASS, 0.53)
      b.beam([s * 126, 136, 6 * a], [s * 67, 162, off + 6 * a], 1.58, 2.49, gilding, BRASS)
      cable(b, [s * 121, 164, 13 * a], [s * 85, 133, off * 0.72 + 13 * a], 8, 1.17, bronze, 14)
    }
    head(b, s, local)
    // One cable vault survived at the eastern approach. The opposite
    // side has collapsed, opening the sightline to the glacial saddle.
    if (s > 0) {
      b.at([219, -45, -24], 0.06, () => spire(b, 24, 156, stone, local, 0xf1c597, 0))
      for (const k of [0, 1])
        cable(b, [121, 154 + k * 8, 0], [219, 103 - k * 12, -24], 21 + k * 9, 1.09, iron, 14)
    }
  }
  b.at(
    [0, 163, 0],
    0.44,
    () => {
      slottedCircle(b)
      chamber(b)
      for (let sign of pair) b.disk([sign * 71.2, 0, 0], 10.66, 13.7, iron, BRASS, 16, 'x')
    },
    1,
    -0.46
  )
  viaduct(b, [-267, 80, -16], [-105, 80, -16], 3, 164, 0x535258, 0, [1])
  viaduct(b, [102, 80, -16], [321, 80, -16], 4, 164, 0x535258, 0, [2])
}
