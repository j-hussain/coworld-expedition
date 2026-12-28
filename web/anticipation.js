// Display the local chassis moving during the decision just submitted.
// The server observation stays intact. No hits, damage, purchases or NPC
// decisions are predicted. Other bodies interpolate between public packets.
import { usable } from './controls.js'
import { clamp, mix } from './form.js'

export async function loadAnticipation() {
  const file = await fetch('./rules.wasm')
  if (!file.ok) throw Error('Motion preview unavailable')
  const { instance } = await WebAssembly.instantiate(await file.arrayBuffer(), {})
  const api = instance.exports,
    encoder = new TextEncoder(),
    decoder = new TextDecoder()
  return function project(session, w, action) {
    const actor = w.team[session.slot]
    if (!actor.hp) return null
    const site = action.op === 'use' ? usable(session, w)?.site : undefined
    const rail = site?.to
    const ally = action.ally != null ? w.team[action.ally]?.pos : undefined
    const input = {
      actor,
      tick: w.tick,
      arena: w.stage === 'final',
      action,
      rail,
      ally,
      enemies: w.enemies,
    }
    const bytes = encoder.encode(JSON.stringify(input))
    const address = api.input(bytes.length)
    if (!address) return null
    new Uint8Array(api.memory.buffer, address, bytes.length).set(bytes)
    const len = api.preview()
    const path = JSON.parse(decoder.decode(new Uint8Array(api.memory.buffer, api.output(), len)))
    if (path?.[0].rail && rail && !actor.travel) path.launch = [actor.pos, rail, 0, site.launch_ticks]
    return path
  }
}

export class Presentation {
  constructor(last, slot, path, prior) {
    this.last = last
    this.slot = slot
    this.path = path
    this.dx = this.dz = this.dh = 0
    // Fold small errors (e.g. another pilot pushed our chassis) into one
    // correction. Never integrate predicted positions into a later command.
    const goal = prior?.path?.at(-1)
    if (path && goal) {
      const p = path[0]
      const dx = goal.pos[0] - p.pos[0],
        dz = goal.pos[1] - p.pos[1],
        dh = goal.height - p.height
      if (dx * dx + dz * dz + dh * dh < 6.25) {
        this.dx = dx
        this.dz = dz
        this.dh = dh
      }
    }
  }
  sample(elapsed) {
    if (!this.path) return
    const end = this.path.length - 1
    const i = Math.max(0, Math.min(end - 1, Math.floor(elapsed)))
    const a = this.path[i],
      b = this.path[i + 1],
      f = clamp(elapsed - i)
    const correction = (1 - clamp(elapsed / end)) ** 2
    return {
      x: mix(a.pos[0], b.pos[0], f) + this.dx * correction,
      z: mix(a.pos[1], b.pos[1], f) + this.dz * correction,
      h: mix(a.lift, b.lift, f),
      height: mix(a.height, b.height, f) + this.dh * correction,
      rail: a.rail || b.rail,
      launch: this.path.launch,
      face: a.cast?.aim ?? b.face,
      cast: this.path[0].cast,
      guard: a.guard,
      velocity: [(b.pos[0] - a.pos[0]) * 30, (b.pos[1] - a.pos[1]) * 30],
    }
  }
}
