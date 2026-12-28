// The last aqueducts of the high basin stand on separate rock islands.
// A leaning seam runs through the whole buttress and the loose fins at
// its foot. The same iron-stained stratum shades as on the main plateau.
import { TAU, cos, sin, tint, random, around, plus } from './form.js'

const bedding = 31
function needle(b, origin, radius, height, direction, angle, rng, broken) {
  const count = broken ? 7 : 12
  const tilt = 0.21 + rng() * 0.37
  const columns = Array.from({ length: count }, (_, j) => {
    const bearing = ((j + 0.35 * rng()) * TAU) / count
    return [sin(bearing), cos(bearing), 0.75 + 0.4 * rng(), rng() - 0.5]
  })
  const edge = height - 8 - rng() * 6
  const rows = broken
    ? [
        [-95, 1.7],
        [height - 23, 1.07],
        [height - 3, 0.69],
        [height, 0.34],
      ]
    : [
        [-108, 1.85],
        [-23, 1.36],
        [edge - 19, 1.17],
        [edge - 5, 1.07],
        [edge - 3, 0.91],
        [edge, 0.9],
        [height - 3, 0.76],
        [height, 0.61],
      ]
  const strata = rows
    .sort((a, b) => a[0] - b[0])
    .map(([y, scale], j) => {
      const band = sin((y - height) * 0.32 + angle)
      return columns.map(([sx, sz, w, key]) => {
        const distance = radius * scale * (w + 0.11 * rng() + 0.068 * band)
        const rise = (sx * direction * 0.36 + sz * 0.17 + key * 0.32) * radius
        const rake = tilt * Math.max(-20, y - height) * direction
        return plus(origin, [
          sx * distance + rake,
          y + rise + 1.14 * rng(),
          sz * distance * 0.91 + band * 1.4 + j * 0.19,
        ])
      })
    })
  const tone = tint(broken ? 0x413e41 : 0x494855, 0.66 + rng() * 0.35)
  for (let j = 1; j < strata.length; j++) {
    const dark = j === strata.length - 3
    const low = strata[j - 1],
      high = strata[j]
    for (let i = 0; i < count; i++) {
      const k = (i + 1) % count
      b.quad(
        low[i],
        low[k],
        high[k],
        high[i],
        tint(tone, dark ? 0.54 : 0.64 + rng() * 0.24),
        bedding,
        tint(tone, 0.9 + rng() * 0.29)
      )
    }
  }
  const ridge = strata.at(-1)
  const peak = plus(origin, [0.29 * direction * radius, height + radius * 0.31, radius * 0.26])
  for (let i = 0; i < count; i++)
    b.tri(peak, ridge[i], ridge[(i + 1) % count], tint(0x878386, 0.53 + rng() * 0.51), bedding)
}
export function catchment(b, j, offset) {
  const rng = random(117901 + 811 * j)
  const steps = [16, 6, 33, 42, 12, 28, 8, 3, 24, 31, 16, 9, 41, 22]
  const top = steps[j]
  const x = (j % 4 === 1 ? 0 : 37) * (j % 3 === 0 ? -1 : 1)
  const sign = j % 3 === 1 ? -1 : 1
  const root = [x, 0, offset - 3]
  const w = 11 + 9 * rng()
  needle(b, root, w, top, sign, j, rng, false)
  for (let k = 0; k < 6; k++) {
    const phi = TAU * (0.24 + 0.087 * k)
    const y = top - 8 - 18 * rng() - (k % 2) * 6
    const side = plus(root, around(phi, w * (0.61 + 0.42 * rng())))
    needle(b, side, 4.7 + rng() * 4, y, sign, j, rng, true)
  }
  if (j % 2 === 0) needle(b, [-x * 0.14, 0, offset - 1], w * 0.63, top * 0.87 - 10, -sign, j, rng, false)
}
