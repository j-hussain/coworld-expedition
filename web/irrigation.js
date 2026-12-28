// Low-pressure runs between the eight surviving mill and pump foundations.
// Each path is surveyed in world coordinates. Width is measured from
// centreline to inner bank. The caps are shallow enough to skid across.
import * as T from 'three'
import { Form, sin, cos, clamp, random, tint, WET, BRASS, STONE, WATER } from './form.js'
import { bronze, iron, black, gold } from './architecture.js'

const routes = [
  [1.54, [395, -333], [380, -342], [363, -363], [318, -383], [311, -405], [326, -427]],
  [1.04, [395, -333], [392, -308], [416, -283], [428, -243], [420, -210], [401, -174], [398, -138]],
  [1.34, [398, -138], [383, -116], [359, -121], [349, -149], [344, -178], [361, -205], [362, -230]],
  [
    1.62,
    [326, -427],
    [293, -442],
    [267, -425],
    [243, -403],
    [208, -397],
    [174, -407],
    [151, -412],
    [132, -389],
  ],
  [1.33, [132, -389], [107, -384], [77, -365], [84, -336], [106, -316], [97, -287]],
  [
    1.67,
    [97, -287],
    [100, -259],
    [92, -236],
    [66, -214],
    [57, -186],
    [62, -158],
    [84, -140],
    [112, -127],
    [147, -132],
    [162, -142],
  ],
  [
    1.41,
    [244, -296],
    [216, -298],
    [189, -277],
    [170, -260],
    [169, -234],
    [156, -209],
    [162, -171],
    [162, -142],
  ],
  [1.18, [244, -296], [273, -309], [296, -328], [324, -334], [347, -320], [367, -317], [395, -333]],
  [1.61, [398, -138], [419, -128], [445, -110], [447, -82], [433, -61]],
  [
    1.15,
    [132, -389],
    [164, -353],
    [195, -349],
    [202, -326],
    [180, -300],
    [158, -285],
    [127, -280],
    [97, -287],
  ],
  [
    1.15,
    [244, -296],
    [242, -267],
    [222, -244],
    [217, -205],
    [228, -159],
    [225, -119],
    [207, -97],
    [197, -80],
  ],
]
const bank = 0x977e60,
  rock = 0x766455,
  edge = 0x5b4533,
  reed = 0x797b3a
let rows
let map
// Compact distance field shared by meadow placement, the shoulder
// colour of the soil, and the contact effects under a crossing chassis.
export function runDistance(x, z) {
  return !map || x < 0 || x > 480 || z > 0 || z < -480
    ? 14
    : map[((x + 0.5) | 0) + 481 * ((0.5 - z) | 0)] * 0.0625
}

export function surveyRuns() {
  if (rows) return rows
  map = new Int8Array(481 * 481).fill(127)
  rows = routes.map(([radius, ...path], id) => {
    const arc = new T.CatmullRomCurve3(path.map(([x, z]) => new T.Vector3(x, 0, z)))
    const points = arc.getSpacedPoints(Math.ceil(arc.getLength() / 0.734))
    return points.map(({ x, z }, i) => {
      const a = points[Math.max(0, i - 1)],
        b = points[Math.min(i + 1, points.length - 1)]
      const dx = b.x - a.x,
        dz = b.z - a.z
      const l = Math.hypot(dx, dz)
      const r = radius * (1 + 0.13 * sin(0.097 * i + 3.41 * id) + 0.062 * sin(0.291 * i + id))
      for (let u = Math.floor(x) - 6; u <= x + 6; u++)
        for (let v = Math.floor(-z) - 6; v <= 6 - z; v++) {
          const k = u + v * 481
          map[k] = Math.min(map[k], Math.round(16 * (Math.sqrt((x - u) ** 2 + (z + v) ** 2) - r)))
        }
      return { x, z, u: dz / l, v: -dx / l, r }
    })
  })
  return rows
}

function at({ x, z, u, v }, w, h, pave) {
  const a = x + u * w,
    b = z + v * w
  return [a, pave(a, b) + h, b]
}

function block(b, prev, next, outer, inner, h, col, pave) {
  // Short quays sit on the local grade, even across a triangle boundary.
  const p = prev,
    q = next
  const bottom = [
    at(p, inner, -0.091, pave),
    at(p, outer, -0.084, pave),
    at(q, outer, -0.084, pave),
    at(q, inner, -0.091, pave),
  ]
  const top = [
    at(p, inner, h, pave),
    at(p, outer, h - 0.043, pave),
    at(q, outer, h - 0.034, pave),
    at(q, inner, h, pave),
  ]
  b.join([bottom, top], tint(col, 0.73), STONE)
  b.quad(...top, col, WET, tint(col, 0.89))
}

function gate(b, p, q, rng, pave, r, width, bridge) {
  const rim = bridge ? 0.159 : 0.131
  // The cultivation road crosses on slotted iron grids. At intervals
  // along the run a much narrower float valve spans both parapets.
  const l = bridge ? 7 : 4
  for (let j = 0; j < l; j++) {
    const t = (2 * j) / l - 1
    const a = (r + 0.16) * t,
      w = ((r + 0.16) * 2) / l
    const u = a + 0.71 * w
    const color = bridge ? tint(iron, 0.79 + 0.31 * rng()) : bronze
    b.quad(at(p, a, rim, pave), at(p, u, rim, pave), at(q, u, rim, pave), at(q, a, rim, pave), color, BRASS)
    if (!bridge)
      b.quad(
        at(p, a, rim + 0.024, pave),
        at(p, a + 0.13, rim + 0.024, pave),
        at(q, a + 0.12, rim + 0.024, pave),
        at(q, a, rim + 0.024, pave),
        black,
        BRASS
      )
  }
  for (let s of [-1, 1]) {
    block(b, p, q, (r + width + 0.103) * s, (r - 0.04) * s, rim + 0.081, bridge ? rock : edge, pave)
    const w = (r + 0.33 * width) * s
    const a = at(p, w, rim + 0.105, pave),
      end = at(q, w, rim + 0.105, pave)
    b.quad(
      a,
      end,
      at(q, w + s * 0.14, rim + 0.101, pave),
      at(p, w + s * 0.14, rim + 0.101, pave),
      bridge ? bronze : gold,
      BRASS
    )
    if (!bridge) b.disk(a, 0.136, 0.073, bronze, BRASS, 7, 'y', 0)
  }
}

function rushes(b, row, w, rng, pave) {
  const p = at(row, w, -0.12, pave)
  for (let j = 0; j < 6; j++) {
    const t = j * 2.39 + 0.83 * rng(),
      v = cos(t),
      u = sin(t)
    const x = p[0] + 0.29 * v,
      z = p[2] + 0.29 * u
    const h = 0.58 + 0.72 * rng()
    b.frond(
      [x, p[1], z],
      [x + 0.23 * u, p[1] + h, z + 0.19 * v],
      [v * 0.28, 0.03, u * 0.28],
      tint(reed, 0.56),
      tint(reed, 1.24 + 0.33 * rng()),
      2
    )
  }
}

// Encode local grade and signed current in the water vertex streams.
// The across-flow coordinate is continuous between banks. Adjacent spans
// share the same section so a turn never opens a crack in the sheet.
function section(row, pave) {
  const { u, v, x, z } = row
  const dx = (pave(x + 0.91, z) - pave(x - 0.91, z)) / 1.82
  const dz = (pave(x, z + 0.91) - pave(x, z - 0.91)) / 1.82
  const grade = clamp(0.5 + 0.5 * (-v * dx + u * dz))
  const value =
    (Math.round(255 * clamp(0.5 - 0.5 * dx)) << 16) | (Math.round(255 * clamp(0.5 - 0.5 * dz)) << 8)
  const current = [-v, u, 2 * grade - 1]
  return { current, value }
}

export function fieldRuns(parent, mat, water, pave, path, foliage) {
  const runs = surveyRuns(),
    gates = [],
    reeds = new Form()
  for (let [index, rows] of runs.entries()) {
    const b = new Form(),
      rng = random(14223 + index * 173)
    const size = rows.length - 1
    for (let row of rows) Object.assign(row, section(row, pave))
    for (let i = 1; i <= size; i++) {
      const p = rows[i - 1],
        q = rows[i]
      const r = (p.r + q.r) * 0.5
      const isBridge = path(p.x, p.z) < 2.68
      const width = 0.38 + rng() * 0.21
      if (isBridge || i % 38 === 17 || i === 1 || i === size) gate(b, p, q, rng, pave, r, width, isBridge)
      else
        for (let s of [-1, 1]) {
          const u = s * (r + 0.012)
          if (rng() > 0.096) {
            const h = 0.139 + 0.064 * rng()
            const c = tint(rng() < 0.25 ? rock : bank, 0.87 + rng() * 0.29)
            block(b, p, q, u + s * width, u, h, c, pave)
            if (rng() < 0.12) block(b, p, q, u + s * (width + 0.71), u + s * width, h * 0.61, rock, pave)
          }
          if (rng() < 0.081) rushes(reeds, p, u + s * width, rng, pave)
        }
      // A dark, mineral-rich bed makes the shallow film visible when
      // approached from overhead. Split across its width on steep slopes.
      const shade = tint(0x365049, 0.81 + 0.23 * rng())
      const cut = [-1, -0.46, 0, 0.46, 1]
      for (let j = 1; j < cut.length; j++) {
        const a = cut[j - 1],
          d = cut[j]
        const point = (row, t, h) => at(row, row.r * t, h, pave)
        const quad = (h) => [point(p, a, h), point(q, a, h), point(q, d, h), point(p, d, h)]
        b.quad(...quad(0.033), shade, WET)
        const write = (row, t) =>
          water.point(point(row, t, 0.105), row.current, row.value + Math.round(127.5 * (1 + t)), WATER)
        write(p, a)
        write(q, a)
        write(p, d)
        write(p, d)
        write(q, a)
        write(q, d)
      }
    }
    const mesh = b.build(parent, mat, false)
    const { center, radius } = mesh.geometry.boundingSphere
    gates.push({ mesh, x: center.x, z: center.z, radius })
  }
  const border = reeds.build(parent, foliage, false)
  return (x, z) => {
    border.visible = x > -62 && z < 78
    for (let row of gates) row.mesh.visible = (x - row.x) ** 2 + (z - row.z) ** 2 < (121 + row.radius) ** 2
  }
}
