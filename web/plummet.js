// A suspended sensor on a surveyed arc, beyond the last viaduct. The
// carriage has run off centre and stripped teeth from the northern rim.
import { PI, sin, cos, random, zero, STONE, BRASS, GLOW, GLASS, ROCK } from './form.js'
import { iron, bronze, cable, hub, gear } from './architecture.js'
import { pennon } from './pennons.js'

const granite = 0x535263,
  brass = 0xad7643,
  slate = 0x3d404d,
  pale = 0x888486,
  frost = 0xc4cde0
const glint = 0x7fdee6,
  copper = 0x73553b,
  red = 0xa62b1c,
  side = [-1, 1]
function shoe(b, s, rng) {
  b.at([s * 104, 0, 0], 0, () => {
    b.block([0, 12, 0], [52, 151, 59], granite, STONE, 2.8, 0.72)
    b.block([0, 86, 0], [41, 11, 48], slate, STONE, 1.47)
    b.block([0, 93, 0], [43, 4, 49], pale, STONE, 0.87)
    b.block([0, 99, 0], [38, 9, 37], granite, STONE)
    for (let hand of side) {
      b.beam([s * 38, -36, hand * 22], [s * 7, 84, hand * 13], 16, 17, slate, STONE, 0.61)
      b.beam([s * 26, 31, hand * 24], [s * 9, 79, hand * 17], 3, 3, copper, BRASS, 0.61)
      b.block([0, 112, hand * 15], [28, 28, 10], granite, STONE, 1.06, 0.58)
      b.disk([0, 114, hand * 21], 10.1, 4.4, slate, BRASS, 14, 'z')
      if (hand > 0) hub(b, [0, 114, 24], 8.1, bronze, 'z', glint)
    }
    for (let j = 0; j < 6; j++) {
      const x = (j - 2.5) * 6.2
      b.block([x, 95.3, 20.3], [6.3, 0.8, 7 + rng() * 2], frost, ROCK)
    }
    b.at([s * 18, 0, -19], 0, () => {
      b.block([0, 73, 0], [13, 145, 14], granite, STONE, 0.44, 0.73)
      b.block([0, 142, 0], [13, 9.4, 13], bronze, BRASS, 0.7)
      b.block([0, 146, 0], [14, 1.54, 14], frost, ROCK, 0.46)
      for (let n of side) b.block([n * 4.1, 151, 0], [1.81, 18, 3.29], iron, BRASS)
      b.block([0, 150.1, 0], [4.3, 8.9, 4.71], glint, GLOW)
      b.beam([0, 146, 1], [0, 175, 1], 1.1, 1.2, iron, BRASS, 0.63)
      pennon(b, [0, 174.4, 1], 19.4, 4.61, red, rng, 1.27)
    })
    for (let v of side) {
      cable(b, [s * 18, 147, -19], [s * 3, 116, v * 19], 4, 0.87, bronze)
      cable(b, [s * 18, 144, -19], [s * 67, 21, 9 * v], 9, 1.32, slate)
    }
  })
}

function arc(b, rng) {
  const end = PI / 2,
    step = PI / 32
  b.ring(zero, 105.4, 6.17, 10, slate, BRASS, 52, 'z', -end, end)
  for (let s of side) b.ring([0, 0, s * 5.37], 103.1, 2.13, 1.41, brass, BRASS, 52, 'z', -end, end)
  for (let j = -16; j < 16; j++) {
    if ([6, 7, 13, -10].includes(j)) continue
    let a = step * j + 0.001,
      z = a + step - 0.0021
    const r = 111.27 + 0.7 * rng()
    b.lathe(
      zero,
      [
        [100.1, -9],
        [r - 0.81, -9],
        [r, -7.91],
        [r, 7.9],
        [r - 0.7, 9],
        [106, 9],
        [105.7, 8.34],
        [101.3, 8.34],
        [100.9, 9],
        [100.1, 9],
        [100.1, -9],
      ],
      [granite, pale, granite, pale, granite, slate, bronze, pale, granite, slate],
      STONE,
      2,
      'z',
      a,
      z
    )
    if (Math.abs(j + 0.5) < 9) b.ring(zero, r + 0.69, 1.07, 16.4, frost, ROCK, 2, 'z', a, z)
    if (j % 3 === 0)
      b.at(
        zero,
        0,
        () => {
          b.block([0, 106.47, 0], [8.9, 17.3, 20.54], slate, BRASS, 0.78, 0.89)
          b.block([0, 106.4, 10.46], [4.96, 15.71, 1.68], brass, BRASS)
          b.block([0, 106.4, 11.46], [1.28, 11.91, 0.57], glint, GLOW)
        },
        1,
        0,
        -a
      )
  }
  for (let j = -56; j <= 56; j++) {
    if (j > 20 && j < 29) continue
    b.at(zero, 0, () => b.block([0, 99.34, 0], [1.29, 3.8, 5.3], copper, BRASS), 1, 0, (-end * j) / 57)
  }
}

function receiver(b) {
  // A rigid lens pack and a lower probe surround the measuring window.
  b.lathe(
    zero,
    [
      [0, -28],
      [3.77, -17],
      [4.56, -16],
      [14.31, -4],
      [14.91, -1.81],
      [14.91, 3.77],
      [12.79, 6.2],
      [5.41, 19.1],
      [5.81, 21],
      [6.9, 22],
      [6.41, 26],
      [0, 26],
    ],
    [slate, copper, 0x324762, brass, slate, brass, granite, iron, brass, bronze, iron],
    [BRASS, BRASS, GLASS, BRASS, BRASS, BRASS, STONE, BRASS, BRASS, BRASS, BRASS],
    8
  )
  b.ring([0, -1.26, 0], 15.57, 3.31, 1.87, glint, GLOW, 8)
  for (let n = 0; n < 8; n++)
    b.at(zero, n * PI * 0.25, () => {
      b.beam([0, 21, 5.61], [0, 3.1, 16.31], 1.87, 1.2, copper, BRASS, 1.76)
      b.beam([0, -3.1, 16.21], [0, -17.67, 4.36], 2.94, 1.94, brass, BRASS, 0.39)
      b.block([0, 0.4, 15.67], [2.93, 7.16, 2.88], bronze, BRASS, 0.69)
      if (n % 2 === 0) {
        b.beam([0, -1.4, 16.31], [0, -1.4, 23.67], 0.85, 1.39, slate, BRASS)
        b.beam([0, -19, 23.44], [0, 9, 23.44], 1.08, 1.76, bronze, BRASS, 1.4)
        b.block([0, 9.1, 23.44], [1.81, 5.16, 2.67], glint, GLOW)
      }
    })
  b.ring([0, 7.4, 0], 23.83, 1.37, 1.76, copper, BRASS, 32)
}

export function plummet(b) {
  const rng = random(1876645)
  b.at([39, 0, 34], 0.079, () => {
    for (let s of side) shoe(b, s, rng)
    b.at([0, 114, 0], 0, () => arc(b, rng))
    const theta = -0.17,
      x = sin(theta) * 104,
      h = 114 + cos(theta) * 104
    b.at(
      [x, h, 0],
      0,
      () => {
        b.block(zero, [30, 24, 24.9], slate, STONE, 1.3, 0.74)
        b.block([0, -9, 0], [31, 9, 25.34], bronze, BRASS, 0.43)
        b.block([0, 12, 0], [23, 0.87, 24.47], frost, ROCK)
        gear(b, [0, -4, 14], 10.66, 4.41, bronze, 'z', 16)
        b.beam([-12, -18, 0], [12, -18, 0], 6, 22, iron, BRASS)
      },
      1,
      0,
      -theta
    )
    b.at([x - 1, 140, 1], 0.16, () => receiver(b))
    for (let j of side) {
      b.beam([x - 1 + j * 3, 163, 1], [x - 2 + j * 3, h - 14, 1], 3.2, 4, slate, BRASS)
      cable(b, [x - 3 + j * 11, h - 14, 2], [x - 1 + j * 4, 162, 1], 2, 0.67, bronze, 8)
      cable(b, [x - 3 + j * 8, h - 11, 3], [104 * j, 114, 16], 12, 0.82, slate, 18)
    }
  })
}
