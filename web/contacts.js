import { TAU, PI, sin, cos, clamp, smooth, mix, plus, around, mul, random } from './form.js'
import { leadingEdge, rotary } from './constructs/cutting.js'

const ivory = 0xfff2cb,
  amber = 0xff983a,
  steel = 0x8dd4fc,
  brass = 0xffd897

// The arcs terminate at the edge of legal reach. Vary height radially to
// follow a shoulder's travel and give a readable curve at grazing angles.
function ribbon(fx, pos, r, a, b, tilt, height, hue, alpha, width) {
  if (alpha < 0.003 || Math.abs(b - a) < 0.005) return
  const steps = clamp(Math.ceil(Math.abs(b - a) * 6), 8, 33)
  let prev = null,
    inner = null
  for (let i = 0; i <= steps; i++) {
    const u = i / steps,
      ang = mix(a, b, u)
    const d = r * (0.96 + 0.04 * u)
    const y = height + tilt * (2 * u - 1)
    const tip = fx.along(pos, d, ang, y)
    const base = fx.along(pos, d - width * (0.1 + 0.88 * Math.sqrt(u)), ang, y - tilt * 0.38)
    if (i) {
      const value = alpha * smooth(0, 0.73, u)
      fx.glow.quad(prev, tip, base, inner, hue, value * 0.49, 0.006)
      fx.beam(prev, tip, 0.059, ivory, value * 0.88)
      if (u > 0.34) fx.beam(prev, tip, 0.148, hue, value * 0.26)
    }
    prev = tip
    inner = base
  }
  fx.point(prev, 0.78, hue, alpha * 0.85)
  return prev
}

// Endpoints for the physical tip and the swept footprint share a bearing.
// The sky-coloured trace is the cooler, receding edge of the ceramic.
export function cut(fx, e, dt, actor) {
  const reach = e.reach,
    origin = e.from,
    dir = Math.atan2(...e.dir)
  const mode = e.ability
  if (mode === 0) {
    const alpha = 1 - smooth(2.3, 8, dt)
    if (!alpha) return
    const angle = dir + leadingEdge(dt)
    const trailing = dir + Math.min(1.69, leadingEdge(dt - 2.7) + 0.84)
    const tip = ribbon(fx, origin, reach, trailing, angle - 0.84, 0.25, 0.88, amber, alpha, 1.23)
    ribbon(fx, origin, reach * 0.89, trailing + 0.06, angle - 0.53, 0.23, 0.83, steel, alpha * 0.53, 0.29)
    ribbon(fx, origin, 1.64, trailing, angle - 0.61, 0.21, 0.89, brass, alpha * 0.84, 0.55)
    const mid = fx.along(origin, reach, angle, 1.13)
    if (tip) {
      fx.beam(e.offhand ?? e.source, mid, 0.043, brass, 0.03, alpha * 0.67)
      fx.point(mid, 0.98, ivory, 0.64 * alpha)
    }
    return
  }
  if (mode === 1) {
    const alpha = 1 - smooth(1.7, 9, dt)
    if (!alpha) return
    for (let s of [-1, 1]) {
      const start = dir + s * 1.34
      const edge = dir + s * (0.69 - smooth(-1, 3.51, dt) * 1.68)
      ribbon(fx, origin, 1.87, start, edge, s * 0.48, 1.09, s < 0 ? amber : steel, alpha, 0.61)
      const tip = ribbon(fx, origin, reach, start, edge, s * 0.59, 1.23, s < 0 ? amber : steel, alpha, 1.58)
      if (tip) fx.beam(s < 0 ? e.source : e.offhand, tip, 0.055, brass, alpha * 0.09, alpha * 0.47)
    }
    return
  }
  if (mode === 2) {
    // The slide continues throughout the seven active ticks. Keep the twin
    // wedges attached to the movers and don't chase the player on recovery.
    const alpha = 1 - smooth(4.2, 10, dt)
    if (!alpha) return
    if (actor.cast?.op === 'skill' && dt <= 7) e.ram = actor.pos
    const a = e.ram ?? origin
    const far = fx.along(a, reach * (0.77 + 0.23 * smooth(-1, 2, dt)), dir, 0.83)
    const base = fx.along(a, 1.28, dir, 0.83)
    for (let s of [-1, 1]) {
      const side = fx.along(a, reach * 0.34, dir + 0.47 * s, 0.91)
      const rear = s > 0 ? e.source : e.offhand
      const color = s > 0 ? amber : steel
      fx.glow.quad(side, far, far, base, color, 0.19 * alpha, 0.005)
      fx.beam(rear, side, 0.092, color, 0.043 * alpha, 0.62 * alpha)
      fx.beam(side, far, 0.087, brass, 0.71 * alpha, 0.17 * alpha)
      fx.point(side, 1.03, color, 0.68 * alpha)
      ribbon(fx, a, reach * 0.5, dir + s * 1.18, dir + s * 0.47, -s * 0.21, 0.86, color, 0.44 * alpha, 0.45)
    }
    fx.point(far, 1.13, ivory, alpha)
    return
  }
  const alpha = 1 - smooth(3.5, 7.1, dt)
  if (!alpha) return
  const start = dir + rotary(dt) + 3.99
  for (let s of [0, 1]) {
    const a = start + s * PI
    ribbon(fx, origin, reach, a - 3.45, a, s ? 0.48 : -0.48, 1.1, s ? steel : amber, alpha, 1.84)
    ribbon(fx, origin, reach * 0.55, a - 2.71, a + 0.08, s ? 0.39 : -0.39, 1.39, brass, 0.59 * alpha, 0.77)
  }
}

export function ram(fx, e, dt) {
  const dir = Math.atan2(...e.dir),
    mode = e.ability
  if (mode < 2) {
    const alpha = 1 - smooth(1, 9, dt)
    if (!alpha) return
    const span = mode ? 1.35 : 1.41
    const r = e.reach * (0.47 + 0.53 * smooth(-1, 3.7, dt))
    const h = mode ? 1.41 : 1.09
    for (let i = -3; i <= 3; i++) {
      const a = dir + span * (i / 3.5),
        color = mode ? steel : brass
      const left = fx.along(e.from, r, a - 0.183, h)
      const right = fx.along(e.from, r, a + 0.183, h)
      const low = fx.along(e.from, r - 0.94, a - 0.163, 0.22)
      const base = fx.along(e.from, r - 0.94, a + 0.163, 0.22)
      const power = alpha * (1 - Math.abs(i) * 0.196)
      fx.glow.quad(left, right, base, low, color, power * 0.51, 0)
      fx.beam(left, right, 0.075, ivory, power * 0.86)
      fx.beam(left, low, 0.05, color, power * 0.89, 0)
      fx.beam(right, base, 0.05, color, power * 0.89, 0)
    }
    return
  }
  const alpha = 1 - smooth(3, mode === 2 ? 12 : 16, dt)
  const r = e.reach * mix(0.17, 1, smooth(-1, mode === 2 ? 6 : 9, dt))
  if (!alpha) return
  const n = mode === 2 ? 8 : 14
  for (let j = 0; j < n; j++) {
    const yaw = dir + (j * TAU) / n,
      theta = PI / n
    const height = mode === 2 ? 0.34 : 1.3
    const a = fx.along(e.from, r, yaw - theta * 0.87, 0.12)
    const b = fx.along(e.from, r, yaw + theta * 0.87, 0.12)
    const cap = fx.along(e.from, r + 0.22, yaw, 0.2 + height * alpha)
    fx.glow.quad(a, b, cap, cap, steel, 0.19 * alpha, 0.009)
    fx.beam(a, b, 0.083, ivory, 0.78 * alpha)
    fx.beam(a, cap, 0.057, steel, 0.041, 0.69 * alpha)
    fx.beam(b, cap, 0.057, steel, 0.041, 0.69 * alpha)
  }
  fx.ring(e.from, r - 0.51, 0.51, steel, 0.39 * alpha)
}

// Compact chips radiate towards the striker. The bright core dies in the
// first two ticks so simultaneous hits do not wash out enemy telegraphs.
export function sparks(fx, e, dt) {
  const impact = e.contact
  const t = dt / 10,
    fade = 1 - smooth(0.12, 1, t)
  const rng = random((e.tick * 347 + e.id) * 521 + e.agent * 23)
  const N = e.glancing ? 4 : e.punish ? 14 : 8
  const k = clamp(0.79 + Math.sqrt(e.amount) * 0.063, 0.93, 2.7)
  const col = e.glancing ? steel : e.punish ? 0xffbe49 : 0xfee2a3
  const hot = clamp(1 - dt / 3.67)
  fx.point(impact, k * 1.6, col, 0.64 * hot)
  fx.point(impact, k * 0.61, ivory, 0.96 * hot)
  for (let i = 0; i < N; i++) {
    const d = around(e.back + (rng() - 0.5) * 4.81, (0.58 + rng() * 1.9) * k, (rng() * 2.02 + 0.06) * k)
    const at = (u) => {
      const p = plus(impact, mul(d, u * (1.44 - 0.72 * u)))
      p[1] -= 1.49 * u * u
      return p
    }
    const tip = at(t)
    fx.beam(
      at(Math.max(0, t - 0.21)),
      tip,
      i % 3 ? 0.032 : 0.057,
      i % 2 ? col : ivory,
      0.043 * fade,
      0.91 * fade
    )
    if (i % 2 === 0) fx.point(tip, 0.22, col, fade * 0.87)
  }
}

// Closed rear envelope of the two plates. Wide enough to shelter one
// other chassis abreast, bounded by the six metre range of the projector.
export function shelter(fx, p, origin) {
  const angle = Math.atan2(...p.face)
  const reach = Math.sqrt(36 - 3.15 * 3.15)
  const x = sin(angle),
    z = cos(angle)
  const point = (side, ahead) => [
    origin[0] + x * ahead + side * z,
    origin[1] - 0.47,
    origin[2] + z * ahead - side * x,
  ]
  const hue = 0x64daff
  for (const side of [-1, 1]) {
    const tip = point(side * 3.15, 1.71)
    fx.beam(tip, point(side * 2.5, 1.71), 0.102, hue, 0.86, 0)
    fx.beam(tip, point(side * 3.15, 1.06), 0.116, hue, 0.84, 0)
    for (let j = 0; j < 5; j++) {
      const u = 1.71 - (j * (reach + 1.71)) / 5
      fx.beam(point(side * 3.15, u), point(side * 3.15, u - 0.91), 0.094, hue, 0.77, 0)
    }
    let prev = point(side * 3.15, -reach)
    fx.beam(prev, point(side * 3.15, -reach + 0.65), 0.116, hue, 0.85, 0)
    for (let j = 1; j <= 6; j++) {
      const x = 3.15 * (1 - j / 6)
      const next = point(side * x, -Math.sqrt(36 - x * x))
      fx.beam(prev, next, 0.085, hue, 0.72, 0)
      prev = next
    }
  }
}
export function slip(fx, e, p, dt) {
  const u = dt / 14
  if (u < 0 || u >= 1) return
  const k = 1 - smooth(0.08, 1, u)
  const yaw = Math.atan2(...e.dir)
  const from = fx.pt(e.where, 0.89)
  const to = fx.pt(p.pos, 0.81)
  for (let s of [-1, 1]) {
    const a = plus(from, around(yaw + (s * PI) / 2, 0.64))
    const b = plus(to, around(yaw + (s * PI) / 2, 1.28 + 0.27 * sin(u * PI), -0.19))
    fx.beam(a, b, 0.148, brass, 0.87 * k)
    fx.beam(b, plus(b, around(yaw + s * PI * 0.91, 1.66, 0.084)), 0.102, ivory, 0.93 * k)
    fx.point(b, 1.37, amber, k)
  }
  fx.point(from, 2.11, ivory, k * 0.63)
}

// The first tractor disk is a draw. The delayed discharge uses the
// smaller disk. Only the draw pulls material into the aperture.
export function intake(fx, h, tick, port) {
  const dt = tick - h.impact
  const strength = smooth(h.start, h.impact - 6, tick) * smooth(h.end + 0.5, h.end - 3, tick)
  if (strength < 0.025) return
  const r = h.radius
  const extension = smooth(-23, 1, dt)
  const orbit = 0.61 * smooth(-36, 2, dt)
  for (let i = 0; i < 17; i++) {
    const seed = (i * 0.381966) % 1
    const u = (seed + (tick - h.start) * 0.02 + extension * 0.59) % 1
    const heading = (i * TAU) / 17 + orbit
    const lift = 0.31 + 0.34 * sin(seed * 5.91)
    const spot = (t) => {
      const radius = r * (0.99 - 0.91 * t * t)
      const p = fx.along(h.a, radius, heading - 0.27 * t, lift + 0.41 + 0.55 * t)
      const f = smooth(0.827, 1, t)
      return [mix(p[0], port[0], f), mix(p[1], port[1], f * f), mix(p[2], port[2], f)]
    }
    const power = strength * smooth(0, 0.24, u)
    const head = spot(u)
    let end = head
    for (let j = 1; j <= 3; j++) {
      const next = spot(Math.max(0, u - 0.034 * j))
      fx.beam(end, next, 0.073 + 0.048 * extension, brass, power * (4 - j) * 0.22, power * (3 - j) * 0.22)
      end = next
    }
    fx.point(head, 0.81 + 0.91 * u, ivory, power * 0.72)
  }
  fx.point(port, 3.8 * strength, amber, strength * 0.8)
}

// Skids point along the applied stroke, including when a wall stops
// the chassis. Their length depends on actual motion after contact.
export function skid(fx, p, spot, tick) {
  const [x, z] = p.impulse
  const force = smooth(0.21, 2.82, Math.hypot(x, z))
  if (force < 0.02) return
  const a = Math.atan2(x, z)
  const speed = clamp(Math.hypot(...p.velocity) / 25)
  const foot = p.lift + p.drop > 0.52 ? 0.13 : -0.56
  for (const s of [-1, 1]) {
    const mount = plus(spot, around(a + s * 1.57, p.class === 3 ? 0.82 : 0.64, foot))
    const radial = around(a + PI, 1.07 + speed * 1.23, 0.09)
    fx.beam(mount, plus(mount, radial), 0.126, amber, force * 0.57, 0)
    for (let i = 0; i < 3; i++) {
      const u = (tick * 0.135 + 0.21 * s + 0.42 * i) % 1
      const point = plus(
        mount,
        around(a + PI + 0.144 * s * (1 + i), u * (0.52 + 2.15 * speed), 0.035 + 0.52 * u * (1 - u))
      )
      fx.beam(point, plus(point, mul(radial, -0.157)), 0.068, ivory, (1 - u) * force, 0.07)
    }
    fx.point(mount, 1.09, amber, 0.72 * force)
  }
}
