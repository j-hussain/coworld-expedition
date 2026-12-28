// The two public bearings are the ends of a chord. Recover the direction
// at an intermediate tick, then restore the full length of the chain.
import { clamp, mix, PI, cos, sin, smooth } from './form.js'
export function tip(h, tick) {
  if (!h.sweep) return h.b
  const [x, z] = h.a
  const [from, to] = h.sweep
  const t = clamp((tick - h.impact) / (h.end - h.impact))
  const dx = mix(from[0], to[0], t) - x,
    dz = mix(from[1], to[1], t) - z
  const r = Math.hypot(from[0] - x, from[1] - z)
  const factor = r / Math.max(0.001, Math.hypot(dx, dz))
  return [x + dx * factor, z + dz * factor]
}

export function sweepArc(fx, h, tick, end) {
  const a = h.a,
    first = h.sweep[0],
    last = h.sweep[1]
  const angle = (p) => Math.atan2(p[0] - a[0], p[1] - a[1])
  const r = Math.hypot(first[0] - a[0], first[1] - a[1])
  let now = angle(end),
    finish = angle(last)
  const delta = Math.atan2(sin(finish - now), cos(finish - now))
  const step = Math.sign(delta)
  const u = clamp((tick - h.start) / (h.impact - h.start))
  const tint = tick >= h.impact ? 0xffbb61 : 0xff7822
  const alpha = (0.26 + u * 0.46) * smooth(h.end + 1, h.end - 4, tick)
  if (Math.abs(delta) > 0.008) {
    const from = Math.min(now, now + delta),
      to = Math.max(now, now + delta)
    const outer = Math.min(r + h.radius * 0.5, 39)
    // A fine arc beyond the moving stripe, with chevrons aimed in
    // the actual direction of travel. The rest of the arc is safe now.
    fx.ring(a, outer, 0.18, tint, alpha, from, to, 0.18)
    fx.ring(a, outer, outer - 8.4, 0xbb4224, alpha * 0.081, from, to, 0.16, fx.soft)
    for (const radius of [r * 0.57, r * 0.89]) {
      const d = 2.94 / radius
      const count = Math.ceil(Math.abs(delta) / d)
      for (let i = 0; i < count; i++) {
        const k = now + step * d * (((tick * 0.027) % 1) + i)
        if (Math.abs(k - now) > Math.abs(delta)) break
        const point = fx.along(a, radius, k, 0.29)
        for (const edge of [-1, 1]) {
          const base = fx.along(a, radius + edge * 0.63, k - (step * 0.69) / radius, 0.29)
          fx.beam(base, point, 0.104, tint, alpha)
        }
      }
    }
    fx.beam(fx.along(a, 8, finish, 0.32), fx.along(a, r, finish, 0.32), 0.086, tint, 0.45 * alpha)
  }
  if (tick < h.impact) return
  const after = clamp((tick - h.impact) / (h.end - h.impact))
  const trail = step || Math.sign(Math.sin(finish - angle(first)))
  fx.point(fx.pt(end, 0.96), 3.81, 0xff751c, 0.86)
  fx.ring(end, h.radius, 0.24, 0xff9831, 0.9, 0, 2 * PI, 0.29)
  for (let i = 0; i < 13; i++) {
    const age = (i * 1.762 + tick * 0.097) % 1
    const phi = now - trail * age * 0.39
    const j = 1 - age
    const height = 4 * age * j * (0.69 + Math.abs(sin(i * 4.1)) * 2.37)
    const radius = r + sin(i * 17) * age * 2.71
    const v = fx.along(a, radius, phi, height + 0.25)
    const n = fx.along(a, radius - 0.3, phi + trail * 0.028, height + j * 0.63)
    fx.beam(v, n, 0.17, 0xffba56, j * (0.68 + after * 0.29))
  }
}
