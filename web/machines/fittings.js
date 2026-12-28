// Folded covers. The asymmetric bronze flange remains visible even at
// grazing angles. Build onto the host hinge to inherit its motion and LOD.
import { zero, PI, GLOW, BLADE } from '../form.js'
import { shell, glaze, alloy } from '../constructs/workshop.js'

export const blueSteel = 0x253144,
  backing = 0x121823,
  brass = 0xdba25c,
  ivory = 0xf8e9c6

// Y is the length, +Z the high side. The line of the rib can sweep across
// the blank in either direction. Each guide is [station, left, right, lift].
export function fold(b, guide, face, edge = ivory, trim = brass) {
  shell(
    b,
    guide.map(([y, x0, x1, z]) => [[x0, y, z], [x1, y, z], Math.min(1, Math.abs(x1 - x0) * 3.5)]),
    [
      [0, 0, trim, alloy],
      [0.07, 0.047, edge, glaze],
      [0.31, 0.092, face, glaze],
      [0.69, 0.055, trim, alloy],
      [0.74, 0.046, face, glaze],
      [0.94, 0.012, edge, glaze],
      [1, -0.016, backing, alloy],
      [0.7, -0.074, blueSteel, alloy],
      [0.08, -0.057, trim, alloy],
    ]
  )
}

// Prismatic collector, calibrated in thirds. Black masks between the
// facets break the luminous area up without obscuring its channel colour.
export function prism(b, p, r, light, face, edge = ivory) {
  b.at(
    p,
    0,
    () => {
      for (let i = 0; i < 3; i++)
        b.at(
          zero,
          0,
          () => {
            fold(
              b,
              [
                [0.18, -0.08, 0.056, 0.18],
                [0.46, -0.34, 0.27, 0.12],
                [0.78, -0.43, 0.51, 0.06],
                [1.15, -0.27, 0.29, -0.13],
                [1.32, -0.16, 0.04, -0.17],
              ],
              face,
              edge
            )
            b.tri([-0.098, 0.17, 0.227], [0.07, 0.175, 0.229], [0.003, 0.56, 0.211], light, GLOW)
          },
          1,
          0,
          (2 * PI * i) / 3
        )
      b.disk([0, 0, 0.18], 0.159, 0.16, light, GLOW, 6, 'z', 0)
    },
    r
  )
}

// A sliding blade holder with a ground edge and slanted tally cuts.
export function tooth(b, p, s, paint, edge = ivory) {
  b.at(
    p,
    0,
    () => {
      b.plate(
        [
          [-0.52, 0],
          [-0.46, 0.49],
          [-0.19, 1],
          [0.51, 0.73],
          [0.45, 0],
        ],
        0,
        0.23,
        paint,
        glaze,
        0.061
      )
      b.plate(
        [
          [-0.44, 0.54],
          [-0.19, 1],
          [0.51, 0.73],
          [0.46, 0.49],
          [-0.03, 0.73],
        ],
        0.02,
        0.244,
        edge,
        BLADE
      )
      b.plate(
        [
          [-0.38, 0.08],
          [-0.16, 0.52],
          [0.05, 0.45],
          [-0.16, 0.08],
        ],
        0.124,
        0.024,
        blueSteel,
        alloy
      )
      b.plate(
        [
          [-0.046, 0.08],
          [0.14, 0.42],
          [0.29, 0.38],
          [0.14, 0.08],
        ],
        0.124,
        0.024,
        brass,
        alloy
      )
    },
    s
  )
}
