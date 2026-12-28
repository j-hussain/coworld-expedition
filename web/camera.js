import * as T from 'three'
import { mix, clamp, smooth, sin, cos, PI } from './form.js'
import { floorAt, ground, flood } from './ground.js'

// Tick alignment can put a replay's first visible sample one or two
// ticks after arrival. Approach on the surveyed heading, then join
// that sample smoothly, including any initial turn toward a pilot.
export const entryFraction = (arrival) => smooth(0.666, 0.998, arrival)

export function angleDelta(a, b) {
  return Math.atan2(sin(b - a), cos(b - a))
}
export function tweenAngle(a, b, t) {
  return a + angleDelta(a, b) * t
}
export const distance = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1])
export const edgeRange = (p, e, seat) =>
  e.contact ? distance(p, e.contact[seat]) : distance(p, e.pos) - e.radius
export const damping = (rate, dt) => 1 - Math.exp(-rate * dt)
const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
// Keep the boom above solid ground, even on a convex slope. Viaducts
// above the followed construct are handled by the scenery material.
export function clearance(p, x, z, y, onDeck, rise = 1) {
  const dx = x - p.x,
    dz = z - p.z
  // Hold the eye above the upslope, and clear the width of the construct.
  // Testing only a line can keep the lens clear while hiding its subject.
  const length = Math.hypot(dx, dz)
  const height = 0.91 + rise * clamp(length * 0.21, 0, 3.48)
  const offset = (1.39 * rise) / Math.max(1, length)
  for (let i = 7; i >= 1; i--) {
    const f = i / 7,
      u = p.x + dx * f,
      v = p.z + dz * f
    let h = (onDeck ? floorAt : ground)(u, v)
    if (onDeck && h > p.y + 4 && h > ground(u, v) + 1) h = ground(u, v)
    if (offset > 0 && h + height + 2.1 > mix(p.y + 1.25, y, f)) {
      const w = offset * (0.78 + 0.22 * f)
      h = Math.max(h, ground(u - dz * w, v + dx * w) - 0.53, ground(u + dz * w, v - dx * w) - 0.53)
    }
    // Check the optical ray against the water as well as the road.
    // Includes the full wave crest and the lens near plane at minimum tilt.
    const floor = Math.max(flood(u, v) + 0.52, Math.max(-3.36, h) + mix(0.41, height, f))
    y = Math.max(y, p.y + 1.25 + (floor - p.y - 1.25) / f)
  }
  return y
}
export class CameraRig {
  constructor(camera) {
    this.camera = camera
    this.at = vec()
    this.eye = vec()
    this.look = vec()
    this.smoothTarget = vec()
    this.focus = vec()
    this.aim = vec()
    this.temp = vec()
    this.target = vec()
    this.yaw = -0.51
    this.pitch = 0.214
    this.zoom = 10.34
    this.altitude = 32
    this.mode = 'track'
    this.manual = 0
    this.stage = ''
    this.cut = true
    this.fov = 57
    this.lastActor = vec()
    this.inTransit = false
  }
  reset(mode = this.mode) {
    this.mode = mode
    this.cut = true
    this.manual = 0
    this.stage = ''
    this.bearing = null
  }
  // Local replay bookmarks preserve an intentional orbit. Restoring
  // direction and distance still runs the ordinary clearance solver.
  bookmark() {
    if (this.mode !== 'track' || this.manual <= 0 || this.bearing != null) return ''
    const yaw = Math.atan2(sin(this.yaw), cos(this.yaw))
    return '&pose=' + [yaw, this.pitch, this.zoom].map((v) => +v.toFixed(6)).join(',')
  }
  restore(pose, stage) {
    if (this.mode !== 'track' || !pose || pose.length > 60) return
    const parts = pose.split(',')
    if (parts.length !== 3 || !parts.every((q) => /^-?\d{1,2}(?:\.\d{1,8})?$/.test(q))) return
    const [yaw, pitch, zoom] = parts.map(Number)
    if (Math.abs(yaw) > 3.142 || pitch < -0.889 || pitch > 1.19 || zoom < 5.86 || zoom > 32) return
    Object.assign(this, { yaw, pitch, zoom, stage, manual: 4, cut: true, bearing: null })
  }
  face(pos, point) {
    if (point && distance(pos, point) > 0.4) {
      this.bearing = Math.atan2(pos[0] - point[0], pos[1] - point[1])
      this.manual = 0.64
    }
  }
  turn(dx, dy) {
    this.bearing = null
    this.yaw -= dx * 0.0057
    this.pitch = clamp(this.pitch + dy * 0.004, -0.889, 1.19)
    this.manual = 4
  }
  adjust(raw) {
    const scale = 1.0 + clamp(raw * 0.0011, -0.29, 0.27)
    if (this.mode === 'overview') this.altitude = clamp(this.altitude * scale, 14, 106)
    else this.zoom = clamp(this.zoom * scale, 5.86, 32)
    this.manual = 3.81
  }
  apply(fov, dt, hard = false) {
    const c = this.camera
    const a = hard || this.cut ? 1 : damping(15, dt)
    c.position.lerp(this.eye, a)
    this.smoothTarget.lerp(this.look, hard || this.cut ? 1 : damping(19, dt))
    c.lookAt(this.smoothTarget)
    c.fov = mix(c.fov, fov, hard || this.cut ? 1 : damping(5, dt))
    c.updateProjectionMatrix()
    c.updateMatrixWorld()
    this.cut = false
  }
  fitting() {
    return 1 + Math.max(0, 1.45 - this.camera.aspect) * 0.52
  }
  muster(t, id, boss, spin = 0, detail = false) {
    let ratio = this.camera.aspect
    const narrow = ratio < 1.035
    this.at.set(0, 0, 0)
    if (detail) {
      this.eye.set(0, 3.16 + sin(t * 0.22) * 0.43, 40.84 + cos(t * 0.27) * 2.49)
      this.look.set(
        0,
        [7.11, 11.32, 16.41, 11.91, 9.34, 10.61][boss] * Math.min(1, Math.max(0.51, ratio / 1.52)),
        0
      )
      this.camera.setViewOffset(1000, 1000, 0, narrow ? 85 : -8, 1000, 1000)
      this.camera.aspect = ratio
      this.apply(52 * this.fitting(), 0.016, true)
      return
    }
    this.camera.clearViewOffset()
    this.eye.set(sin(t * 0.16) * 0.17, 2.41 + 0.14 * sin(t * 0.39), 32.39)
    this.look.set(0.08, 3.26, 0)
    let fov = narrow ? 56 : 45.5
    this.apply(fov, 0.016, true)
    this.camera.setViewOffset(1000, 1000, narrow ? 0 : -34, narrow ? 104 : 18, 1000, 1000)
    this.camera.aspect = ratio
    this.camera.updateProjectionMatrix()
  }
  cinematic(id, v, act, dt) {
    this.camera.clearViewOffset()
    // Open on a detail, widen as the installation unfolds and land
    // gently on the original handover pose. Keep the reveal clock fixed.
    const t = smooth(0, 1, v + 0.052 * sin(2 * PI * v))
    const seen = act?.root.position || this.at.set(0, 0, 0)
    const shot = [
      [
        [-23, 1.42, 13],
        [1.81, 1.64, 39.91],
        [0, 5.69, 4],
        [0, 6.59, 0],
      ],
      [
        [19, 6.2, 20],
        [-1.6, 2.8, 46.3],
        [0, 18.3, 0],
        [0, 10.79, 0],
      ],
      [
        [14, 1.16, 17],
        [0.37, 1.11, 40.59],
        [0, 24.31, 0],
        [0, 9.34, 0],
      ],
      [
        [-19, 1.2, 18],
        [-2.93, 2.41, 49.1],
        [-72, 35, -34.8],
        [0, 14.37, 0],
      ],
      [
        [31.4, 1.66, -18.4],
        [-4.31, 2.41, 45.21],
        [11.31, 7.19, -34.91],
        [0.91, 8.01, 0],
      ],
      [
        [-21, 1.31, 18],
        [-0.24, 1.41, 40.49],
        [0, 6.39, 4.11],
        [0, 8.61, 0],
      ],
    ][id]
    this.eye.fromArray(shot[0]).lerp(this.temp.fromArray(shot[1]), t)
    // Arc around the three constructs at (-5,29), (0,29), (5,29).
    // Moving between the end marks on a straight line clips the crew.
    this.eye.x += [-4.31, 2.7, 3.67, 2.7, 9.86, -1.64][id] * sin(PI * t)
    this.look.fromArray(shot[2]).lerp(this.temp.fromArray(shot[3]), t)
    this.at.copy(seen)
    const lift = sin(t * PI)
    this.eye.y += [1.25, 3.1, 0.84, 1.3, 2.42, 1.6][id] * lift * lift
    const opening = [8, 6, 5, 7, 6, 8][id] * (1 - smooth(0, 0.53, v))
    this.apply((51 - opening + 6.4 * lift) * this.fitting(), dt, true)
    this.cut = true
  }
  // Observe the real plates and cylinders at the last tick. The boss may
  // fall against any edge of the court. Select a dolly track toward the
  // centre of the deck, inside its parapet, then follow the weight down.
  shutdown(unit) {
    const { q, age } = unit
    const c = this.camera
    c.clearViewOffset()
    if (!unit.frame) {
      const bounds = new T.Box3()
      unit.assembly.updateWorldMatrix(true, true)
      const samples = []
      for (const { shard } of unit.parts) {
        const attr = shard.geometry.attributes.position
        for (let i = 0; i < attr.count; i += 13) {
          const p = vec().fromBufferAttribute(attr, i).applyMatrix4(shard.matrixWorld)
          samples.push(p)
          bounds.expandByPoint(p)
        }
      }
      const origin = bounds.getCenter(vec())
      if (!samples.length) origin.copy(q.root.position)
      const pitch = [0.186, 0.131, 0.079, 0.33, 0.199, 0.116][q.id - 32]
      const bearing =
        Math.hypot(origin.x, origin.z) < 7 ? q.root.rotation.y : Math.atan2(-origin.x, -origin.z)
      const aspect = clamp(c.aspect, 0.68, 2.16),
        tan = Math.tan((25 * PI) / 180)
      const yaw = bearing + [0.36, -0.36, 0.291, -0.48, 0.27, -0.284][q.id - 32]
      let reach = 18
      for (const p of samples) {
        const dx = p.x - origin.x,
          dy = p.y - origin.y,
          dz = p.z - origin.z
        const side = dx * cos(yaw) - dz * sin(yaw)
        const front = dx * sin(yaw) + dz * cos(yaw)
        const up = dy * cos(pitch) - front * sin(pitch)
        const depth = dy * sin(pitch) + front * cos(pitch)
        const border = Math.max(Math.abs(side) / (0.884 * aspect), up / 0.79, -up / 0.77)
        reach = Math.max(reach, border / tan + depth)
      }
      unit.frame = { yaw, pitch, origin, reach: Math.min(66, reach) }
    }
    const { yaw, pitch, origin, reach } = unit.frame
    const t = smooth(-0.37, 3.78, age)
    const a = yaw + 0.36 * t,
      phi = pitch + 0.27 * t
    const R = (reach + 2.3) * (1 + 0.13 * t)
    this.at.copy(q.root.position)
    this.look.copy(origin)
    this.look.y *= 1 - 0.69 * smooth(0.15, 1.74, age)
    this.eye
      .set(sin(a) * cos(phi), sin(phi), cos(a))
      .multiplyScalar(R)
      .add(this.look)
    const distance = Math.hypot(this.eye.x, this.eye.z)
    if (distance > 49) {
      this.eye.x *= 49 / distance
      this.eye.z *= 49 / distance
      this.eye.y += (distance - 49) * 0.8
    }
    const fov =
      (2 * Math.atan(Math.tan((25 * PI) / 180) * Math.max(1, R / this.eye.distanceTo(this.look))) * 180) /
      PI
    this.apply(Math.min(83, fov), 0, true)
    this.cut = true
  }
  // Solve the left, right, upper and lower bounds in camera space.
  // At distance D a point (x,y,z) has visible half-width wx*(D-z).
  // Accumulate each plane's extremum, then solve for the nearest camera
  // that can satisfy every interval, including the replay control margin.
  overhead(s, w, players, boss, foes, dt, short) {
    const focus = players[s.vantage].root.position
    const sx = sin(this.yaw),
      cx = cos(this.yaw)
    const slope = 0.56,
      len = Math.hypot(1, slope)
    const fov = 62,
      tangent = Math.tan((fov * PI) / 360)
    const wx = tangent * this.camera.aspect * (s.uiHidden ? 0.91 : 0.8)
    const wt = tangent * (s.uiHidden ? 0.88 : boss ? 0.545 : 0.68)
    const wb = tangent * (s.uiHidden ? 0.88 : 0.534 - short * 0.117)
    let right = -Infinity,
      left = Infinity,
      top = -Infinity,
      bottom = Infinity
    let sumY = 0,
      n = 0,
      meanX = 0,
      meanY = 0
    const include = (position, lift, margin, weight) => {
      const dx = (position.x - focus.x) * weight
      const dz = (position.z - focus.z) * weight
      const dy = (position.y + lift - focus.y) * weight
      const r = margin * weight
      const run = sx * dx + cx * dz
      const x = cx * dx - sx * dz,
        y = (slope * dy - run) / len,
        z = (slope * run + dy) / len + r * 0.37
      right = Math.max(right, x + r + wx * z)
      left = Math.min(left, x - r - wx * z)
      top = Math.max(top, y + r + wt * z)
      bottom = Math.min(bottom, y - r - wb * z)
      meanX += x * weight
      meanY += y * weight
      sumY += dy * weight
      n += weight
    }
    // Taper remote travellers out of the field view. Keep the entire
    // squad in boss encounters even when a charge scatters the crew.
    const scale = Math.min(1, this.altitude / 32)
    for (const { root } of players) {
      const d = root.position.distanceTo(focus)
      const weight = boss ? 1 : 1 - smooth(62 * scale, 109 * scale, d)
      if (weight > 0) include(root.position, 1.17, 2.3, weight)
    }
    if (boss) {
      const source = foes.get(boss.id)
      if (source) {
        include(source.root.position, 3, boss.radius * 0.92, 1)
        const height = source.frameHeight ?? source.tall
        if (height > 6) include(source.root.position, Math.min(height * 0.71, 23), boss.radius * 0.61, 0.88)
      }
      for (const e of w.enemies) {
        if (e.kind < 38 || e.kind > 43) continue
        const q = foes.get(e.id)
        if (q) include(q.root.position, 2, e.radius + 0.9, 0.93)
      }
    }
    const midX = (left + right) * 0.5,
      midY = (top * wb + bottom * wt) / (wt + wb)
    const desiredX = mix(midX, meanX / n, 0.25),
      desiredY = mix(midY, meanY / n, 0.19)
    const depth = (len * sumY) / n - slope * desiredY
    const ideal = Math.max(
      (right - left) / (2 * wx),
      (top - bottom) / (wt + wb),
      depth + Math.max(this.altitude, boss ? 44 : 13) * len
    )
    // Retract rapidly for a rail or a rush and ease back between strikes.
    this.range =
      this.cut || !this.range ? ideal : mix(this.range, ideal, damping(ideal > this.range ? 28 : 3.4, dt))
    const range = Math.max(ideal, this.range)
    const x = clamp(desiredX, right - wx * range, left + wx * range)
    const y = clamp(desiredY, top - wt * range, bottom + wb * range)
    const along = (slope * depth - y) / len
    this.look.set(
      focus.x + cx * x + sx * along,
      focus.y + (slope * y + depth) / len,
      focus.z - sx * x + cx * along
    )
    const height = (range - depth) / len
    this.eye.copy(this.look)
    this.eye.y += height
    this.eye.z += cx * height * slope
    this.eye.x += sx * height * slope
    this.apply(fov, dt)
    // A launched pilot can rejoin the group too quickly for smoothing.
    // Recenter on the solved view only when a nearby subject would exit.
    for (const { root } of players) {
      const p = root.position
      if (p.distanceTo(focus) > 60 * scale) continue
      this.temp.copy(p)
      this.temp.y += 0.84
      const v = this.temp.project(this.camera)
      if (Math.abs(v.x) > 0.915 || Math.abs(v.y) > 0.915 || v.z > 1 || v.z < -1) {
        this.apply(fov, dt, true)
        break
      }
    }
  }
  play(s, w, players, foes, t, dt) {
    this.camera.clearViewOffset()
    // Ground and rail displacement follow simulation time. Dragging and
    // turning the camera still respond to real time while paused.
    const travelTime = Math.abs(t - (this.cameraTime ?? t))
    this.cameraTime = t
    const response = Math.max(dt, Math.min(0.42, travelTime * 0.6))
    const final = w.stage === 'final',
      seat = s.vantage
    if (w.stage !== this.stage) {
      this.cut = true
      if (final) {
        this.yaw = 0.08
        this.pitch = 0.25
      }
      this.stage = w.stage
    }
    // A paused replay should stay put for inspection, even after a drag.
    if (!(s.rec && s.paused) || this.bearing != null) this.manual -= dt
    if (this.bearing != null) {
      if (s.lock != null || s.disabled || !w.stage.startsWith('day')) {
        this.bearing = null
      } else {
        const eased = damping(11.4, dt)
        this.yaw = tweenAngle(this.yaw, this.bearing, eased)
        this.pitch = mix(this.pitch, 0.24, eased)
        if (this.manual <= 0 || Math.abs(angleDelta(this.yaw, this.bearing)) < 0.004) this.bearing = null
      }
    }
    const pos = players[seat].root.position
    const thisP = w.team[seat]
    const leg = players[seat].motion?.flight
    const transit = leg ? leg.land <= 0 : !!(thisP.travel || players[seat].motion?.rail)
    // Move the camera by exactly the displacement on fast launch rails.
    // Spring lag applies only to view changes within this moving frame.
    if ((transit || this.inTransit) && !this.cut && this.mode !== 'overview') {
      this.temp.subVectors(pos, this.lastActor)
      this.at.add(this.temp)
      this.camera.position.add(this.temp)
      this.smoothTarget.add(this.temp)
    }
    this.lastActor.copy(pos)
    this.inTransit = transit
    if (this.at.distanceTo(pos) > 38) this.cut = true
    const instant = this.cut
    this.at.lerp(pos, this.cut ? 1 : damping(23, response))
    const p = this.at
    const boss = w.enemies.find((e) => e.kind >= 20 && e.kind < 38)
    const tracking = s.kind === 'player' && !s.disabled
    let target = tracking ? w.enemies.find((e) => e.id === s.lock) : undefined
    if (!tracking && !target && this.manual <= 0) {
      let near = 55
      const chosen = thisP.cast?.target
      for (let e of w.enemies) {
        let d = edgeRange([p.x, p.z], e, seat)
        if (d > 55) continue
        // Follow the observed pilot's commitment through its recovery.
        // A small amount of hysteresis avoids spinning between two sentries.
        if (e.id === chosen) d -= 19
        if (!instant && e.id === this.preferred) d -= 4.8
        if ((e.kind >= 12 && e.kind < 38) || (e.kind >= 47 && e.kind < 51))
          d -= e.kind >= 20 && e.kind < 38 ? 9.3 : 4.9
        if (d < near) {
          target = e
          near = d
        }
      }
      if (boss && this.mode === 'director') target = boss
      this.preferred = target?.id
    }
    if (transit) target = null
    // A spectator can follow the visible collapse briefly. Never acquire
    // a destroyed target for the player's lock or for any input command.
    const last = this.remnant
    const follow =
      last &&
      (last.final || (!tracking && last.age < 1.42 && !target)) &&
      this.manual <= 0 &&
      Math.hypot(last.e.pos[0] - p.x, last.e.pos[1] - p.z) < 68
    if (follow) target = last.e
    const rig = follow ? last.q : target && foes.get(target.id)
    let distance = this.zoom
    // A deliberate upward drag can follow the height of a facade. Ease
    // out of this extreme view on release so a lock finds the ground again.
    if (this.pitch < -0.13 && this.manual < 0.69) {
      this.pitch = mix(this.pitch, 0.163, damping(5.1, dt))
    }
    let pitch = this.pitch
    let lift = 1.56
    let fov = 57 + clamp(Math.hypot(...thisP.velocity) - 9, 0, 19) * 0.36
    // Project the base above the control strip. The timeline occupies the
    // full width in replay, so the crew needs additional space below them.
    const maximum = s.watching ? (s.kind === 'replay' ? 0.362 : 0.396) : 0.453
    const short = 1 - smooth(425, 715, innerHeight)
    const limit = s.uiHidden ? 0.47 : Math.max(0.108, maximum - short * (s.watching ? 0.219 : 0.139))
    let foot = Math.min(tracking ? 0.463 : 0.416, limit)
    const onDeck = !final && floorAt(p.x, p.z) <= p.y + 1.1
    const bossNear = boss && Math.hypot(boss.pos[0] - p.x, boss.pos[1] - p.z) < 64
    if (this.mode === 'overview') {
      const rail = w.team.some((q) => q.travel)
      this.overhead(
        s,
        w,
        players,
        boss,
        foes,
        rail ? Math.max(response, 1.18 * travelTime) : response,
        short
      )
      return
    }
    if (rig && this.manual <= 0) {
      const goal = rig.root.position
      const d = Math.hypot(p.x - goal.x, p.z - goal.z)
      const hit = target.contact?.[seat]
      // Lead with the closest part of a grounded hull while retaining some
      // of the central superstructure for orientation on the long flanks.
      const weight = hit ? (tracking ? 0.68 : 0.36) : 0
      const yaw = Math.atan2(
        p.x - mix(goal.x, hit?.[0] ?? goal.x, weight),
        p.z - mix(goal.z, hit?.[1] ?? goal.z, weight)
      )
      let offset = tracking ? 0 : this.mode === 'director' ? sin(t * 0.14) * 0.54 : sin(t * 0.09) * 0.27
      this.yaw = tweenAngle(this.yaw, yaw + offset, this.cut ? 1 : damping(tracking ? 5.67 : 2.31, dt))
      const incline = target.kind < 12 && goal.y > p.y + 0.22
      if (
        incline ||
        (target.kind >= 12 && target.kind < 38) ||
        (target.kind >= 47 && target.kind < 51) ||
        target.tow
      ) {
        const day = target.kind < 20 || (target.kind >= 47 && target.kind < 51) || target.tow
        const wide = this.mode === 'director'
        // Frame the height of the active configuration. The angle between
        // the pilot's base and the top of the machine must fit above the HUD.
        const size = Math.min((rig.pivot ?? 2) + 1.69, (rig.tall ?? 4.8) * 0.57)
        const folded = target.phase > 1 ? { 35: 0.53, 37: 0.68, 33: 0.72 }[target.kind] || 1 : 1
        const lowering = target.kind === 27 || target.kind === 31 ? 1 - smooth(8, 62, s.tick - w.since) : 0
        const tall =
          (rig.frameHeight ?? rig.tall ?? 4.8) * folded +
          clamp(goal.y - p.y, day ? -8.5 : -1.92, incline ? 28 : day ? 16.94 : 5.31 + 5.64 * lowering)
        const bias = smooth(9, 23, tall) * smooth(59, 16, d)
        fov = (wide ? 61.4 : 58.6) + bias * (wide ? 3.1 : 6.7) + 7.31 * lowering
        foot = Math.min(wide ? 0.355 : 0.469, limit)
        pitch = wide ? 0.412 + 0.168 * sin(0.15 * t) : Math.max(0.125, pitch - 0.079 * bias)
        if (incline) {
          // A small sentry on the lip above the pilot may span a larger
          // vertical angle than a camp machine. Keep the sky visible over
          // the tool, leaving manual tilt and zoom under player control.
          const slope = smooth(0.22, 10, goal.y - p.y)
          pitch = mix(this.pitch, 0.07, slope)
          fov = mix(fov, 65, slope)
        }
        const wanted = incline
          ? tracking
            ? 0.568
            : 0.51
          : target.kind < 32 || day
            ? wide
              ? 0.507
              : tracking
                ? 0.625
                : 0.566
            : wide
              ? 0.557
              : tracking
                ? 0.724
                : 0.662
        const arc =
          Math.atan(foot * Math.tan((fov * PI) / 360)) +
          Math.atan((2 * wanted - foot) * Math.tan((fov * PI) / 360))
        let low = incline ? this.zoom : day ? (wide ? 15 : 10.34) : wide ? 21.67 : tracking ? 12.54 : 13.51
        let high = incline
          ? Math.max(30, this.zoom)
          : (wide ? 43 : tracking ? (day ? 24.71 : 21.69) : 29) + 20.71 * lowering
        // Keep deliberate close-up shots possible through manual control.
        for (let step = 0; step < 6; step++) {
          const trial = (low + high) * 0.5
          const run = trial * cos(pitch),
            rise = trial * sin(pitch) + 1.32
          // The effective pitch changes whenever the ground lifts the
          // boom. Measure that lift here as well as in the final placement.
          const height = day
            ? clearance(
                p,
                p.x + sin(this.yaw) * run,
                p.z + cos(this.yaw) * run,
                p.y + rise,
                onDeck,
                smooth(-0.073, 0.178, pitch)
              ) - p.y
            : rise
          const required =
            Math.atan2(tall - height, run + Math.max(0, d - (day ? 2.81 : 1.27))) + Math.atan2(height, run)
          if (required > arc) low = trial
          else high = trial
        }
        if (day) {
          // Dampen changes at convex crests. A camera looking back from
          // behind a hill would otherwise lurch every time a lip is crossed.
          this.terrainZoom =
            instant || !this.inHills
              ? low
              : mix(this.terrainZoom, low, damping(low > this.terrainZoom ? 7.4 : 3.1, dt))
          low = this.terrainZoom
        }
        this.inHills = day
        distance = Math.max(distance, low + 9.44 * lowering)
        lift = incline
          ? 1.57 + 0.17 * clamp(goal.y - p.y, 0, 18)
          : clamp(0.87 + (size * 0.94 * distance) / Math.max(d + distance, 1), 2.69, wide ? 6.79 : 5.59)
      } else {
        this.inHills = false
        if (target.kind >= 38) lift = 2.66
      }
    } else if (transit && leg && this.manual <= 0) {
      // Face the receiving cradle in time to steer. The director can
      // sweep alongside without steering the player's camera.
      const show = this.mode === 'director'
      const offset = (show ? 0.89 : 0.187) * leg.flight
      this.yaw = tweenAngle(
        this.yaw,
        leg.yaw + PI + offset,
        instant ? 1 : damping(show ? 2.89 : 3.58, response)
      )
      distance = show ? 13.51 : this.zoom
      pitch = show ? 0.218 : mix(this.pitch, 0.233, leg.flight * 0.68)
      lift = 1.57 + 0.34 * leg.flight
    } else if (!tracking && this.manual <= 0) {
      const v = thisP.velocity
      if (v && Math.hypot(...v) > 3) {
        this.yaw = tweenAngle(this.yaw, Math.atan2(-v[0], -v[1]), instant ? 1 : damping(1.63, dt))
      } else this.yaw += dt * 0.071
      if (this.mode === 'director') {
        distance = 11.67
        pitch = 0.227
        lift = 1.84
      }
    } else if (bossNear && this.manual <= 0) {
      distance = Math.max(11.61, distance)
      lift = 2.11
    }
    if (!rig || this.manual > 0) this.inHills = false
    // Let the landscape open above the travelling chassis. Return to
    // the wider tactical boom well before the next engagement.
    const free = w.stage.startsWith('day') && !transit && (!tracking || s.lock == null)
    let clear = free ? 1 : 0
    if (clear)
      for (const e of w.enemies) {
        const range = Math.hypot(e.pos[0] - p.x, e.pos[1] - p.z) - e.radius
        const need = e.aggro || e.charge || e.kind >= 12 ? 34 : 23
        clear = Math.min(clear, smooth(need, need + 15, range))
      }
    this.vista = instant ? clear : mix(this.vista ?? 0, clear, damping(clear ? 2.61 : 7.41, response))
    const wide = this.mode === 'director'
    const vista = this.vista * smooth(-0.138, 0.114, pitch) * (1 - smooth(0.29, 0.54, pitch))
    distance -= Math.min(Math.max(0, distance - 6.1), distance * (wide ? 0.108 : 0.148) * vista)
    pitch -= vista * (wide ? 0.099 : 0.128)
    fov += vista * (wide ? 4.39 : 3.14)
    const gaze = transit || this.manual <= 0 ? 0 : smooth(0.139, 0.876, -pitch)
    fov += gaze * 11
    foot += gaze * (s.uiHidden ? 0.379 : 0.251 - 0.062 * short)
    distance *= this.fitting()
    const u = sin(this.yaw),
      v = cos(this.yaw)
    let horizontal = distance * cos(pitch)
    const x = p.x + u * horizontal,
      z = p.z + v * horizontal
    const expected = p.y + 1.32 + distance * sin(pitch)
    const rise = smooth(-0.073, 0.178, pitch) * (1 - 0.31 * vista)
    const y = final ? Math.max(1.03, expected) : clearance(p, x, z, expected, onDeck, rise)
    this.eye.set(x, y, z)
    const lead = Math.min(5.41, horizontal * 0.63)
    this.look.set(
      p.x - u * lead,
      p.y + lift + (pitch - 0.28) * -2.24 + gaze * (horizontal + lead) * 0.332,
      p.z - v * lead
    )
    if (!final && thisP.lift < 1.2 && pitch < 0.52) {
      const ahead = (onDeck ? floorAt : ground)(this.look.x, this.look.z) - p.y
      this.look.y += clamp(ahead * 0.68, -1.56, 1.71)
    }
    if (leg && transit) {
      this.eye.y += leg.flight * (2.73 - 0.89 * leg.pitch)
      this.look.y -= leg.flight * (2.16 - 1.03 * leg.pitch)
    } else if (thisP.lift > 5) {
      this.eye.y += 3.91
      this.look.y -= 3.9
    }
    this.apply(fov, response)
    const c = this.camera
    if (!final) {
      // The interpolated position can intersect a wall for one or two
      // frames when changing direction around a tight corner.
      const y = clearance(pos, c.position.x, c.position.z, c.position.y, onDeck, rise)
      if (y > c.position.y + 0.04) {
        c.position.y = y
        c.lookAt(this.smoothTarget)
      }
    }
    if (s.shake && s.impact > 0.02) {
      c.position.x += cos(t * 76.13) * s.impact * 0.09
      c.position.y += sin(t * 64.54) * s.impact * 0.11
    }
    c.updateMatrixWorld()
    // Keep the lower third open for movement cues, without moving the camera
    // inside a model. Recompute the projection shift after terrain collision.
    let yNDC = this.temp.copy(pos).project(c).y
    let wanted = clamp((-yNDC - foot) * 0.5, -0.32, 0.319)
    this.shift = mix(this.shift || 0, wanted, damping(16, response))
    if (s.cut || Math.abs(this.shift - wanted) > 0.117) this.shift = wanted
    if (Math.abs(this.shift) > 0.001) {
      const aspect = c.aspect
      c.setViewOffset(aspect * 1000, 1000, 0, this.shift * 1000, aspect * 1000, 1000)
    }
  }
}
