// Mechanical cues for a reconfiguration. All timing and the foot of each
// discharge come from the public warning. A seek recomputes the same pose.
import { TAU, sin, cos, smooth, clamp, mix, blend } from './form.js'
const hot = 0xff862e,
  amber = 0xffc873,
  white = 0xfff2e4
const arc = 0xd783ff,
  charge = 0xa1d3ff
const fuses = ['jettison', 'link', 'inversion', 'keel', 'capacitor', 'vortex', 'fracture']

function point(fx, hinge, x = 0, y = 0, z = 0) {
  hinge.updateWorldMatrix(true, false)
  return fx.localPoint.set(x, y, z).applyMatrix4(hinge.matrixWorld).toArray()
}

function inversion(fx, h, q, tick, t, power, flash) {
  if (h.shape === 'ring') {
    // Opening shutters conduct into the outer gallery. The electric
    // column separates the high annulus from the low pulse that follows.
    for (const [i, part] of q.ports.entries()) {
      const p = point(fx, part, 0, -8.1, -4.71)
      const theta = Math.atan2(p[0] - h.a[0], p[2] - h.a[1])
      const beam = fx.along(h.a, mix(h.inner + 0.5, h.radius - 1.7, i % 2), theta, 0.31)
      const u = blend(p, beam, power)
      fx.beam(p, u, 0.063 + flash * 0.261, hot, 0.68 * power, 0.44)
      fx.point(u, 1.93 + flash * 3.41, amber, power)
      if (flash > 0.01) fx.arc(p, beam, 0.071 + flash * 0.14, white, 0.66 * flash, t + i * 0.16, 1.03)
    }
  } else if (tick > h.start + 29) {
    const nozzle = point(fx, q.emitter, 0, -16.9, 0)
    const foot = fx.pt(h.a, 0.68)
    fx.beam(nozzle, foot, 0.31 + 0.69 * flash, amber, power)
    fx.beam(nozzle, foot, 0.083 + 0.27 * flash, white, power)
    fx.point(foot, 7.69 + 15.82 * flash, amber, power * 0.83)
    const u = clamp((tick - h.impact + 14) / 16)
    if (u > 0) fx.ring(h.a, h.radius * u, 0.83, amber, 1 - 0.48 * u, 0, TAU, 0.68 - 0.21 * u)
  }
}

function drawBands(fx, h, q, tick, t, flash) {
  const r = h.radius
  if (h.shape === 'ring') {
    // Converging shavings follow the actual radial direction of force.
    const duration = h.impact - h.start
    const p = clamp(1 - (h.impact - tick) / Math.min(duration, 25))
    if (!p) return
    for (let j = 0; j < 15; j++) {
      const a = (j * TAU) / 15 + t * 0.28
      const u = (p + (j % 3) * 0.31) % 1
      const radius = mix(r, h.inner, u)
      const from = fx.along(h.a, radius, a, 0.56 + sin(u * Math.PI) * 1.37)
      const end = fx.along(h.a, radius + 2.31, a - 0.011, 0.73)
      fx.beam(from, end, 0.114, amber, 0.81 * p, 0)
      fx.point(from, 0.84 + 0.51 * flash, hot, 0.87 * p)
    }
    if (flash > 0.05)
      for (const [j, drum] of q.drum.entries()) {
        const origin = point(fx, drum)
        const target = fx.along(h.a, r - 1.19, (j * TAU) / 4 + t * 0.71, 0.91)
        fx.arc(origin, target, 0.17, hot, 0.79 * flash, t + j, 1.17)
      }
  } else if (h.shape === 'disk' && tick >= h.impact - 29) {
    const k = smooth(-29, -3, tick - h.impact)
    const center = fx.pt(h.a, 1.06)
    for (const drum of q.drum) {
      const source = point(fx, drum)
      const aim = blend(source, center, k)
      fx.beam(source, aim, 0.21 + flash * 0.73, hot, 0.07 + 0.64 * k, 0.38)
      fx.point(aim, 3.42, hot, k * 0.77)
    }
  }
}
export function release(fx, h, q, tick, t, muzzle) {
  const name = h.pattern
  if (!fuses.includes(name)) return false
  const dt = tick - h.impact
  const power = smooth(-33, -1, dt)
  const flash = smooth(-6, 0, dt) * smooth(6, 1, dt)
  const base = fx.pt(h.a, 0.73)
  if (name === 'jettison' && h.shape === 'disk') {
    // Each of the eleven physical panels is indexed from the forward
    // slot. It falls on its own telegraph, without a second projectile.
    // Rows expire on different beats. Absolute angle is stable after a
    // seek even when some of the early impacts are already gone.
    const dx = h.a[0] - q.root.position.x,
      dz = h.a[1] - q.root.position.z
    const theta = q.root.rotation.y
    const x = (dx * cos(theta) - dz * sin(theta)) / 1.411
    const z = dz * cos(theta) + dx * sin(theta)
    const j = (Math.round((Math.atan2(x, z) * 12) / TAU) + 12) % 12
    const panel = q.panels?.[j - 1]
    if (panel?.visible) {
      const edge = point(fx, panel)
      fx.point(edge, 2.83, hot, 0.61 * power)
      if (dt > -21 && dt < 0) fx.beam(edge, base, 0.092, amber, power * 0.47, 0.19)
    }
  } else if (name === 'link') {
    const stem = h.screen ? fx.pt(h.screen[1], 1.43) : fx.pt(h.b, 0.74)
    const tip = blend(muzzle, stem, power)
    fx.point(muzzle, 2.83 + 5.41 * flash, arc, 0.73 * power)
    fx.beam(muzzle, tip, 0.091 + 0.42 * flash, charge, 0.63 + 0.26 * flash, 0.21)
    if (power > 0.72) fx.arc(muzzle, stem, 0.19 + 0.21 * flash, arc, power * 0.83, t, 0.87)
    if (flash > 0.03) fx.beam(base, stem, 0.96 * flash, white, flash)
  } else if (name === 'inversion') {
    inversion(fx, h, q, tick, t, power, flash)
  } else if (name === 'keel' && h.shape === 'line') {
    // The two lines of failing exhaust meet the real deck on impact.
    const nozzle = q.hull
    if (nozzle)
      for (const hand of [-1, 1])
        for (let i = 0; i < 4; i++) {
          const top = point(fx, nozzle, hand * 6.71, -1.53, -15.71 + i * 10.72)
          const floor = [top[0], 0.26, top[2]]
          const u = clamp((tick - h.start - 13) / 41)
          fx.beam(top, blend(top, floor, u), 0.29 + flash * 0.974, hot, 0.61 * u, 0.11)
          fx.point(top, 2.37 + 3.61 * u, amber, u * 0.84)
          if (flash > 0.04) fx.burst(floor, 5.1, clamp(1 - flash), hot, 8, 70 + i)
        }
  } else if (name === 'capacitor' && h.shape === 'disk') {
    fx.point(muzzle, 4.8 + 9 * flash, hot, 0.39 + 0.52 * power)
    for (let j = 0; j < 3; j++) {
      const stop = fx.along(h.a, 2.18 + power * 2.13, t * 2.3 + (j * TAU) / 3, 0.31)
      fx.arc(muzzle, stop, 0.091 + 0.18 * flash, charge, 0.71 * power, t + j, 0.91)
    }
  } else if (name === 'vortex') {
    drawBands(fx, h, q, tick, t, flash)
  } else if (name === 'fracture' && h.shape === 'line' && dt < 3) {
    const end = fx.pt(h.b, 0.41)
    const joint = blend(base, end, smooth(-34, 1, dt))
    fx.beam(base, joint, 0.083 + 0.11 * flash, 0xffae5c, power, 0.81 * power)
    fx.point(joint, 1.61 + flash * 3, amber, power)
  }
  return true
}
