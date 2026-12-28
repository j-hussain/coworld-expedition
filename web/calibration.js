// A damaged measuring line across the saddle. Sections of the inset scale
// survive between the anchor points, with red telltales visible above
// drifting snow. The track ends at the slot of the western gallery.
import { Form, cos, sin, random, tint, mix, STONE, BRASS, WET, GLOW } from './form.js'
import { map, pavement, deck } from './ground.js'
import { pennon } from './pennons.js'
import { bronze } from './architecture.js'

const slate = 0x595663,
  plate = 0x3b3640,
  stone = 0x696775,
  bronzed = 0xbd804a
const bolt = 0xc2915d
const red = 0xb13822,
  orange = 0xbf4d24,
  sides = [-1, 1]

// Segments sketched along existing natural saddles. Each slips under
// snow at its low end and rises at its high end to expose the indices.
export const transects = [
  [
    [-451, -395],
    [-417, -374],
    [-387, -367],
    [-355, -368],
    [-331, -403],
    [-286, -420],
    [-238, -435],
    [-204, -431],
    [-173, -426],
    [-135, -413],
    [-87, -403],
  ],
  [
    [-235, -322],
    [-259, -359],
    [-266, -394],
    [-286, -420],
  ],
  [
    [-392, -156],
    [-421, -202],
    [-426, -232],
    [-425, -280],
    [-408, -316],
    [-417, -374],
  ],
  [
    [-87, -403],
    [-112, -366],
    [-142, -344],
    [-166, -314],
    [-201, -296],
    [-235, -322],
  ],
]
const excluded = (x, z, d) => {
  if (Number.isFinite(deck(x, z))) return true
  for (let [, a, c, r] of map.landmarks) if ((x - a) ** 2 + (z - c) ** 2 < (r + d) ** 2) return true
  return false
}

export function vane(b, p, rng, tower = false) {
  // Leave the entire launch approach free, including the blowing tip.
  for (const pair of map.rails)
    for (const [x, z] of pair) {
      if ((x - p[0]) ** 2 + (z - p[2]) ** 2 < 15 ** 2) return false
    }
  const height = tower ? 4.23 + rng() * 1.36 : 1.91 + rng() * 1.71
  const len = tower ? 3.87 + rng() * 1.26 : 1.92 + rng() * 0.84
  const width = tower ? 0.173 : 0.116
  b.at(
    p,
    0,
    () => {
      b.beam([0, -0.648, 0], [0, height, 0], width * 1.61, width * 1.43, bronze, BRASS, 0.38)
      b.block([0, 0.16, 0], [0.39, 0.61, 0.44], slate, STONE, 0.049, 0.573)
      b.disk([0, 0.46, 0], width * 1.2, 0.098, bronzed, BRASS, 7, 'y', 0)
      b.disk([0, height, 0], 0.141, 0.213, bronze, BRASS, 7, 'y', 0)
      b.disk([0, height + 0.147, 0], 0.106, 0.109, 0xffc56e, GLOW, 7, 'y', 0)
      pennon(
        b,
        [0, height - 0.129, 0],
        len,
        len * (0.198 + rng() * 0.081),
        tower ? red : orange,
        rng,
        0.23 + 0.16 * rng()
      )
      if (tower) {
        b.at([0, 0.276, 0], 0.423, () => {
          for (let s of sides) {
            b.beam([s * 0.57, -0.69, -0.06], [0, 1.73, 0], 0.111, 0.161, plate, BRASS, 0.49)
            b.block([s * 0.52, -0.167, 0], [0.29, 0.467, 0.37], stone, STONE, 0.046)
          }
          for (let j = 0; j < 4; j++)
            b.disk([0, 1.46 + j * 0.23, 0], 0.144 - 0.009 * j, 0.077, bolt, BRASS, 9, 'y', 0)
        })
      }
    },
    1,
    rng() * 0.13 - 0.051,
    -0.071 - 0.19 * rng()
  )
  return true
}

// A brass scale reads across the line between outside fiducials. Its
// recessed housing has the same separation at each waypoint. Individual
// leaves are pitched to the terrain to avoid a solid curb on a steep grade.
function index(b, p, q, width, s, rng) {
  const dx = q[0] - p[0],
    dz = q[1] - p[1],
    length = Math.hypot(dx, dz)
  const ux = dx / length,
    uz = dz / length
  const walk = (t, w, h) => {
    const x = p[0] + ux * t - uz * w * s,
      z = p[1] + uz * t + ux * w * s
    return [x, pavement(x, z) + h, z]
  }
  const step = 0.978
  for (let l = 0.14; l < length - step; l += step) {
    let a = walk(l, width, 0)
    const deep = 0.31 * sin(l * 0.34 + 2.8 * s + p[0]) + 0.27 * cos(l * 0.16 - p[1])
    if (deep < -0.193 || rng() < 0.08 || excluded(a[0], a[2], 0.71)) continue
    const high = mix(-0.071, 0.133, Math.min(1, 0.27 + deep * 1.78))
    let w = 0.58 + rng() * 0.09
    const pt = (u, m, d) => walk(l + u, width + m * w, d + high)
    const corners = [
      [0, -0.54],
      [0.947, -0.54],
      [0.937, 0.49],
      [0.079, 0.52],
    ]
    const rail = corners.map(([u, m]) => pt(u, m, 0))
    const low = corners.map(([u, m]) => pt(u, m, -0.239))
    const col = tint(slate, 0.71 + 0.42 * rng())
    b.join([low, rail], col, STONE)
    b.cap(rail, col, WET)
    b.quad(
      pt(0, -0.26, 0.016),
      pt(0.949, -0.26, 0.016),
      pt(0.94, -0.02, 0.016),
      pt(0.039, -0.02, 0.016),
      bronze,
      BRASS
    )
    const major = Math.floor(l / step) % 6 === 0
    if (high > 0.02 && major) {
      b.quad(
        pt(0.127, -0.19, 0.024),
        pt(0.268, -0.19, 0.024),
        pt(0.268, 0.47, 0.024),
        pt(0.128, 0.47, 0.024),
        bolt,
        BRASS
      )
      b.beam(pt(0.176, 0.49, -0.04), pt(0.176, 1.6, -0.04), 0.067, 0.093, plate, BRASS)
    }
  }
}

export function scales() {
  const rng = random(7741332),
    markers = []
  const lines = new Form(),
    stand = new Form()
  for (let path of transects)
    for (let i = 1; i < path.length; i++) {
      let p = path[i - 1],
        q = path[i]
      const dx = q[0] - p[0],
        dz = q[1] - p[1],
        length = Math.hypot(dx, dz)
      for (let s of sides) {
        index(lines, p, q, 2.71, s, rng)
        let t = s === 1 ? 0.211 : 0.733
        const x = p[0] + dx * t - (dz * s * 3.49) / length,
          z = p[1] + dz * t + (dx * s * 3.49) / length
        if (
          excluded(x, z, 2.41) ||
          map.sites.some(([id, a, b]) => (x - a) ** 2 + (z - b) ** 2 < (id === 'field' ? 15 : 10) ** 2)
        )
          continue
        const a = [x, pavement(x, z), z]
        const tower = markers.length % 4 === 2
        if (vane(stand, a, rng, tower)) markers.push(a)
      }
    }
  return { lines, stand, markers }
}
