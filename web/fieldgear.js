// Night machinery still connected to the public works around the arena.
// Moving parts use the endpoints of the real attack. A stagger cancels a
// pending footprint, including all the geometry attached to that footprint.
import { batch, breaker } from './ordnance.js'
import { zero, mix, clamp, smooth, TAU, PI, sin, cos, GLOW, BRASS, BLADE, STONE } from './form.js'
import { bronze, iron, gold, black } from './monuments.js'
import { floorAt, ground, deck } from './ground.js'
import { radial, heat, charge, force } from './machines/rig.js'

function furrow(b) {
  b.disk(zero, 0.81, 0.28, iron, BRASS, 12)
  for (let d of [-1, 1]) {
    b.ring([0, d * 0.11, 0], 0.79, 0.16, 0.14, bronze, BRASS, 12)
    b.ring([0, d * 0.17, 0], 0.61, 0.074, 0.11, 0xffb539, GLOW, 12)
    b.disk([0, d * 0.21, 0], 0.31, 0.23, bronze, BRASS, 6)
    radial(b, 6, () => b.block([0, d * 0.14, 0.41], [0.107, 0.092, 0.24], gold, BRASS))
  }
  radial(b, 9, () => {
    b.beam([0, 0, 0.66], [0.23, 0, 1.09], 0.31, 0.12, 0xd0b5a4, BLADE, 0.11)
    b.beam([-0.091, 0.063, 0.77], [0.196, 0.061, 1.04], 0.084, 0.074, 0xff8923, GLOW, 0.29)
  })
}
function rows(rack, h, tick) {
  const { a, b, radius, impact, end } = h
  const d = tick - impact,
    heading = Math.atan2(b[0] - a[0], b[1] - a[1])
  const span = Math.hypot(a[0] - b[0], a[1] - b[1])
  const count = Math.ceil(span / (radius * 1.73))
  for (let i = 0; i < count; i++) {
    const pos = (i + 0.5) / count,
      x = mix(a[0], b[0], pos),
      z = mix(a[1], b[1], pos)
    const size = Math.min(radius * 0.87, (span / count) * 0.518)
    const f = smooth(-22 + pos * 11, -5 + 4 * pos, d) * (1 - smooth(end - 2, end + 0.19, tick))
    if (f < 0.001) continue
    // A row of discs rises on each line. Only the teeth show along
    // the first warning, then the hot edge crosses the entire lane.
    const y = floorAt(x, z) + size * (-0.97 + 0.37 * f + 0.51 * smooth(-6, 0, d))
    rack.put(x, y, z, heading + PI / 2, size, 0.11 * (1 - f), tick * 0.229 + i * 0.51)
  }
}

// Collet segments are visible above the floor until the blow. The centre
// remains free for the timing ring throughout the warning.
function collet(b) {
  b.lathe(
    zero,
    [
      [0.56, -0.61],
      [0.71, -0.41],
      [0.79, -0.36],
      [0.81, -0.18],
      [0.81, -0.08],
      [0.83, -0.016],
      [0.67, -0.006],
      [0.58, -0.061],
      [0.53, -0.28],
    ],
    [iron, bronze, iron, heat, black, 0x655451, bronze, iron],
    [BRASS, BRASS, BRASS, GLOW, BRASS, STONE, BRASS, BRASS],
    24
  )
  b.ring([0, -0.006, 0], 0.739, 0.023, 0.047, heat, GLOW, 24)
  radial(b, 12, () => {
    b.block([0, -0.11, 0.741], [0.114, 0.291, 0.381], 0x54413b, BRASS, 0.023, 0.78)
    b.block([0, 0.047, 0.741], [0.087, 0.042, 0.339], bronze, BRASS, 0.011, 0.91)
    b.block([0, 0.071, 0.653], [0.051, 0.014, 0.139], 0xff7c1c, GLOW)
  })
}
function die(b) {
  b.disk([0, -0.441, 0], 0.41, 0.761, 0x35282a, BRASS, 10)
  b.ring([0, -0.13, 0], 0.481, 0.159, 0.121, bronze, BRASS, 10)
  b.disk([0, -0.039, 0], 0.419, 0.189, 0x7d5342, BRASS, 10)
  b.ring([0, 0.071, 0], 0.37, 0.107, 0.053, 0xff8027, GLOW, 10)
  radial(b, 5, () => b.block([0, 0.05, 0.299], [0.117, 0.183, 0.274], iron, BRASS, 0.03, 0.91))
  b.disk([0, 0.171, 0], 0.21, 0.31, iron, BRASS, 6)
  b.disk([0, 0.331, 0], 0.13, 0.066, 0xffb453, GLOW, 6)
}
function strike(outer, inner, h, tick) {
  const d = tick - h.impact
  if (d < -24 || d > 4) return
  const [x, z] = h.a,
    Y = floorAt(x, z),
    r = h.radius
  const release = smooth(1, 4, d)
  const rise = smooth(-24, -11, d),
    fire = smooth(-6, 0, d)
  const yaw = h.id * 2.28 + rise * 0.31 + fire * 0.47
  outer.put(x, Y + r * (rise * 0.151 + fire * 0.146 - 0.148 - 0.395 * release), z, yaw, r)
  inner.put(x, Y + (0.664 * fire + 0.19 * rise - 0.506 - 0.771 * release) * r, z, -yaw, [r, r, r])
}

// Steel covers remain flush until the vent opens. Their scale leaves the
// red outer boundary exposed while the molten core fills the middle.
function grille(b) {
  b.lathe(
    zero,
    [
      [0.821, -0.41],
      [0.893, -0.11],
      [0.907, 0.073],
      [0.837, 0.091],
      [0.674, 0.077],
      [0.591, -0.04],
    ],
    [iron, bronze, black, iron, force],
    [BRASS, BRASS, BRASS, BRASS, GLOW],
    16
  )
  b.disk([0, -0.019, 0], 0.651, 0.137, 0xff8117, 29, 16)
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.163
    const w = Math.sqrt(0.469 - x * x)
    b.block([x, 0.087, 0], [0.093, 0.096, w * 2.1], 0x453033, BRASS, 0.014)
  }
  radial(b, 8, (j) => {
    b.block([0, 0.081, 0.779], [0.16, 0.061, 0.24], j % 2 ? 0x964125 : bronze, BRASS, 0.017, 0.89)
    b.block([0, 0.127, 0.753], [0.059, 0.051, 0.108], j % 2 ? iron : 0xff7c19, j % 2 ? BRASS : GLOW)
  })
}
function vent(grates, h, tick) {
  const { a, radius, impact, end } = h
  const open = smooth(impact - 9, impact + 1, tick) * smooth(end, end - 12, tick)
  if (open < 0.031) return
  const [x, z] = a,
    Y = floorAt(x, z)
  grates.put(x, Y + radius * (-0.149 + 0.169 * open), z, h.id * 0.857, [
    radius * 0.871,
    radius,
    radius * 0.871,
  ])
}

// The capital's traffic barriers are buried in the paving. They announce
// themselves as two metal bands, then thrust up together on impact.
function bollard(b) {
  b.block([0, -0.37, 0], [0.93, 1.32, 0.57], 0x18393d, BRASS, 0.084, 0.81)
  b.block([0, 0.167, 0], [0.85, 0.229, 0.613], 0xc4a78a, 23, 0.049, 0.89)
  b.block([0, 0.281, 0], [0.837, 0.079, 0.571], bronze, BRASS, 0.024, 0.94)
  for (let s of [-1, 1]) {
    b.block([0, 0.269, s * 0.247], [0.637, 0.163, 0.061], 0xff8c26, GLOW)
    b.at(zero, s < 0 ? PI : 0, () => {
      b.plate(
        [
          [-0.331, 0.156],
          [-0.033, 0.083],
          [0.301, -0.183],
          [0.291, -0.514],
          [-0.319, -0.217],
        ],
        0.276,
        0.039,
        0x963523,
        BRASS,
        0.031
      )
      b.beam([-0.281, 0.141, 0.306], [0.309, -0.219, 0.306], 0.049, 0.047, gold, BRASS, 0.81)
      b.beam([-0.281, -0.197, 0.306], [0.309, -0.521, 0.306], 0.049, 0.047, 0xff5921, GLOW, 0.81)
    })
  }
}
function blockade(blocks, h, tick, source) {
  const { a, b, radius, impact } = h,
    d = tick - impact
  if (d < -20 || d >= 5) return
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  const yaw = Math.atan2(a[1] - b[1], b[0] - a[0])
  const n = Math.ceil(length / 2.97)
  const on = source && deck(...source.pos) > source.height + 2 ? ground : floorAt
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n,
      x = mix(a[0], b[0], u),
      z = mix(a[1], b[1], u)
    const rise = smooth(-19 + Math.abs(0.5 - u) * 14, -7, d)
    const fire = smooth(-4, 0, d) * (1 - smooth(1, 4, d))
    const y = on(x, z) + (-0.397 + 0.183 * rise + 0.72 * fire - 0.21 * smooth(2, 4, d)) * radius
    blocks.put(x, y, z, yaw, [length / n, radius * 0.883, radius], 0.114 * fire)
  }
}

// A pair of rails marks the remaining length of a rush. During a wake
// the ceramic shoes rise across the entire lane at the announced time.
function tie(b) {
  b.block([0, -0.064, 0], [1.641, 0.189, 0.191], 0x594440, BRASS, 0.027)
  for (let s of [-1, 1]) {
    b.block([s * 0.673, -0.031, 0], [0.233, 0.174, 0.926], 0x183339, BRASS, 0.034)
    b.block([s * 0.674, 0.041, 0], [0.131, 0.119, 0.983], bronze, BRASS, 0.019, 0.61)
    b.block([s * 0.673, 0.101, 0], [0.051, 0.046, 0.931], 0xff7f1c, GLOW, 0.009)
    b.block([s * 0.673, 0.063, 0], [0.386, 0.113, 0.149], 0xc9b59c, 23, 0.029)
  }
}
function runner(b) {
  b.block([0, -0.361, 0], [1.13, 0.819, 0.449], 0x173237, BRASS, 0.069, 0.86)
  for (let j = -2; j <= 2; j++) b.block([j * 0.206, 0.029, 0], [0.087, 0.11, 0.393], 0xdac39a, 23, 0.019)
  for (let s of [-1, 1]) b.block([0, -0.091, s * 0.227], [0.876, 0.086, 0.061], 0xff8024, GLOW)
}
// When the bogies separate, three large pressure drums run the remaining
// length of the paired rails. Their leading edges follow the swept disk.
function tramRoller(b) {
  for (let s of [-1, 1]) {
    const p = [s * 0.598, 0, 0]
    b.ring(p, 0.839, 0.196, 0.32, iron, BRASS, 20, 'x')
    b.ring([s * 0.737, 0, 0], 0.743, 0.082, 0.098, bronze, BRASS, 20, 'x')
    b.ring([s * 0.776, 0, 0], 0.627, 0.063, 0.047, charge, GLOW, 16, 'x')
    b.disk([s * 0.697, 0, 0], 0.26, 0.343, iron, BRASS, 12, 'x')
    b.disk([s * 0.876, 0, 0], 0.14, 0.043, gold, BRASS, 10, 'x')
    for (let j = 0; j < 6; j++)
      b.at(
        zero,
        0,
        () => {
          b.beam([s * 0.741, 0.11, 0], [s * 0.671, 0.685, 0.139], 0.114, 0.104, bronze, BRASS, 0.87)
        },
        1,
        (j * TAU) / 6
      )
  }
  b.disk(zero, 0.211, 1.47, iron, BRASS, 12, 'x')
  for (let i = 0; i < 16; i++)
    b.at(
      zero,
      0,
      () => {
        b.block([0, 0.819, 0], [1.59, 0.182, 0.186], i % 2 ? bronze : 0x493b32, BRASS, 0.027, 0.86)
        b.block([0, 0.909, 0], [1.26, 0.036, 0.053], i % 2 ? charge : gold, i % 2 ? GLOW : BRASS)
      },
      1,
      (i * TAU) / 16
    )
}
export function carPose(h, tick) {
  const { a, b, radius, impact, end } = h
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    yaw = Math.atan2(dx, dz)
  const u = clamp((tick - impact) / (end - impact))
  const f = smooth(impact - 24, impact - 3, tick)
  const x = a[0] + u * dx,
    z = a[1] + u * dz
  const roll = (u * Math.hypot(dx, dz)) / (radius * 0.75)
  return { x, z, f, roll, yaw }
}
function crossing(ties, coils, drums, h, tick) {
  const { a, b, impact, end, radius } = h
  const dx = b[0] - a[0],
    dz = b[1] - a[1]
  const length = Math.hypot(dx, dz),
    yaw = Math.atan2(dx, dz)
  const live = tick - impact,
    rush = h.pattern !== 'wake'
  if (!length || live < -24 || tick > end + 1) return
  if (h.pattern === 'crossing') {
    const { x, z, f, roll } = carPose(h, tick)
    const r = radius * 0.866
    drums.put(x, floorAt(x, z) + r * (-1 + 1.91 * f), z, yaw, [radius * 1.14, r, r], roll)
  }
  const n = Math.ceil(length / 3.191)
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n
    const behind = rush
      ? 1 - smooth(u - 0.07, u + 0.011, live / Math.max(1, end - impact))
      : 1 - smooth(end - 0.96, end + 0.79, tick)
    const k = smooth(-22 + u * 8, -11 + u * 7, live) * behind
    if (k <= 0.003) continue
    const x = mix(a[0], b[0], u),
      z = mix(a[1], b[1], u)
    const y = floorAt(x, z) + 0.031 - (1 - k) * 0.77
    ties.put(x, y, z, yaw, [radius, rush ? 2.16 : 1.38, length / n])
    if (!rush && live > -7) {
      const fire = smooth(-7, 0, live) * behind
      coils.put(x, y - 1.131 + 2.229 * fire, z, yaw, [radius, 2.13, length / n])
    }
  }
}

// A signal column breaches the pavement at the first marked seat. The
// second pulse has its own impact tick and may lead to two other seats.
function responder(b) {
  b.lathe(
    zero,
    [
      [0, -3.31],
      [0.994, -3.31],
      [0.881, -0.81],
      [0.931, -0.47],
      [0.771, 0.09],
      [0.549, 0.211],
      [0.49, 1.41],
      [0.61, 1.56],
      [0.49, 1.79],
      [0, 1.861],
    ],
    [iron, 0x907566, bronze, iron, gold, 0xffad48, bronze, iron, 0xff9721],
    [BRASS, 23, BRASS, BRASS, BRASS, GLOW, BRASS, BRASS, GLOW],
    12
  )
  b.ring([0, 0.141, 0], 1.221, 0.661, 0.379, bronze, BRASS, 10)
  b.ring([0, 1.291, 0], 1.017, 0.411, 0.163, gold, BRASS, 10)
  radial(b, 5, () => {
    b.beam([0, -0.411, 1.077], [0, 1.911, 0.591], 0.339, 0.319, 0x352e34, BRASS, 0.51)
    b.beam([0, -0.427, 1.221], [0, 1.631, 0.859], 0.106, 0.146, 0xff8f3c, GLOW, 0.36)
  })
}
function groundRelay(column, h, tick) {
  const disk = h.shape === 'disk'
  if (!disk && (h.shape !== 'line' || tick - h.start <= 33)) return
  const [x, z] = h.a,
    y = floorAt(x, z)
  const t = tick - h.start
  const rise = smooth(13, 30, t) - smooth(42, 47, t)
  if (rise < 0.013) return
  column.put(x, y - 2.971 + 3.373 * rise, z, t * 0.081, 1.399)
}

// Ranging heads on independent pivots open where an auxiliary axis or
// a triangulated shot begins. FX uses the same height for the light path.
function collimator(b) {
  b.disk([0, -1.31, 0], 0.521, 2.69, iron, BRASS, 8)
  b.disk([0, -1.011, 0], 0.973, 0.307, bronze, BRASS, 12)
  b.ring([0, -0.866, 0], 0.817, 0.289, 0.144, charge, GLOW, 12)
  b.disk([0, 0, 0], 0.963, 1.14, 0x243d41, BRASS, 16, 'z')
  b.ring([0, 0.031, 0.631], 1.057, 0.241, 0.394, bronze, BRASS, 12, 'z')
  b.lathe(
    [0, 0, 0.676],
    [
      [0.917, 0.061],
      [0.834, 0.741],
      [0.48, 0.53],
      [0.437, 0.199],
      [0.33, 0.159],
      [0, 0.279],
    ],
    [0xba9b77, bronze, iron, charge, charge],
    [BRASS, BRASS, BRASS, GLOW, GLOW],
    12,
    'z'
  )
  for (let s of [-1, 1]) {
    b.block([s * 0.889, -0.341, 0], [0.376, 1.741, 0.717], bronze, BRASS, 0.081)
    b.block([s * 0.889, 0.106, 0.393], [0.261, 0.793, 0.189], 0xc4beac, 23, 0.041)
    b.beam([s * 0.899, 0.37, 0], [s * 1.17, 1.51, -0.764], 0.301, 0.497, iron, BRASS, 0.334)
    b.disk([s * 1.09, 0, 0], 0.291, 0.34, charge, GLOW, 8, 'x')
  }
}
export function lightPath(h, tick) {
  const yaw = Math.atan2(h.b[0] - h.a[0], h.b[1] - h.a[1])
  const arrive = smooth(h.start, h.start + 12, tick)
  const fire = smooth(h.impact - 7, h.impact, tick)
  const leave = smooth(h.end - 1, h.end + 1, tick)
  const y = -2.79 + 5.226 * arrive - 0.419 * fire - 2.941 * leave
  const z = 1.309 - 0.514 * fire
  const p = [h.a[0] + z * sin(yaw), h.a[1] + z * cos(yaw)]
  return { y, p, z, yaw }
}
function optics(emitters, h, tick) {
  const { y, z, yaw } = lightPath(h, tick)
  if (y < -1.83) return
  const x = h.a[0] + (z - 1.31) * sin(yaw),
    v = h.a[1] + (z - 1.31) * cos(yaw)
  emitters.put(x, floorAt(...h.a) + y, v, yaw, 1)
}
export function headAt(id, h) {
  return (
    id >= 20 &&
    id <= 22 &&
    h.shape === 'line' &&
    (h.pattern === 'parallax' ||
      h.pattern === 'satellite' ||
      (id === 21 && h.pattern === 'orbit') ||
      (id === 20 && h.pattern === 'beam' && h.impact - h.start === 27))
  )
}

export function fieldGear(root, armature) {
  const m = { root, armature, motion: [] }
  breaker(m, (x, z, source) =>
    source && deck(...source.pos) > source.height + 2 ? ground(x, z) : floorAt(x, z)
  )
  const saws = batch(m, 88, (b) => b.at(zero, 0, () => furrow(b), 1, PI / 2))
  const outer = batch(m, 4, collet),
    inner = batch(m, 4, die)
  const grates = batch(m, 12, grille)
  const blocks = batch(m, 169, bollard)
  const wheels = batch(m, 3, tramRoller)
  wheels.mesh.name = 'detached rail drums'
  const ties = batch(m, 164, tie),
    runners = batch(m, 150, runner)
  const column = batch(m, 2, responder)
  const emitters = batch(m, 16, collimator)
  const groups = [wheels, saws, outer, inner, grates, blocks, ties, runners, column, emitters]
  return function update(w, tick, t) {
    for (let fn of m.motion) fn(t, w, tick)
    for (let p of groups) p.start()
    for (let h of w.hazards)
      if ((h.pattern === 'barricade' || (h.pattern === 'lockdown' && !h.beam)) && h.shape === 'line') {
        blockade(
          blocks,
          h,
          tick,
          w.enemies.find((e) => e.id === h.source)
        )
      }
    if (w.stage.startsWith('night')) {
      const boss = w.enemies.find((e) => e.kind >= 20 && e.kind < 32)
      let lastSignal = -1
      if (boss)
        for (let h of w.hazards) {
          if (h.source !== boss.id) continue
          const id = boss.kind
          if (headAt(id, h)) optics(emitters, h, tick)
          if (id === 23 && h.shape === 'line' && ['sweep', 'windrow'].includes(h.pattern))
            rows(saws, h, tick)
          if (
            id === 26 &&
            h.shape === 'disk' &&
            ['hammer', 'drill', 'crush', 'compactor'].includes(h.pattern)
          )
            strike(outer, inner, h, tick)
          if (id === 28 && h.shape === 'pool') vent(grates, h, tick)
          if (id === 30 && h.shape === 'line' && ['rush', 'wake', 'crossing'].includes(h.pattern))
            crossing(ties, runners, wheels, h, tick)
          if (id === 31 && h.pattern === 'ricochet' && lastSignal !== h.start) {
            groundRelay(column, h, tick)
            lastSignal = h.start
          }
        }
    }
    for (let p of groups) p.end()
  }
}
