// The repair slip once extended through the transverse galleries. Barrels
// hang in their lifting bridles, out over the drop beyond the playable deck.
import {
  Form,
  zero,
  plus,
  minus,
  around,
  random,
  PI,
  TAU,
  tint,
  cos,
  sin,
  BRASS,
  STONE,
  FIRE,
  LEAF,
} from './form.js'
import { viaduct, arch, column, pennant, bronze, iron, black, hub } from './architecture.js'
import { hanging, overgrowth } from './foliage.js'

const sides = [-1, 1],
  umber = 0x6c534f,
  granite = 0x957975,
  lip = 0xab8468,
  crimson = 0x9b3023
export function freight(b, p, scale, angle) {
  b.at(
    p,
    angle,
    () => {
      b.lathe(
        zero,
        [
          [0, -3.12],
          [0.92, -3.12],
          [1.38, -2.84],
          [1.63, -2.03],
          [1.91, -1.94],
          [1.91, 1.36],
          [2.11, 1.49],
          [2.11, 1.84],
          [1.23, 1.91],
          [1.11, 2.26],
          [0, 2.26],
        ],
        [iron, bronze, umber, iron, granite, bronze, iron, bronze, black, iron],
        BRASS,
        8
      )
      for (let j = 0; j < 8; j++)
        b.at(zero, (j + 0.5) * PI * 0.25, () => {
          b.block([0, -0.18, 1.82], [0.41, 3.91, 0.44], bronze, BRASS)
          if (j % 2) b.block([0, -0.51, 2.061], [0.086, 1.31, 0.044], 0xff7b23, FIRE)
        })
      for (let k of sides) {
        b.beam([k * 1.73, 1.69, 0], [k * 0.39, 2.91, 0], 0.38, 0.37, iron, BRASS)
      }
      b.ring([0, 3.11, 0], 0.61, 0.27, 0.47, bronze, BRASS, 9, 'z')
    },
    scale
  )
}
// A broken run of dressed voussoirs. Expose the anchoring splines in
// the cut end and let the creepers overhang both stone and bronze.
function remnant(b, x, y, z, len, span, rng) {
  const size = 13
  const p = (i, r, d) => [x - r * cos((i * 0.5 * PI) / size), y + r * sin((i * 0.5 * PI) / size), z + d]
  for (let i = 0; i < len; i++) {
    const u = i + 0.011,
      v = i + 0.987
    const r = span + 2.14,
      level = span + 5.26
    const col = tint(granite, 0.76 + rng() * 0.381)
    for (let side of sides) {
      const a = (t, r) => p(t, r, side * 2.34)
      b.quad(a(u, span), a(v, span), a(v, r), a(u, r), col, STONE, tint(col, 0.81))
      b.quad(
        a(u, r),
        a(v, r),
        [a(v, 0)[0] - r * cos((v * 0.5 * PI) / size), y + level, z + 2.34 * side],
        [a(u, 0)[0] - r * cos((u * 0.5 * PI) / size), y + level, z + 2.34 * side],
        tint(umber, 0.89),
        STONE,
        col
      )
      b.beam(p(u, span + 0.71, side * 2.49), p(v, span + 0.71, side * 2.49), 0.54, 0.53, bronze, BRASS)
    }
    b.quad(p(u, span, -2.34), p(v, span, -2.34), p(v, span, 2.34), p(u, span, 2.34), tint(umber, 0.61))
    if (i === len - 1) {
      const end = p(v, r, 2.33),
        h = y + level
      b.quad(p(v, span, -2.34), p(v, span, 2.34), p(v, r, 2.34), p(v, r, -2.34), granite)
      b.quad(p(v, r, -2.34), end, [end[0], h, z + 2.33], [end[0], h, z - 2.33], umber)
      for (let j = 0; j < 5; j++) {
        const u = p(v, span + 0.91, j * 0.81 - 1.66)
        b.beam(u, plus(u, [1 + rng() * 1.3, rng() * 0.51 - 0.11, 0.2]), 0.3, 0.3, iron, BRASS)
      }
      const w = end[0] - x + span + 2.14
      b.block([end[0] - 0.5 * w, h, z], [w, 1.09, 5.61], granite, STONE, 0.18)
      for (let j = 0; j < 4; j++)
        b.block(
          [end[0] - j * 1.42, h + 0.58, z + 0.71],
          [1.39, 0.77 + rng(), 2.12],
          tint(lip, 0.79 + rng() * 0.33)
        )
      hanging(b, [end[0] - 0.5 * w, h + 0.57, z + 2.81], w, 11.31, crimson, rng, 29)
    }
  }
}
function launchGallery(b, rng, side, back) {
  const span = back ? 15.4 : 12.73
  const x = back ? 45.16 : 39.8,
    y = back ? 22 : 15.31
  const s = side
  const col = back ? tint(granite, 0.73) : granite
  const base = -41
  // Fluted buttress around the remains of a goods lift.
  b.at([s * x, base, 0], 0, () => column(b, 8.36, 54.9, 11.7, umber))
  b.block([s * x, 8, 0], [8.59, 28.38, 7.64], col, STONE, 0.31, 0.92)
  b.block([s * x, 17.9, 0], [9.16, 1.49, 8.69], lip, STONE, 0.27, 0.91)
  b.block([s * x, 22.46, 0], [8.99, 0.69, 9.14], bronze, BRASS)
  b.block([s * x, 29.71, 0], [8.81, 15.89, 7.88], col, STONE, 0.41, 0.92)
  b.at([s * x, 21.97, 3.96], 0, () => arch(b, 5.51, 14.61, 2.31, lip, 1))
  b.block([s * x, 29.13, 4.14], [5.21, 12.61, 0.41], 0x332734)
  b.block([s * x, 37.16, 0], [9.57, 1.18, 8.97], col, STONE, 0.11)
  b.at([s * x, 31.61, 5.03], 0, () => hub(b, zero, 1.87, bronze, 'z', 0xf26921, 11))
  b.beam([s * x, 0.61, 4.03], [s * x, 18.31, 4.03], 1.26, 1.24, iron, BRASS)
  for (let m of sides) {
    const support = s * x + m * 3.28
    const h = 36.11 + 3.14 * rng()
    b.block([support, 5, 4.15], [1.27, 29.98, 2.11], granite, STONE, 0.154, 0.89)
    b.block([support, (h + 16.61) * 0.5, 4.24], [1.079, h - 16.61, 2.16], granite, STONE, 0.144, 0.89)
    b.block([support, 20.15, 4.17], [1.71, 1.33, 2.87], bronze, BRASS, 0.17)
    b.beam([support * 0.98, 4.179, 5.19], [support, 16, 5.19], 0.26, 0.31, bronze, BRASS)
    if (s === m)
      b.block([support, h + 1.41, 3.89], [1.39, 3.47, 2.41], tint(umber, 0.89), STONE, 0.093, 0.79)
  }
  b.at([s * x, 18.31, 4.91], 0, () => {
    b.beam([-3, 0, 0], [3, 0, 0], 0.43, 0.48, bronze, BRASS)
    pennant(b, zero, 4.14, 15.81, crimson, rng, 0)
  })
  hanging(b, [s * x, 37.66, 4.71], 6.51, 9.86, 0xa33724, rng, 18)
  // Only the outer buttress carries a partial span into the flight path.
  b.at([s * x, 0, 0], s === -1 ? 0 : PI, () => remnant(b, span, y, 0, back ? 9 : s < 0 ? 10 : 8, span, rng))
  viaduct(b, [s * x, 29.37, 0], [s * (x + 71.77), 29.37, 0], 4, 66.91, col, 1, s > 0 ? [2] : [1])
  const pos = [s * (x + 13.2), 29.21, 0]
  overgrowth(b, pos, 4.1, 7.79, rng, 0x98281a, 0x41251d, false)
  hanging(b, plus(pos, [0, 0.57, 2.1]), 16.31, 12.46, 0xbf3e23, rng, 32)
  for (let z of [-1, 1]) {
    const d = 5.1 * z
    b.block([s * (x + 6.13), -0.71, d], [6.89, 8.41, 5.91], umber, STONE, 0.29, 0.81)
    if (z > 0) overgrowth(b, [s * (x + 6.13), 3.33, d], 4.81, 9.93, rng, 0x9a3121, 0x47242a, false)
  }
}
export function dockyard(m) {
  const rng = random(344201)
  for (let j = 0; j < 2; j++) {
    const b = new Form()
    b.at([0, 0, j === 0 ? -61.13 : 74.11], j * PI, () => {
      for (let s of sides) launchGallery(b, rng, s, j === 1)
      viaduct(b, [-119, 13.91, -49.1], [119, 13.91, -49.1], 14, 71, 0x7e6266, 0, [2, 4, 5, 9, 12])
    })
    m.add(b)
  }
  // Fallen leaves gather along the launch rails and wash to the edges.
  const b = new Form()
  for (let j = 0; j < 107; j++) {
    const a = TAU * rng(),
      r = 49 - rng() ** 2 * 19
    const p = around(a, r, 0.113)
    for (let k = 0; k < 17; k++) {
      const pos = plus(p, around(TAU * rng(), 3.971 * rng() ** 2, rng() * 0.061))
      const w = 0.16 + 0.26 * rng(),
        turn = rng() * TAU
      const u = around(turn, w * 0.63, w * 0.17),
        v = around(turn + 1.56, w * 0.27, 0.014)
      const c = tint(rng() > 0.5 ? 0xb23e1e : 0x9c2213, 0.61 + rng() * 0.73)
      b.quad(plus(pos, u), plus(pos, v), minus(pos, u), minus(pos, v), c, LEAF, tint(c, 1.38))
    }
  }
  m.add(b)
}
