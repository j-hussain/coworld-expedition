import { Vector3 } from 'three'
import { cutterBody, stroke } from './constructs/cutting.js'
import { launchTime, liftFactor } from './ballistics.js'
import { Differential } from './constructs/drive.js'
import { conduit } from './constructs/conduit.js'
import { vanguard } from './constructs/vanguard.js'
import { artillerist } from './constructs/artillerist.js'
import { ranger } from './constructs/ranger.js'
import { duelist } from './constructs/duelist.js'
import { restorer } from './constructs/restorer.js'
import { group, TAU, PI, sin, cos, clamp, smooth } from './form.js'
export const paints = [0xa03622, 0xc52d3b, 0x255744, 0xe18b26, 0x3c4ea0, 0x288878]
export const energy = [0xff9e41, 0xff7337, 0x42f2ff, 0xff792e, 0x60bfff, 0x84ffc9]
export function chassis(id, material) {
  const body = group(null)
  ;[vanguard, duelist, ranger, artillerist, conduit, restorer][id](body, material, paints[id], energy[id])
  const rig = Object.fromEntries(body.children.map((p) => [p.name, p]))
  const socket = rig.socket?.getObjectByName('barrel')
  const sights = [rig.socket?.getObjectByName('sight-1'), rig.socket?.getObjectByName('sight1')]
  const mortar = rig.mount?.getObjectByName('barrel')
  const arms = [rig['arm-1']?.getObjectByName('needle'), rig.arm1?.getObjectByName('needle')]
  const edges = [rig['blade-1']?.getObjectByName('edge'), rig.blade1?.getObjectByName('edge')]
  const ports = [
    [[rig.guard1, [0, 0, 0.31]]],
    edges.map((node, i) => [node, [(2 * i - 1) * 0.49, 0, 0]]),
    [[socket, [0, 0, 2.11]]],
    [[mortar, [0, 0, 1.873]]],
    (rig.satellites?.userData.nodes ?? []).map((p) => [rig.satellites, p]),
    arms.map((node) => [node, [0, -0.288, 0.769]]),
  ][id]
  const at = new Vector3()
  function muzzle(index = 0) {
    const [node, pos] = ports[index % ports.length]
    node.updateWorldMatrix(true, false)
    return at.fromArray(pos).applyMatrix4(node.matrixWorld).toArray()
  }
  function bore(depth = 0) {
    const node = ports[0][0]
    node.updateWorldMatrix(true, false)
    return at.set(0, 0, depth).applyMatrix4(node.matrixWorld).toArray()
  }
  const last = { speed: 0, time: 0, wheel: 0 }
  const gear = id === 3 ? new Differential(0.698) : null
  const pose = (time, p = {}, tick = 0, display = false, sight = 0, heading = 0, cut = false) => {
    const c = ['primary', 'secondary', 'skill', 'ultimate'].includes(p.cast?.op) ? p.cast : null
    const dt = cut ? 0 : clamp(time - last.time, 0, 0.139)
    last.time = time
    const leg = p.flight
    const airborne = leg ? leg.land < 0 : !!(p.travel || p.rail)
    const wheelVelocity = airborne || leg?.land === 0 ? [0, 0] : (p.velocity ?? [0, 0])
    let speed = display ? 0 : Math.min(1, Math.hypot(...wheelVelocity) * 0.1)
    if (cut) {
      last.speed = speed
      last.wheel = 0
    }
    last.speed += (speed - last.speed) * (1 - Math.exp(-dt * 19))
    const drive = p.face ? wheelVelocity[0] * p.face[0] + wheelVelocity[1] * p.face[1] : speed * 10
    last.wheel += dt * drive
    const wind = c ? smooth(0, Math.max(1, c.wind), c.elapsed) : 0
    const release = c ? c.wind * (id === 3 ? launchTime(c.op) : 1) : 0
    const fire = c ? Math.max(0, 1 - (c.elapsed - release) / 8) * Number(c.elapsed >= release) : 0
    const follow = c ? smooth(c.wind, c.total, c.elapsed) : 0
    const brace = c && c.op === 'secondary'
    const still = p.hp === 0
    body.position.y =
      (still
        ? -0.083
        : id === 4 || id === 2 || id === 5
          ? 0.093 + 0.057 * sin(time * 2.9)
          : 0.017 * sin(time * 5)) + 0.035
    const limp = still ? clamp(last.speed * 2.7) : 0
    body.position.y += limp * 0.026 * sin(time * 12)
    body.rotation.x = still ? 0.29 - limp * 0.09 : last.speed * 0.043
    body.rotation.z = still
      ? 0.26 + limp * (0.041 * sin(time * 8) - 0.11)
      : p.stagger
        ? sin(time * 37) * 0.12
        : 0
    // The couplers lag behind a horizontal impact. Transform the world
    // displacement into the current yaw frame, so a side load banks the hull.
    if (p.impulse && !still) {
      const [x, z] = p.impulse
      const amount = (id === 3 ? 0.14 : 0.248) / Math.max(3.18, Math.hypot(x, z))
      body.rotation.x -= (x * sin(heading) + z * cos(heading)) * amount
      body.rotation.z += (x * cos(heading) - z * sin(heading)) * amount
      body.position.y -= 0.058 * Math.min(1, Math.hypot(x, z) / 2.9)
    }
    if (leg && !still) {
      const pitch = leg.flight * leg.pitch
      body.rotation.x -= pitch * (id === 3 ? 0.48 : 0.66)
      body.rotation.z += leg.flight * 0.109 * sin(leg.elapsed * 0.079)
      // Suspension compresses on the brake plate, then settles once.
      if (leg.land >= 0) {
        const amount = Math.sin(leg.land * 0.611) * Math.exp(-leg.land * 0.29)
        body.position.y -= amount * 0.166
        body.rotation.x += amount * 0.183
      }
    }
    if (p.spring && !still && !p.stagger && !p.cast) {
      const [x, z] = p.spring
      body.rotation.x -= (x * sin(heading) + z * cos(heading)) * 0.068
      body.rotation.z += (x * cos(heading) - z * sin(heading)) * 0.072
      body.position.y -= Math.min(0.035, 0.035 * Math.hypot(x, z))
    }
    if (p.cast?.op === 'dodge') {
      const t = clamp(p.cast.elapsed / p.cast.total)
      body.rotation.z += sin(PI * t) * 0.38
      body.position.y += sin(PI * t) * (id === 1 ? 0.51 : 0.32)
    }
    if (id === 2) {
      const load = wind * (1 - follow)
      for (const s of [-1, 1]) {
        const range = sights[+(s > 0)]
        range.position.x = s * (0.349 + 0.187 * load)
        range.rotation.z = s * (-0.291 - 0.239 * load + 0.071 * fire)
        range.position.z = 0.048 - 0.234 * fire
      }
      rig.socket.rotation.x = -0.022 - sight * load - 0.056 * fire
      rig.socket.rotation.y = display ? sin(time * 0.74) * 0.083 : 0
      socket.position.z = -fire * (c?.op === 'ultimate' ? 0.51 : brace ? 0.384 : 0.24) + 0.063 * load
      for (const s of [-1, 1])
        for (const f of [-1, 1]) {
          const foot = rig['skid' + s + ':' + f]
          foot.rotation.x =
            -0.09 +
            0.052 * sin(time * 2 + s * 0.93 + f * 0.71) +
            0.143 * load -
            0.13 * fire -
            0.23 * last.speed -
            0.52 * (leg?.flight ?? 0)
          foot.rotation.y = Math.atan2(s, f * 0.71) + s * last.speed * (f > 0 ? 0.601 : 0.19)
        }
    }
    if (id === 3) {
      const load = c ? smooth(0, release, c.elapsed) * (1 - follow) : 0
      const pitch = c ? Math.atan(4 * liftFactor(c.op)) : 0.228
      mortar.position.z = -fire * (c?.op === 'ultimate' ? 0.472 : brace ? 0.399 : 0.29)
      rig.mount.rotation.x = -0.228 - (pitch - 0.228) * load - 0.084 * fire
      const steer = gear.drive(dt, heading, wheelVelocity, cut || display || (airborne && !leg?.flight))
      rig.armor.rotation.y = rig.treads.rotation.y = steer
      for (const s of [-1, 1]) {
        const anchor = rig['anchor' + s]
        // During travel fold the shoes up alongside the breech.
        const set = load * (1 - 0.56 * last.speed)
        anchor.rotation.order = 'YXZ'
        anchor.rotation.y = steer
        anchor.rotation.z = s * (0.982 - set * 1.813 + 0.088 * fire)
        anchor.position.x = s * 1.017 * cos(steer)
        anchor.position.z = -s * 1.017 * sin(steer)
        anchor.position.y = 0.679 - 0.119 * set
      }
      rig.treads.userData.roll(gear.left, gear.right)
    }
    for (let s of [-1, 1]) {
      if (id === 0) {
        const panel = rig['guard' + s]
        const slide = rig['slide' + s]
        const locked = brace ? 1 : wind * (1 - follow)
        const strike = brace
          ? p.counter
            ? smooth(c.wind + c.active - 2, c.wind + c.active, c.elapsed)
            : 0
          : fire
        const shroud = rig['mantle' + s]
        shroud.rotation.z = s * (-0.085 - 0.206 * locked + 0.059 * strike)
        shroud.position.x = s * (0.314 + 0.083 * locked)
        shroud.position.z = 0.157 * locked - 0.104 * strike
        const spread = display ? 0.009 : (1 - locked) * (0.034 + last.speed * 0.176)
        panel.rotation.y = s * ((display ? 0.036 : 0.145) + spread * 0.64) * (1 - locked)
        panel.position.x = s * spread
        panel.position.z = display ? 1.24 : 1.081 - (brace ? -0.13 : 0.069) * locked + strike * 0.519
        const dx = spread + 0.39 * cos(panel.rotation.y) - s * 0.129 * sin(panel.rotation.y) - 0.348
        const dz =
          panel.position.z - 0.39 * s * sin(panel.rotation.y) - 0.129 * cos(panel.rotation.y) - 0.592
        slide.scale.z = Math.hypot(dx, dz) / 0.298
        slide.rotation.y = s * Math.atan2(dx, dz)
        for (const f of [-1, 1]) rig['roller' + s + ':' + f].rotation.x = last.wheel / 0.214
      }
      if (id === 5) {
        const arm = rig['arm' + s]
        arm.rotation.z = s * (sin(time * 2) * 0.085 + 0.28 * fire)
        arm.rotation.x = -0.27 * wind * (1 - follow) + 0.45 * (leg?.flight ?? 0)
        const needle = arms[+(s > 0)]
        needle.rotation.x = 0.067 * sin(time * 2 + s) - (0.143 + sight) * wind * (1 - follow)
        needle.rotation.y = s * (0.381 + 0.096 * sin(time + s) - 0.613 * wind * (1 - follow))
      }
      if (id === 1) {
        const arm = rig['blade' + s]
        const wheel = rig['roller' + s]
        wheel.rotation.x = last.wheel / (s < 0 ? 0.276 : 0.231)
        const quill = rig['quill' + s]
        const flare = wind * (1 - follow)
        quill.rotation.x = 0.024 + 0.087 * sin(2 * time) - 0.406 * last.speed + 0.16 * flare
        quill.rotation.y = -s * (0.167 + 0.429 * flare)
        stroke(arm, edges[+(s > 0)], s, c, time, last.speed)
      }
    }
    if (id === 1) {
      rig.flag.rotation.y = (display ? 0.01 : 0.75) + 0.11 * sin(time * 2.72) - 0.49 * last.speed
      rig.flag.rotation.x = 0.055 + 0.083 * sin(time * 4.8) + 0.35 * (leg?.flight ?? 0)
      body.rotation.y = cutterBody(c)
    }
    if (id === 4) {
      const load = wind * (1 - follow)
      // All angles derive from viewer time and public windup. During
      // Combine and Overload the two races lock in one plane to fire.
      const converge = c && (c.op === 'skill' || c.op === 'ultimate') ? load : 0
      const drift = 1 - converge
      rig.gem.rotation.y = time * (display ? 0.37 : 0.87) + load * 2.42
      rig.orbit.rotation.y = (0.342 * sin(time * 0.71) + 0.23) * drift
      rig.orbit.rotation.z = 0.183 * sin(time * 0.78) + load * 0.49
      rig.equator.rotation.set(
        (1.28 + 0.129 * sin(time * 1.17)) * drift,
        0.39 * drift,
        0.77 * sin(time * 0.739) * drift + 0.153
      )
      rig.satellites.rotation.set(
        0.38 * sin(time * 1.241) * drift,
        0.823 * cos(time * 0.89) * drift,
        (display ? 0.09 : 0.311) * time - TAU * wind
      )
      rig.satellites.scale.setScalar(1 + fire * 0.039 - 0.174 * (leg?.flight ?? 0))
    }
    if (id === 5) {
      const repair = p.cast && ['repair', 'revive', 'recall'].includes(p.cast.op)
      for (let i = 0; i < 4; i++) rig['cell' + i].visible = i < (p.kits ?? 4)
      const open = still ? 0 : repair ? 1 : wind * (1 - follow)
      for (const s of [-1, 1]) {
        const hood = rig['cover' + s]
        hood.rotation.z = -s * (0.128 + 0.614 * open + 0.038 * sin(time * 1.43))
        hood.rotation.x = still ? -0.81 : -0.171 - 0.209 * last.speed - 0.11 * fire
        arms[+(s > 0)].scale.z = still ? 0.48 : 0.762 + 0.257 * open + 0.081 * fire
      }
    }
  }
  return { body, rig, pose, muzzle, bore }
}
