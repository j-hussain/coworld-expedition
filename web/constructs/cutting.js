import { PI, TAU, clamp, sin, smooth, mix } from '../form.js'

// The cutting head travels across the forward half-space from +x to −x.
// Positive yaw around Three's Y axis means negative rotation in sim (x,z).
const edge = Math.acos(0.66)
export const leadingEdge = (t) => clamp((1.5 - t) * 0.567, -edge, edge)
export const travel = (t) => clamp((1.5 - t) * 0.567, -1.61, 1.61)
export const rotary = (t) => (TAU * t) / 6

export function cutterBody(c) {
  if (!c) return 0
  const { op, elapsed, wind, active, total } = c
  const t = elapsed - wind
  if (op === 'ultimate') {
    // Constant angular speed through the three contacts. The pre-spin and
    // coast integrate to half a revolution each, leaving no snap on return.
    if (t < 0) return rotary(3 * clamp((t + 6) / 6) ** 2)
    if (t > active) {
      const u = clamp((t - active) / 6)
      return rotary(3 + active + 3 * (2 * u - u * u))
    }
    return rotary(3 + t)
  }
  if (op !== 'primary') return 0
  return (
    (travel(t) * 0.563 - 0.632) *
    smooth(0, wind - 1, elapsed) *
    (1 - smooth(wind + active + 1, total, elapsed))
  )
}

export function stroke(arm, blade, s, c, time, speed) {
  const up = s > 0
  const fly = sin(time * 2.01) * 0.061 * (1 - speed)
  let bank = s * ((up ? 0.69 : 0.124) + fly * 0.42 - 0.076 * speed)
  let elevation = (up ? 0.14 : 0.78) + 0.16 * speed + fly
  let yaw = -0.16
  let twist = up ? -0.506 : -0.138
  let pitch = (up ? 0.097 : -0.048) + fly
  let roll = s * (up ? -0.019 : -0.49)
  let slide = 0
  if (c) {
    const { op, elapsed, wind, active, total } = c
    const t = elapsed - wind
    const load = smooth(0, wind, elapsed)
    const opening = smooth(0, Math.max(wind - 2, 1), elapsed)
    const close = 1 - smooth(wind + active, total - 0.4, elapsed)
    const armed = opening * close
    const cut = smooth(-2.8, 0.51, t) * close
    if (op === 'primary') {
      // Leading cutter traverses the yoke while the second folds under it.
      const phase = clamp((1.61 - travel(t)) / 3.22)
      yaw = mix(yaw, up ? -0.02 - 2.09 * phase : 0.97 - 1.65 * phase, armed)
      bank = mix(bank, up ? 0.57 - 0.32 * phase : -0.132, armed)
      elevation = mix(elevation, up ? 0.41 : 0.77, armed)
      pitch = mix(pitch, up ? 0.94 : 1.05, armed)
      roll = mix(roll, up ? -0.83 : -0.46, armed)
      twist = mix(twist, up ? -0.36 : 0.51, armed)
      slide = armed * (up ? 0.439 : 0.05)
    } else if (op === 'secondary') {
      // The two spines close at different heights like a pair of shears.
      const crossing = smooth(-3, 2, t) * close
      yaw += s * (armed * 0.35 - 2.16 * crossing)
      bank = mix(bank, s * (up ? 0.591 : 0.091), armed)
      elevation = mix(elevation, up ? 0.39 : 0.77, armed)
      pitch = mix(pitch, up ? 0.94 : 1, armed)
      roll = mix(roll, s * (-0.41 - 0.36 * crossing), armed)
      twist = mix(twist, s * 0.41, armed)
      slide = armed * 0.184 + crossing * 0.437
    } else if (op === 'skill') {
      yaw = mix(yaw, -s * (0.41 + 1.16 * cut), armed)
      bank = mix(bank, s * 0.287, armed)
      elevation = mix(elevation, 0.45, armed)
      pitch = mix(pitch, 0.92, armed)
      roll = mix(roll, -s * 0.39, armed)
      twist = mix(twist, s * 0.26, armed)
      slide = armed * 0.354
    } else {
      // Move both edges out to clear the central race before accelerating.
      yaw = mix(yaw, -s * 0.16, armed)
      bank = mix(bank, s * (0.32 + 0.14 * sin((t * PI) / 3)), armed)
      elevation = mix(elevation, 0.59, armed)
      pitch = mix(pitch, 0.89, armed)
      roll = mix(roll, s * 0.96, armed)
      twist = mix(twist, s * 0.69, armed)
      slide = armed * 0.185
    }
    elevation += 0.086 * load * (1 - cut) * close
  }
  arm.rotation.set(elevation, yaw, bank, 'YXZ')
  blade.rotation.set(pitch, twist, roll, 'XYZ')
  blade.scale.setScalar(up ? 1.028 : 0.827)
  if (c?.op === 'ultimate')
    blade.scale.y *=
      1 - 0.308 * smooth(0, 5, c.elapsed) * (1 - smooth(c.wind + c.active, c.total, c.elapsed))
  arm.position.z = -0.185 + slide
}
