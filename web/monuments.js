import { crown } from './crowns.js'
import {
  Form,
  TAU,
  PI,
  sin,
  cos,
  clamp,
  smooth,
  mix,
  tint,
  group,
  random,
  STONE,
  BRASS,
  GLOW,
  CLOTH,
  WET,
  zero,
  around,
  plus,
  blend,
  minus,
} from './form.js'
import { map, region, ground, floorAt, position } from './ground.js'
import { overgrowth, cypress, verge } from './foliage.js'
import {
  iron,
  black,
  bronze,
  gold,
  boulder,
  accent,
  standard,
  pennant,
  viaduct,
  hub,
  gear,
  cable,
  spire,
  derrick,
} from './architecture.js'
export * from './architecture.js'
import { capitalSpan, feed, mainLine } from './arcades.js'
import { tower } from './towers.js'
import { residence, sluice, avenues } from './municipal.js'
import { bedrock, outcrop } from './outcrops.js'
import { drive, driveFrame, outlets, spillway, strainer } from './mills.js'
import { distributor } from './flumes.js'
import { locks } from './locks.js'
import { mount, receiver } from './astrometry.js'
import { observatory, highlands } from './highlands.js'
import { footing, kiln, foundryPit } from './converters.js'
import { compressor, loaders, industrialTrace } from './foundry.js'
function foundation(b, r, h, c) {
  b.lathe(
    zero,
    [
      [r, -Math.max(18, r * 0.94)],
      [r, h * 0.16],
      [r * 0.74, h * 0.31],
      [r * 0.73, h * 0.36],
      [0, h * 0.36],
    ],
    [c, tint(c, 0.82), bronze, c],
    STONE,
    12
  )
  for (let i = 0; i < 12; i++)
    b.at(zero, (i * TAU) / 12, () => {
      b.beam([0, -7, r * 0.89], [0, h * 0.29, r * 0.72], r * 0.24, r * 0.2, c, STONE, 0.74)
      b.block([0, h * 0.19, r * 0.91], [r * 0.12, h * 0.14, r * 0.18], bronze, BRASS)
    })
}
export function marker(b, r, h, c, glow, rng, withBanner = true) {
  for (let j = 0; j < 3; j++)
    b.block(
      [0, h * 0.051 * j - 2, 0],
      [r * (2.09 - j * 0.19), 4.4, r * (1.87 - j * 0.16)],
      tint(c, 0.81 + j * 0.134),
      STONE,
      0.15
    )
  b.at([0, 0.14 * h, 0], 0, () => {
    b.plate(
      [
        [-0.73 * r, 0],
        [-0.55 * r, h * 0.61],
        [-0.37 * r, 0.81 * h],
        [0.13 * r, 0.89 * h],
        [0.56 * r, h * 0.58],
        [0.79 * r, 0],
      ],
      0,
      0.93 * r,
      c,
      STONE,
      0.083
    )
    b.plate(
      [
        [-0.55 * r, 0],
        [-0.41 * r, h * 0.59],
        [-0.27 * r, 0.76 * h],
        [0.09 * r, 0.82 * h],
        [0.41 * r, h * 0.56],
        [0.56 * r, 0],
      ],
      0.456 * r,
      0.121 * r,
      tint(c, 0.61),
      STONE,
      0.07
    )
    b.ring([0, 0.46 * h, 0.54 * r], r * 0.386, 0.056 * r, 0.056 * r, gold, BRASS, 22, 'z')
    for (let s of [-1, 1]) {
      b.beam(
        [s * 0.09 * r, 0, 0.53 * r],
        [s * 0.09 * r, 0.46 * h - r * 0.351, 0.53 * r],
        0.046 * r,
        0.079 * r,
        bronze,
        BRASS
      )
      b.beam(
        [s * 0.16 * r, 0.46 * h + r * 0.321, 0.535 * r],
        [0, h * 0.79, 0.53 * r],
        0.039 * r,
        0.065 * r,
        bronze,
        BRASS
      )
    }
    b.disk([0, 0.47 * h, 0.553 * r], r * 0.119, 0.048 * r, glow, GLOW, 12, 'z')
    if (withBanner) {
      b.beam([0, 0.72 * h, 0], [0, 1.15 * h, 0], r * 0.061, r * 0.066, bronze, BRASS)
      b.at([0, 1.12 * h, 0], 0.67, () => {
        for (let j = 0; j < 8; j++) {
          let p = (k, v) => [w * k, v * h * 0.11 + sin(k * 0.94) * r * 0.082, sin(0.67 * k) * r * 0.27]
          let w = 0.057 * h
          b.quad(p(j, 0), p(j + 1, 0), p(j + 1, -1 + rng() * 0.16), p(j, -1), 0x8c271c, CLOTH)
        }
      })
    }
  })
}
function causeway(b, def, rng) {
  const [x, z, u, v, drop] = def,
    start = position([x, z]),
    end = position([u, v])
  const w = Math.hypot(u - x, v - z),
    rise = end[1] - start[1]
  const length = Math.hypot(w, rise),
    count = Math.floor(length / 2.71)
  let c = boulder[region(x, z)]
  b.at(
    start,
    -Math.atan2(v - z, u - x),
    () => {
      b.block([length * 0.5, -0.79, 0], [length, 1.54, 10.6], c, WET, 0.23)
      b.block([length * 0.5, -1.74, 0], [length, 0.47, 9.8], bronze, BRASS)
      for (let j = 0; j < count; j++) {
        let px = ((j + 0.5) * length) / count
        b.block(
          [px, -0.024, 0],
          [length / count - 0.026, 0.14, 9.65],
          tint(c, 1.01 + rng() * 0.17),
          WET,
          0.027
        )
        for (let s of [-1, 1]) {
          b.block([px, 0.069, 3.67 * s], [length / count - 0.03, 0.014, 0.154], gold, BRASS)
          b.block([px, 0.15, 5.05 * s], [length / count - 0.06, 0.41, 0.55], tint(c, 1.23), STONE, 0.081)
          if (j % 4 === 0 && j > 2 && j < count - 3) {
            b.block([px, 0.63, 5.1 * s], [0.64, 1.43, 0.81], c, STONE, 0.074, 0.71)
            b.block([px, 1.37, 5.1 * s], [0.47, 0.17, 0.6], 0xffca65, GLOW)
          }
        }
      }
      // The lower path is playable. Put the load into the two banks and
      // take tension above the deck so there are no phantom piers below.
      const reg = region(x, z),
        stripe = accent[reg],
        top = drop * 0.38 + 4.91
      for (let sign of [-1, 1]) {
        const edge = sign * 5.41
        for (let fraction of [0.142, 0.858]) {
          const px = fraction * length
          b.at([px, 0, edge], 0, () => {
            b.block([0, 0.18, 0], [2.69, 3.8, 1.51], c, STONE, 0.14, 0.66)
            b.block([0, top * 0.5, 0], [1.82, top, 1.25], tint(c, 1.13), STONE, 0.16, 0.53)
            for (let height of [0.22, 0.58, 0.96]) {
              b.block([0, top * height, 0], [2.1 - height, 0.29, 1.37], bronze, BRASS, 0.06)
            }
            b.block([0, top * 0.58, sign * -0.56], [0.19, top * 0.62, 0.14], stripe, GLOW)
            hub(b, [0, top, sign * 0.36], 0.97, iron, 'z', stripe, 12)
            b.beam([0, top - 0.54, 0], [0, top - 3.09, -sign * 2.43], 0.61, 0.69, bronze, BRASS, 0.7)
          })
          if (sign === 1) {
            b.block([px, top - 1.01, 0], [0.84, 0.85, 10.84], bronze, BRASS, 0.12)
            b.block([px, top - 1.49, 0], [0.46, 0.17, 6.46], stripe, GLOW)
          }
          const toe = length * (fraction < 0.5 ? 0.008 : 0.992)
          b.pipe(
            [
              [toe, 0.12, edge],
              [px, top - 0.28, edge],
            ],
            [0.28, 0.21],
            iron,
            BRASS,
            7
          )
        }
        const point = (t) => [mix(0.142, 0.858, t) * length, top * (1 - 0.716 * 4 * t * (1 - t)), edge]
        b.pipe(
          Array.from({ length: 25 }, (_, i) => point(i / 24)),
          0.18,
          bronze,
          BRASS,
          7
        )
        for (let k = 1; k < 16; k++) {
          let q = point(k / 16)
          b.beam(q, [q[0], -0.77, edge], 0.105, 0.121, iron, BRASS)
          b.block([q[0], -0.85, edge], [0.89, 1.58, 0.41], tint(c, 1.4), STONE, 0.086)
          if (k % 3 === 1) b.block([q[0], -1.71, edge], [0.61, 0.2, 0.39], stripe, GLOW)
        }
        for (let i = 1; i < count - 1; i++) {
          let px = ((i + 0.5) * length) / count
          b.beam([px, -0.65, edge], [px, -1.98, edge * 0.55], 0.26, 0.23, iron, BRASS)
          if (i % 4 === 2) b.block([px, -1.99, edge * 0.59], [0.28, 0.17, 1.45], stripe, GLOW)
        }
      }
    },
    1,
    0,
    Math.atan2(rise, w)
  )
}
function concourse(b, span, rng) {
  const [x, z, u, v, count, rise, gaps] = span
  const w = Math.hypot(u - x, v - z),
    spacing = w / count
  let high = -Infinity,
    low = Infinity
  for (let j = 0; j <= count; j++) {
    const y = ground(mix(x, u, j / count), mix(z, v, j / count))
    high = Math.max(y, high)
    low = Math.min(y, low)
  }
  const height = high + rise,
    reg = region(x, z),
    col = boulder[reg]
  if (reg === 3) return capitalSpan(b, span, height)
  viaduct(b, [x, height, z], [u, height, v], count, height - low + 17, col, 1, gaps)
  b.at([x, height, z], -Math.atan2(v - z, u - x), () => {
    for (let i = 0; i <= count; i++) {
      if (gaps.includes(i) && gaps.includes(i - 1)) continue
      if (reg === 1) {
        const depth = height - ground(mix(x, u, i / count), mix(z, v, i / count))
        distributor(
          b,
          i,
          x * 637 + z,
          spacing / 38,
          depth,
          gaps.includes(i - 1),
          gaps.includes(i),
          i === count
        )
      }
      let end = i === 0 || i === count || gaps.includes(i) || gaps.includes(i - 1)
      if (end)
        b.at([spacing * i, -2, 0], 0, () =>
          spire(b, spacing * 0.21, 7 + rise * 0.39, col, rng, accent[reg], 0)
        )
      else if (reg === 1) {
        cypress(b, [spacing * i - 2, 0, 0.46], 5 + rng() * 9, 0.85, 0x26291d, rng)
        if (rng() < 0.49) cypress(b, [spacing * i + 1, 1, -1], 7, 0.66, 0x30331f, rng)
      }
      if (!end && rng() < 0.57)
        pennant(
          b,
          [spacing * i, -spacing * 0.32, spacing * 0.13],
          spacing * 0.091,
          spacing * 0.29,
          standard[reg],
          rng
        )
      if (i === count || gaps.includes(i)) continue
      b.block([spacing * (i + 0.5), 1, 0], [spacing, 1, spacing * 0.21], tint(col, 0.87))
      for (let s of [-1, 1]) {
        b.beam(
          [spacing * i, 1.78, s * spacing * 0.086],
          [spacing * (i + 1), 1.78, s * spacing * 0.086],
          0.36,
          0.24,
          bronze,
          BRASS
        )
        for (let k = 0; k < 7; k++) {
          const dx = spacing * (i + k / 7)
          b.block([dx, 1.37, s * spacing * 0.082], [0.55, 1.44, 0.65], tint(col, 1.21))
        }
      }
      if (reg === 2) {
        b.pipe(
          [
            [i * spacing, 1.62, 0],
            [(i + 1) * spacing, 1.62, 0],
          ],
          1.81,
          black,
          BRASS,
          9
        )
        for (let j = 0; j < 4; j++)
          b.disk([(i + j * 0.25) * spacing, 1.78, 0], 2.17, 1.27, bronze, BRASS, 10, 'x', 0)
      }
    }
  })
}

export function makeLandmark(parent, mat, desc, tickers, emitters, rng) {
  const [id, x, z, r, h] = desc
  const reg = region(x, z),
    color = boulder[reg]
  let root = group(parent, [x, ground(x, z), z])
  root.rotation.y = Math.atan2(-x, -z) + 0.39
  const b = new Form(),
    mobile = new Form(),
    joint = group(root)
  if (id === 'scar') outcrop(b, desc, root.rotation.y)
  else if (id === 'marker') marker(b, r, h, color, accent[reg], rng)
  else if (id === 'block' && reg === 2) {
    compressor(b, r, h, rng)
    const dx = Math.sin(root.rotation.y) * r * 0.14,
      dz = Math.cos(root.rotation.y) * r * 0.14
    emitters.push({ p: [x - dx, ground(x, z) + h, z - dz], scale: r * 0.23, count: 8 })
  } else if (id === 'block') residence(b, r, h, x, random(x * 681 + z))
  else if (reg === 3 && ['keep', 'spire', 'gate'].includes(id)) tower(b, mobile, joint, tickers, desc)
  else if (['keep', 'spire', 'gate'].includes(id)) {
    const depth = Math.max(9, r * 0.919)
    b.at([0, -depth, 0], 0, () => spire(b, r, h + depth, color, rng, accent[reg]))
    if (id === 'keep') {
      for (let side of [-1, 1]) {
        b.at([side * r * 0.56, 0, -r * 0.36], 0, () =>
          spire(b, r * 0.47, h * 0.76, color, rng, accent[reg], 0)
        )
        pennant(b, [side * r * 0.46, h * 0.54, r * 0.61], r * 0.28, h * 0.29, standard[reg], rng)
      }
    }
  } else if (reg === 0) {
    foundation(b, r, h * 0.8, color)
    observatory(b, r, h, id, rng)
    mount(root, joint, b, mat, desc, tickers)
    // The receiver sets the final bearing of the whole foundation.
    bedrock(b, desc, root.rotation.y)
  } else if (id === 'sluice') {
    sluice(b, mobile, r, h, random(x * 321 + z))
    joint.position.set(0, h * 0.51, 0.405 * r)
    tickers.push((t) => {
      joint.rotation.z = x + t * 0.088
    })
  } else if (reg === 1) {
    foundation(b, r, h * 0.56, color)
    bedrock(b, desc, root.rotation.y, outlets(x, z, r, root.rotation.y))
    spillway(b, x, z, r, h, root.rotation.y)
    const frame = driveFrame(r, h, id === 'pump')
    joint.position.set(0, frame.y, frame.z)
    drive(b, mobile, r, h, frame, id === 'pump', x, z)
    tickers.push((t) => {
      joint.rotation.z = t * (id === 'mill' ? 0.114 : -0.311) + x
    })
    if (id === 'mill') {
      b.at([0, frame.hoist, -r * 0.41], 0, () => derrick(b, r * 0.61, h * 1.28, color, 'press'))
      strainer(root, mat, b, frame, r, h, tickers, x)
      pennant(b, [0.46 * r, h * 0.89, -r * 0.12], r * 0.31, h * 0.28, 0x96311f, rng)
    }
  } else if (reg === 2) {
    if (id !== 'pit') foundation(b, r, h * 0.54, color)
    else
      b.lathe(
        zero,
        [
          [r, -22],
          [r, h * 0.083],
          [r * 0.873, h * 0.087],
          [r * 0.37, h * 0.087],
          [0, h * 0.084],
        ],
        [color, iron, black, iron],
        STONE,
        24
      )
    bedrock(b, desc, root.rotation.y)
    footing(b, r, h, id, x, z)
    if (id === 'crane') {
      derrick(b, r * 0.88, h, color, true)
      loaders(b, r * 0.88, h)
      gear(mobile, zero, 0.71 * r, 3, bronze)
      joint.position.set(0, h * 0.47, r * 0.32)
    } else if (id === 'pit') {
      joint.position.y = foundryPit(b, mobile, r, h, x, z)
      for (let k of [-1, 1]) {
        const angle = root.rotation.y,
          dx = k * 0.599 * r,
          dz = -0.654 * r
        const p = position([x, z], h * (k > 0 ? 0.946 : 1.174))
        emitters.push({
          p: plus(p, [dx * cos(angle) + dz * sin(angle), 0, dz * cos(angle) - dx * sin(angle)]),
          scale: r * 0.43,
          count: 11,
        })
      }
    } else {
      kiln(b, mobile, r, h, x, z)
      joint.position.y = h * 0.701
      emitters.push({ p: position([x, z], h), scale: r })
    }
    tickers.push((t) => {
      joint.rotation[id === 'kiln' ? 'y' : 'z'] = t * (id === 'pit' ? -0.253 : 0.1)
    })
  }
  crown(b, mobile, desc, id === 'mill' ? driveFrame(r, h, false) : null)
  const wheelHouse = id === 'mill' || id === 'pump'
  if ((reg === 1 || reg === 3) && id !== 'marker') {
    for (let j = 0; j < 5; j++) {
      // Grow at the masonry corners. Expose the locks facing the road.
      const a =
        id === 'sluice'
          ? PI * (0.583 + 0.212 * j)
          : reg === 3
            ? PI * (0.25 + (j % 4) * 0.5) + (j === 4 ? -0.28 : 0.083 * cos(x * j))
            : wheelHouse
              ? PI * (0.51 + 0.247 * j)
              : j * 2.39
      const rr = reg === 3 ? r * (0.89 + rng() * 0.12) : r * (0.69 + rng() * 0.27)
      const level = !wheelHouse
        ? ground(x + sin(a + root.rotation.y) * rr, z + cos(a + root.rotation.y) * rr) - ground(x, z) - 0.6
        : h * (0.083 + 0.109 * clamp((1 - rr / r) / 0.26)) - 0.48
      const p = around(a, rr, level)
      if (reg === 3 || (wheelHouse && (j === 0 || j === 4)) || rng() < 0.68)
        cypress(b, p, 6 + rng() * 14, 1.38, 0x252a21, rng)
      else overgrowth(b, p, 3.2, 7, rng, 0x822c19, 0x302323, false)
    }
  }
  if (mobile.p.length) mobile.build(joint, mat)
  b.build(root, mat).userData.permanent = true
  return root
}

// Several depth planes of broken escarpments. The onset has broad hanging
// valleys, the upper bands retain much finer chains of fractured rock.
function ridge(b, rng, r, d, y, hmax, c, steps, arena) {
  // Correlated folds follow the slope up to the skyline. Independent
  // per-vertex displacement here would read as vertical stripes.
  const table = Array.from({ length: 4096 }, () => rng() - 0.5)
  const shift = rng()
  function field(a, w, offset = 0) {
    const h = (a + shift + 1) * w
    const i = Math.floor(h),
      v = h - i
    const u = 0.26 * v + 0.74 * v * v * (3 - 2 * v)
    return mix(table[offset + (i % w)], table[offset + ((i + 1) % w)], u)
  }
  const segments = 8
  const strip = Array.from({ length: steps }, (_, i) => {
    const a = i / steps,
      phi = TAU * a
    const spine = 1 - Math.abs(field(a, 17, 431) * 2)
    const drift = field(a, 7, 31) * 0.31 + field(a, 21, 41) * 0.14
    const tooth = field(a, 39, 62) * 0.27 + field(a, 131, 308) * 0.113
    const ridge = 0.573 + field(a, 8) * 0.456 + 0.339 * spine + drift + tooth
    const snow = !arena ? 0.18 * cos(phi - 4.12) : 0
    const base = r + d * (0.18 + 0.22 * field(a, 12, 91) + 0.111 * field(a, 31, 672))
    const section = []
    for (let j = 0; j <= segments; j++) {
      const v = j / segments
      const u = a + 0.0021 * (1 - v) * sin(18 * phi - 2.21 * v)
      const fault = field(u, 71, 871) * 0.067 + field(u, 291, 380) * 0.024
      const s = field(u + 0.036 * j, 381, 3401)
      const back = field(u, 21, 281) * 0.21 + field(u, 64, 720) * 0.097
      const x =
        base +
        d *
          (0.67 * v +
            0.19 * v * v +
            back +
            0.056 * sin(j * 1.86 + drift * 11) +
            fault * (1 - v * 0.43) +
            s * 0.013)
      const erosion = 0.048 * field(a, 263, 2390) + 0.031 * field(a, 488, 1314)
      const peak = ridge + snow + erosion * smooth(0.5, 1, v)
      const low = j === 0 ? -199 : hmax * (v * peak + fault + s * 0.037)
      const azimuth = phi + 0.029 * sin(3 * phi) + 0.011 * sin(11 * phi - v * 2) + 0.004 * cos(35 * phi + v)
      section.push(around(azimuth, Math.max(r - 1.7, x), y + low))
    }
    return section
  })
  for (let i = 0; i < steps; i++) {
    const a = strip[i],
      q = strip[(i + 1) % steps]
    const tone = field(i / steps, 58, 3711) * 0.31
    for (let j = 1; j < a.length; j++) {
      let stone = tint(c, 0.69 + tone + 0.096 * rng() + 0.046 * j)
      b.tri(a[j - 1], a[j], q[j], stone, 16)
      b.tri(q[j], q[j - 1], a[j - 1], tint(stone, 0.91 + 0.18 * rng()), 16)
    }
  }
}
export function outskirts(parent, mat, arena = -1) {
  const rng = random(501 + arena),
    g = group(parent),
    b = new Form()
  const final = arena >= 0,
    range = final ? (arena === 2 ? 106 : 131) : 683
  ridge(b, rng, range, final ? 98 : 147, -54, final ? (arena === 2 ? 105 : 91) : 171, 0x464250, 834, final)
  ridge(
    b,
    rng,
    range * (arena === 3 ? 1.87 : 1.36),
    final ? 147 : 223,
    -33,
    arena === 3 ? 203 : final ? 146 : 228,
    0x53505a,
    1107,
    final
  )
  b.build(g, mat, false)
  return g
}
// High suspended pressure mains follow the original civil engineering axes.
// End supports coincide with collidable landmark foundations.
export function aqueduct(b, a, d, c, city = false) {
  const v = minus(d, a),
    run = Math.hypot(v[0], v[2]),
    rise = v[1],
    w = Math.hypot(run, rise)
  let center = blend(a, d, 0.5)
  const count = Math.floor(w / 20)
  // Survey the clearance across the full width of the sagging load cable,
  // including upper bridge decks. Lift the anchors at a high saddle.
  let slack = Math.min(9, run * 0.062),
    lift = 0
  for (let j = 0; j <= run; j += 1.5) {
    const p = blend(a, d, j / run),
      t = j / run
    for (let side of [-4, 0, 4]) {
      const level = floorAt(p[0] + (v[2] * side) / run, p[2] - (v[0] * side) / run)
      let needed = level + 9.61 + 4 * t * (1 - t) * slack - p[1]
      lift = Math.max(needed, lift)
    }
  }
  center[1] += lift
  b.at(
    center,
    -Math.atan2(v[2], v[0]),
    () => {
      if (city) return mainLine(b, w, slack)
      b.block([0, 0, 0], [w, 2.78, 6.2], c, STONE, 0.23)
      b.block([0, 1.6, 0], [w, 0.51, 6.98], tint(c, 1.14), STONE)
      for (let sign of [-1, 1]) {
        b.beam([-w / 2, 2.46, sign * 2.6], [w / 2, 2.46, sign * 2.6], 1.6, 1.8, bronze, BRASS)
        for (let n = 0; n < count; n++) {
          let x = ((n + 0.5) * w) / count - w * 0.5
          b.block([x, 0.3, sign * 2.81], [1.63, 4.37, 2.2], c, BRASS)
        }
        cable(b, [-w * 0.5, -1, sign * 3], [w * 0.5, -1, sign * 3], slack, 0.27, iron, 23)
      }
      for (let n = 0; n < count; n++) {
        let f = (n + 0.5) / count
        b.beam(
          [w * f - w * 0.5, -4 * f * (1 - f) * slack - 1, 2.93],
          [w * f - w * 0.5, 0, 2.93],
          0.26,
          0.26,
          bronze,
          BRASS
        )
      }
    },
    1,
    0,
    Math.atan2(rise, run)
  )
}
export function civilWorks(parent, mat, tickers, emitters, flares) {
  const rng = random(727),
    g = group(parent)
  const roots = map.landmarks
    .filter((v) => v[0] !== 'pier' && v[0] !== 'support' && v[0] !== 'abutment')
    .map((v) => makeLandmark(g, mat, v, tickers, emitters, rng))
  g.traverse((m) => m.layers.enable(2))
  const yards = industrialTrace(g, mat, flares, emitters)
  const snow = highlands(g, mat, flares)
  const streets = avenues(g, mat)
  const gardens = verge(g, mat)
  for (let [id, x, z, r, h] of map.landmarks) {
    if (id === 'kiln' || id === 'pit') {
      for (let i = 0; i < 6; i++) {
        let p = plus([x, ground(x, z), z], around((TAU * i) / 6, r * 0.77, h * 0.32))
        flares.push({ p, size: r * 1.61, c: 0xff661c, strength: 0.44 })
      }
      flares.push({ p: position([x, z], h + 1), size: 2.2 * r, c: 0xff4e07, strength: 0.59 })
    }
  }
  for (const v of map.spans) {
    const b = new Form()
    concourse(b, v, rng)
    const span = b.build(g, mat)
    span.userData.permanent = true
    span.layers.enable(2)
  }
  for (let v of map.causeways) {
    const b = new Form()
    causeway(b, v, rng)
    b.build(g, mat).userData.permanent = true
  }
  // Separate bounds let both the local shadow and the camera reject distant spans.
  const anchor = (i) => {
    let [, x, z, , h] = map.landmarks[i]
    return position([x, z], h * 0.41)
  }
  for (let [i, j] of [
    [0, 1],
    [2, 0],
    [3, 4],
    [6, 7],
    [6, 8],
    [8, 11],
    [6, 9],
    [12, 13],
    [12, 14],
    [12, 15],
    [12, 16],
    [18, 19],
    [18, 20],
    [21, 20],
    [22, 18],
    [23, 18],
  ]) {
    let a = anchor(i),
      d = anchor(j)
    if (i < 6) {
      // Feed the outside of each yoke. Stopping at a centre line would
      // carry the entire bridge through the altitude motor.
      const tip = (n, p, q) => {
        const desc = map.landmarks[n]
        if (desc[0] === 'spire') return p
        const { yaw, radius, pivot } = receiver(desc)
        const dx = cos(yaw),
          dz = -sin(yaw)
        const side = Math.sign(dx * (q[0] - p[0]) + dz * (q[2] - p[2]))
        return [
          p[0] + dx * side * radius * 1.311,
          ground(p[0], p[2]) + pivot - 0.44 * radius,
          p[2] + dz * side * radius * 1.311,
        ]
      }
      const A = tip(i, a, d),
        D = tip(j, d, a)
      a = A
      d = D
    }
    if (i >= 18) {
      const A = map.landmarks[i],
        D = map.landmarks[j]
      a = feed(A, D)
      d = feed(D, A)
    }
    const link = new Form()
    aqueduct(link, a, d, boulder[region(a[0], a[2])], i >= 18)
    link.build(g, mat).userData.permanent = true
  }
  const gates = locks(g, mat)
  return (x, z, q = 1) => {
    gates(x, z)
    gardens(x, z, q)
    yards(x, z)
    snow(x, z)
    streets(x, z)
    for (let obj of roots) {
      const distance = (obj.position.x - x) ** 2 + (obj.position.z - z) ** 2
      obj.visible = distance < 495 ** 2
    }
  }
}
