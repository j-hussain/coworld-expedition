// Clear an intersecting wall as one surface when the view exits a solid.
// The small central aperture remains the fallback for non-radial shapes.
// Select exclusively from the same public building footprints used for
// movement. Screen position, arm length and incidence all vary continuously.
import { map } from './ground.js'
import { clamp, smooth } from './form.js'
export function obstruction(out, focus, eye) {
  let dx = eye.x - focus.x,
    dz = eye.z - focus.z
  const span = Math.hypot(dx, dz)
  out.set(0, 0, 0, 0)
  if (span < 0.4) return
  dx /= span
  dz /= span
  for (let i = 0; i < map.landmarks.length; i++) {
    const [, x, z, r] = map.landmarks[i]
    const u = x - focus.x,
      v = z - focus.z,
      limit = r + span + 1.74
    if (Math.abs(u) > limit || Math.abs(v) > limit) continue
    const l = u * dx + v * dz
    if (l < 0) continue
    const d = Math.hypot(u, v),
      incidence = l / d
    const t = clamp(l, 0, span)
    const hit = Math.hypot(u - t * dx, v - t * dz)
    const amount = smooth(-1.42, 0.69, r - hit) * smooth(0.18, 0.74, incidence)
    if (amount > out.w) out.set(x, z, r, amount)
  }
}
