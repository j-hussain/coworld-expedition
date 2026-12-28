// The solid pair brackets the dangerous annulus. The dotted guide runs
// half a second ahead, cueing a jump even as an inward front approaches
// the camera from behind. No client-side hit resolution.
import { clamp, mix, TAU, sin, cos, smooth, blend } from './form.js'

const length = (h, pos) => Math.hypot(h.a[0] - pos[0], h.a[1] - pos[1])
export function crest(h, tick) {
  return mix(h.front[0], h.front[1], clamp((tick - h.impact) / (h.end - h.impact)))
}

export function crossing(h, pos) {
  const [start, end] = h.front
  const speed = (h.end - h.impact) / Math.abs(end - start)
  const travel = (length(h, pos) - start) * Math.sign(end - start)
  const first = h.impact + Math.max(0, Math.ceil((travel - h.inner) * speed - 1e-5))
  const last = Math.min(h.end, h.impact + Math.floor((travel + h.inner) * speed + 1e-5))
  return [first, last]
}

export function refraction(fx, h, q, tick, t) {
  const r = crest(h, tick)
  const [start, end] = h.front
  const dir = Math.sign(end - start)
  const incoming = dir < 0
  const k = smooth(h.start, h.impact, tick)
  const after = tick - h.impact
  const sluice = h.pattern === 'sluice' || h.pattern === 'drawdown'
  const hot = sluice ? 0x67def3 : h.echo ? 0xff5553 : 0xff9c36
  const white = sluice ? 0xe0fbff : h.echo ? 0xffd2bc : 0xffeda4
  const origin = h.a
  const live = after >= 0
  const power = smooth(-4, 1, after) * smooth(h.end + 0.9, h.end - 2, tick)
  const u = fx.pt(origin, 0.36)
  // Shutters pump the field into the emitter or a ring of projected
  // nodes around the rim. Every second plate rises after the shell opens.
  if (h.pattern === 'recoil' && after <= 9) {
    // Vapour jets and a bright collar contract before the pressure seal lets go.
    const release = smooth(-6, 2, after),
      dim = 1 - smooth(1, 9, after)
    const col = k * dim
    const radius = (q?.pivot ? clamp(q.pivot * 0.83, 4.3, 10.8) : 8) + 0.6
    for (let j = 0; j < 14; j++) {
      const a = (j * TAU) / 14
      const start = fx.along(origin, radius * (1 - 0.32 * k), a, 3.73 - 3.25 * k)
      const foot = fx.along(origin, radius + 0.47 + release * 5.1, a, 0.34)
      const end = fx.along(
        origin,
        radius + 1.14 + release * 5.3,
        a,
        0.54 + Math.sin(t * 54 + j * 1.71) * 0.26
      )
      fx.beam(start, foot, 0.081 + 0.11 * k, hot, 0.51 * col, 0.71 * col)
      fx.beam(foot, end, 0.21, white, 0.94 * col, 0.02)
      fx.point(foot, 1.27 + 1.16 * k, hot, 0.83 * col)
    }
    fx.ring(origin, radius + 0.92, 0.146 + k * 0.083, white, col, 0, TAU, 0.44)
  } else if (sluice && q?.spills && after > -36 && after < 18) {
    const strength = smooth(-34, -3, after) * smooth(18, 6, after)
    for (let [i, spout] of q.spills.entries()) {
      spout.updateWorldMatrix(true, false)
      const mouth = fx.localPoint.setFromMatrixPosition(spout.matrixWorld).toArray()
      const angle = Math.atan2(mouth[0] - u[0], mouth[2] - u[2])
      fx.point(mouth, 5.39 * strength, hot, 0.89 * strength)
      for (let j = -1; j <= 1; j++) {
        const far = fx.along(origin, 10 + sin(j * 13.2 + t * 7) * 1.4, angle + 0.186 * j, 0.34)
        const sample = (s) => {
          const p = blend(mouth, far, s)
          p[1] += 4.1 * s * (1 - s)
          return p
        }
        let prev = mouth
        for (let n = 1; n <= 9; n++) {
          const dest = sample(n / 9)
          fx.beam(prev, dest, 0.639, 0x4190a7, 0.61 * strength, 0.74 * strength, fx.soft)
          fx.beam(prev, dest, 0.139, white, 0.71 * strength)
          prev = dest
        }
        for (let k = 0; k < 6; k++) {
          const u = (tick * 0.081 + (k + 3 * i + j + 1) * 0.169) % 1
          const v = sample(incoming ? 1 - u : u)
          fx.point(v, 0.33 + (k % 3) * 0.181, white, 0.79 * strength)
        }
      }
    }
  } else if (!sluice && q?.emitter && after < 5) {
    q.emitter.updateWorldMatrix(true, false)
    const mouth = fx.localPoint.set(0, -17.83, 0).applyMatrix4(q.emitter.matrixWorld).toArray()
    const brightness = k * smooth(5, 0, after)
    for (let j = 0; j < 8; j++) {
      const shutter = q.ports[j]
      shutter.updateWorldMatrix(true, false)
      const aperture = fx.localPoint.set(0, -11.91, -4.71).applyMatrix4(shutter.matrixWorld).toArray()
      const angle = Math.atan2(aperture[0] - u[0], aperture[2] - u[2])
      const ground = incoming ? fx.along(origin, 44, angle, 0.27) : mouth
      const pulse = blend(aperture, ground, (t * 1.47 + j * 0.24) % 1)
      fx.beam(aperture, ground, 0.076 + 0.133 * k, hot, 0.61 * brightness, 0.18 * brightness)
      fx.point(pulse, 2.47 * k, white, brightness)
      fx.point(aperture, 3.87 * k, hot, brightness)
      if (incoming) fx.point(ground, 4.67 * k, hot, 0.66 * brightness)
    }
    fx.point(mouth, 4.8 + 5.1 * k, white, brightness)
    if (!incoming) {
      fx.beam(mouth, u, 0.94 * k, white, 0.84 * brightness)
      fx.ring(origin, 9.51 - 6 * k, 0.37, hot, brightness, 0, TAU, 0.29)
    }
  }
  // Successive pairs of witness marks always point in the direction of travel.
  const counter = (tick * 0.056) % 1
  const lead = crest(h, tick + 14)
  for (let j = 0; j < 18; j++) {
    const angle = (j * TAU) / 18
    if (!live) {
      for (let row = 0; row < 3; row++) {
        const span = incoming ? 42 : 8.15
        const radius = span + dir * (row + counter) * 10.71
        const point = fx.along(origin, radius, angle, 0.196)
        const len = clamp(1 - (row + counter) * 0.33)
        for (const sign of [-1, 1]) {
          fx.beam(
            point,
            fx.along(origin, radius - dir * 1.13, angle + (sign * 1.36) / radius, 0.196),
            0.157,
            hot,
            (0.24 + k * 0.55) * len
          )
        }
      }
    }
    if (Math.abs(lead - r) > h.inner + 1)
      fx.ring(origin, lead, 0.17, hot, 0.72, angle - 0.079, angle + 0.079, 0.18)
  }
  if (!live) return
  // A shallow ridge, thinner trailing ionisation lines and a low
  // curtain make its clearance readable from the side as well as above.
  const radius = r + h.inner,
    width = Math.min(radius, 2 * h.inner)
  fx.ring(
    origin,
    radius,
    width,
    sluice ? 0x3188af : h.echo ? 0xb42724 : 0xef672a,
    0.57 * power,
    0,
    TAU,
    0.16,
    fx.soft
  )
  fx.ring(origin, radius, 0.25, hot, 0.96 * power, 0, TAU, 0.22)
  fx.ring(origin, r - h.inner, 0.23, hot, 0.91 * power, 0, TAU, 0.22)
  fx.ring(origin, r, 0.51, hot, 0.81 * power, 0, TAU, 0.43)
  fx.ring(origin, r + 0.01, 0.21, white, 0.93 * power, 0, TAU, 0.68)
  const count = Math.max(12, Math.ceil(r * 2.3))
  const stop = (i) => fx.along(origin, r, (TAU * i) / count, 0.68 + 0.127 * sin(i * 0.61 - t * 31))
  let last = stop(0)
  for (let i = 1; i <= count; i++) {
    const angle = (TAU * i) / count
    const next = stop(i)
    const tail = Math.max(0, r - h.inner * 0.88 * dir)
    fx.glow.quad(
      last,
      next,
      fx.along(origin, tail, angle, 0.14),
      fx.along(origin, tail, angle - TAU / count, 0.14),
      hot,
      0.47 * power,
      0.031
    )
    if (i % 3 === 0) {
      if (sluice) {
        const foam = fx.along(origin, tail, angle, (0.5 + 0.37 * sin(t * 23 + i)) * 1.86)
        fx.point(foam, 1.26, white, 0.91 * power)
      }
      fx.point(last, 1.74, hot, power * 0.86)
      const p = fx.along(origin, tail, angle, 0.44 + (0.5 + 0.48 * cos(i * 3.2)) * 1.34)
      fx.beam(next, p, 0.109, white, power * 0.87, 0.07)
    }
    last = next
  }
}

// Five grounded plates take a fixed bearing. The power stays coupled to
// the moving lower shell above them. A cyan return terminal sits on the
// opposite sector and projects a narrow strip all the way to the rim.
export function lens(fx, h, q, tick, t) {
  const step = TAU / 12,
    axis = Math.atan2(h.b[0], h.b[1])
  const extent = step * 0.5,
    cyan = 0x61ffff,
    amber = 0xff9327
  const left = h.impact - tick
  const rise = smooth(h.start, h.start + 13, tick)
  const release = smooth(5, 0, left)
  const strength = smooth(0, 58, 58 - left)
  const base = h.a
  const current = smooth(h.end + 1, h.end - 5, tick)
  const face = axis + Math.PI
  const rim = fx.along(base, 6.38, face, 2.72)
  if (left > 0) {
    fx.ring(base, 48, 41.24, 0x24cec4, rise * 0.105, face - extent, face + extent, 0.15, fx.soft)
    fx.ring(base, 7.07, 0.24, cyan, rise * 0.97, face - extent, face + extent, 0.29)
    for (const d of [-1, 1]) {
      fx.beam(
        fx.along(base, 6.7, face + extent * d, 0.41),
        fx.along(base, 51, face + extent * d, 0.21),
        0.108,
        cyan,
        0.86 * rise
      )
      fx.beam(fx.along(base, 6.4, face + extent * d, 0.47), rim, 0.24, cyan, rise)
      fx.beam(fx.along(base, 6.4, face + extent * d, 5.1), rim, 0.24, cyan, rise)
    }
    for (let n = 0; n < 7; n++) {
      const r = 7.21 + (n + 1 - ((t * 1.94) % 1)) * 5
      const p = fx.along(base, r, face, 0.24)
      const depth = 0.49 + 0.38 * sin(t * 4 + n)
      for (const d of [-1, 1]) {
        fx.beam(p, fx.along(base, r + 1.06, face + (d * 1.43) / r, 0.26), 0.19, cyan, depth * rise)
      }
    }
    fx.point(rim, 3.8 + sin(t * 5), cyan, rise * 0.71)
  }
  const centre = fx.pt(base, 7.51)
  for (let i = -2; i <= 2; i++) {
    const phi = axis + step * i
    const spark = fx.along(base, 6.84, phi, 0.57 + rise * 2.81)
    const k = (1 - 0.13 * Math.abs(i)) * rise * current
    let last
    for (let m = 0; m <= 4; m++) {
      const angle = phi + step * 0.93 * (m / 4 - 0.5)
      const r = 6.71 + 1.31 * (1 - rise) + release * 6.56
      const height = rise * (4.51 + 1.4 * sin((m * TAU) / 8) - 0.87 * release)
      const foot = fx.along(base, r, angle, 0.32)
      const tip = fx.along(base, r + 0.38, angle, height)
      if (last) {
        fx.soft.quad(last[0], last[1], tip, foot, 0x582e13, k * 0.31)
        fx.beam(last[1], tip, 0.12, amber, k * (0.51 + strength * 0.48))
        fx.beam(last[0], foot, 0.141, amber, k)
      }
      if (m % 4 === 0) fx.beam(foot, tip, 0.094, amber, k * 0.91)
      last = [foot, tip]
    }
    fx.beam(centre, spark, 0.126, amber, k * (0.41 + strength * 0.46))
    fx.point(spark, 2.31 + strength * 1.84, amber, k * 0.91)
    if (q.ports) {
      let best = null,
        distance = 1e4
      for (let j = 1; j < 8; j += 2) {
        const arm = q.ports[j]
        arm.updateWorldMatrix(true, false)
        const point = fx.localPoint.setFromMatrixPosition(arm.matrixWorld).toArray()
        const d = (spark[0] - point[0]) ** 2 + (spark[2] - point[2]) ** 2
        if (d < distance) {
          distance = d
          best = point
        }
      }
      if (best) {
        const lamp = blend(best, spark, (t * 1.7 + i + 3) % 1)
        fx.beam(best, spark, 0.069, amber, k * 0.47)
        fx.point(lamp, 1.09 + strength, amber, k * 0.81)
      }
    }
    if (release > 0) {
      for (let n = -2; n <= 2; n++) {
        const end = fx.along(base, h.radius, phi + step * 0.192 * n, 1.28 + 0.42 * n)
        fx.beam(spark, end, 1.42 * release, amber, k * 0.71, 0.09)
        fx.beam(spark, end, 0.32 * release, 0xffebba, k)
      }
    }
  }
}
