// Reconstruct the tangent from a *public* launch. The root itself is placed
// by the interpolated observations (or the pilot's one-step Rust preview).
// All exhaust samples are expressed relative to that rendered root.
import { floorAt } from './ground.js'
import { TAU, clamp, cos, sin, smooth, around, plus, minus, cross, unit, mul } from './form.js'

export function transit(a, b, k, step, tick, previous, local = null) {
  const origin = local?.launch
  const leg = origin || a.travel || b.travel
  if (leg) {
    const [start, end, n] = leg
    const total = origin ? origin[3] : n + (a.travel ? a : b).busy
    const elapsed = clamp(n + (origin || a.travel ? k : k - 1) * step, 0, total)
    // Correct for a small packet offset between the predicted actor and
    // the following field. Never accumulate displacement across decisions.
    const dx = (end[0] - start[0]) / total,
      dz = (end[1] - start[1]) / total
    const slope = (floorAt(...end) - floorAt(...start)) / total + (total - 2 * elapsed) / 15
    return {
      start,
      end,
      total,
      elapsed,
      until: tick + total - elapsed,
      dx,
      dz,
      slope,
      yaw: Math.atan2(dx, dz),
      pitch: Math.atan2(slope, Math.hypot(dx, dz)),
      flight: smooth(0, 7, elapsed) * smooth(0, 8, total - elapsed),
      land: elapsed - total,
    }
  }
  if (
    previous &&
    tick >= previous.until &&
    tick < previous.until + 13 &&
    Math.hypot(a.pos[0] - previous.end[0], a.pos[1] - previous.end[1]) < 12
  ) {
    const land = tick - previous.until
    return { ...previous, land, flight: 0, elapsed: previous.total + land }
  }
}

const white = 0xe1fbff,
  cold = 0x48c4ff,
  pearl = 0xa6e7ff
export function brake(fx, pos, age, touchdown) {
  if (age < 0 || age >= 13) return
  const r = age / 13,
    q = 1 - r
  const height = touchdown ? 0.27 : 0.31
  const at = fx.pt(pos, height)
  fx.ring(pos, 1.14 + 4.81 * (1 - q * q), 0.12 + 1.11 * r, pearl, 0.37 * q, 0, TAU, height)
  fx.ring(pos, 2.18 + 3.83 * r, 0.085, white, 0.62 * q, 0, TAU, height + 0.019)
  fx.point(at, 3.79 * q, cold, 0.72 * q)
  for (let i = 0; i < 17; i++) {
    const angle = i * 2.399963
    const power = 1 + 0.26 * cos(11 * i)
    const f = (v) =>
      plus(
        at,
        around(
          angle,
          0.66 + (1 - (1 - v) ** 2) * power * 4.19,
          (touchdown ? 1.6 : 5) * v * (1.1 - v) * power
        )
      )
    fx.beam(f(r), f(Math.max(0, r - 0.113)), 0.046, pearl, 0.91 * q, 0.04)
    if (i % 4 === 0) fx.point(f(r), 0.82 * q, pearl, 0.65 * q)
  }
}
export function wake(fx, spot, leg, id) {
  const { dx, dz, slope, yaw, elapsed, land } = leg
  if (land >= 0) {
    brake(fx, leg.end, land, true)
    return
  }
  brake(fx, leg.start, elapsed, false)
  const width = [0.69, 0.52, 0.61, 0.71, 0.55, 0.62][id]
  const length = Math.min(elapsed, 10, 31 / Math.hypot(dx, dz, slope))
  if (length <= 0) return
  const u = cos(yaw),
    v = sin(yaw)
  // Twin vapour lines peel off the underside of the chassis. At every
  // point the past altitude includes the exact quadratic fall term.
  const trail = (side, f, offset = 0) => {
    const lag = f * length,
      lateral = side * (width + f * (0.71 + 0.12 * sin(elapsed * 0.21 + f * 5)))
    return [
      spot[0] - dx * lag + u * lateral - v * 0.49,
      spot[1] - 0.19 + offset - lag * (slope + lag / 15) - f * 0.39,
      spot[2] - dz * lag - v * lateral - u * 0.49,
    ]
  }
  for (const side of [-1, 1]) {
    let prev = trail(side, 0)
    fx.point(prev, 1.57, cold, 0.68)
    fx.point(prev, 0.47, white, 1)
    const flicker = 0.83 + 0.091 * sin(1.61 * elapsed + side * 4)
    const sample = (p, f) => {
      const look = minus(fx.eye, p)
      const across = unit(cross([dx, slope + (2 * f * length) / 15, dz], look))
      const alpha = smooth(1.07, 5.11, Math.hypot(...look)) * (1 - f) ** 1.31
      const width =
        (0.143 + 0.161 * sin(f * 2.89)) * (1 - f * 0.63) * (1 + 0.161 * sin(37 * f - elapsed * 1.17 + side))
      return { p, across, alpha, width }
    }
    let a = sample(prev, 0)
    for (let j = 1; j <= 14; j++) {
      const f = j / 14
      const next = trail(side, f)
      const b = sample(next, f)
      // A soft edge, including when the vapour passes close to the eye.
      // Join the strips explicitly so bends don't leave visible gaps.
      for (const flank of [-1, 1]) {
        const edge = plus(prev, mul(a.across, a.width * flank))
        const tip = plus(next, mul(b.across, b.width * flank))
        const s = fx.glow
        s.vertex(prev, cold, a.alpha * 0.64)
        s.vertex(edge, cold, 0)
        s.vertex(next, cold, b.alpha * 0.64)
        s.vertex(next, cold, b.alpha * 0.64)
        s.vertex(edge, cold, 0)
        s.vertex(tip, cold, 0)
      }
      fx.beam(prev, next, 0.074 - 0.049 * f, pearl, a.alpha * 0.63 * flicker, b.alpha * 0.63 * flicker)
      if (j < 5) fx.point(next, 0.76 + 0.35 * cos(j), cold, 0.2 * a.alpha)
      prev = next
      a = b
    }
    // Condensation breaking away from the two narrow main streams.
    for (let k = 0; k < 8; k++) {
      const f = (elapsed * 0.066 + k * 0.618033 + side * 0.12 + 1) % 1
      const rise = 0.31 * sin(17 * k + side),
        off = side * (1.01 + 0.77 * sin(k * 11)) * f
      const p = trail(side, f, rise),
        q = trail(side, Math.min(1, f + 0.041), rise + 0.036)
      p[0] += u * off
      p[2] -= v * off
      q[0] += u * off
      q[2] -= v * off
      fx.beam(p, q, 0.019, white, 0.54 * (1 - f) * smooth(1.3, 4, Math.hypot(...minus(p, fx.eye))), 0.02)
    }
    // The final few metres use opposing brake jets.
    const cushion = smooth(12, 1, -land)
    if (cushion > 0) {
      const a = trail(side, 0)
      const b = plus(a, around(yaw + side * 0.66, 1.18, -3.42 * cushion))
      fx.beam(a, b, 0.39, cold, cushion, 0.01)
      fx.point(a, 1.72, white, cushion)
    }
  }
}
