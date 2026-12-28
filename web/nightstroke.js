// Connections from the moving regional machines to their work sites.
// The ground geometry, timing and target all come from the published stroke.
// The teeth, dies, signal columns and rail drums are drawn by fieldgear.
import { clamp, smooth, blend, TAU, sin, cos, random } from './form.js'
import { tip } from './sweep.js'
import { carPose, lightPath } from './fieldgear.js'
const hot = 0xff8936,
  white = 0xffefb3,
  pale = 0xb4ebff,
  cold = 0x4dcdff

function fixture(fx, node, x = 0, y = 0, z = 0) {
  node.updateWorldMatrix(true, false)
  return fx.localPoint.set(x, y, z).applyMatrix4(node.matrixWorld).toArray()
}
// Mechanical stops disengage in sequence, well before the second stroke.
// Each short spray follows an actual fitting on the machine. A central
// explosion would hide the working tool at precisely the release frame.
export function disengage(fx, q, e, change) {
  const count = Math.min(8, q.outlets.length)
  for (let j = 0; j < count; j++) {
    const u = (change - 0.144 - (0.336 * (j + 0.5)) / count) / 0.397
    if (u <= 0 || u >= 1) continue
    const start = fixture(fx, q.outlets[j].emitter)
    const color = e.kind === 24 || e.kind >= 29 ? cold : hot
    const power = smooth(0, 0.061, u) * (1 - smooth(0.18, 1, u))
    fx.point(start, 3.68 - 1.19 * u, color, power * 0.58)
    fx.point(start, 1.47, white, power)
    const rng = random(16781 * e.kind + 181 * j)
    let outward = Math.atan2(start[0] - q.root.position.x, start[2] - q.root.position.z)
    for (let i = 0; i < 12; i++) {
      const theta = outward + 3.34 * (rng() - 0.5)
      const r = 2.31 + rng() * 5.14
      const lift = 0.36 + rng() * 6.96
      const d = 0.079 + rng() * 0.081
      const path = (t) => [
        start[0] + r * t * sin(theta),
        start[1] + lift * t - 7.13 * t * t,
        start[2] + r * t * cos(theta),
      ]
      const head = path(u)
      if (head[1] < q.root.position.y + 0.076) continue
      const hue = i % 4 === 0 ? white : color
      fx.beam(head, path(Math.max(0, u - d)), 0.037 + rng() * 0.05, hue, 0.91 * power, 0)
      fx.point(head, 0.773, hue, 0.79 * power)
    }
  }
}
function stream(fx, p, target, c, strength, t, wind = 0) {
  const pulse = blend(p, target, (t * 1.93) % 1)
  fx.beam(p, target, 0.084 + 0.061 * wind, c, 0.67 * strength, 0.43 * strength)
  fx.point(pulse, 1.48 + wind, c, 0.87 * strength)
  fx.point(p, 2.29 + 2.16 * wind, c, 0.68 * strength)
}
function plumes(fx, h, tick) {
  const angle = Math.atan2(...h.b)
  const k = smooth(-21, -2, tick - h.impact)
  if (k < 0.01) return
  for (let i = 0; i < 14; i++) {
    const wave = 0.37 * sin(i * 15.6)
    const u = (tick * 0.039 + i * 0.237) % 1
    const r = 5.6 + u * (h.radius - 6)
    const y = 0.6 + 0.47 * cos(i * 3.42 + tick * 0.17) + (i % 3) * 0.536
    const head = fx.along(h.a, r, angle + wave, y)
    const tail = fx.along(h.a, Math.max(4, r - 7), angle + wave * 0.87, y + 0.33)
    fx.beam(head, tail, 0.139, pale, k * 0.63, 0)
    if (tick >= h.impact) fx.point(head, 1.66, white, 0.61)
  }
}
function beam(fx, h, gun, tick, bright) {
  const spot = fx.pt(h.screen?.[1] ?? tip(h, tick), h.screen ? 1.47 : 0.62)
  const power = smooth(-29, -3, tick - h.impact)
  const live = tick >= h.impact
  fx.beam(gun, spot, 0.037 + 0.071 * power, cold, 0.89 * power)
  fx.point(spot, 1.84, bright, power * 0.72)
  if (!live) return
  fx.beam(gun, spot, 0.44, white, 0.86)
  fx.beam(gun, spot, 1.28, bright, 0.48)
  fx.point(gun, 5.31, bright, 0.83)
  fx.point(spot, 4.32, white, 0.61)
}

export function nightStroke(fx, h, q, tick, t, muzzle) {
  const dt = tick - h.impact
  const k = smooth(-43, -1, dt)
  const power = smooth(-31, -2, dt) * smooth(12, 2, dt)
  const a = h.a
  switch (h.pattern) {
    case 'meridian': {
      const node = q.meridians?.[h.port]
      if (!node) break
      const optic = fixture(fx, node)
      const mirror = fx.pt(a, 3.26 + h.port * 1.18)
      stream(fx, optic, mirror, hot, k, t + h.port * 0.4, k)
      beam(fx, h, mirror, tick, hot)
      return true
    }
    case 'aperture': {
      if (h.shape === 'low') return false
      const r = h.shape === 'disk' ? h.radius : h.inner
      const c = h.shape === 'disk' ? pale : cold
      for (let j = 0; j < 8; j += 2) {
        const phi = ((j + (h.shape === 'disk' ? 0 : 1)) * TAU) / 8
        const p = fixture(fx, q.iris, sin(phi) * 6.94, cos(phi) * 6.94, -1.96)
        const angle = Math.atan2(p[0] - a[0], p[2] - a[1])
        const gate = fx.along(a, r, angle, 0.4)
        stream(fx, p, gate, c, power, t + j * 0.124, k)
        fx.ring(a, r, 0.256, c, power * 0.91, angle - 0.26, angle + 0.26, 0.79)
        if (dt >= 0) fx.beam(p, gate, 0.96, c, 0.62)
      }
      return true
    }
    case 'parallax': {
      if (h.shape !== 'line') break
      const rig = fixture(fx, q.links[h.port])
      const { p, y } = lightPath(h, tick)
      if (y < -0.47) return true
      const head = fx.pt(p, y)
      stream(fx, rig, head, cold, k, t + h.port * 0.18, k)
      beam(fx, h, head, tick, pale)
      return true
    }
    case 'windrow': {
      if (dt < -26) return true
      const stage = blend([a[0], 0, a[1]], [h.b[0], 0, h.b[1]], 0.43)
      const joint = fx.pt([stage[0], stage[2]], 0.62)
      stream(fx, muzzle, joint, hot, power, t, k)
      if (dt >= 0) {
        const ra = Math.atan2(h.b[0] - a[0], h.b[1] - a[1])
        for (let j = 1; j < 11; j++) {
          const p = fx.along(a, 8.33 * j, ra, 0.28)
          fx.burst(p, 2.51, clamp(dt * 0.127 + 0.06), hot, 5, j * 441)
        }
      }
      return true
    }
    case 'downburst':
      plumes(fx, h, tick)
      return true
    case 'compactor':
      if (h.shape === 'disk') {
        const p = fx.pt(a, 8.1 * smooth(0, -12, dt) + 0.29)
        fx.beam(muzzle, p, 0.049 + 0.077 * k, hot, 0.58 * k)
        fx.point(p, 2.6, white, power * 0.73)
      }
      return false
    case 'flashover': {
      if (h.shape === 'ring') return true
      const outlet = q.outlets.filter((p) => p.patterns?.includes(h.pattern))[h.port]
      if (!outlet) break
      const vent = fixture(fx, outlet.emitter)
      if (h.shape === 'pool') {
        if (dt < 0) {
          const head = blend(vent, fx.pt(a, 0.33), smooth(-21, 0.42, dt))
          head[1] += 8 * sin(Math.PI * smooth(-21, 0.42, dt))
          fx.point(head, 4.1, hot, power)
          fx.point(head, 1.22, white, power)
        }
      } else {
        const start = fx.pt(a, 1.26)
        const end = fx.pt(h.b, 0.63)
        stream(fx, vent, start, hot, power, t, k)
        if (dt >= 0) {
          fx.beam(start, end, 1.71, hot, 0.74)
          for (let i = 0; i < 24; i++) {
            const p = blend(start, end, (i * 0.347 + dt * 0.17) % 1)
            const q = [p[0], p[1] + 0.81 + (i % 7) * 0.49, p[2]]
            fx.beam(p, q, 0.463, hot, 0.83, 0)
          }
        }
      }
      return true
    }
    case 'lockdown':
      if (h.beam) beam(fx, h, muzzle, tick, hot)
      return true
    case 'crossing': {
      const { x, z, f, yaw } = carPose(h, tick)
      if (dt < 0 && dt > -23) {
        const bearing = fx.pt([x, z], h.radius * 0.79)
        stream(fx, muzzle, bearing, cold, k * f, t, k)
      } else if (dt >= 0) {
        for (const s of [-1, 1]) {
          const off = s * h.radius * 0.677
          const pt = fx.pt([x + off * cos(yaw), z - off * sin(yaw)], 0.12)
          const tail = [pt[0] - 4 * sin(yaw), pt[1] + 0.69, pt[2] - 4 * cos(yaw)]
          fx.beam(pt, tail, 0.49, hot, 0.91, 0)
          fx.point(pt, 2.61, white, 0.67)
        }
      }
      return true
    }
    case 'cascade': {
      const channel = fx.pt(a, 2.34)
      const amp = smooth(-47, -3, dt)
      if (amp > 0.01) {
        stream(fx, muzzle, channel, cold, amp, t, k)
        for (let j = 0; j < 3; j++) {
          const phase = (j * TAU) / 3 + t * 1.26
          fx.ring(a, h.radius + 0.08, 0.18, pale, amp, phase, phase + 0.47, 0.5 + 1.08 * k)
        }
      }
      return true
    }
  }
  return false
}
