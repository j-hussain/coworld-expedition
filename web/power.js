// Visualises the powered survey lines. These draws never select a victim
// or extend the lifetime of a released attack.
import { PI, sin, cos, clamp, smooth, mix, plus, around, blend } from './form.js'
import { connections, liveLine, relay } from './grid.js'
import { tip } from './sweep.js'
const white = 0xffebad,
  hot = 0xff9743,
  storm = 0xb7caff,
  fire = 0xff521d
const point = (fx, node) => {
  node.updateWorldMatrix(true, false)
  return fx.localPoint.setFromMatrixPosition(node.matrixWorld).toArray()
}

export function current(fx, q, e, w, info, link, t) {
  if (!e.grid || !info.sites[e.site] || e.break_left) return
  const site = info.sites[e.site]
  const machine = e.kind >= 47
  const strength = machine ? 0.81 : 0.51 + 0.41 * smooth(39, 0, e.grid[1])
  for (let [i, to] of connections(info, site).entries()) {
    if (!liveLine(w, site, to)) continue
    const { aperture: p } = relay(site, i)
    const surge = (t * 0.91 + 0.51 * i) % 1
    const light = machine ? storm : q.light
    fx.point(p, 2.74 + 0.31 * sin(t * 16), light, strength)
    fx.beam(p, link, 0.087, light, strength * 0.43, 0.12)
    const v = blend(p, link, surge)
    fx.point(v, 1.21, light, strength)
    fx.beam(blend(p, link, Math.max(0, surge - 0.12)), v, 0.161, light, 0.11, strength)
    if (!machine) continue
    const at = t * 0.61 + i * PI,
      span = e.radius + 0.31
    fx.ring(e.pos, span, 0.133, light, strength, at, at + 2.84, 0.53)
    fx.ring(e.pos, span, 0.083, light, 0.86 * strength, at, at + 2.84, 0.96)
    for (let j = 0; j < 5; j++) {
      const phi = at + j * 0.56,
        h = 1.67 + 1.23 * sin(j * 0.77)
      fx.beam(
        fx.along(e.pos, span, phi, 0.51),
        fx.along(e.pos, span * 0.89, phi + 0.049, h),
        0.096,
        light,
        0.71,
        0
      )
    }
  }
}

function auxiliary(fx, h, site, tick, t) {
  if (!site || (h.shape === 'pool' && tick > h.impact)) return
  const { aperture } = relay(site)
  const dt = tick - h.impact
  const target = fx.pt(h.a, h.bound != null ? 1.34 : 0.91)
  const light = h.affinity === 0 ? fire : h.affinity === 1 ? 0x4dc7ff : hot
  const power = smooth(-27, 0.1, dt)
  const launch = smooth(-5, 1, dt)
  const fall = smooth(6, 0, dt)
  const aim = blend(aperture, target, (t * 1.39 + h.id * 0.53) % 1)
  fx.point(aperture, 1.71 + 3.4 * power, light, fall)
  fx.point(aim, 1.41, light, power * fall)
  fx.beam(aperture, target, 0.051 + 0.071 * power, light, 0.19 + power * 0.44, 0.43)
  if (launch > 0) {
    fx.arc(aperture, target, 0.27, light, launch * fall, t, 0.92)
    fx.beam(aperture, target, 0.184, white, launch * fall)
    fx.point(target, 5.49, light, launch * fall)
  }
}

// A real reflector tracks the swept segment. A screened beam terminates
// at the shield, even when the carrier is close to the foot of the tower.
function traverse(fx, h, q, tick, t) {
  const mouth = point(fx, q.scans[h.port])
  const target = fx.pt(h.screen?.[1] ?? tip(h, tick), h.screen ? 1.46 : 0.73)
  const u = smooth(h.start, h.impact, tick)
  const power = smooth(h.impact - 3, h.impact, tick)
  const light = h.port === 1 ? 0xff9358 : 0xffce64
  fx.point(mouth, 3.79 + 3.46 * u, light, 0.36 + 0.51 * u)
  fx.point(target, 1.46 + 2.39 * u, white, 0.27 + 0.71 * u)
  fx.beam(mouth, target, 0.064 + 0.71 * power, light, 0.31 + 0.66 * u)
  fx.beam(mouth, target, 0.031 + 0.21 * power, 0xfffbde, u)
  if (power > 0.09) {
    // Hot reflected edge falls on the visible ground line. The optical
    // path is above it so a flanking observer can judge its heading.
    const start = fx.pt(h.a, 0.43)
    const mid = blend(start, target, 0.19)
    fx.glow.quad(
      mid,
      blend(mouth, target, 0.19),
      target,
      fx.pt(h.screen?.[1] ?? tip(h, tick), 0.27),
      light,
      0.074,
      0.17
    )
    const arc = blend(mouth, target, (t * 2.49) % 1)
    fx.point(arc, 2.81, white, 0.67)
  }
}

function winnow(fx, h, q, tick) {
  const fade = smooth(h.end + 2, h.end - 4, tick)
  const wind = smooth(h.impact - 26, h.impact, tick) * fade
  if (wind < 0.03) return
  if (h.shape === 'low') {
    const age = tick - h.impact
    for (let j = 0; j < 4; j++) {
      const angle = tick * -0.147 + j * PI * 0.5
      const r = mix(6.13, 14.79, smooth(-8, 1, age))
      fx.ring(h.a, r, 1.14, 0xffcb79, 0.67 * wind, angle, angle + 1.33, 0.67)
      fx.ring(h.a, r - 0.71, 0.169, white, 0.86 * wind, angle + 0.23, angle + 1.73, 0.93)
    }
    return
  }
  const axis = Math.atan2(h.b[0], h.b[1])
  const intake = h.pull > 0
  const port = intake ? q.chaff : q.blowers[sin(axis - q.angle) > 0 ? 1 : 0]
  const vent = point(fx, port)
  const half = Math.acos(h.inner)
  const sample = (k, j) => {
    const track = sin(j * 31.716) * half * 0.89
    const az = axis + track + cos(k * 3.27 + j * 2.31) * 0.072
    const far = fx.along(h.a, h.radius, az, 0.46 + 0.83 * (1 + sin(12 * j + 0.61)))
    const p = blend(vent, far, k)
    p[1] += 1.88 * sin(k * 4.07 + j * 3.162) * k * (1 - k)
    return p
  }
  for (let j = 0; j < (intake ? 29 : 14); j++) {
    const progress = (tick * 0.046 + j * 0.673) % 1
    const k = intake ? 1 - progress : progress
    const p = sample(k, j)
    const tail = sample(clamp(k + (intake ? 0.111 : -0.111)), j)
    const alpha = wind * 4 * k * (1 - k)
    fx.beam(p, tail, j % 3 ? 0.092 : 0.136, 0xffdd95, 0.89 * alpha, 0)
    if (j % 3 === 1) fx.point(p, 0.49, white, alpha)
  }
}
function pour(fx, h, q, tick) {
  if (h.shape !== 'disk') return
  const mouth = point(fx, q.spout)
  const age = tick - h.impact
  const head = clamp(1 + age / 16)
  if (head === 0) return
  const target = fx.pt(h.a, 0.28)
  const flight = (v) => {
    const p = blend(mouth, target, v)
    p[1] += 6.91 * v * (1 - v)
    return p
  }
  const alpha = smooth(7, 0, age)
  let u = flight(head)
  fx.point(u, 3.1, fire, alpha)
  for (let j = 1; j < 15; j++) {
    const k = head - j * 0.053
    if (k < 0) break
    const p = flight(k),
      w = alpha * (1 - j / 16)
    fx.beam(u, p, 0.66, 0xf7591f, w, 0.86 * w)
    fx.beam(u, p, 0.26, white, w)
    fx.point(plus(p, around(k * 9 + tick * 0.23, 0.23 + 0.67 * k, -0.67 * k)), 0.36, hot, w)
    u = p
  }
}

export function powered(fx, h, q, w, info, tick, t) {
  switch (h.pattern) {
    case 'discharge': {
      const e = w.enemies.find((e) => e.id === h.source)
      auxiliary(fx, h, info.sites[e?.site], tick, t)
      break
    }
    case 'traverse':
      traverse(fx, h, q, tick, t)
      break
    case 'winnow':
      winnow(fx, h, q, tick)
      break
    case 'pour':
      pour(fx, h, q, tick)
      break
    default:
      return false
  }
  return true
}
