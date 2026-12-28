// A pale tracking lane becomes a solid fixed firing line when the sight
// locks. Optical paths stay attached to the physical moving parts.
import { clamp, sin, cos, smooth, blend, TAU } from './form.js'
import { receiver } from './warnings.js'

export const tracking = 0xfa8cdd
const hot = 0xff763c,
  white = 0xfff4ce,
  amber = 0xffae54
// A shot returning through a disabled instrument. The three tongues
// converge on the inner winding while the pale track still follows aim.
export function returnArc(fx, h, q, w, tick, t) {
  const engaged = receiver(h, w.team) >= 0
  const c = engaged ? 0x69f5da : 0x57ceff
  const power = clamp((tick - h.start) / (h.impact - h.start))
  const center = fx.pt(h.a, 0.82)
  const head = fx.pt(h.a, 2.01 + power * 2.35)
  const end = h.screen ? fx.pt(h.screen[1], 1.26) : fx.pt(h.b, 0.91)
  const axis = [q.root.position.x, q.pivot, q.root.position.z]
  fx.arc(axis, head, 0.046 + 0.057 * power, 0xcc8ef8, 0.75, t, 0.36)
  fx.ring(h.a, h.inner, 0.21, c, 0.97, 0, TAU, 0.19)
  fx.ring(h.a, h.inner - 0.22, h.inner - 0.22, c, 0.26, 0, TAU, 0.16, fx.soft)
  fx.ring(h.a, h.inner + 0.18, 0.11, 0xe3ffff, 0.87, -1.57, -1.57 + power * TAU, 0.29)
  fx.beam(center, head, 0.36 + power * 0.11, c, 0.63, 0.09)
  for (let i = 0; i < 3; i++) {
    const a = (i * TAU) / 3 + t * 1.16
    const r = 1.92 + 1.73 * (1 - power)
    const point = fx.along(h.a, r, a, 0.346)
    fx.ring(h.a, r, 0.19, c, 0.89, a - 0.48, a + 0.49, 0.35)
    fx.beam(point, head, 0.065, c, 0.85)
    fx.point(point, 0.99, c, 0.81)
  }
  const glow = tick < h.guide[1] ? tracking : hot
  fx.beam(center, end, 0.084 + 0.074 * power, glow, 0.76, 0.17)
  fx.point(head, 1.72 + 1.59 * power, c, 0.64)
}
function anchor(fx, obj, x, y, z) {
  obj.updateWorldMatrix(true, false)
  return fx.localPoint.set(x, y, z).applyMatrix4(obj.matrixWorld).toArray()
}

export function sights(fx, h, w, tick, t) {
  const [who, lock] = h.guide
  const left = lock - tick
  const p = w.team[who]
  if (!p.hp || left < -6) return
  // Only one sight on a pilot even when the discharge has several beats.
  if (w.hazards.some((q) => q.guide && q.guide[0] === who && q.impact < h.impact && q.guide[1] >= tick - 6))
    return
  const engaged = smooth(21, 0, left)
  const radius = 2.96 - 0.97 * engaged
  const strength = 0.89 * smooth(-6, -1, left)
  for (let j = 0; j < 3; j++) {
    const a = (j * TAU) / 3 - t * 2.3
    const c = left > 0 ? tracking : white
    fx.ring(p.pos, radius, 0.104, c, strength, a, a + 0.79, 0.73)
    fx.beam(fx.along(p.pos, radius, a, 0.73), fx.along(p.pos, radius + 0.23, a, 1.36), 0.1, c, strength)
    if (left < 8) fx.point(fx.along(p.pos, radius, a, 0.91), 0.98, c, strength)
  }
}

export function guidedBeam(fx, h, q, tick, t) {
  const locked = tick >= h.guide[1]
  const dt = tick - h.impact
  const release = smooth(-3, 0, dt) * smooth(h.end + 2, h.impact, tick)
  const power = smooth(-48, -1, dt)
  const end = h.screen ? fx.pt(h.screen[1], 1.43) : fx.pt(h.b, 0.83)
  const glow = locked ? hot : tracking
  if (h.pattern === 'bore') {
    const mouth = anchor(fx, q.bore, 0, 0, 6.09)
    const glowpoint = anchor(fx, q.bore, 0, 0, 5.42)
    fx.point(mouth, 2.87 + 5.6 * power + 8.6 * release, glow, power)
    fx.point(glowpoint, 1.06 + 2.51 * power, white, power)
    if (dt < 0) {
      for (let i = 0; i < 4; i++) {
        const angle = t * 7.3 + (i * TAU) / 4
        const source = anchor(fx, q.bore, Math.cos(angle) * 1.39, Math.sin(angle) * 1.39, 2.67 + power)
        fx.beam(source, mouth, 0.14 * power, amber, power * 0.86, 0.13)
      }
    }
    fx.beam(mouth, end, 0.059 + power * 0.071, glow, locked ? 0.81 : 0.47)
    if (release > 0.01) {
      const distance = Math.hypot(end[0] - mouth[0], end[2] - mouth[2])
      fx.beam(mouth, end, 1.65 * release, hot, 0.94, 0.67)
      fx.beam(mouth, end, 0.87 * release, white, 0.95)
      const angle = Math.atan2(end[0] - mouth[0], end[2] - mouth[2])
      for (let j = 0; j < Math.min(14, distance / 3); j++) {
        const f = ((tick - h.impact) * 0.149 + j * 0.126 + 1) % 1
        const p = blend(mouth, end, f)
        for (const side of [-1, 1]) {
          const d = side * (1.76 + f * 1.46)
          const edge = [p[0] + cos(angle) * d, 0.34, p[2] - sin(angle) * d]
          fx.point(edge, 1.94, amber, release)
          fx.beam(edge, [edge[0], 1.31 + 1.19 * f, edge[2]], 0.124, amber, 0.71 * release)
        }
      }
    }
  } else if (h.pattern === 'triangulate') {
    const mirror = fx.pt(h.a, 1.61)
    const j = h.port ?? clamp(Math.round((h.impact - h.start - 51) / 16), 0, 2)
    const relay = anchor(fx, q.relays[j], 0, 0, 0)
    fx.arc(relay, mirror, 0.071 + 0.163 * power, tracking, 0.73, t + j * 0.79, 0.61)
    for (let k = 0; k < 3; k++) {
      let theta = t * 2.16 + (TAU * k) / 3
      fx.ring(h.a, 1.33, 0.14, glow, 0.94, theta, theta + 1.54, 0.28)
      fx.beam(fx.along(h.a, 1.31, theta, 0.28), mirror, 0.14, glow, 0.61)
    }
    fx.point(mirror, 2.43 + 3.81 * power, glow, 0.74)
    fx.beam(mirror, end, 0.071 + power * 0.083 + 0.56 * release, glow, locked ? 0.91 : 0.52, 0.21)
    if (release > 0.01) {
      fx.arc(mirror, end, 0.31 * release, white, 0.87, t, 0.91)
      fx.beam(mirror, end, 0.39 * release, white, 0.98)
    }
  }
}

// The gun throws a stream into the deflection shoe below it. A pale
// arcing feed can go dark on either side before that tube discharges.
export function broadside(fx, h, q, tick, t, foes) {
  const gallery = q.galleries?.[h.port]
  if (!gallery) return
  const mouth = anchor(fx, gallery, 0, 0, 3.29)
  const shoe = fx.pt(h.a, 0.88)
  const end = h.screen ? fx.pt(h.screen[1], 1.43) : fx.pt(h.b, 0.87)
  const dt = tick - h.impact
  const shot = smooth(-1.7, 0.43, dt) * smooth(h.end + 0.65, h.impact, tick)
  const charge = smooth(-46, -2, dt) * (1 - smooth(0, 4, dt))
  const arc = h.feed != null ? foes.get(h.feed) : null
  if (arc && dt < 0) {
    const p = arc.root.position
    const start = [p.x, p.y + arc.pivot, p.z]
    const k = 0.5 + charge * 0.42
    const a = blend(start, mouth, (t * 1.48 + h.port * 0.36) % 1)
    fx.arc(start, mouth, 0.084 + 0.059 * charge, 0x68ddff, k, t * 1.76, h.port * 0.09 + 0.27)
    fx.point(start, 4, 0x8decff, 0.89)
    fx.point(a, 1.14 + charge, 0xd3faff, k)
  }
  fx.point(mouth, 2.9 + 2.69 * charge + shot * 8.46, amber, charge)
  fx.point(mouth, 1.36 + 2.16 * charge, white, charge)
  fx.beam(mouth, shoe, 0.079 + 0.12 * charge + 0.76 * shot, hot, 0.36 + charge * 0.59, 0.44)
  fx.beam(shoe, end, 0.123 + 0.047 * charge + 1.33 * shot, amber, 0.3 + charge * 0.64, 0.76)
  fx.point(shoe, 1.42 + charge * 1.17 + 7.16 * shot, hot, 0.96)
  for (let j = 0; j < 3; j++) {
    const u = (TAU * j) / 3 - t
    fx.ring(h.a, 1.84 + 0.54 * charge, 0.13, amber, 0.96, u, u + 1.37, 0.58)
  }
  if (shot > 0.01) {
    fx.beam(mouth, shoe, 0.51 * shot, white, 0.94)
    fx.beam(shoe, end, 0.66 * shot, white, 0.98)
    fx.arc(shoe, end, 0.19 * shot, white, 0.81, t + dt, 1.72)
    const n = Math.min(18, Math.floor(Math.hypot(end[0] - shoe[0], end[2] - shoe[2]) * 0.43))
    for (let j = 0; j < n; j++) {
      const p = blend(shoe, end, j / n)
      const rise = (1 + sin(j * 45.21)) * (dt + 2) * 0.56
      fx.beam([p[0], 0.14, p[2]], [p[0], rise + 0.44, p[2]], 0.21, amber, 0.63 * shot, 0.18)
      fx.point([p[0], rise + 0.17, p[2]], 1.21, hot, shot)
    }
  }
}

// Ruptured cargo deck. The open area follows the same outline used to
// determine which section a pilot can hit, even on the narrow bow.
export function pressureValve(fx, q, e, tick, t) {
  const h = q.fx?.blowdown
  if (!q.valve?.visible || !e.hull || (!h && !e.vent)) return
  const pt = h?.a || e.vent[0]
  const dt = tick - (h?.impact ?? e.vent[2] - 96)
  q.valve.updateWorldMatrix(true, false)
  const valve = (x, y, z) => fx.localPoint.set(x, y, z).applyMatrix4(q.valve.matrixWorld).toArray()
  const center = valve(0, 0, 0.24)
  const charge = smooth(-41, -5, dt) * smooth(8, 0, dt)
  const open = e.vent ? smooth(-2, 7, dt) * smooth(96, 84, dt) : 0
  const cool = 0x64f3ff
  fx.point(center, 2.26 + 0.6 * sin(12.63 * t), hot, charge * 0.81)
  fx.point(center, 2.53, cool, open * 0.81)
  for (let j = 0; j < 24; j++) {
    const a = j * 2.399,
      age = (j * 0.411 + t * (0.83 + (j % 3) * 0.24)) % 1
    const r = 1.14 + 0.68 * age
    const length = age * 6.39
    const strength = charge * 0.89 + 0.33 * smooth(36, 8, dt) * open + 0.13 * open
    const head = valve(r * sin(a), r * cos(a) + age * age * 3, length)
    const tail = valve(r * sin(a), r * cos(a) + age * age * 2.47, length - 0.91)
    fx.beam(head, tail, j % 3 ? 0.041 : 0.29, j % 3 ? white : 0xffb889, strength * (1 - age), 0)
  }
  if (open > 0) {
    const [, radius, end] = e.vent
    fx.ring(pt, 2.1, 0.11, cool, open * 0.74, 0, TAU * clamp((end - tick) / 96))
    // Trace the opening on the armour itself. Subdivide only the short
    // intervals whose projection lies within the exposed sector.
    for (let i = 0; i < e.hull.length; i++) {
      const a = e.hull[i],
        b = e.hull[(i + 1) % e.hull.length]
      const dx = b[0] - a[0],
        dz = b[1] - a[1],
        len = Math.hypot(dx, dz)
      const du = dx / len,
        dv = dz / len
      const x = pt[0] - a[0],
        z = pt[1] - a[1]
      const across = x * dv - z * du,
        along = x * du + z * dv
      if (Math.abs(across) >= radius) continue
      const reach = Math.sqrt(radius * radius - across * across)
      const start = Math.max(0, along - reach),
        last = Math.min(len, along + reach)
      if (start >= last) continue
      const edge = (d, h) => [a[0] + d * du + 0.14 * dv, h, a[1] + d * dv - 0.14 * du]
      fx.beam(edge(start, 0.283), edge(last, 0.283), 0.18, cool, 0.93 * open)
      for (let d = start + 0.13; d < last; d += 1.44) {
        const y = 1.24 + 1.02 * sin(d * 1.36 + t * 6.3)
        fx.beam(edge(d, 0.21), edge(d, y), 0.068, cool, 0.87 * open, 0)
        fx.beam(edge(d, 0.25), edge(d, 2.1), 1.61, cool, 0.23 * open, 0)
      }
    }
  }
}

// The three detached drums fling incandescent sections across a bearing
// announced at the start of the attack. Keep the bearing fixed as they turn.
export function slagRail(fx, h, q, tick, t) {
  const drum = q.drum?.[h.port]
  if (!drum) return
  drum.updateWorldMatrix(true, false)
  const p = fx.localPoint.setFromMatrixPosition(drum.matrixWorld).toArray()
  const x = h.b[0] - h.a[0],
    z = h.b[1] - h.a[1],
    d = tick - h.impact
  const at = (u, height) => [h.a[0] + x * u, height, h.a[1] + z * u]
  const edge = at(0.137, 0.86)
  const a = smooth(-32, -4, d) * smooth(5, 1, d)
  fx.point(p, 4.53, amber, 0.52 * a)
  fx.arc(p, edge, 0.123, hot, 0.66 * a, t, 0.58)
  if (d >= 0)
    for (let i = 0; i < 31; i++) {
      const phi = i * 2.41
      const u = (i * 0.377 + d * 0.19) % 1
      const dir = [sin(phi) * 2.18, 0.4 + 0.76 * (1 + cos(phi)), cos(phi) * 1.96]
      const head = at(u, 0).map((x, k) => x + dir[k])
      const tail = at(u - 0.09, 0).map((x, k) => x + dir[k])
      fx.beam(head, tail, 0.39, 0x442d28, 0.94, 0.81, fx.soft)
      fx.beam(head, tail, 0.12, white, 0.96, 0.33)
      fx.point(tail, 1.36, hot, 0.66)
    }
}
