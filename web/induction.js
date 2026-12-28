import { Form, zero, TAU, sin, cos, tint, BRASS, STONE, GLOW, WET } from './form.js'
import { iron, black, bronze, gold, cream, boulder, copper } from './architecture.js'

// An open cradle with the accelerating windings *outside* the 5 m pickup
// radius. Always leave the approach, launch cone and incoming path open.
export function rail(b, lit, colour, rng, s, r) {
  const stone = tint(boulder[r], 1.13),
    metal = copper[r]
  b.lathe(
    zero,
    [
      [5.39, -0.98],
      [5.4, -0.062],
      [5.13, 0.064],
      [4.31, 0.079],
      [4.19, 0.053],
      [0, 0.053],
    ],
    [stone, stone, metal, black, iron],
    [STONE, STONE, BRASS, BRASS, WET],
    36
  )
  b.ring([0, 0.075, 0], 4.83, 0.136, 0.14, bronze, BRASS, 32)
  b.ring([0, 0.11, 0], 4.3, 0.16, 0.072, black, BRASS, 32)
  for (let k = 0; k < 16; k++) {
    const start = (k * TAU) / 16 + 0.019,
      end = ((k + 1) * TAU) / 16 - 0.019
    lit.ring([0, 0.102, 0], 5, 0.078, 0.059, colour, GLOW, 3, 'y', start, end)
    b.ring([0, 0.124, 0], 4.61, 0.22, 0.089, tint(cream, 0.73 + 0.23 * rng()), BRASS, 3, 'y', start, end)
  }
  for (let i = -6; i <= 6; i++) {
    const z = i * 0.594
    const half = Math.sqrt(4.19 ** 2 - (Math.abs(z) + 0.277) ** 2)
    b.block(
      [0, 0.063, z],
      [half * 2, 0.131, 0.56],
      tint(i % 2 ? stone : iron, 0.89 + 0.22 * rng()),
      WET,
      0.032
    )
    for (const side of [-1, 1]) {
      b.block([side * (half - 0.22), 0.14, z], [0.18, 0.074, 0.53], metal, BRASS, 0.029)
      if (Math.abs(z) < 2.9) b.block([side * 1.94, 0.139, z], [0.39, 0.078, 0.48], black, BRASS, 0.031)
    }
  }
  for (const sign of [-1, 1]) {
    b.block([sign * 1.56, 0.104, 0], [0.219, 0.251, 7.17], bronze, BRASS, 0.079)
    lit.block([sign * 1.33, 0.159, 0], [0.061, 0.085, 7.17], colour, GLOW)
    for (let j = -1; j <= 1; j++) {
      b.beam([sign * 1.07, 0.141, j * 1.81 - 0.44], [0, 0.141, j * 1.81 + 0.36], 0.095, 0.37, black, BRASS)
      lit.beam(
        [sign * 1.07, 0.204, j * 1.81 - 0.44],
        [0, 0.204, j * 1.81 + 0.36],
        0.063,
        0.162,
        colour,
        GLOW
      )
    }
    // Side piers and braided supply pipes are visible from both directions.
    b.at([sign * 7.89, 0, 0], 0, () => {
      b.block([0, -0.19, 0], [1.75, 2.26, 6.6], stone, STONE, 0.21, 0.81)
      b.block([0, 0.87, 0], [1.68, 0.36, 5.83], iron, BRASS, 0.133)
      for (let end of [-1, 1]) {
        const p = [0, 1.09, 2.49 * end]
        b.disk(p, 0.64, 0.43, bronze, BRASS, 10)
        b.disk([0, 1.43, 2.49 * end], 0.424, 0.28, iron, BRASS, 10)
        lit.ring([0, 1.59, 2.49 * end], 0.37, 0.082, 0.09, colour, GLOW, 12)
        b.pipe(
          [
            [0, 1.51, 2.49 * end],
            [0.81 * sign, 1.67, 2.58 * end],
            [1.26 * sign, 1.18, 1.93 * end],
            [1.42 * sign, 1.18, 0.6 * end],
            [0.12 * sign, 2.26, 0.4 * end],
          ],
          0.137,
          metal,
          BRASS,
          7
        )
        b.beam([0, 0.26, 2.34 * end], [-sign * 3.18, -0.084, 1.49 * end], 0.231, 0.438, bronze, BRASS)
      }
    })
    for (let n = 0; n < 3; n++) {
      // Split coils incline along the departure vector. The socket of the
      // receiving pair is seen from above as three stacked luminous bands.
      const p = [sign * 0.96, 1.16 + n * 1.44, -1.63 + n * 1.68]
      const a = 1.13 - 0.097 * n
      const radius = 7.4 + 0.19 * n
      const seg = (part, z, r, width, depth, c, f, l, h) =>
        part.at(
          p,
          0,
          () => {
            part.ring([0, 0, z], r, width, depth, c, f, 10, 'z', sign * l, sign * h)
          },
          1,
          -0.69
        )
      seg(b, 0, radius, 0.75, 0.96, iron, BRASS, a, 1.828)
      seg(b, -0.41, radius + 0.08, 0.53, 0.24, n === 2 ? bronze : metal, BRASS, a, 1.841)
      seg(b, 0.41, radius + 0.08, 0.53, 0.24, bronze, BRASS, a, 1.841)
      seg(lit, 0, radius - 0.71, 0.134, 0.5, colour, GLOW, a, 1.77)
      for (let i = 0; i < 6; i++)
        b.at(
          p,
          0,
          () => {
            const angle = sign * (a + (0.081 + i * 0.156) * (1.83 - a))
            const pin = [sin(angle) * (radius - 0.28), cos(angle) * (radius - 0.28), 0]
            b.at(
              pin,
              0,
              () =>
                b.block(zero, [i === 0 ? 0.38 : 0.157, 1.21, 1.24], i === 0 ? gold : metal, BRASS, 0.055),
              1,
              0,
              -angle
            )
          },
          1,
          -0.69
        )
      const [x, y, z] = [sign * (radius + 0.65), p[1], p[2]]
      b.beam([x, y, z], [7.83 * sign, 0.78, z], 0.67, 0.6, iron, BRASS, 1.37)
      b.disk([x + sign * 0.54, y, z], 0.54, 0.22, bronze, BRASS, 9, 'x')
      lit.disk([x + sign * 0.677, y, z], 0.29, 0.21, colour, GLOW, 9, 'x')
    }
  }
}

export function induction(root, mat, colour) {
  const b = new Form()
  for (const sign of [-1, 1]) {
    b.beam([sign * 1.07, 0.22, -0.38], [0, 0.22, 0.42], 0.059, 0.071, 0xecffff, GLOW)
    b.block([sign * 1.971, 0.241, 0], [0.289, 0.057, 0.739], colour, GLOW, 0.021)
  }
  return b.build(root, mat, false)
}
