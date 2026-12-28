import {
  TAU,
  PI,
  clamp,
  smooth,
  around,
  cross,
  sin,
  cos,
  mul,
  unit,
  plus,
  minus,
  blend,
  dye,
} from './form.js'
import { tones } from './sites.js'
const ivory = 0xffefd4,
  thermal = 0xff8033,
  brass = 0xffc773,
  cold = 0x59ddfd,
  patina = 0x81ffd2

// Only visuals. The applying tick, planar reach and contacted machines
// always come from the authority.
export const launchTime = (op) => ({ primary: 0.57, secondary: 0.51, skill: 0.64, ultimate: 0.46 })[op] ?? 1
export const liftFactor = (op) =>
  ({ primary: 0.203, secondary: 0.371, skill: 0.104, ultimate: 0.298 })[op] ?? 0.19
export function destination(origin, aim, reach) {
  const x = aim[0] - origin[0],
    z = aim[1] - origin[1]
  const scale = Math.min(1, reach / (Math.hypot(x, z) || 1))
  return [origin[0] + x * scale, origin[1] + z * scale]
}
export function trajectory(a, b, t, height) {
  const p = blend(a, b, t)
  p[1] += 4 * t * (1 - t) * height
  return p
}
function launchMarks(fx, end, radius, power, hue, rotation) {
  const edge = clamp(radius, 0.48, 14)
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6 + rotation
    fx.ring(end, edge, 0.092, hue, power * 0.67, a - 0.219, a + 0.219, 0.19)
    const h = fx.along(end, edge, a, 0.213)
    const low = fx.along(end, edge - 0.27, a, 0.215)
    fx.beam(h, low, 0.064, hue, power)
  }
}

export function chamber(fx, q, cast, spec, wind, follow, tick) {
  const muzzle = q.muzzle()
  const here = [q.root.position.x, q.root.position.z]
  const end = destination(here, cast.pos, spec.reach)
  const key = cast.op
  const release = launchTime(key)
  const mortar = key === 'secondary',
    cluster = key === 'ultimate',
    pulse = key === 'skill'
  const color = pulse ? brass : thermal
  if (follow) launchMarks(fx, end, spec.area, 0.34 + 0.56 * wind, brass, smooth(0, release, wind) * 0.45)
  const fired = (wind - release) / (1 - release)
  if (fired < 0) {
    fx.point(muzzle, 0.63 + wind * (mortar ? 1.7 : 1.3), color, 0.64)
    return
  }
  // A moving barrel recoils without pulling a round backwards in flight.
  const started = Math.round(tick - cast.elapsed)
  if (q.volley?.started !== started) {
    const to = fx.pt(end, 0.35)
    const dist = Math.hypot(muzzle[0] - to[0], muzzle[2] - to[2])
    q.volley = { started, source: muzzle, altitude: Math.min(10, Math.max(0.28, dist * liftFactor(key))) }
  }
  const { source, altitude } = q.volley
  const shade = cluster ? 0xffbe61 : color
  const to = fx.pt(end, 0.35)
  const count = cluster && fired > 0.45 ? 5 : 1
  for (let j = 0; j < count; j++) {
    const a = cast.aim[0] + j * PI * 0.5
    const offset = j ? around(a, spec.area * 0.69) : [0, 0, 0]
    const path = (t) => {
      const p = trajectory(source, to, t, altitude)
      const spread = smooth(0.45, 1, t)
      p[0] += spread * offset[0]
      p[2] += spread * offset[2]
      if (t > 0.64 && j) p[1] += smooth(0.64, 1, t) * (fx.ground(p[0], p[2]) - to[1] + 0.35)
      return p
    }
    const head = path(fired)
    let tail = head
    for (let i = 1; i <= 5; i++) {
      const t = fired - 0.049 * i
      if (t < 0.45 && j) break
      const prior = path(Math.max(0, t))
      fx.beam(tail, prior, (j ? 0.078 : 0.159) * (1 - i * 0.12), shade, 0.9 - i * 0.16, 0.094)
      tail = prior
      if (t <= 0) break
    }
    fx.point(head, j ? 0.92 : 1.73, shade, 0.84)
    fx.point(head, j ? 0.32 : 0.61, ivory, 1)
  }
  fx.point(muzzle, 2.21, color, 1 - smooth(0, 0.33, fired))
}

export function detonate(fx, e, dt) {
  const key = e.ability,
    r = e.radius
  const t = dt / (key === 3 ? 18 : 14)
  if (t >= 1) return
  const burst = key === 3
  const emp = key === 2
  const heat = dye(thermal, tones[e.affinity], 0.23)
  const height = emp ? 0.18 : 0.57
  const q = fx.pt(e.to, height)
  const fade = 1 - smooth(0.13, 1, t)
  const power = smooth(-0.09, 0.59, t)
  const radius = r * (0.17 + 0.83 * power)
  fx.burst(
    q,
    r * (emp ? 0.39 : burst ? 0.44 : 0.67),
    t,
    emp ? brass : heat,
    emp ? 11 : 22,
    e.tick,
    0.81 * (1 - smooth(0, 0.46, t))
  )
  for (let j = 0; j < (burst ? 8 : 6); j++) {
    const a = ((j + 0.31) * TAU) / (burst ? 8 : 6),
      h = 0.12 + sin(a * 9.71) * 0.056
    const end = fx.along(e.to, radius, a, h)
    const shift = fx.along(e.to, radius * 0.61, a + 0.13, h)
    fx.beam(shift, end, emp ? 0.18 : 0.091, emp ? ivory : heat, 0.02, fade * 0.69)
    if (burst && j % 2 === 0) {
      const shower = fx.along(e.to, r * 0.69, a, 0.16)
      fx.burst(shower, r * 0.21, t, brass, 7, e.tick + j, 0.44 * fade)
    }
    if (key === 1) {
      const lift = plus(end, around(a, 0.63 * fade, 1.64 * fade))
      fx.beam(end, lift, 0.38, thermal, fade * 0.77, 0)
    }
  }
  if (emp) {
    for (let i = 0; i < 3; i++) {
      const rad = radius - i * 0.76
      if (rad > 0.5) fx.ring(e.to, rad, 0.158, brass, fade * 0.73, 0, TAU, 0.29 + i * 0.27)
    }
  } else {
    fx.ring(e.to, radius, 0.33, heat, fade * 0.77, 0, TAU, 0.17)
    fx.ring(e.to, radius - 0.33, 0.76, brass, fade * 0.32, 0, TAU, 0.19)
  }
}

// A collar in a plane normal to the shot. Broken quadrants leave the
// central sightline free even when the camera is behind the breech.
function iris(fx, location, axis, r, color, a, turn) {
  const across = unit(cross(axis, [0, 1, 0])),
    up = cross(axis, across)
  for (let i = 0; i < 4; i++) {
    let prev
    for (let k = 0; k <= 4; k++) {
      const phi = turn + (i * PI) / 2 + (k - 2) * 0.27
      const x = plus(location, plus(mul(across, r * cos(phi)), mul(up, r * sin(phi))))
      if (k) fx.beam(prev, x, 0.035, color, a)
      prev = x
    }
  }
}
export function charge(fx, q, cast, wind, follow, spec) {
  const start = q.bore(0.051),
    end = q.muzzle(),
    axis = unit(minus(end, start))
  const ultimate = cast.op === 'ultimate',
    mark = cast.op === 'skill'
  const full = ultimate || cast.op === 'secondary'
  const power = smooth(0.07, 0.92, wind),
    tone = mark ? brass : cold
  if (full) {
    for (let j = 0; j < 3; j++) {
      const phase = clamp(wind * 1.55 - j * 0.227)
      const pos = blend(start, end, phase)
      iris(fx, pos, axis, (ultimate ? 0.349 : 0.266) + 0.14 * phase, tone, 0.66 * power, phase * 2.44 + j)
    }
  }
  fx.point(end, 0.59 + wind * (ultimate ? 2.44 : 1.24), tone, 0.78)
  if (follow && wind > 0.23) {
    const source = [q.root.position.x, q.root.position.z]
    const spot = plus(end, mul(axis, spec.reach))
    const target = [source[0] + cast.aim[0] * spec.reach, source[1] + cast.aim[1] * spec.reach]
    const to = [target[0], Math.max(fx.ground(...target) + 0.12, spot[1]), target[1]]
    fx.beam(end, to, 0.024, tone, power * 0.56, 0.07)
  }
}

export function rail(fx, e, end, dt) {
  const { source, ability: key } = e
  const full = key === 3,
    mark = key === 2,
    heavy = key === 1
  const axis = unit(minus(end, source))
  const light = mark ? brass : cold
  const accent = dye(light, tones[e.affinity], 0.36)
  const alpha = 1 - smooth(0.13, 1, dt / (full ? 14 : heavy ? 11 : 8))
  if (!alpha) return
  const width = full ? 0.327 : heavy ? 0.163 : 0.074
  fx.beam(source, end, width, ivory, alpha * 0.87)
  fx.beam(source, end, width * 2.42, accent, alpha * 0.57)
  if (full || heavy) {
    const length = Math.hypot(...minus(end, source))
    const n = full ? 6 : 3
    for (let j = 0; j < n; j++) {
      const f = (j + 0.65) / n
      const place = blend(source, end, f)
      if (length * f > 1)
        iris(
          fx,
          place,
          axis,
          (0.35 + 0.066 * dt) * (full ? 1.33 : 0.81),
          accent,
          alpha * 0.78,
          f + 0.067 * dt
        )
    }
  }
  fx.point(source, 1.34, accent, alpha)
  if (e.contact != null) {
    if (mark)
      for (let i = 0; i < 2; i++)
        iris(fx, end, axis, (i ? 0.78 : 1.3) + 0.04 * dt, accent, alpha, 0.36 * dt)
    fx.point(end, full ? 2.41 : 1.51, light, alpha * 0.71)
  }
}

export function converge(fx, e, end, dt) {
  const alpha = 1 - smooth(0.03, 1, dt / 11)
  if (!alpha) return
  const joint = blend(e.source, end, 0.33)
  const light = dye(patina, tones[e.affinity], 0.34)
  for (const muzzle of [e.source, e.offhand]) {
    fx.arc(muzzle, joint, 0.047, patina, alpha, dt / 30, 0.214)
    fx.point(muzzle, 0.96, light, alpha)
  }
  if (e.tap) {
    const [[x, z], h] = e.tap
    const pump = [x, h + 0.86, z]
    fx.arc(pump, joint, 0.079, brass, alpha, dt / 30, 0.22)
    fx.point(pump, 2.1, ivory, alpha)
    fx.beam(joint, end, 0.169, ivory, alpha)
    fx.beam(joint, end, 0.47, brass, 0.49 * alpha)
  } else fx.beam(joint, end, 0.113, light, alpha)
  fx.beam(joint, end, 0.31, light, 0.28 * alpha)
  fx.point(joint, 1.02, ivory, 0.78 * alpha)
  if (e.contact != null) fx.point(end, 1.31, patina, alpha * 0.66)
}
