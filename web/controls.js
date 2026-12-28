import { Vector3 } from 'three'
import { ground, floorAt, lowerLevel } from './ground.js'
import { kitReason, transfer, matchTransfer } from './transfer.js'
import { energyCost } from './loadout.js'
import { buttons } from './ui/marks.js'
import { distance, edgeRange } from './camera.js'
const ops = {
  KeyE: 'secondary',
  KeyQ: 'skill',
  KeyR: 'ultimate',
  Space: 'dodge',
  KeyX: 'jump',
  KeyC: 'repair',
  KeyF: 'use',
  KeyJ: 'primary',
}
const pages = { KeyM: 'map', KeyI: 'pack', KeyH: 'guide', Slash: 'guide', KeyO: 'options' }
const signals = { KeyG: 'regroup', KeyB: 'burst', KeyT: 'danger', KeyZ: 'help', KeyY: 'supply' }

export function canSupply(p, q) {
  return !kitReason(p, q)
}

// Default to the lowest integrity fraction that is actually in range.
// Keep an explicit link pinned until the pilot releases it. Never spend
// the link on a different chassis when the intended receiver moves away.
export function repairLink(s, w, preferred) {
  const p = w.team[s.slot]
  if (p.class !== 5 || !p.hp) return null
  const reach = s.info.kits[s.slot][1].reach
  const cast = p.cast?.op === 'secondary' ? p.cast.ally : null
  const locked = cast ?? preferred
  let link = null
  for (let j = 0; j < w.team.length; j++) {
    if (locked != null && j !== locked) continue
    const q = w.team[j]
    const d = distance(q.pos, p.pos)
    const reason = !q.hp
      ? 'Disabled'
      : q.travel
        ? 'In transit'
        : d > reach
          ? 'Out of range'
          : Math.abs(p.height - q.height) > 3.98
            ? 'Different level'
            : null
    if (locked == null && (reason || (link && q.hp * link.p.max_hp >= link.p.hp * q.max_hp))) continue
    link = { seat: j, p: q, range: d, reach, reason, manual: locked != null, casting: cast != null }
  }
  return link
}
// Re-check both endpoints before the send. A buffered station action
// must never pick a different recipient or become an ordinary repair.
export function emergency(s) {
  const q = s.w?.team[s.slot]
  return (
    s.canPilot &&
    s.disabled &&
    (s.vantage ?? s.slot) === s.slot &&
    s.w.stage.startsWith('day') &&
    q?.down > 0 &&
    !q.travel
  )
}

export function stationRecall(s, w, j) {
  const p = w.team[s.slot],
    receiver = w.team[j]
  if (!p?.hp || p.travel || !receiver || receiver.hp || receiver.travel || !w.stage.startsWith('day'))
    return
  const near = s.info.sites.find(
    (a) =>
      a.kind === 'station' &&
      !w.cleared.includes(a.id) &&
      distance(p.pos, a.pos) <= 4.99 &&
      Math.abs((s.info.site_heights?.[a.id] ?? p.height) - p.height) <= 3.98
  )
  if (near) return { op: 'recall', ally: j, site: near }
}
export function usable(s, w) {
  const p = w.team[s.slot]
  if (p.travel || !p.hp) return
  const ally = w.team.findIndex(
    (a) =>
      !a.hp &&
      !a.travel &&
      (w.stage.startsWith('day') || a.revives < 2) &&
      Math.abs(a.height - p.height) <= 3.98 &&
      distance(p.pos, a.pos) <= 4.79
  )
  if (ally >= 0 && p.kits) return { op: 'revive', ally }
  if (!w.stage.startsWith('day')) return
  const site = s.info.sites.find(
    (a) =>
      ['station', 'cache', 'rail'].includes(a.kind) &&
      !w.cleared.includes(a.id) &&
      distance(p.pos, a.pos) <= 4.99 &&
      Math.abs((s.info.site_heights?.[a.id] ?? p.height) - p.height) <= 3.98
  )
  if (site) return { op: 'use', site }
}
export function fees(s, p, i) {
  return energyCost(s.info.kits[s.slot][i], p, i)
}
export function nearest(w, i) {
  const p = w.team[i]
  return [...w.enemies].sort((a, b) => edgeRange(p.pos, a, i) - edgeRange(p.pos, b, i))
}
export class Controls {
  constructor(canvas, rig, s, command) {
    this.rig = rig
    this.canvas = canvas
    this.pointer = [0, 0]
    this.ray = new Vector3()
    s.aimPoint = () => this.pointAtGround()
    const note = (e) => {
      if (e.pointerType === 'touch' || s.mouseLook) return
      const r = canvas.getBoundingClientRect()
      this.pointer = [((e.clientX - r.left) * 2) / r.width - 1, 1 - ((e.clientY - r.top) * 2) / r.height]
    }
    canvas.addEventListener('pointermove', note)
    canvas.addEventListener('pointerdown', note)
    this.s = s
    this.cmd = command
    this.keys = new Set()
    this.aim = undefined
    this.queue = null
    this.tap = null
    this.spring = [0, 0]
    this.primary = false
    this.extra = {}
    this.touch = [0, 0]
    this.ally = null
    s.commands = (w, ahead, busy) => this.command(w, ahead, busy)
    addEventListener('blur', () => this.clear())
    // Pointer lock is opt-in for players. Some embedded Coworld surfaces
    // disallow it, so all commands remain available with a normal pointer.
    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === canvas
      s.mouseLook = locked
      this.primary = false
      this.aim = undefined
      if (locked) {
        this.pointer = [0, 0]
        if (!s.canPilot || s.disabled || s.open) this.release()
        else s.notify?.('Mouse look · Right click for E · P to release')
      }
    })
    document.addEventListener('pointerlockerror', () => this.unsupported())
    canvas.addEventListener('mousemove', (e) => {
      if (s.mouseLook && s.canPilot && !s.open && s.lock == null) this.rotate(e.movementX, e.movementY)
    })
    canvas.addEventListener('mousedown', (e) => {
      if (!s.mouseLook || !s.canPilot || s.open || s.disabled) return
      if (e.button === 0) {
        this.primary = true
        this.press('primary')
      }
      if (e.button === 1) this.cycleTarget()
      if (e.button === 2) this.press('secondary')
    })
    canvas.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.primary = false
    })
    addEventListener('keydown', (e) => this.down(e))
    addEventListener('keyup', (e) => this.keys.delete(e.code))
    canvas.addEventListener('contextmenu', (e) => e.preventDefault())
    // Restore the controls without a keyboard, even in a touch iframe.
    let origin
    canvas.addEventListener('click', (e) => {
      if (
        s.watching &&
        s.uiHidden &&
        !s.open &&
        origin &&
        Math.hypot(e.clientX - origin[0], e.clientY - origin[1]) < 5
      )
        this.cmd('hud')
    })
    canvas.addEventListener('pointerdown', (e) => {
      if (s.open || s.mouseLook) return
      canvas.focus({ preventScroll: true })
      canvas.setPointerCapture(e.pointerId)
      if (e.button === 1 && s.canPilot && !s.disabled) {
        e.preventDefault()
        this.cycleTarget(e.shiftKey)
        return
      }
      origin = [e.clientX, e.clientY]
      this.aim = [e.clientX, e.clientY, e.pointerId]
      if (e.button === 0 && s.canPilot && !s.disabled && e.pointerType !== 'touch') {
        this.primary = true
        this.press('primary')
      }
    })
    canvas.addEventListener('pointermove', (e) => {
      if (!this.aim || e.pointerId !== this.aim[2] || s.open) return
      let dx = e.clientX - this.aim[0],
        dy = e.clientY - this.aim[1]
      if (s.selecting) {
        if (s.selectTab === 'boss') s.bossSpin += dx * 0.006
        else s.spin += dx * 0.01
      } else if (s.phase === 'active' && (e.buttons !== 1 || e.pointerType === 'touch' || s.watching)) {
        this.rotate(dx, dy)
        if (s.canPilot) s.lock = null
      }
      this.aim = [e.clientX, e.clientY, e.pointerId]
    })
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
      canvas.addEventListener(type, () => {
        this.aim = undefined
        this.primary = false
      })
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault()
        if (!s.selecting && !s.open) this.rig.adjust(e.deltaY)
      },
      { passive: false }
    )
  }
  rotate(dx, dy) {
    const k = this.s.settings.sensitivity
    this.rig.turn(dx * k, dy * k)
  }
  unsupported() {
    this.s.notify?.('Mouse look unavailable here · Drag with right click or use arrows')
  }
  release() {
    if (document.pointerLockElement === this.canvas) document.exitPointerLock()
  }
  async mouseLook() {
    if (this.s.mouseLook) {
      this.release()
      return
    }
    if (!this.canvas.requestPointerLock) {
      this.unsupported()
      return
    }
    this.canvas.focus({ preventScroll: true })
    try {
      await this.canvas.requestPointerLock()
    } catch {
      this.unsupported()
    }
  }
  update(dt) {
    const s = this.s
    if (!s.canPilot || (s.disabled && !emergency(s)) || s.open) {
      if (s.mouseLook) this.release()
      return
    }
    if (s.presentation) {
      // Load the suspension as soon as a movement is requested. The wheel
      // contact point, range, facing and all cast times stay authoritative.
      const p = s.w.team[s.slot]
      const intent =
        !p.busy && !p.stagger && !p.travel && this.tap?.expires > performance.now() ? this.tap.move : null
      const k = 1 - Math.exp(-dt * (intent ? 37 : 18))
      for (let i = 0; i < 2; i++) this.spring[i] += ((intent ? intent[i] : 0) - this.spring[i]) * k
      s.presentation.spring = this.spring
    }
    const pressed = (k) => Number(this.keys.has(k))
    const x = pressed('ArrowRight') - pressed('ArrowLeft'),
      y = pressed('ArrowDown') - pressed('ArrowUp')
    if (x || y) {
      this.rig.turn(x * dt * 421, y * dt * 319)
      s.lock = null
    }
  }
  resetDrive() {
    this.keys.clear()
    this.primary = false
    this.touch = [0, 0]
    this.fast = false
    this.queue = this.tap = this.declined = null
    this.spring?.fill(0)
    this.resetStick?.()
  }
  clear() {
    this.release()
    this.aim = undefined
    this.resetDrive()
  }
  down(e) {
    const s = this.s,
      k = e.code
    if (e.metaKey || e.ctrlKey || e.altKey) return
    // A drawer can open and release the pointer before the browser
    // posts pointerlockchange. The visible drawer takes Escape first.
    if (k === 'Escape' && !s.open && s.mouseLook) {
      this.release()
      return
    }
    if (k === 'Escape') {
      this.cmd(s.open ? 'close' : s.inspecting ? 'analysis' : s.watching && s.uiHidden ? 'hud' : 'options')
      return
    }
    if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName) && k !== 'Space') return
    if (k === 'Space' && e.target.tagName === 'BUTTON' && !s.canPilot && s.kind !== 'replay') return
    if (k in pages) {
      if (!e.repeat) this.cmd(pages[k])
      e.preventDefault()
      return
    }
    if (s.open === 'pack' && s.canPilot && !s.disabled) {
      if (k === 'BracketLeft' || k === 'BracketRight') {
        e.preventDefault()
        if (!e.repeat) this.cmd('socket', k === 'BracketLeft' ? -1 : 1)
      }
      const choice = k.match(/^Digit([123])$/)
      if (choice && !e.repeat) this.cmd('choose', Number(choice[1]) - 1)
    }
    if (s.open) return
    if (s.selecting) {
      if (k === 'ArrowRight' || k === 'ArrowLeft') {
        this.cmd('tab')
        e.preventDefault()
      }
      if (k === 'ArrowDown' || k === 'ArrowUp') {
        this.cmd('browse', k === 'ArrowDown' ? 1 : -1)
        e.preventDefault()
      }
      if (k === 'Enter' && e.target.tagName !== 'BUTTON' && !e.repeat) this.cmd('deploy')
      return
    }
    if (!s.w) return
    if (k === 'Space' || k === 'Tab' || k.startsWith('Arrow')) e.preventDefault()
    if (k === 'KeyU' && !e.repeat) this.cmd('hud')
    if (e.repeat) return
    const digit = k.match(/^Digit([123])$/)
    if (s.disabled && digit) {
      this.cmd('view', Number(digit[1]) - 1)
      return
    }
    if (s.watching) {
      if (digit) this.cmd('view', Number(digit[1]) - 1)
      if (k === 'KeyV' || k === 'Tab') this.cmd('camera')
      if (s.kind === 'replay') {
        if (k === 'KeyN') this.cmd('analysis')
        if (k === 'Space' || k === 'KeyK') this.cmd('pause')
        if (k === 'ArrowLeft' || k === 'ArrowRight')
          this.cmd('seek', (k === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? 900 : 150))
        if (k === 'Period' || k === 'Comma') this.cmd('seek', (k === 'Period' ? 1 : -1) * 3, true)
        if (k === 'BracketLeft' || k === 'BracketRight') this.cmd('rate', k === 'BracketLeft' ? -1 : 1)
      }
      return
    }
    if (!s.canPilot) return
    if (s.disabled) {
      if (signals[k]) this.ping(signals[k])
      if (
        emergency(s) &&
        ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(k)
      ) {
        this.keys.add(k)
        if (k.startsWith('Key')) this.steer()
      }
      return
    }
    const recall = k.match(/^Digit([456])$/)
    if (recall) {
      this.recall(Number(recall[1]) - 4)
      return
    }
    this.keys.add(k)
    if (digit) {
      if (e.shiftKey) this.cmd('ally', Number(digit[1]) - 1)
      else this.cmd('choose', Number(digit[1]) - 1)
    }
    if (k === 'BracketLeft' || k === 'BracketRight') this.cmd('socket', k === 'BracketLeft' ? -1 : 1)
    if (['KeyW', 'KeyS', 'KeyA', 'KeyD'].includes(k)) this.steer()
    if (k === 'KeyP') this.mouseLook()
    if (k === 'KeyK') this.cmd('bearing')
    if (k === 'KeyN') this.cmd('track')
    if (k === 'Tab') this.cycleTarget(e.shiftKey)
    if (k === 'KeyV') {
      s.lock = null
      this.rig.bearing = null
      this.rig.manual = 0.5
    }
    if (k === 'KeyL') this.unlock()
    if (signals[k]) this.ping(signals[k])
    if (ops[k]) this.press(ops[k])
  }
  unlock() {
    this.s.lock = null
    this.rig.manual = 0
  }
  cycleTarget(clear = false) {
    const s = this.s
    if (clear || !s.w) {
      this.unlock()
      return
    }
    const enemies = nearest(s.w, s.slot).filter((e) => edgeRange(s.w.team[s.slot].pos, e, s.slot) < 66)
    const index = enemies.findIndex((e) => e.id === s.lock) + 1
    s.lock = enemies[index]?.id ?? null
    this.rig.manual = 0
    if (!enemies.length) s.notify?.('No machine in sight')
  }
  pointAtGround() {
    const s = this.s,
      w = s.w
    if (!s.canPilot || !this.keys.has('KeyV') || s.open || !w?.team[s.slot].hp) return null
    this.rig.manual = 0.38
    const p = w.team[s.slot],
      camera = this.rig.camera,
      eye = camera.position
    const ray = this.ray
      .set(...this.pointer, 0.5)
      .unproject(camera)
      .sub(eye)
      .normalize()
    const surface = w.stage === 'final' ? () => 0 : lowerLevel(p) ? ground : floorAt
    const above = (t) => eye.y + t * ray.y > surface(eye.x + t * ray.x, eye.z + t * ray.z) + 0.17
    // Refine the first intersection. Skyward shots continue on the same bearing.
    let end = 82
    for (let t = 0.75; t < end; t += 0.75)
      if (!above(t)) {
        let lo = t - 0.75,
          hi = t
        for (let i = 0; i < 6; i++) {
          const mid = (lo + hi) * 0.5
          if (above(mid)) lo = mid
          else hi = mid
        }
        end = hi
        break
      }
    let x = eye.x + end * ray.x - p.pos[0],
      z = eye.z + end * ray.z - p.pos[1]
    const d = Math.hypot(x, z)
    const scale = Math.min(1, 48 / (d || 1))
    return [p.pos[0] + x * scale, p.pos[1] + z * scale].map((v) => Math.round(v * 100) / 100)
  }
  movement() {
    const held = (k) => +this.keys.has(k)
    const x = held('KeyD') - held('KeyA') + this.touch[0]
    const v = held('KeyW') - held('KeyS') - this.touch[1]
    if (!x && !v) return null
    const u = Math.sin(this.rig.yaw),
      z = Math.cos(this.rig.yaw),
      d = Math.max(1, Math.hypot(x, v))
    return [(x * z - v * u) / d, (-v * z - x * u) / d].map((n) => Math.round(n * 1000) / 1000)
  }
  sprint() {
    return !!(this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.fast)
  }
  steer() {
    const move = this.movement()
    this.tap = move ? { move, sprint: this.sprint(), expires: performance.now() + 154 } : null
  }
  recall(ally) {
    const result = stationRecall(this.s, this.s.w, ally)
    if (result) this.queue = { ...result, expires: performance.now() + 310 }
    else this.cmd?.('locate-recall', ally)
  }
  press(op) {
    if (this.s.disabled) return
    this.declined = null
    const directed = op === 'dodge' || op === 'jump'
    const direction = directed ? this.movement() : null
    this.queue = {
      op,
      direction,
      point: this.pointAtGround(),
      stage: this.s.w.stage,
      // Heal presses often follow release of a held attack. Allow up to
      // six decision intervals to clear recovery without cancelling it.
      expires: performance.now() + (op === 'dodge' ? 290 : op === 'repair' ? 650 : 350),
    }
  }
  decline(op, reason) {
    // Held primary fire has its own live energy and recovery indicators.
    // Limit a refusal to the discrete press that triggered it.
    if (op && op !== 'primary' && op !== 'supply' && op !== 'recall')
      this.declined = { op, reason, until: performance.now() + 1150 }
  }
  ping(kind, pos) {
    const s = this.s
    if (s.canPilot) this.extra.ping = { kind, pos: pos || s.w.team[s.slot].pos }
  }
  give(index, to) {
    const s = this.s
    const action = transfer(s.w, s.slot, to, index)
    if (action.blocked) return false
    this.take = null
    this.gift = action
    return true
  }
  command(w, ahead = 0, pending = false) {
    const s = this.s,
      p = w.team[s.slot]
    if (s.lock != null && !w.enemies.some((e) => e.id === s.lock)) this.unlock()
    if (this.phase !== w.stage) {
      this.phase = w.stage
      // Preserve an intentional manual view or aim. A free camera otherwise
      // faces a newly deployed major threat on the first active frame.
      if (
        !s.lock &&
        this.rig.manual <= 0 &&
        !this.aim &&
        !this.keys.has('KeyV') &&
        p.hp &&
        w.tick - w.since < 9
      ) {
        const boss = w.enemies.find((e) => e.kind >= 20 && e.kind < 38)
        if (boss && distance(p.pos, boss.pos) < 64) s.lock = boss.id
      }
    }
    const a = this.extra
    this.extra = {}
    if (this.gift) {
      const gift = matchTransfer(w, this.gift)
      this.gift = null
      if (gift) Object.assign(a, gift)
      else s.notify?.('Transfer changed · Module retained')
    }
    if (this.take) {
      const { choice, socket, rack, offer } = this.take
      this.take = null
      if (p.offer && offer === String(p.offer) && rack === String(p.gear) && a.give == null) {
        a.choose = choice
        if (choice !== 2 && socket != null) a.socket = socket
      } else s.notify?.('Equipment changed. Review the current offer.')
    }
    if (!p.hp) {
      if (!this.offline) this.resetDrive()
      this.offline = true
      if (emergency(s) && !s.open) {
        const dx = this.movement() || (this.tap?.expires >= performance.now() ? this.tap.move : null)
        if (dx) a.move = dx
        this.tap = null
      } else this.resetDrive()
      delete a.give
      delete a.ally
      return a
    }
    if (this.offline) this.resetDrive()
    this.offline = false
    const now = performance.now()
    const tap = this.tap?.expires >= now ? this.tap : null
    this.tap = null
    if (!s.open) {
      // A press and release may both land in the same 100 ms window.
      // Deliver at most one tap and prefer a direction still held.
      const held = this.movement()
      if (held || tap) {
        a.move = held || tap.move
        a.sprint = held ? this.sprint() : tap.sprint
      }
    }
    if (this.queue?.stage && this.queue.stage !== w.stage) this.queue = null
    if (this.queue && this.queue.expires < now) {
      this.decline(
        this.queue.op,
        p.travel ? 'In transit' : p.stagger ? 'Staggered' : p.busy ? 'Still recovering' : 'Try again'
      )
      this.queue = null
    }
    if (p.busy > ahead || p.stagger > ahead || p.travel || a.give != null || pending) return a
    const buffered = this.queue
    const op = buffered ? buffered.op : this.primary || this.keys.has('KeyJ') ? 'primary' : null
    this.queue = null
    if (!op) return a
    const i = buttons.indexOf(op)
    if (op === 'recall') {
      const act = stationRecall(s, w, buffered.ally)
      if (act && act.site.id === buffered.site.id) Object.assign(a, { op, ally: act.ally })
      else s.notify?.('Recall unavailable')
      return a
    }
    if (op === 'supply') {
      const ally = buffered.ally
      if (canSupply(p, w.team[ally])) Object.assign(a, { op, ally })
      else s.notify?.('Kit retained. Stay within nine metres of a pilot with space.')
      return a
    }
    if (op === 'use') {
      const act = usable(s, w)
      if (act) {
        a.op = act.op
        if (act.ally != null) a.ally = act.ally
      } else s.notify?.('Approach a station, cache, launch rail or disabled teammate')
      return a
    }
    if (i < 0) return a
    if (p.cd[i] > ahead || p.energy < fees(s, p, i)) {
      // Buffer a press across a short recovery only. A held primary must
      // never consume the remaining energy before an already queued dodge.
      if (
        buffered &&
        p.cd[i] <= 6 + ahead &&
        now + Math.ceil(Math.max(1, p.cd[i] - ahead) / 3) * 100 <= buffered.expires
      )
        this.queue = buffered
      else this.decline(buffered?.op, p.cd[i] > ahead ? 'Cooling down' : 'Low energy')
      return a
    }
    if (buffered?.direction) a.move = buffered.direction
    if (op === 'repair') {
      const share =
        p.gear.includes(13) &&
        w.team.some(
          (q) =>
            q.hp &&
            q.hp < q.max_hp &&
            !q.travel &&
            distance(p.pos, q.pos) < 12.96 &&
            Math.abs(p.height - q.height) < 3.98
        )
      if (!p.kits || (p.hp === p.max_hp && !share)) {
        this.decline(op, !p.kits ? 'No repair kits' : 'Full integrity')
        return a
      }
    }
    if (p.class === 5 && i === 1) {
      const link = repairLink(s, w, this.ally)
      if (!link || link.reason) {
        if (link) {
          const reason = !link.p.hp
            ? 'Restart with F'
            : link.p.travel
              ? 'Wait for landing'
              : link.reason === 'Different level'
                ? 'Move to the same level'
                : 'Move within ' + link.reach + ' m'
          s.notify?.(reason + ' · Shift ' + (link.seat + 1) + ' for auto')
        }
        return a
      }
      a.ally = link.seat
    } else if (i < 4) {
      const point = buffered?.point || this.pointAtGround()
      if (point) a.aim = point
      else if (s.lock != null) a.target = s.lock
    }
    a.op = op
    return a
  }
}
