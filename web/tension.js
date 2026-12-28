import { chainPath } from './warnings.js'
import { mix, blend, PI, TAU, sin, cos, clamp, smooth } from './form.js'

const copper = 0xb75521,
  light = 0xffdf8c,
  pale = 0x81ffcf

function cable(fx, a, b, power, width, offset) {
  // A load-bearing cord and an amber tracer. Slack bows towards the
  // ground as the leading shoe engages, then straightens under tension.
  const angle = Math.atan2(b[0] - a[0], b[2] - a[2])
  let last = a
  for (let j = 1; j < 15; j++) {
    const u = j / 14
    const cord = blend(a, b, u)
    const curve = sin(PI * u)
    const drift = (0.32 + 0.5 * (1 - power)) * offset * curve
    cord[0] += cos(angle) * drift
    cord[1] = Math.max(0.18, cord[1] - curve * (1 - power) * 1.67)
    cord[2] -= sin(angle) * drift
    fx.beam(last, cord, width, 0x5a341d, 1, 1, fx.soft)
    fx.beam(last, cord, width * 0.29, copper, 0.98)
    if ((j + 1) % 4 === 0) fx.point(cord, width * 2.36, light, 0.71)
    last = cord
  }
}

export function tension(fx, h, q, tick, t, foes, players, w) {
  if (h.shape !== 'line') return
  const socket = foes.get(h.feed)
  const k = clamp((tick - h.start) / (h.impact - h.start))
  if (socket) {
    const anchor = socket.root.position
    const spindle = [anchor.x, anchor.y + 2.7 + socket.axle.position.y, anchor.z]
    const base = fx.pt(h.a, 4.48 + 1.26 * k)
    const power = smooth(0.11, 0.91, k)
    const angle = Math.atan2(h.b[0] - h.a[0], h.b[1] - h.a[1])
    const norm = [cos(angle), -sin(angle)]
    for (const side of [-1, 1]) {
      const terminal = [base[0] + side * norm[0] * 3.4, base[1], base[2] + side * norm[1] * 3.4]
      cable(fx, terminal, spindle, power, 0.41, side)
      const lamp = blend(terminal, spindle, 1 - ((t * 1.71 + side * 0.25 + 1) % 1))
      fx.point(lamp, 1.68, light, 0.44 + power * 0.41)
    }
    fx.point(spindle, 4.1 + k * 3.41, 0xff8323, 0.86)
    for (let j = 0; j < 3; j++) {
      const angle = t * 2.43 + (j * TAU) / 3
      fx.ring(h.b, 2.41, 0.18, light, 0.91, angle, angle + 0.91, 0.26)
    }
    for (let i = 0; i < 3; i++) {
      const p = w.team[i]
      if (p.tether?.[0] !== h.feed) continue
      const v = players[i].root.position
      const hitch = [v.x, v.y + 0.86, v.z]
      cable(fx, spindle, hitch, 1, 0.23, i - 1)
      fx.arc(spindle, hitch, 0.067, 0xff8937, 0.81, t, 0.17)
      fx.point(hitch, 1.89, light, 0.84)
      fx.ring(h.b, p.tether[2], 0.08, pale, 0.44, 0, TAU, 0.31)
    }
  } else if (tick >= h.impact) {
    const u = clamp((tick - h.impact) / (h.end - h.impact))
    const at = [mix(h.a[0], h.b[0], u), mix(h.a[1], h.b[1], u)]
    const a = Math.atan2(h.b[0] - h.a[0], h.b[1] - h.a[1])
    for (const sign of [-1, 1]) {
      const run = fx.along(at, h.radius * 0.68, a + (PI / 2) * sign, 0.54)
      const tip = fx.along(at, h.radius * 0.86, a + (PI / 2) * sign, 0.29)
      fx.point(run, 3.1, light, 0.94)
      fx.beam(run, tip, 0.71, 0xff7a31, 0.66)
    }
  }
}

// A pressure line travels through the paving before each group of
// petrified stems rises. A mechanical pulse then travels outwards
// through the five roots every time the broken surface discharges.
export function heave(fx, h, tick, t, origin) {
  const age = tick - h.impact,
    r = h.radius,
    center = h.a
  const pool = h.shape === 'pool'
  if (h.shape !== 'disk' && !pool) return
  if (age < 0) {
    if (pool) return
    const u = clamp(1 + age / Math.min(24, h.impact - h.start))
    if (!u) return
    const tip = fx.pt(center, 0.24)
    const foot = [origin.x, 0.24, origin.z]
    const angle = Math.atan2(foot[0] - tip[0], foot[2] - tip[2])
    const distance = Math.hypot(foot[0] - tip[0], foot[2] - tip[2])
    for (let j = 0; j < 7; j++) {
      const k = u - j * 0.039
      if (k < 0) continue
      const p = blend(foot, tip, k)
      const v = clamp(1 - j / 7)
      const broken = 0.15 + 0.34 * Math.abs(sin(k * distance * 0.62))
      const ridge = [p[0] + cos(angle) * broken, p[1] + v * 0.37, p[2] - sin(angle) * broken]
      fx.beam(p, ridge, 0.28, 0x6e3425, v, 0.32 * v, fx.soft)
      fx.point(p, v * 1.18, 0xffa85b, 0.79 * v)
    }
    return
  }
  if (!pool) return
  const pulse = (age % 18) / 18,
    life = smooth(h.end, h.end - 13, tick)
  const brightness = 1 - pulse
  for (let j = 0; j < 6; j++) {
    const phi = (j * TAU) / 6 + h.id * 2.39
    let p = fx.pt(center, 0.29)
    for (let i = 1; i <= 6; i++) {
      const theta = phi + 0.27 * sin(1.91 * i + j) * (1 - i / 6)
      const next = fx.along(center, (r * 0.71 * i) / 6, theta, 0.24 + 0.06 * sin(t * 4 + i))
      const v = life * (1 - clamp(Math.abs(pulse - i / 6) * 2.76))
      fx.beam(p, next, 0.126, 0xe65b27, 0.12 * life + 0.51 * v)
      if (i === 6) {
        fx.point(next, 0.59 + v * 0.28, 0xff8637, 0.57 * v)
        fx.beam(next, [next[0], next[1] + 0.37, next[2]], 0.124, light, 0.73 * v, 0.11)
      }
      p = next
    }
  }
  fx.point(fx.pt(center, 0.27), 1.28, 0xff8352, 0.57 * brightness * life)
}

// The linked hulls can drag the actual articulated chain across this
// collar. The footprint only becomes a hot lane when placement fails.
export function furnaceLink(fx, h, w, tick, t, q) {
  const boss = w.enemies.find((e) => e.id === h.source)
  if (!boss) return
  const locked = tick >= h.haul[2]
  const caught = !locked && chainPath(h, boss.pos) <= h.inner
  const c = locked ? 0xff693e : caught ? pale : 0xffb659
  const rising = smooth(h.start, h.start + 7, tick)
  const power = clamp((tick - h.start) / (h.haul[2] - h.start))
  const height = 0.94 - 0.58 * smooth(h.impact - 5, h.impact + 2, tick)
  const end = tick > h.impact ? smooth(h.end, h.end - 11, tick) : 1
  if (!locked) {
    fx.ring(boss.pos, h.inner, 0.21, c, 0.98, 0, TAU, 0.201)
    fx.ring(boss.pos, h.inner - 0.27, h.inner - 0.27, c, 0.13, 0, TAU, 0.149, fx.soft)
    const axle = fx.pt(boss.pos, q.pivot)
    for (let j = 0; j < 3; j++) {
      const theta = (j * TAU) / 3 + t * 1.39
      fx.ring(boss.pos, h.inner + 0.61, 0.179, c, 0.88, theta, theta + 0.87, 0.22)
      const edge = fx.along(boss.pos, h.inner, theta, 0.21)
      fx.point(edge, 1.87, c, 0.78)
      const lift = blend(edge, axle, caught ? 0.66 : 0.29)
      fx.beam(edge, lift, 0.116, c, 0.86, 0.08)
    }
    if (caught) fx.arc(fx.pt(boss.pos, 0.72), axle, 0.12, c, 0.91, t, 0.51)
  }
  const a = fx.pt(h.a, height),
    b = fx.pt(h.b, height)
  for (const [j, point] of [h.a, h.b].entries()) {
    const spot = j ? b : a
    fx.point(spot, 1.67, c, rising * 0.74 * end)
    fx.ring(point, 1.81, 0.125, c, 0.78 * end, 0, TAU, 0.22)
    if (!locked) {
      fx.ring(point, 1.97, 0.176, c, 0.97, 0, power * TAU, 0.26)
      const latch = fx.pt(point, 3.08 + power * 0.63)
      fx.beam(spot, latch, 0.09, c, 0.51, 0.17)
      for (let i = 0; i < 2; i++)
        fx.beam(latch, fx.along(point, 0.41, i * PI - t * 3.61, latch[1] + 0.37), 0.109, c, 0.92)
    }
  }
  if (locked) fx.beam(a, b, 0.57, c, 0.76 * end)
  else {
    const n = Math.min(32, Math.ceil(Math.hypot(h.b[0] - h.a[0], h.b[1] - h.a[1]) / 1.97))
    for (let j = 0; j < n; j++) {
      const u = (j + ((t * 3.47) % 1)) / n
      const spark = blend(a, b, u)
      spark[1] += 0.32
      fx.point(spark, 0.76, c, 0.91)
    }
  }
}

// The second line leaves its own return wheel. Both wires track visibly
// during the wind, fall slack when a post is broken and snap to a line
// when the drive takes up the last loop.
export function tripline(fx, h, tick, t) {
  const u = clamp((tick - h.start) / (h.impact - h.start))
  const draw = smooth(0.1, 1, u)
  const taut = smooth(h.impact - 8, h.impact, tick)
  const foot = fx.pt(h.a, 2.84)
  const end = fx.pt(h.b, 0.69 + taut * 0.42)
  const length = Math.hypot(h.a[0] - h.b[0], h.a[1] - h.b[1])
  if (length < 0.1) return
  const turn = Math.atan2(h.b[0] - h.a[0], h.b[1] - h.a[1])
  const tip = blend(foot, end, Math.min(1, draw + 0.12))
  cable(fx, foot, tip, taut, 0.23, 1)
  fx.point(foot, 1.12 + draw * 2.83, light, 0.92)
  fx.point(tip, 1.68, light, 0.91)
  if (tick >= h.guide[1]) fx.beam(foot, tip, 0.083 + taut * 0.16, light, 0.61 + 0.24 * taut)
  const segments = Math.min(15, Math.ceil(length / 4.7))
  for (let i = 0; i < segments; i++) {
    const k = (i + 0.61) / segments
    const j = blend(foot, tip, k)
    const pulse = 0.5 + 0.5 * sin(k * 21 + t * 12)
    const radius = (0.48 + 0.52 * draw) * (0.34 + taut * 1.69)
    const dir = i % 2 === 0 ? 1 : -1
    const to = [
      j[0] + cos(turn) * radius * dir,
      j[1] + pulse * radius * 0.52,
      j[2] - sin(turn) * radius * dir,
    ]
    fx.beam(j, to, 0.15 + taut * 0.133, 0xe88137, 0.76, 0.021)
    fx.point(j, 0.51 + pulse * 0.51, light, 0.53 + 0.29 * pulse)
  }
}
