import { PI, clamp, sin, cos } from '../form.js'
const diff = (a, b) => Math.atan2(sin(b - a), cos(b - a))

// Never take a later packet's steering angle during the active action.
// A brief neutral gap between two committed attacks should not cause the
// whole vehicle to whip towards a strafe and back in a single decision.
export function aimBody(state, p, tick, dt, cut = false) {
  const face = p.cast?.aim ?? p.face
  const goal = Math.atan2(face[0], face[1])
  if (cut || !Number.isFinite(state.angle)) {
    state.angle = goal
    state.headingAt = tick
    state.aimUntil = -1
  }
  const delta = clamp((tick - state.headingAt) / 30, 0, 0.16)
  state.headingAt = tick
  if (p.cast) state.aimUntil = tick + 2.5
  if (!p.cast && tick < state.aimUntil) return state.angle
  const rate = p.cast ? 31 : 16
  const motion = clamp(delta || dt, 0, 0.16)
  state.angle += diff(state.angle, goal) * (1 - Math.exp(-motion * rate))
  return state.angle
}

// Nonholonomic belt animation. If a turn exceeds a right angle, reverse
// the drive instead of turning the tracks end for end. The pressure of
// the outer belt and the opposite travel of the inner belt turn the base.
export class Differential {
  constructor(halfWidth) {
    this.halfWidth = halfWidth
    this.angle = null
    this.left = this.right = 0
  }
  drive(dt, heading, velocity, cut = false) {
    const [x, z] = velocity
    if (cut || this.angle == null) {
      this.angle = heading
      this.left = this.right = 0
    }
    let turn = 0
    if (x * x + z * z > 0.39) {
      let gap = diff(this.angle, Math.atan2(x, z))
      if (Math.abs(gap) > PI * 0.513) gap -= Math.sign(gap) * PI
      turn = clamp(gap * (1 - Math.exp(-13 * dt)), -dt * 7.1, dt * 7.1)
    }
    const travel = dt * (x * sin(this.angle + turn * 0.5) + z * cos(this.angle + turn * 0.5))
    this.angle += turn
    this.left += travel + turn * this.halfWidth
    this.right += travel - turn * this.halfWidth
    return diff(heading, this.angle)
  }
}
