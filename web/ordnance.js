// Draw physical threats from the same footprints and timestamps as the
// policy protocol. There are no client-side collisions or animation timers.
import * as T from 'three'
import {
  Form,
  instanceStream,
  uploadInstances,
  zero,
  random,
  cos,
  sin,
  PI,
  TAU,
  clamp,
  smooth,
  mix,
  BRASS,
  STONE,
  GLOW,
} from './form.js'
import { anchorChain, radial } from './machines/rig.js'
import { weight } from './machines/parts.js'
import { timber, tendril } from './roots.js'
import { tip } from './sweep.js'

// One draw per moving assembly. All placements are rebuilt on seek or
// camera change, so actions during fast playback leave no stale geometry.
export function batch(m, n, make) {
  const b = new Form()
  make(b)
  const mesh = instanceStream(b.geometry(), m.armature, n)
  mesh.layers.enable(1)
  m.root.add(mesh)
  const obj = new T.Object3D()
  obj.rotation.order = 'YXZ'
  return {
    mesh,
    put(x, y, z, yaw, scale = 1, tilt = 0, roll = 0) {
      if (mesh.count === n) return
      obj.position.set(x, y, z)
      obj.rotation.set(tilt, yaw, roll)
      if (Array.isArray(scale)) obj.scale.set(...scale)
      else obj.scale.setScalar(scale)
      obj.updateMatrix()
      mesh.setMatrixAt(mesh.count++, obj.matrix)
    },
    start() {
      mesh.count = 0
    },
    end() {
      uploadInstances(mesh)
    },
  }
}

function brokenPlate(b) {
  const pattern = [
    [-0.57, -0.21],
    [-0.42, -0.51],
    [0.54, -0.31],
    [0.42, 0.18],
    [0.19, 0.46],
    [-0.31, 0.39],
  ]
  b.plate(pattern, 0, 0.46, 0xc5b79a, STONE, 0.13)
  b.plate(
    [
      [0.14, 0.11],
      [0.06, -0.41],
      [-0.13, -0.45],
      [-0.03, 0.44],
      [0.09, 0.43],
    ],
    0.241,
    0.077,
    0x956c3c,
    BRASS,
    0.052
  )
}
function splitStone(debris, h, tick, width, n, force) {
  const lapse = tick - h.impact
  if (lapse < -5 || lapse > 32) return
  const rng = random(36739 * h.id + 81)
  for (let j = 0; j < n; j++) {
    const a = TAU * rng(),
      r = width * (0.37 + 0.56 * rng())
    const dt = (lapse + 4 - rng() * 3) / 30
    const size = force * (0.47 + 0.77 * rng())
    const d = r + dt * (0.69 + 2.41 * rng()) * force
    const y = dt * (8 + 13 * rng()) * size - 23 * dt * dt
    if (dt > 0 && y > -size)
      debris.put(
        h.a[0] + sin(a) * d,
        y - 0.04,
        h.a[1] + cos(a) * d,
        a + dt * 4,
        size,
        a * 7 + dt * 11,
        dt * 8
      )
  }
}
function briar(b) {
  const rng = random(37162)
  const path = [
    [0, -2.17, 0],
    [0.31, -0.26, -0.16],
    [-0.19, 0.64, 0.11],
    [-0.37, 1.57, 0.29],
    [-0.19, 2.27, 0.78],
    [0.01, 2.94, 0.54],
    [0.31, 3.87, 0.16],
  ]
  timber(b, path, 0.651, 0xb99a73, rng, { steps: 3, veins: 1, sides: 7, taper: 0.049 })
  tendril(
    b,
    [
      [0.06, -0.11, -0.53],
      [0.41, 0.37, -0.24],
      [-0.16, 0.98, 0.41],
      [-0.72, 1.39, 0.19],
      [-0.39, 2, 0.41],
      [0.14, 2.29, 0.84],
      [0.49, 2.87, 0.68],
    ],
    0.311,
    0x853826,
    rng,
    { taper: 0.08 }
  )
  b.pipe(
    [
      [-0.473, 0.19, 0.041],
      [-0.531, 0.97, 0.234],
      [-0.612, 1.57, 0.426],
      [-0.351, 2.06, 0.713],
      [-0.042, 2.43, 0.83],
    ],
    [0.097, 0.062, 0.053, 0.061, 0.03],
    0xff7e2b,
    GLOW,
    5
  )
}
function archive(m) {
  const stems = batch(m, 104, briar),
    debris = batch(m, 123, brokenPlate)
  const pieces = [stems, debris]
  function grow(h, tick, time) {
    const { pattern, shape, radius, impact, end, id, a, b } = h
    const dt = tick - impact
    if (pattern === 'tension') {
      if (shape === 'line') {
        const length = Math.hypot(b[0] - a[0], b[1] - a[1])
        const yaw = Math.atan2(b[0] - a[0], b[1] - a[1])
        const n = Math.max(4, Math.ceil(length / 2.7))
        for (let i = 0; i < n; i++) {
          const u = (i + 0.5) / n,
            x = mix(a[0], b[0], u),
            z = mix(a[1], b[1], u)
          const age = dt - u * (end - impact)
          const k = smooth(-16, -3, age) * 0.27 + smooth(-4, 0.23, age) * 0.73
          if (!k || age > 5) continue
          for (const sign of [-1, 1]) {
            const span = radius * (0.71 + 0.069 * sin(i * 2)) * sign
            const size = (0.87 + 0.22 * cos(2 * i + sign)) * (radius > 5 ? 1.46 : 1.19)
            const y = -size * (4.11 * (1 - k) + 4.63 * smooth(0.61, 4.97, age))
            stems.put(
              x + cos(yaw) * span,
              y - 0.11,
              z - sin(yaw) * span,
              yaw + 0.41 * sign,
              size,
              0.63,
              -sign * 0.21
            )
          }
        }
      } else if (shape === 'low') {
        const f = smooth(-14, 0, dt)
        for (let i = 0; i < 10; i++) {
          const phi = (TAU * i) / 10 + h.id
          const r = radius * (0.67 + 0.11 * sin(i * 2))
          const scale = 0.93 + 0.14 * cos(i)
          stems.put(
            a[0] + r * sin(phi),
            -(1 - f) * 4.64 - 0.21,
            a[1] + r * cos(phi),
            phi + PI,
            scale,
            0.28 + f * 0.74
          )
        }
      } else {
        splitStone(debris, h, tick, radius, 27, 1.4)
        for (let i = 0; i < 12; i++) {
          const phi = (TAU * i) / 12 + h.id
          const r = radius * (0.41 + 0.27 * sin(i * 3.67))
          const scale = 1.31 + 0.4 * cos(i * 1.84)
          const motion = smooth(-13, 1, dt)
          stems.put(
            a[0] + r * sin(phi),
            -(1 - motion) * 4.63 * scale - 0.21,
            a[1] + r * cos(phi),
            phi,
            scale,
            0.86 * motion
          )
        }
      }
    } else if (
      pattern === 'seeds' ||
      (pattern === 'crush' && shape === 'disk') ||
      (pattern === 'flood' && shape === 'pool')
    ) {
      const pool = shape === 'pool'
      // Breech first, then a coordinated thrust from the broken paving.
      const tiltAngle = pool ? 0.81 : 0.39
      const n = pool ? 6 : 5
      const k = smooth(-18, -6, dt) * 0.23 + smooth(-6, 1, dt) * 0.77
      if (k <= 0) return
      for (let j = 0; j < n; j++) {
        const phi = (j * TAU) / n + id * 2.39
        const r = radius * (pool ? 0.71 : 0.57 + 0.076 * sin(id + j))
        const size = (0.71 + 0.24 * cos(id + 2 * j)) * radius * 0.26
        const slide = pool ? smooth(end - 15, end, tick) : smooth(end - 2, end + 1, tick)
        const cycle = (tick - impact) % 18
        const strain = 0.89 + 0.19 * smooth(0, 6, cycle) * (1 - smooth(7, 18, cycle))
        const height = mix(0.96, pool ? 0.69 * strain : 1.39, smooth(-9, 0, dt))
        const lift = 0.091 * sin(j + time * 5) * k - 0.09 - 4.37 * (1 - k + slide) * size * height
        stems.put(
          a[0] + r * sin(phi),
          lift,
          a[1] + r * cos(phi),
          phi + PI + 0.34 * cos(j),
          size * height,
          tiltAngle + 0.09 * sin(time * 3.71 + j),
          0.15 * cos(phi)
        )
      }
      if (!pool) splitStone(debris, h, tick, radius, 13, 0.56)
    } else if (shape === 'line' && ['grid', 'chains', 'wake'].includes(pattern)) {
      const length = Math.hypot(b[0] - a[0], b[1] - a[1])
      const yaw = Math.atan2(b[0] - a[0], b[1] - a[1])
      const n = Math.ceil(length / 3.72),
        chain = pattern === 'chains'
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n,
          x = mix(a[0], b[0], u),
          z = mix(a[1], b[1], u)
        if (x * x + z * z > 54 * 54) continue
        const k = smooth(-21 + 9 * u, -3 + 4 * u, dt) - smooth(end - 2, end + 1, tick)
        if (k <= 0) continue
        const tilt = chain ? 0.64 : 0.19 + 0.36 * sin(i)
        const size = (0.87 + 0.22 * cos(id + i * 2.31)) * (chain ? 1.73 : 0.97)
        stems.put(
          x,
          -4.11 * (1 - k) * size - 0.14,
          z,
          yaw + (chain ? 0 : 0.34 * sin(i)),
          size,
          tilt,
          -0.11 * sin(i * 3.14)
        )
      }
    } else if (pattern === 'fracture' && shape === 'line') {
      // Split the paving along the falling buttress. The roots under it
      // tension first, followed by the visible masonry fragments.
      const angle = Math.atan2(b[0] - a[0], b[1] - a[1])
      for (let j = 0; j < 8; j++) {
        const u = (j + 0.5) / 8
        const anchor = [mix(a[0], b[0], u), mix(a[1], b[1], u)]
        const rise = smooth(-24 + 11 * u, -5 + 5 * u, dt)
        const size = 0.79 + 0.11 * cos(j * 3.417)
        if (rise > 0.01)
          stems.put(
            anchor[0],
            -(1 - rise) * 4.3 - 0.73,
            anchor[1],
            angle + 0.51 * sin(j),
            size,
            0.54,
            sin(j) * 0.24
          )
        if (j % 2) splitStone(debris, { ...h, id: id * 8 + j, a: anchor }, tick, 4.1, 7, 0.93)
      }
    } else if (
      (pattern === 'fracture' && shape === 'low') ||
      (pattern === 'collapse' && shape === 'disk')
    ) {
      const rng = random(542271)
      if (radius > 18 || pattern === 'fracture') {
        // The massive supports part above the intake before the platform
        // gives way. Translation is ballistic, independent of frame rate.
        for (let i = 0; i < 64; i++) {
          const a = rng() * TAU
          const dt = (tick - h.start - 17 - rng() * 27) / 30
          const r = 9.21 + 5.47 * rng() + dt * (2.71 + 4.77 * rng())
          const w = 0.61 + 2.36 * rng()
          const y = 7.61 + 14.21 * rng() + dt * (6.46 + 7.21 * rng()) - 19.6 * dt * dt
          if (dt > 0 && y > -w)
            debris.put(
              h.a[0] + sin(a) * r,
              y,
              h.a[1] + cos(a) * r,
              a * 7 + dt * 4,
              w,
              dt * 4.1,
              dt * 6.71 + i
            )
        }
      }
      splitStone(debris, h, tick, radius, 32, 1.06)
    }
  }
  m.motion.push((time, w, tick) => {
    for (const p of pieces) p.start()
    if (w) for (const h of w.hazards) grow(h, tick, time)
    for (const p of pieces) p.end()
  })
}

// A drum unreels each chain while the load is raised. The drop ends on
// the announced impact frame. The heavy jaws remain in contact through
// the damage window before the spindle winds them in.
export function breaker(m, terrain = null) {
  const links = batch(m, 128, (b) => anchorChain(b, zero, [0, 0, 2.11], 0.771, 0, 0x785040, true))
  const loads = batch(m, 6, (b) => {
    weight(b, 1.21, 2.34, 0x553833, 0xff7528, false)
    radial(b, 6, () => b.beam([0, 0.37, 0.81], [0, -0.87, 1.84], 0.42, 0.49, 0x995936, BRASS, 0.27))
    b.ring([0, 1.37, 0], 1.04, 0.22, 0.34, 0x483336, BRASS, 9)
    b.block([0, 1.61, 0], [0.79, 0.86, 0.87], 0x5e3e2e, BRASS, 0.21)
  })
  const retract = new Map()
  let previous = -1
  m.motion.push((time, w, tick) => {
    if (!w || tick < previous || tick - previous > 12) retract.clear()
    previous = tick
    if (w) for (const h of w.hazards) if (h.sweep && !h.beam) retract.set(h.id, h)
    for (const [id, h] of retract) {
      if (tick >= h.end + 16 || (tick < h.end && !w?.hazards.some((k) => k.id === id))) retract.delete(id)
    }
    links.start()
    loads.start()
    if (w)
      for (const h of retract.size
        ? [...w.hazards.filter((h) => !h.sweep), ...retract.values()]
        : w.hazards) {
        if (h.shape !== 'line' || h.beam || (!h.sweep && h.pattern !== 'chains' && h.pattern !== 'hammer'))
          continue
        const [x, z] = h.a
        const day = !!terrain && w.stage.startsWith('day')
        const source = day && w.enemies.find((e) => e.id === h.source)
        const high = day && source ? Math.min(5.1, source.radius * 1.16) : 6.61
        const level = (x, z) => (terrain ? terrain(x, z, source) : 0)
        const base = level(x, z)
        const bearing = tip(h, tick)
        const dir = Math.atan2(bearing[0] - x, bearing[1] - z)
        const smash = h.pattern === 'hammer'
        const reach = Math.hypot(bearing[0] - x, bearing[1] - z)
        const wind = clamp((tick - h.start) / (h.impact - h.start))
        const swing = smooth(0.027, 0.98, wind)
        const fall = smooth(0.61, 1, wind)
        const wgt = h.sweep ? 1.57 : smash ? 1.61 : Math.min(1.16, h.radius * 0.37)
        const recoil = h.sweep ? smooth(h.end, h.end + 16, tick) : smooth(h.end - 2, h.end + 1, tick)
        const extend = h.sweep
          ? (0.063 + 0.937 * swing) * (1 - recoil)
          : (0.063 + 0.94 * swing) * (1 - 0.74 * recoil)
        if (extend < 0.093) continue
        const y =
          1.07 * wgt +
          (3.31 + swing * (smash ? 14.61 : 8.36)) * (1 - fall) * Math.min(1, high * 0.24) +
          recoil * 4.31
        const a = dir + (0.34 + 0.51 * smash) * (1 - fall) * (x < 0 ? -1 : 1)
        const len = Math.max(2, (reach - (h.sweep ? 0 : 1.91)) * extend)
        const X = x + sin(a) * len,
          Z = z + cos(a) * len
        const floor = level(X, Z)
        loads.put(X, floor + y, Z, a, wgt, 0.84 * (fall - 1), 0.34 * sin(a) * swing)
        const count = Math.ceil(len / (wgt * 1.81))
        const point = (k) => {
          const u = k / count
          const trailing = (1 - u) * high + u * (y + 1.26 * wgt) - 3.91 * u * (1 - u)
          const slap =
            0.44 * wgt + (high - 0.7) * (1 - smooth(0, 0.224, u)) + 1.63 * wgt * smooth(0.81, 1, u)
          const px = mix(x, X, u),
            pz = mix(z, Z, u)
          const lift = mix(trailing + mix(base, floor, u), slap + level(px, pz), fall * (1 - recoil))
          return [px, lift, pz]
        }
        let prev = point(0)
        for (let j = 0; j < count; j++) {
          const next = point(j + 1)
          const vertical = next[1] - prev[1],
            width = len / count
          const ratio = Math.hypot(vertical, width) / 2.11
          links.put(...prev, a, [wgt, wgt, ratio], -Math.atan2(vertical, width), 0)
          prev = next
        }
      }
    links.end()
    loads.end()
  })
}
export function ordnance(m, id) {
  if (id === 3 || id === 4) breaker(m)
  if (id === 5) archive(m)
}
