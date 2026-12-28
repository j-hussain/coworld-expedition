// Water distributors in HEV-128B. The visible faces of the viaducts
// are machined at the spring and take water from the trough above.
// Local units are metres on a 38 m bay.
import { PI, cos, sin, random, tint, STONE, BRASS, WET } from './form.js'
import { hanging } from './foliage.js'
import { iron, black, bronze, gold, cream } from './architecture.js'

const caliche = 0x90715a,
  verdigris = 0x49605a,
  silt = 0x4b3c2f,
  oxide = 0x9f4527
const flanks = [-1, 1]

function manifold(b, rng, failed) {
  // Recessed service panel, scarred risers and a brass float indicator.
  b.plate(
    [
      [-2.14, -0.9],
      [-1.94, 4.71],
      [-1.29, 6.26],
      [1.33, 6.26],
      [1.94, 4.71],
      [2.14, -0.9],
    ],
    0.07,
    0.92,
    silt,
    STONE,
    0.056
  )
  b.plate(
    [
      [-1.91, -0.3],
      [-1.49, 4.29],
      [0, 6.21],
      [1.49, 4.29],
      [1.91, -0.3],
    ],
    0.535,
    0.26,
    iron,
    BRASS
  )
  for (let k of flanks) {
    const finish = rng() < 0.38 ? verdigris : bronze
    const a = 1.61 * k
    b.pipe(
      [
        [a, -0.73, 0.61],
        [a, 3.14, 0.61],
        [1.03 * k, 5.27, 0.61],
        [1.03 * k, 10, 0.61],
        [1.03 * k, 11.24, -0.42],
      ],
      0.237,
      finish,
      BRASS,
      7
    )
    for (let y of [5.42, 9.31]) b.block([k * 1.03, y, 0.22], [0.76, 0.38, 1.27], tint(finish, 0.89), BRASS)
    b.beam([k * 1.95, 3.51, 0.15], [k * 2.98, 0.31, 0.34], 0.46, 0.68, caliche, STONE, 1.29)
  }
  b.lathe(
    [0, 2.03, 0.73],
    [
      [1.61, -0.24],
      [1.72, 0.08],
      [1.68, 0.23],
      [1.49, 0.27],
      [1.12, 0.259],
      [1.01, 0.174],
      [0.64, 0.183],
      [0.51, 0.41],
      [0, 0.41],
    ],
    [silt, bronze, gold, bronze, black, verdigris, iron, failed ? black : bronze],
    BRASS,
    12,
    'z'
  )
  const pos = failed ? -0.89 : 0.47
  b.beam(
    [-0.27 * sin(pos), 1.67, 1.186],
    [1.12 * sin(pos), 2.03 + 1.12 * cos(pos), 1.186],
    0.264,
    0.231,
    failed ? oxide : gold,
    BRASS,
    0.42
  )
  for (let y of [-0.88, -1.21])
    b.block([0, y, 0.32], [5.34, 0.28, 1.56], y === -0.88 ? caliche : bronze, y === -0.88 ? STONE : BRASS)
  for (let j = 0; j < 7; j++) {
    const a = j * 0.613 - 1.831
    b.beam(
      [1.14 * sin(a), 2.03 + 1.14 * cos(a), 1.042],
      [1.42 * sin(a), 2.03 + 1.42 * cos(a), 1.042],
      0.136,
      0.12,
      cream,
      BRASS
    )
  }
}

function stained(b, rng, height, blocked) {
  const len = Math.max(2, Math.min(19, height + 1.13))
  // Low relief, inset within the footprint of the pier. The sun reaches
  // the side lips long after the vertical part has fallen into shadow.
  for (let k of flanks) {
    const u = k * 1.91
    b.beam([u, 0.12, -0.21], [u * 1.27, -len, 0.038], 0.573, 0.72, tint(caliche, 0.79), STONE, 0.72)
    b.beam([u, 0.09, 0.18], [u * 1.27, -len, 0.379], 0.125, 0.161, bronze, BRASS, 0.9)
  }
  for (let i = 0; i < 8; i++) {
    const u = rng() * 3.41 - 1.7
    const d = len * (0.31 + rng() * 0.7),
      w = 0.18 + rng() * 0.41
    const col = tint(blocked ? 0x484526 : 0x4b4639, 0.74 + 0.42 * rng())
    b.tri([u, 0, -0.09], [u + w, 0, -0.09], [u + 0.27, -d, 0.019 * d], col, WET, col, caliche)
  }
  if (blocked) {
    const n = 5 + Math.floor(rng() * 4)
    hanging(b, [rng() - 0.6, -0.42, 1.06], 4.15, Math.min(10, len * 0.84), 0x586021, rng, n)
    hanging(b, [1.26, -0.57, 1.18], 2.11, Math.min(5, len * 0.57), 0x953f12, rng, 4)
  }
}

function cornice(b, rng, broken) {
  // Drain mouths, hanging bolts and a seam of verdigris under the cap.
  const stone = tint(caliche, 0.91 + rng() * 0.31)
  b.plate(
    [
      [-1.77, 0],
      [-1.66, -2.84],
      [-0.92, -4.16],
      [0.96, -4.16],
      [1.72, -3.32],
      [1.77, 0],
    ],
    0.084,
    0.84,
    stone,
    STONE,
    0.092
  )
  b.plate(
    [
      [-0.76, 0.42],
      [-0.54, -3.55],
      [0.51, -3.55],
      [0.76, 0.42],
    ],
    0.62,
    0.53,
    black,
    BRASS
  )
  b.block([0, -0.72, 0.58], [2.07, 1.1, 1.91], bronze, BRASS, 0.098, 0.91)
  b.block([0, -1.11, 0.937], [1.78, 0.25, 1.351], verdigris, BRASS)
  b.block([0, -0.57, 1.579], [1.37, 0.57, 0.112], black, BRASS)
  for (let k of flanks) {
    b.block([k * 1.31, -2.11, 0.54], [0.261, 1.934, 0.274], bronze, BRASS)
    b.block([k * 1.31, -2.37, 0.69], [0.289, 0.28, 0.211], gold, BRASS)
  }
  hanging(
    b,
    [1.89 * (rng() > 0.5 ? 1 : -1), 0.71, 0.96],
    broken ? 6.42 : 3.1,
    broken ? 11.6 : 6.42,
    0x485020,
    rng,
    broken ? 10 : 4
  )
}

function edge(b, rng) {
  // Staggered rows of exposed ceramic tunnel lining at each collapse.
  for (let j = 0; j < 4; j++) {
    const z = (j - 1.5) * 1.61
    const d = rng() * 2.36 + 1.17
    b.block(
      [d * 0.5 + 0.18, -0.59, z],
      [d + 1, 0.93, 1.6],
      tint(caliche, 0.71 + rng() * 0.397),
      STONE,
      0.16,
      0.89
    )
    if (j === 0 || j === 3)
      b.pipe(
        [
          [1.31, 0.42, z],
          [d + 1.61, -0.16, z],
          [d + 1.1, -3.28 - rng() * 3.11, z],
        ],
        0.16,
        verdigris,
        BRASS,
        5
      )
  }
}

function lip(b, x, y, end, s, rng) {
  const point = (a, h, z) => [x + cos(a) * h, y + sin(a) * h, z * s]
  const start = end ? 0 : PI * 0.631
  for (let i = 0; i < 6; i++) {
    const a = start + PI * 0.0615 * i,
      e = a + PI * 0.0615
    const c = tint(caliche, 0.83 + rng() * 0.41)
    b.quad(
      point(a, 15.73, 3.58),
      point(e, 15.73, 3.58),
      point(e, 16.45, 3.58),
      point(a, 16.45, 3.58),
      c,
      STONE,
      tint(c, 0.66)
    )
    b.quad(
      point(a, 15.73, 3.58),
      point(e, 15.73, 3.58),
      point(e, 15.78, 3.1),
      point(a, 15.78, 3.1),
      silt,
      STONE
    )
    b.quad(
      point(a, 17.73, 3.62),
      point(e, 17.73, 3.62),
      point(e, 18.11, 3.62),
      point(a, 18.11, 3.62),
      bronze,
      BRASS
    )
  }
}

export function distributor(b, i, seed, scale, depth, brokenLeft, brokenRight, last) {
  const rng = random(seed + 1733 * i)
  b.at(
    [i * 38 * scale, 0, 0],
    0,
    () => {
      const ruin = brokenLeft || brokenRight
      for (let side of flanks)
        b.at([0, -18.94, side * 3.57], side > 0 ? 0 : PI, () => {
          const spent = ruin || rng() < 0.313
          stained(b, rng, depth / scale - 18.94, spent)
          if ((i % 2 === 0) === side > 0 || ruin) manifold(b, rng, spent)
          else {
            for (let s of flanks)
              b.beam(
                [s * 1.47, 0.21, 0.28],
                [s * 2.11, 6.17, 0.19],
                0.561,
                0.67,
                tint(caliche, 0.72),
                STONE,
                0.43
              )
            if (spent) hanging(b, [0, 7.12, 0.43], 4.43, 9.3, 0x454825, rng, 8)
          }
          b.at([0, 18.14, 0.77], 0, () => cornice(b, rng, spent))
        })
      if (brokenRight || brokenLeft)
        b.at([brokenRight ? 2.13 : -2.13, 0, 0], brokenLeft ? PI : 0, () => edge(b, rng))
      if (!last && !brokenRight) {
        for (let s of flanks) {
          for (let k of [0, 1]) lip(b, 19, -18.984, k, s, rng)
          b.block([19, -1.11, s * 3.66], [32, 0.25, 0.389], tint(iron, 0.88), BRASS)
          if (rng() < 0.48)
            hanging(b, [19 + 14 * (rng() - 0.5), 0.64, s * 4.23], 11.47, 3.94, 0x805822, rng, 8)
        }
      }
    },
    scale
  )
}
