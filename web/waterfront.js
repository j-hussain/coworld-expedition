// Long views from Monuma. The high waterworks discharge over the broken
// outer quarter, beyond the playable retaining lip and below the cloud.
import { PI, zero, tint, STONE, BRASS, GLOW } from './form.js'
import { arch, cable, hub, black, iron, bronze, viaduct } from './architecture.js'
import { drape } from './pennons.js'
import { cypress, hanging } from './foliage.js'

const rock = 0x65555a,
  clay = 0x84715f,
  slate = 0x534847,
  gilt = 0xc3895a,
  light = 0xffbe6e
const frost = 0xada092,
  skin = 0x8d806f,
  verde = 0x315754
const sides = [-1, 1]

// The skin is fluted in plan. Each column is keyed into the crest
// individually so that the broken coping reads against the sky.
function escarpment(b, rng, x, z, h, width, depth, colour, n) {
  b.at([x, 0, z], 0, () => {
    const w = width / n
    b.block([0, (h - 54) * 0.5, -depth * 0.52], [width, h + 43, depth], colour, STONE, 1.41, 0.91)
    for (let j = 0; j < n; j++) {
      const y = h * (0.74 + rng() * 0.32)
      const x = (j + 0.5 - n * 0.5) * w
      const d = rng() * depth * 0.16
      const a = tint(colour, 0.73 + 0.48 * rng()),
        k = rng() * 0.17
      b.beam(
        [x, -42, d + 3],
        [x - w * k, y, -1.2],
        w * (1.06 + rng() * 0.43),
        0.49 * depth,
        a,
        STONE,
        0.651 + rng() * 0.31
      )
      b.block([x - w * k, y - 0.81, 0], [w * 0.983, 2.2, 0.55 * depth], tint(a, 1.24), STONE, 0.33)
      if (j % 3 === 2)
        b.beam(
          [x, -47, d + depth * 0.286],
          [x, y * 0.95, depth * 0.227],
          w * 0.163,
          depth * 0.081,
          bronze,
          BRASS,
          0.619
        )
      if (j % 6 === 0) b.block([x, y * 0.601, d + depth * 0.287], [w * 0.164, y * 0.53, 0.42], slate)
    }
  })
}

function falls(b, x, y, z, w, rng) {
  const n = Math.ceil(w / 5)
  const r = w / n,
    water = 0x65b2b3
  for (let j = 0; j < n; j++) {
    const X = x + r * (j - n * 0.5 + 0.5),
      a = z + 0.4 + rng() * 1.06
    const wide = r * (j % 6 === 0 ? 0.634 : 0.99)
    const offset = 1 + rng() * 4
    const p = (dx, Y, Z) => [X + dx, Y, a + Z]
    const row = (Y, Z, k) => [p(-wide * k * 0.5, Y, Z), p(wide * k * 0.5, Y, Z)]
    b.join(
      [
        row(y, -6.1, 1),
        row(y, -0.857, 1),
        row(y - 0.7, 1.73, 1),
        row(y - 4.3, 3.17, 0.943),
        row(y * 0.396, 4.81 + offset, 0.84),
        row(-38, 8.32 + offset * 2, 1.391),
      ],
      water,
      18,
      false
    )
    if (j % 5 === 0) {
      b.block([X, y + 1.26, a - 1.46], [0.37 * r, 5.1, 6.46], slate, STONE)
      b.block([X, y + 3.91, a - 0.74], [0.52 * r, 1.46, 7.68], skin, STONE)
    }
  }
}

function outlet(b, rng, x, z, h, w) {
  b.at([x, 0, z], 0, () => {
    b.block([0, h * 0.5 - 25, -7], [w + 9, h + 49, 24], slate, STONE)
    b.block([0, h + 3, -9], [w + 5, 7.42, 14], verde, BRASS, 0.37)
    for (let s of sides) {
      const u = s * (w * 0.5 + 3.1)
      b.beam([u, -48, 0], [u, h + 13, 1], 10.1, 21, skin, STONE, 0.68)
      b.block([u, h + 10, 0], [9.1, 31, 14], clay, STONE, 0.7, 0.78)
      b.block([u, h + 23, 0], [9.99, 3.1, 14.9], frost, STONE)
      b.block([u, h + 10, 7], [4.7, 18, 1.71], iron, BRASS)
      hub(b, [u, h + 13, 8], 3.27, bronze, 'z', light, 9)
      b.block([u, h + 21, 9], [0.51, 5.1, 0.94], gilt, BRASS)
    }
    for (let j = 0; j < 4; j++)
      b.block([(j - 1.5) * w * 0.237, h + 6, -3], [w * 0.117, 8.17, 3.3], bronze, BRASS)
    b.block([0, h + 13, -3], [w + 9, 2.6, 6.3], clay, STONE, 0.24)
    falls(b, 0, h, 7.2, w, rng)
  })
}

function crown(b, rng, x, z, y, w, h, stop, active) {
  b.at([x, y, z], 0, () => {
    const a = stop ? 0.631 : 0.911
    b.block([0, 0.349 * h, 0], [0.93 * w, 0.73 * h, 0.973 * w], rock, STONE, 0.46, 0.663)
    b.block([0, 0.616 * h, 0], [0.618 * w, 0.246 * h, 0.721 * w], slate, STONE, 0.76, 0.731)
    b.block([0, 0.427 * h, 0], [w, 0.054 * h, w], skin, STONE, 0.34)
    b.block([0, 0.673 * h, 0], [w * 0.849, 0.043 * h, w * 0.841], clay, STONE, 0.37)
    for (let s of sides) {
      const k = s === 1 ? a : 0.976
      const x = s * 0.336 * w
      b.beam([s * 0.391 * w, 0, 0.347 * w], [x, h * k, 0.25 * w], 0.298 * w, 0.371 * w, clay, STONE, 0.631)
      b.beam(
        [s * 0.409 * w, 0, -0.296 * w],
        [x, h * (s > 0 ? 0.81 : 0.761), -0.21 * w],
        0.32 * w,
        0.41 * w,
        skin,
        STONE,
        0.61
      )
      b.block([x, h * k - 0.08 * w, 0.249 * w], [0.213 * w, 0.14 * w, 0.294 * w], bronze, BRASS, 0.361)
      b.block([x, h * k - 0.183 * h, 0.372 * w], [0.083 * w, 0.296 * h, 0.107 * w], slate, STONE)
      for (let j = 1; j <= 3; j++) {
        b.block(
          [s * 0.384 * w, 0.14 * h * j, 0.43 * w],
          [w * 0.311, 1.51, w * 0.266],
          tint(skin, j === 2 ? 0.8 : 1.11)
        )
      }
      if (active) b.block([x, h * k - 0.21 * h, 0.431 * w], [0.029 * w, 0.216 * h, 0.051 * w], light, GLOW)
      if (!stop)
        b.beam(
          [x, h * k, 0.23 * w],
          [x * 0.97, h * k + 0.137 * w, 0.23 * w],
          0.052 * w,
          0.064 * w,
          bronze,
          BRASS,
          0.317
        )
    }
    if (stop) {
      for (let j = 0; j < 6; j++) {
        const q = (j - 2.5) * w * 0.101
        b.beam(
          [q, h * 0.681, 0],
          [q + w * 0.079, h * (0.79 + rng() * 0.21) - q * 0.761, 0.09 * w],
          0.098 * w,
          0.183 * w,
          rock,
          STONE,
          0.781
        )
      }
      hanging(b, [-0.16 * w, h * 0.694, 0.438 * w], 0.44 * w, 0.83 * w, 0x714525, rng, 8)
    } else {
      b.block([0, 0.814 * h, 0], [0.293 * w, 0.173 * h, 0.34 * w], verde, BRASS)
      b.block([0, 0.91 * h, 0], [0.149 * w, 0.186 * h, 0.197 * w], clay, STONE)
      b.block(
        [0, 0.827 * h, 0.179 * w],
        [0.053 * w, 0.194 * h, 0.09 * w],
        active ? light : bronze,
        active ? GLOW : BRASS
      )
    }
    if (active && w < 41) {
      b.disk([0, 0.569 * h, 0.472 * w], 0.318 * w, 0.22 * w, slate, STONE, 16, 'z', 0)
      hub(b, [0, 0.57 * h, 0.593 * w], 0.287 * w, bronze, 'z', light, 13)
    } else if (w >= 37) {
      b.block([0, h * 0.57, 0.372 * w], [0.348 * w, 0.259 * h, 0.29 * w], slate, STONE)
      for (let j = -1; j <= 1; j++) {
        b.block(
          [j * 0.117 * w, h * 0.572, 0.536 * w],
          [0.079 * w, 0.19 * h, 0.093 * w],
          j === 0 ? verde : bronze,
          BRASS
        )
        b.block(
          [j * 0.117 * w, h * 0.572, 0.584 * w],
          [0.034 * w, 0.216 * h, 0.031 * w],
          active ? light : clay,
          active ? GLOW : STONE
        )
      }
    } else
      for (let j = 0; j < 4; j++) {
        b.block(
          [0, h * (0.471 + j * 0.049), 0.441 * w],
          [0.681 * w, 1.6, 0.279 * w],
          j === 3 ? skin : clay,
          STONE
        )
      }
    if (w >= 30) drape(b, [0.196 * w, 0.394 * h, 0.674 * w], w * 0.21, h * 0.309, 0x90251b, rng)
  })
}

// Eastern spillway. The remaining half of the lifting frame sits over an
// arch wide enough to clear the old lower river traffic.
export function terminus(b, rng) {
  escarpment(b, rng, -132, -16, 61, 141, 69, slate, 11)
  escarpment(b, rng, 164, -29, 79, 216, 91, rock, 13)
  escarpment(b, rng, 196, 36, 41, 139, 52, clay, 9)
  escarpment(b, rng, -89, 47, 23, 39, 53, clay, 5)
  b.at([0, 43, -24], 0, () => arch(b, 133, 113, 24, clay, 1))
  for (let s of sides) {
    const x = s * 78
    b.block([x, 27, -28], [31, 184, 36], rock, STONE, 2.4, 0.711)
    b.beam([x, -51, -34], [s * 91, 125, -23], 26, 33, skin, STONE, 0.68)
    crown(b, rng, x, -4, -51, s < 0 ? 51 : 42, s < 0 ? 284 : 239, false, true)
    b.block([x, 129, 23], [32, 6.4, 18], bronze, BRASS, 0.93)
    drape(b, [x, 129, 39], 14.6, s < 0 ? 48 : 44, 0x81251a, rng)
    for (let j = -1; j <= 1; j++) {
      const u = x + s * 9.72 * j
      b.block([u, 48, 23], [7.1, 88, 16.91], skin, STONE, 0.461, 0.789)
    }
    outlet(b, rng, s * 112, 29, s === 1 ? 78 : 56, s === 1 ? 36 : 31)
    if (s < 0) outlet(b, rng, -161, 14, 61, 24)
  }
  for (let i = 0; i < 2; i++) {
    const x = 151 + 38 * i
    crown(b, rng, x, -57, 47, 31 + rng() * 9, 89 + rng() * 51, i === 1, i === 0)
  }
  crown(b, rng, -166, -31, 32, 41, 101, true, false)
  for (let j = 0; j < 8; j++) {
    const x = 136 + j * 13.1
    b.block([x, 37, 31], [8.6, 57 + rng() * 18, 12], rock, STONE, 0.5, 0.72)
    if (j % 3 === 2) cypress(b, [x, 57, 33], 29, 2.9, 0x353026, rng)
  }
  b.at([1, 141, -6], 0, () => {
    b.block([0, 16, 0], [167, 9, 23], skin, STONE, 0.443)
    b.disk([0, 0, 0], 29, 15, iron, BRASS, 28, 'z')
    b.disk([0, 0, 8], 25, 4, verde, BRASS, 24, 'z')
    b.ring([0, 0, 10], 20.1, 2.44, 5.2, bronze, BRASS, 28, 'z', -0.54, 4.29)
    b.ring([0, 0, 13], 13.7, 1.43, 2.1, light, GLOW, 24, 'z', 0.22, 4.27)
    hub(b, [0, 0, 13], 8.21, bronze, 'z', light, 16)
    b.block([0, -17, 12], [3.46, 33, 3.69], bronze, BRASS)
    b.block([0, -26, 13], [6.37, 10.1, 6.39], slate, STONE)
    b.block([0, -30, 16], [4.1, 0.97, 1.33], light, GLOW)
    for (let j = 0; j < 13; j++) {
      b.at(
        zero,
        0,
        () => b.block([0, 23, 12], [2.49, 8.31, 4], j === 3 ? light : bronze, j === 3 ? GLOW : BRASS),
        1,
        0,
        (2 * PI * j) / 13
      )
    }
    for (let s of sides) {
      b.beam([s * 44, 24, -8], [s * 45, 49, 0], 8, 14, rock, STONE, 0.77)
      b.beam([s * 44, 24, 9], [s * 45, 49, 0], 4, 6, bronze, BRASS, 0.64)
      b.block([s * 45, 48, 3], [7.1, 12.4, 12], slate, STONE, 0.41)
      cable(b, [s * 44, 52, 1], [s * 21, 1, 0.12], 7.6, 0.931, black)
      cable(b, [s * 44, 51, 1], [s * 73, 34, 4.2], 8.7, 0.731, bronze)
    }
  })
  viaduct(b, [-234, 33, 69], [246, 33, 69], 8, 106, skin, 0, [1, 3, 4, 6])
  viaduct(b, [-236, 91, -64], [-74, 91, -64], 3, 137, rock, 0, [1])
}

// The inside corner of the basin steps down to the truncated approaches.
// Avoid a straight, square edge on the far side of the launch corridor.
export function outfall(b, rng) {
  escarpment(b, rng, 11, -23, 38, 164, 84, rock, 12)
  escarpment(b, rng, -27, 7, 16, 81, 53, slate, 5)
  escarpment(b, rng, 57, 13, 29, 38, 53, slate, 4)
  for (let [x, z, y, w, h, fall] of [
    [16, -42, 21, 36, 83, true],
    [-37, -58, 9, 41, 81, true],
  ]) {
    crown(b, rng, x, z, y, w, h, fall, false)
  }
  b.at([-27, 12, -23], 0, () => arch(b, 39, 49, 21, skin))
  outlet(b, rng, 22, 18, 36, 17)
  outlet(b, rng, -61, 7, 22, 22)
  for (let i = 0; i < 6; i++) {
    const x = -39 + i * 14
    const z = -8 - rng() * 14
    b.block([x, 33, z], [14, 8, 9], tint(skin, 0.87 + 0.126 * rng()), STONE, 0.73)
    cypress(b, [x, 33, z], 14 + 8 * rng(), 1.86, 0x302f25, rng)
  }
  b.at(
    [-58, 23, 17],
    0.217,
    () => {
      for (let j = 0; j < 4; j++)
        b.block([j * 14, 1 - j * 7, 0], [12.9, 17 - j * 4, 17], tint(clay, 1 - 0.074 * j), STONE, 0.47)
    },
    1,
    0,
    -0.27
  )
}

// High council chamber, facing the former ceremonial avenue. The copper
// skin was stripped from the western ribs, leaving three broken bays open
// to the sky. A much lower stone drum supports the entire roof.
function rotunda(b, rng) {
  const patina = 0x425e55,
    bronzed = 0x915c39,
    under = 0x42383d
  b.lathe(
    zero,
    [
      [104, -70],
      [89, 88],
      [86, 96],
      [76, 101],
      [76, 119],
      [67, 119],
      [67, 162],
      [74, 162],
      [74, 169],
      [67, 175],
      [0, 175],
    ],
    [rock, clay, skin, frost, bronzed, under, clay, frost, patina, slate],
    STONE,
    32
  )
  b.ring([0, 104, 0], 81, 7, 4, bronze, BRASS, 32)
  b.ring([0, 156, 0], 72, 7, 3, bronze, BRASS, 32)
  for (let j = 0; j < 24; j++)
    b.at(zero, (j * PI) / 12, () => {
      b.block([0, 138, 69], [6.3, 49, 8], skin, STONE, 0.9, 0.79)
      b.block([0, 157, 69], [8.7, 6.5, 9], frost, STONE, 0.78)
      b.block([8.5, 139, 66], [3.7, 25, 2], j % 6 === 1 ? light : bronzed, j % 6 === 1 ? GLOW : BRASS)
      if (j % 2 === 0) {
        b.beam([0, -36, 91], [0, 109, 79], 17, 19, clay, STONE, 0.53)
        b.block([0, 101, 79], [14, 9, 15], skin, STONE, 1.16)
        b.block([0, 75, 90], [3.1, 48, 2.4], bronzed, BRASS)
      }
    })
  // Coaxial roof plates and the remnants of their supporting frame.
  const contour = [
    [68, 171],
    [65, 188],
    [56, 206],
    [42, 221],
    [18, 234],
  ]
  const sector = PI / 8
  for (let j = -8; j < 8; j++) {
    const a = j * sector
    const damaged = j === -4 || j === -3 || j === -2
    if (!damaged)
      b.lathe(zero, contour, [patina, 0x49635c, 0x537269, 0x658172], BRASS, 3, 'y', a, a + sector)
    b.at(zero, a, () => {
      for (let i = 1; i < contour.length; i++) {
        if (j === -2 && i > 1) break
        const [r, h] = contour[i - 1],
          [u, v] = contour[i]
        b.beam([0, h, r], [0, v, u], 2.5, 5, bronzed, BRASS)
      }
    })
  }
  b.ring([0, 189, 0], 66, 4, 2.3, bronzed, BRASS, 32, 'y', -sector, (6 * PI) / 4)
  b.disk([0, 234, 0], 21, 6, bronze, BRASS, 16)
  b.disk([0, 244, 0], 14, 16, slate, STONE, 16)
  b.disk([0, 252, 0], 16, 3.6, skin, STONE, 16)
  b.lathe(
    zero,
    [
      [14, 254],
      [10, 260],
      [3, 265],
      [2, 282],
      [0, 289],
    ],
    gilt,
    BRASS,
    12
  )
  // Pairs of pylons enclose the processional door on the lower drum.
  b.at([0, -18, 92], 0, () => arch(b, 54, 118, 15, skin))
  b.block([0, 38, 86], [57, 121, 5], under, BRASS)
  b.disk([0, 66, 89], 24, 4, bronzed, BRASS, 20, 'z')
  for (let j = -5; j <= 5; j++) {
    const x = j * 4.37
    b.block([x, 32, 93], [1.8, 66, 3], gilt, BRASS)
    b.beam([0, 65, 93], [23 * Math.sin(j * 0.31), 65 + 23 * Math.cos(j * 0.31), 93], 1.8, 2.2, gilt, BRASS)
  }
  hub(b, [0, 65, 95], 11, bronze, 'z', light, 14)
  for (const s of sides) {
    b.block([s * 38, 30, 94], [21, 156, 24], skin, STONE, 1.25, 0.66)
    b.block([s * 38, 103, 94], [19, 6, 26], bronze, BRASS)
    drape(b, [s * 38, 99, 112], 11, 71, 0x8b201d, rng)
  }
}

// The southern terraces descend from a single surviving dome. The two
// shorter districts on either side end in broken railway approaches.
export function terraces(b, rng) {
  escarpment(b, rng, -185, -29, 54, 113, 57, slate, 8)
  escarpment(b, rng, 149, -37, 67, 165, 75, rock, 10)
  viaduct(b, [-269, 49, 26], [246, 49, 26], 10, 111, skin, 0, [1, 4, 5, 8])
  b.at([-19, 0, -102], -0.11, () => rotunda(b, rng))
  for (const [x, z, h, w, fallen] of [
    [-207, -84, 142, 39, true],
    [-160, -59, 178, 29, false],
    [123, -92, 139, 42, true],
    [158, -57, 114, 23, true],
    [184, -119, 192, 26, false],
  ])
    b.at([x, 16, z], rng() * 0.23 - 0.116, () => crown(b, rng, 0, 0, 0, w, h, fallen, w === 29))
  b.at([-110, -5, -47], 0, () => arch(b, 69, 99, 22, clay))
  b.at([85, -31, -36], 0, () => arch(b, 75, 118, 24, clay))
  cable(b, [-165, 151, -52], [-57, 156, -46], 21, 1.14, bronze, 15)
  outlet(b, rng, 126, 1, 41, 28)
  for (let j = 0; j < 5; j++) {
    const x = 54 + j * 14
    b.block([x, 14, -18], [14.2, 129 - j * 14, 33], slate, STONE, 0.52, 0.94)
    b.block([x, 78 - j * 7, -17], [15, 4, 37], skin, STONE)
  }
}
