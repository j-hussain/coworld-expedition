import { zero, tint, TAU, GLOW } from '../form.js'
import { pin, gilt } from './rig.js'
import { bronze, gold, iron, black } from './metals.js'
import { alloy, glaze } from '../constructs/workshop.js'
const sides = [-1, 1]
// Monuma's public works carry cladding sawn from the same limestone as
// the viaducts. Narrow red drive belts mark the active hoists.
const chalk = 0xf5e9d5,
  silt = 0xbeb0a2,
  verdigris = 0x2e9784,
  blueblack = 0x16243b,
  port = 0x113e4d,
  brick = 0xbd2337,
  lintel = 0xffdd99,
  ore = 0x835031,
  quarry = 23

// Cut a slab along a fault instead of simply painting it on. A few exposed
// brass staples hold the two sides of each piece at the original height.
function broken(b, w, h, d, c, rng, large = false) {
  const y = h * 0.5,
    x = w * 0.5
  const v = 0.48 * y * (rng() - 0.5)
  const split = [
    [-x, v - y * 0.19],
    [-0.47 * x, v + y * 0.13],
    [-0.3 * x, v + y * 0.031],
    [0.019 * x, v + 0.139 * y],
    [0.46 * x, v - 0.17 * y],
    [x, v + 0.29 * y],
  ]
  const foot = [
    [-x, -0.89 * y],
    [-0.87 * x, -y],
    [0.76 * x, -y],
    [x, -y * 0.79],
  ]
  const top = [
    [x, 0.73 * y],
    [0.86 * x, 0.91 * y],
    [0.21 * x, y],
    [-0.261 * x, 0.97 * y],
    [-0.371 * x, 0.91 * y],
    [-0.58 * x, y],
    [-0.95 * x, 0.81 * y],
    [-x, 0.74 * y],
  ]
  const right = split.map(([u, z]) => [u, z - 0.0097 * h]).reverse()
  b.plate([...foot, ...right], 0, d, tint(c, 0.78 + rng() * 0.31), quarry, 0.036)
  b.plate([...split, ...top], -0.037 * d, d, tint(c, 0.91 + rng() * 0.23), quarry, 0.021)
  if (large) {
    const cx = x * (rng() - 0.47),
      cy = y * (0.37 + rng() * 0.091)
    const sideslip = x * 0.36
    const points = [
      [cx - sideslip, y],
      [cx, y * 0.73],
      [cx * 0.91, cy],
      [cx - x * 0.073, y * 0.479],
      [cx * 0.77 + x * 0.281, y * 0.18],
    ]
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        e = points[i]
      b.beam([...a, d * 0.473], [...e, d * 0.473], w * 0.016, d * 0.021, tint(c, 0.46), quarry, 0.37)
    }
    b.block([0.54 * x, v + 0.011 * y, d * 0.54], [w * 0.049, y * 0.37, d * 0.131], bronze, alloy, 0.007)
    for (let j of sides) pin(b, [0.54 * x, v + 0.011 * y + j * y * 0.136, d * 0.617], w * 0.014, iron)
  }
}

// A keyless compression lock with two opposed jaws. Open slots in the
// opposing halves show the channel through the offset pivot below.
function gauge(b, r, c, detail = false) {
  b.at(
    zero,
    0,
    () => {
      b.lathe(
        zero,
        [
          [0, -0.23],
          [0.91, -0.23],
          [1.034, -0.114],
          [1.034, 0.08],
          [0.88, 0.15],
          [0.74, 0.15],
          [0.71, 0.099],
          [0, 0.099],
        ],
        [iron, bronze, port, gold, bronze, liner, black],
        alloy,
        8,
        'z'
      )
      for (let s of sides)
        b.at(
          zero,
          0,
          () => {
            b.plate(
              [
                [-0.68, -0.19],
                [-0.42, -0.53],
                [0.34, -0.53],
                [0.68, -0.14],
                [0.44, -0.06],
                [0.21, -0.25],
                [-0.34, -0.25],
                [-0.49, -0.09],
              ],
              0.151,
              0.15,
              s > 0 ? chalk : verdigris,
              glaze
            )
            b.plate(
              [
                [-0.46, -0.036],
                [0.28, -0.036],
                [0.34, -0.087],
                [0.17, -0.156],
                [-0.26, -0.156],
              ],
              0.141,
              0.097,
              c,
              GLOW
            )
            if (detail) {
              for (let x of [-0.51, 0, 0.51]) {
                const y = x === 0 ? 0.934 : 0.766
                b.block([x, y, 0.137], [0.127, 0.19, 0.174], x === 0 ? gilt : brick, glaze)
              }
              b.block([0, -0.403, 0.239], [0.31, 0.144, 0.039], bronze, alloy)
            }
          },
          1,
          0,
          s < 0 ? TAU * 0.5 : 0
        )
    },
    r
  )
}
const liner = 0x69584b,
  ochre = 0xb48042

function molding(b, w, d, c, h = 1) {
  const row = [
    [-0.13, 0.97],
    [-0.11, 1.09],
    [-0.079, 1.11],
    [-0.049, 1.11],
    [-0.033, 0.994],
    [0.029, 0.994],
    [0.046, 1.16],
    [0.113, 1.16],
    [0.144, 1.079],
  ]
  b.join(
    row.map(([y, s]) =>
      [
        [w, y, d],
        [-w, y, d],
        [-w, y, -d],
        [w, y, -d],
      ].map(([x, y, z]) => [x * 0.5 * s, y * h, z * 0.5 * s])
    ),
    [silt, liner, gold, c, brick, bronze, chalk, lintel],
    [quarry, alloy, alloy, quarry, alloy, alloy, quarry, quarry]
  )
}

export {
  broken,
  molding,
  gauge,
  liner,
  ochre,
  chalk,
  silt,
  verdigris,
  blueblack,
  port,
  brick,
  lintel,
  ore,
  quarry,
}
