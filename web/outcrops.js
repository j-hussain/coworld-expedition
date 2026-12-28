// Fracture planes on the accessible cliffs. A spur follows the slope at its
// foot. The upper ledges shear back toward the summit, with alternating
// veins and softer, recessed strata. Work entirely in landmark coordinates.
import {
  TAU,
  sin,
  cos,
  mix,
  tint,
  dye,
  random,
  around,
  plus,
  minus,
  mul,
  blend,
  cross,
  unit,
  ROCK,
  STONE,
  BRASS,
  GLOW,
  zero,
} from './form.js'
import { ground, pavement, region } from './ground.js'
import { cypress, overgrowth } from './foliage.js'
import { bronze, gold, iron, cable } from './architecture.js'

const CLIFF = 31
const cap = [0x87858a, 0xa27d40, 0x716563]
const flint = [0x595760, 0x866345, 0x584541]
const drift = [0x80776b, 0xaa7348, 0x4e4546]
const floe = [0x879198, 0x966735, 0x574441]

// A broad plane across the crown, disturbed at its hem. Keep the snow line
// continuous over the short facets around each shallow depression.
function crown(b, edge, core, colour) {
  const n = edge.length
  const slopes = edge.map((p, i) => unit(cross(minus(p, core), minus(edge[(i + 1) % n], core))))
  const average = unit(slopes.reduce(plus, zero))
  const vertex = slopes.map((k, i) => unit(plus(average, plus(k, slopes[(i + n - 1) % n]))))
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    b.point(core, average, tint(colour, 1.08), CLIFF)
    b.point(edge[i], vertex[i], colour, CLIFF)
    b.point(edge[j], vertex[j], colour, CLIFF)
  }
}

// Last intact cable stays and inspection lamps at surveyed overlooks.
function bracket(b, start, end, height) {
  const offset = [0.066 * height, height, 0]
  const mast = plus(start, offset)
  for (let [p, q] of [
    [start, mast],
    [end, plus(end, mul(offset, 0.53))],
  ]) {
    const a = plus(p, [0, -1.65, 0])
    b.beam(a, blend(p, q, 0.37), 0.86, 0.9, iron, BRASS, 0.54)
    b.beam(a, q, 0.26, 0.24, bronze, BRASS, 0.76)
    for (let y of [0.42, 0.79, 0.96]) b.block(blend(p, q, y), [0.48, 0.21, 0.48], gold, BRASS)
    b.block(q, [0.28, 0.49, 0.28], 0xff9a54, GLOW)
  }
  cable(b, blend(start, mast, 0.79), plus(end, mul(offset, 0.39)), 1.41, 0.047, iron, 9)
  b.beam(blend(start, mast, 0.72), plus(start, [1.6, -0.36, 0.34]), 0.12, 0.12, bronze, BRASS)
}

// The footing and the talus use the actual triangles under each point.
function survey(x, z, turn) {
  const c = cos(turn),
    s = sin(turn),
    base = ground(x, z)
  return ([u, , v]) => pavement(x + u * c + v * s, z - u * s + v * c) - base
}

// A broken flake with one sloping cleft. Debris trails along a short fan
// below the break, progressively smaller down to the walking surface.
function debris(b, floor, radius, phi, scale, tone, rng) {
  const count = 4 + Math.floor(4 * rng())
  const drift = rng() - 0.5
  for (let i = 0; i < count; i++) {
    const f = i / count
    const size = scale * (1 - f) ** 1.65 * (0.73 + 0.52 * rng())
    const point = around(
      phi + (scale / radius) * (drift * f * 3 + (rng() - 0.5) * 1.52),
      radius + scale * (0.1 + f * 1.72 * rng())
    )
    const a = phi + drift + rng() * 1.1
    const col = tint(tone, 0.81 + rng() * 0.41)
    const height = Math.min(0.83, size * (0.32 + 0.28 * rng()))
    const corner = (u, v, l) => {
      const p = plus(point, [size * (u * cos(a) + v * sin(a)), 0, size * (v * cos(a) - u * sin(a))])
      p[1] = floor(p) + l * height
      return p
    }
    const foot = [
      corner(-0.94, 0.19, -0.45),
      corner(0.14, 0.57, -0.28),
      corner(1, 0.16, -0.61),
      corner(0.55, -0.51, -0.62),
      corner(-0.66, -0.43, -0.54),
    ]
    const left = corner(-0.43, -0.17, 1),
      right = corner(0.61, 0.1, 0.37 + 0.34 * rng())
    for (let k = 0; k < 5; k++)
      b.tri(
        foot[k],
        foot[(k + 1) % 5],
        k === 1 || k === 2 ? right : left,
        tint(col, 0.52),
        ROCK,
        tint(col, 0.55),
        col
      )
    b.tri(foot[1], right, left, col, ROCK, col, tint(col, 1.23))
    b.tri(foot[3], left, right, col, ROCK, tint(col, 1.17), col)
  }
}

// The high country breaks along a steep foliation. In the fields undercut
// soft layers sit beneath a resistant, more evenly bedded sandstone cap.
// Cooling basalt splits along the length of the flow, with few cross joints.
// Each row is height, exposed width and value at that change in section.
function section(reg, rng, taper) {
  const cut = 0.42 + rng() * 0.22
  if (reg === 0)
    return [
      [0, 1.48, 0.51],
      [0.29, 1.28, 0.84],
      [cut - 0.06, 1.18, 1.1],
      [cut, 0.98, 0.71],
      [cut + 0.022, 1.04, 1.04],
      [cut + 0.103, 1.01, 1.19],
      [cut + 0.148, 0.89 - taper * 0.42, 0.86],
      [0.864, 0.86 - taper * 0.41, 1.04],
      [0.914, 0.92 - taper * 0.34, 1.12],
      [0.968, 0.83 - taper * 0.54, 1.14],
      [1, 0.65 - taper * 0.67, 1.16],
    ]
  if (reg === 1) {
    const rows = [
      [0, 1.12, 0.61],
      [0.21, 1.04, 0.93],
    ]
    for (const t of [cut * 0.74, cut + 0.144]) {
      const width = 1 - t * taper
      const bite = 0.123 + rng() * 0.122
      rows.push(
        [t, width, 1.07],
        [t + 0.018, width - 0.057, 0.82],
        [t + 0.042, width - bite, 0.63],
        [t + 0.077, width - bite, 0.64],
        [t + 0.108, width + 0.023, 1.09]
      )
    }
    rows.push([0.944, 1 - taper, 1.12], [0.98, 0.94 - taper, 1.26], [1, 0.81 - taper, 1.26])
    return rows
  }
  return [
    [0, 1.15, 0.53],
    [cut, 1.06, 0.98],
    [cut + 0.017, 0.89, 0.62],
    [cut + 0.045, 0.94, 1.04],
    [0.73 + 0.18 * taper, 0.94, 0.96],
    [0.746 + 0.18 * taper, 0.83, 0.77],
    [0.762 + 0.18 * taper, 0.86, 1.09],
    [1 - taper * 0.31, 0.82, 1.15],
    [1, 0.69, 1.26],
  ]
}

export function outcrop(b, desc, turn) {
  const [, x, z, r, h] = desc
  const reg = region(x, z)
  const rng = random(((x + 480) * 16383 + z + 480) ^ 0x9a39)
  const floor = survey(x, z, turn)
  const angle = TAU * rng()
  const c = cos(angle),
    s = sin(angle)
  const local = (u, v, y = 0) => [r * (u * c + v * s), y, r * (v * c - u * s)]
  const dip = [0.22 + rng() * 0.76, 0.063 + rng() * 0.17, 0.18][reg]
  const fault = rng() - 0.5
  const lean = [0.149 + 0.247 * rng(), 0.12, 0.047][reg]
  const seats = []
  // Adjacent leaves share a dip and a direction of shear. Weathering cuts
  // farther back where joints meet. Keep the exposed fracture edges sharp
  // and let the tops of the interrupted beds take the snow and vegetation.
  function slab(x, z, length, width, rise, skew = 0) {
    const center = local(x, z)
    const top = Math.max(floor(center) + 2.6, rise * h)
    const shift = local(lean * rise, fault * rise * 0.189)
    const apex = plus(plus(center, shift), [0, top, 0])
    const tone = dye(flint[reg], drift[reg], rng() * 0.92)
    const n = reg === 0 ? (rise > 0.59 ? 13 : 9) : reg === 1 ? (rise > 0.65 ? 17 : 11) : 6
    const taper = 0.045 + rng() * (reg === 1 ? 0.18 : 0.31)
    const levels = section(reg, rng, taper)
    const outline = Array.from({ length: n }, (_, k) => {
      const p = (TAU * (k + 0.43 * (rng() - 0.5))) / n
      const corner = (t) => Math.sign(t) * Math.pow(Math.abs(t), reg === 2 ? 1 : 0.62)
      const bite = 0.87 + rng() * 0.264
      const u = length * corner(sin(p)) * bite
      const v = width * corner(cos(p)) * bite
      const edge = local(u + skew * v, v - skew * u)
      const bed = r * (dip * u + 0.26 * fault * v)
      const crest = reg === 0 ? -r * (0.18 * Math.abs(u) + 0.39 * Math.abs(v)) : -r * 0.042 * Math.abs(v)
      return {
        edge,
        bed,
        crest,
        fracture: Math.min(length * r, rise * h * 0.39) * 0.271 * (rng() - 0.5),
        chip: rng() * 0.168,
        value: 0.79 + rng() * 0.34,
      }
    })
    let previous
    const base = Math.min(-1, floor(center) - 0.84)
    for (let j = 0; j < levels.length; j++) {
      const [f, span, value] = levels[j]
      const rim = j >= levels.length - 2
      const row = outline.map(({ edge, bed, crest, fracture, chip }, k) => {
        const erosion =
          chip * f + sin(f * 8.72 + k) * 0.051 + (reg === 0 ? 0.105 : 0.034) * cos(f * 11.18 - k * 2.5)
        const w = span - erosion
        const p = plus(plus(center, mul(shift, f)), mul(edge, w))
        // Clip only exposed toe corners against the authoritative cylinder.
        const d = Math.hypot(p[0], p[2])
        const limit = r * (0.986 + 0.014 * cos(k * 2.47 + angle + f))
        if (d > limit) {
          p[0] *= limit / d
          p[2] *= limit / d
        }
        p[1] =
          f === 0
            ? Math.min(base - 1.2, floor(p) - 2.1)
            : mix(base, top, f) +
              f * (bed * (0.52 + 0.29 * f) + crest * f ** 3 + fracture + sin(f * 5 + k) * 0.038 * r)
        return p
      })
      if (previous) {
        const vein = reg === 2 && (j === 3 || j === 5) ? 0.37 : reg === 1 && (j === 4 || j === 9) ? 0.49 : 0
        const color = vein ? dye(tone, 0xb56732, vein) : dye(tone, cap[reg], rim ? 0.6 : 0.17 * f)
        for (let k = 0; k < n; k++) {
          const next = (k + 1) % n
          const face = tint(color, outline[k].value)
          b.quad(
            previous[k],
            previous[next],
            row[next],
            row[k],
            tint(face, levels[j - 1][2]),
            CLIFF,
            tint(face, value)
          )
        }
      }
      previous = row
    }
    crown(b, previous, apex, dye(cap[reg], floe[reg], rng()))
    seats.push({ apex, edge: previous })
  }

  if (reg === 0) {
    // One displaced fault, two unequal shoulders and shorter splinters.
    const step = 0.09 + rng() * 0.42
    slab(-0.205, -0.11, 0.78, 0.304, 1, fault * 0.32)
    slab(-0.09, 0.26, 0.61, 0.251, 1 - step, 0.35 + fault * 0.71)
    slab(-0.29, -0.43, 0.51, 0.231, 0.41 + rng() * 0.47, -0.24)
    slab(0.38, -0.29, 0.34, 0.21, 0.41 + rng() * 0.43, 0.21)
    slab(0.25, 0.51, 0.42, 0.17, 0.39 + rng() * 0.25, 0.32)
    for (let i = 0; i < 10; i++) {
      const a = i * 2.4
      slab(
        0.64 * sin(a) - 0.05,
        0.71 * cos(a),
        0.22 + rng() * 0.21,
        0.132 + rng() * 0.17,
        0.13 + 0.35 * rng(),
        (rng() - 0.5) * 0.81
      )
    }
    if ([-193, -360, -309, -57].includes(x)) bracket(b, seats[0].apex, seats[1].apex, 4.92)
  } else if (reg === 1) {
    // A mesa broken by cross faults. Alternate between the full table and
    // a narrower remnant with a detached, slumped terrace on the lee side.
    const extent = 0.221 + rng() * 0.39
    const split = h > r * 1.51
    slab(-0.11, -0.34 + extent * 0.42, split ? 0.56 : 0.78, extent, 1, fault * 0.69)
    slab(-0.37, 0.37, 0.413, 0.283, (split ? 0.51 : 0.39) + rng() * 0.45, -0.38)
    slab(0.39, 0.36, 0.371, 0.33, (split ? 0.59 : 0.32) + rng() * 0.27, 0.27)
    slab(0.41, -0.49, 0.397, 0.22, 0.55 + rng() * 0.26, 0.37)
    slab(-0.44, -0.52, 0.41, 0.27, 0.28 + rng() * 0.31, 0.22)
    slab(-0.72, 0.01, 0.25, 0.44, 0.41 + rng() * 0.29, 0.08)
    slab(0.73, 0.04, 0.24, 0.34, 0.35 + rng() * 0.36, -0.37)
  } else {
    // A stepped basalt sill along the edge of the excavation.
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++) {
        const u = i * 0.338 + (j % 2) * 0.156,
          v = j * 0.343
        if (Math.hypot(u, v) > 0.87) continue
        const depth = Math.abs(u + fault * v + 0.12) + Math.max(0, v + 0.16) * 0.64
        const rise = !i && !j ? 1 : Math.max(0.143, 0.932 - 0.74 * depth + 0.49 * (rng() - 0.5))
        slab(u, v, 0.263, 0.245, rise, 0.248 * (rng() - 0.5))
      }
    // Fallen fragments of the outer columns reach nearly to the foot.
    for (let j = 0; j < 13; j++) {
      const a = j * 2.4
      slab(0.79 * sin(a), 0.79 * cos(a), 0.19, 0.215, 0.16 + rng() * 0.25, rng() * 0.76 - 0.38)
    }
  }
  // The taller remnants take wind on their uppermost layers. Growth
  // gathers on the leeward terraces below their exposed caps.
  const ledges = reg === 0 ? [4, 9] : reg === 2 ? [] : h > r * 1.51 ? [1, 3] : [0, 2]
  for (const k of ledges) {
    const { apex, edge } = seats[k]
    const p = plus(blend(apex, edge[1], 0.69), [0, -0.58, 0])
    if (p[1] < floor(p) + 1.72) continue
    if (reg === 1)
      overgrowth(b, p, 1.98, 3.1 + rng() * 2.12, rng, k > 1 ? 0x953721 : 0xb97c32, 0x3b2723, false)
    else {
      cypress(b, p, 4.7 + 2.61 * rng(), 0.8, 0x393634, rng)
      cypress(b, plus(blend(apex, edge[6], 0.74), [0, -0.34, 0]), 2.94, 0.54, 0x39332d, rng)
    }
  }

  // The lowest course hugs the collision line even on a steep hillside.
  // Above chassis height it breaks back into the tilted beds, exposing
  // wide, irregular ramps of rubble rather than a level shelf.
  const count = Math.ceil(r * 3.5)
  const foot = Array.from({ length: count }, (_, j) => {
    const phi = (TAU * (j + (rng() - 0.5) * 0.44)) / count
    const level = floor(around(phi, r))
    const extent = r - 0.033 - rng() * 0.234
    const lip = 1.61 + 0.41 * rng()
    const grade = (d, h) => around(phi, d, level + h)
    const fold = 0.51 + 0.25 * sin(phi * 4 + angle) + 0.21 * sin(phi * 7)
    const offset = fold * 1.69 + 0.55 * rng()
    const back = grade(r * (0.66 + 0.11 * fold), 2.8 + offset * 1.71)
    back[1] = Math.max(back[1], floor(back) + 1.41)
    return [
      grade(r - 0.42, -2.83),
      grade(extent + 0.04, -0.39),
      grade(extent, lip),
      grade(extent - 0.24 - rng() * 0.69, lip + 0.09 + offset * 0.46),
      back,
      grade(r * 0.25, 0.41),
    ]
  })
  for (let k = 0; k < count; k++) {
    const u = foot[k],
      v = foot[(k + 1) % count]
    const face = dye(flint[reg], drift[reg], rng() * 0.68)
    const col = [0.49, 0.69, 0.97, 1.11, 1.18, 0.82].map((l) => tint(face, l))
    for (let j = 1; j < u.length; j++) b.quad(u[j - 1], v[j - 1], v[j], u[j], col[j - 1], CLIFF, col[j])
  }
  for (let k = 0; k < 12; k++) {
    const phi = (TAU * (k + 0.74 * rng())) / 12
    const size = 0.83 + 1.51 * rng()
    apron(b, floor, r, phi, 0.092 + rng() * 0.114, size * 1.6, reg, rng)
    debris(b, floor, r + 0.64, phi, size, flint[reg], rng)
  }
}

// Partially buried bedding where the intact face meets soil. The only
// part on the walkable side is the low scree sloping down into the soil.
function apron(b, floor, r, phi, half, height, reg, rng) {
  const slope = (rng() - 0.5) * 2.18
  const scale = 0.64 + rng() * 0.79
  const col = dye(flint[reg], drift[reg], rng())
  let last
  for (let k = 0; k <= 5; k++) {
    const f = k / 5
    const angle = phi + half * (2 * f - 1)
    const section = (d, h) => {
      const p = around(angle, r + d)
      p[1] = floor(p) + h
      return p
    }
    const rise = k === 0 || k === 5 ? -0.93 : height * (0.95 - (f - 0.5) * slope) * (0.73 + rng() * 0.37)
    const d = scale * (0.56 + rng() * 0.66)
    const edge = Math.min(0.48, rise * 0.43)
    const course = [
      section(d * 1.43, -0.47),
      section(d * 0.48, edge),
      section(0.01, edge + 0.16),
      section(-0.014 - 0.153 * Math.abs(f - 0.5), rise * 0.73),
      section(-0.197 - rng() * 0.42, rise),
      section(-0.11 * r, rise * 0.9),
    ]
    if (last) {
      const face = tint(col, 0.77 + 0.29 * rng())
      const colors = [0.54, 0.88, 0.82, 1.06, 1.21, 1].map((k) => tint(face, k))
      for (let j = 1; j < course.length; j++)
        b.quad(
          last[j - 1],
          course[j - 1],
          course[j],
          last[j],
          colors[j - 1],
          j < 3 ? ROCK : CLIFF,
          colors[j]
        )
    }
    last = course
  }
}

// Exposed foundations descend much farther on the valley side. Key these
// stretches into the rock with piers and a sloping stone coping. Keep all
// runoff channels clear and stop below galleries, vents and drive wheels.
export function bedrock(b, desc, turn, ports = []) {
  const [, x, z, r, h] = desc
  const reg = region(x, z)
  const floor = survey(x, z, turn)
  const rng = random(371 * x - 531 * z)
  const n = 12
  const deck = h * [0.062, 0.043, 0.032][reg]
  for (let k = 0; k < n; k++) {
    const phi = (TAU * (k + 0.5)) / n
    const y = floor(around(phi, r))
    if (y >= deck - 0.24 || ports.some((p) => cos(phi - p.angle) > cos(0.227 + (p.w + 1.4) / r))) continue
    const high = Math.min(deck - y, reg === 0 ? r * 0.153 : 1.97)
    if (reg === 0 && y < -2.1) {
      b.at(zero, phi, () => {
        const width = 0.29 * r
        const face = 0.966 * r
        const sill = Math.max(y + 1.41, -r * 0.172)
        const stone = tint(0x696b74, 0.72 + 0.24 * rng())
        const depth = 0.059 * r
        b.beam([0, y - 3, face], [0, sill, face - depth * 0.11], width, depth, stone, STONE, 0.76)
        b.block([0, sill, face], [width * 0.87, 0.52, depth * 0.87], stone, STONE, 0.092)
        b.block([0, sill + 0.283, face], [width * 0.82, 0.146, depth * 0.74], bronze, BRASS)
        for (const sign of [-1, 1]) {
          b.beam(
            [sign * width * 0.338, y - 0.62, face + depth * 0.38],
            [sign * width * 0.274, sill, face + depth * 0.19],
            0.329,
            0.361,
            iron,
            BRASS
          )
        }
      })
    }
    if (reg !== 0 && rng() < 0.37) continue
    const half = reg === 0 ? 0.138 + 0.17 * rng() : 0.131 + 0.088 * rng()
    const span = reg === 0 ? phi + 0.232 * (rng() - 0.5) : phi
    apron(b, floor, r, span, half, high * (0.51 + rng() * 0.49), reg, rng)
    if (reg === 0) apron(b, floor, r, span + half * 0.74, half * 0.59, high * 0.54, reg, rng)
    debris(b, floor, r + 0.45, span + half * (rng() - 0.5), 0.83 + rng() * 0.98, flint[reg], rng)
  }
}
