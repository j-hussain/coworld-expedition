// Deterministic checks at the decision boundary. Real short key events
// and the public WebSocket command path are covered in browser.mjs.
import assert from 'node:assert/strict'
import { Controls, canSupply, usable, repairLink } from '../web/controls.js'
import ref from '../data/reference.json' with { type: 'json' }
const actor = () => ({
  hp: 80,
  max_hp: 130,
  class: 2,
  energy: 100,
  busy: 0,
  stagger: 0,
  gear: [],
  kits: 2,
  revives: 0,
  height: 0,
  travel: null,
  pos: [2, 4],
  cd: Array(7).fill(0),
})
const p = actor(),
  q = actor()
const w = { team: [p, q, actor()], cleared: [], enemies: [], stage: 'day1', tick: 3, since: 0 }
const s = { w, info: { sites: [], kits: [ref.kits[2]] }, slot: 0, open: '', canPilot: true }
const t = Object.assign(Object.create(Controls.prototype), {
  s,
  rig: { yaw: 0 },
  keys: new Set(),
  queue: null,
  touch: [0, 0],
  extra: {},
  phase: 'day1',
})
const press = (code) => t.down({ code, target: { tagName: 'CANVAS' }, preventDefault() {} })
const lift = (code) => t.keys.delete(code)
const act = () => t.command(w)
press('KeyW')
lift('KeyW')
assert.equal(act().move[1], -1)
assert.deepEqual(act(), {})
press('KeyD')
press('Space')
lift('Space')
lift('KeyD')
assert.deepEqual(act(), { op: 'dodge', move: [1, -0], sprint: false })
assert.deepEqual(act(), {})
press('KeyS')
press('Space')
lift('Space')
lift('KeyS')
p.busy = 2
assert.equal(act().op, undefined)
p.busy = 0
p.cd[4] = 3
assert.equal(act().op, undefined)
t.rig.yaw = Math.PI
p.cd[4] = 0
const after = act()
assert.equal(after.move[1], 1)
assert.equal(after.op, 'dodge')
assert.deepEqual(act(), {})
t.rig.yaw = 0
press('KeyS')
lift('KeyS')
press('KeyD')
assert.deepEqual(act().move, [1, -0])
lift('KeyD')
assert.deepEqual(act(), {})
press('KeyA')
press('KeyD')
assert.deepEqual(act(), {})
lift('KeyA')
lift('KeyD')
press('KeyW')
lift('KeyW')
t.tap.expires = 0
assert.deepEqual(act(), {})
// Reproduce the screen-driven Ranger run. A C press arrived while 14
// ticks remained in a rail attack. Keep it for six decision windows,
// never spend early, never repeat, and recheck resources at dispatch.
const key = (code) => {
  press(code)
  lift(code)
}
key('KeyC')
assert(t.queue.expires - performance.now() > 605)
for (const ticks of [14, 11, 8, 5, 2]) {
  p.busy = ticks
  assert.deepEqual(act(), {})
}
p.busy = 0
assert.equal(act().op, 'repair')
assert.deepEqual(act(), {})
key('KeyC')
p.busy = 14
key('Space')
p.busy = 0
assert.equal(act().op, 'dodge')
assert.deepEqual(act(), {})
key('KeyC')
p.busy = 37
t.queue.expires = 0
assert.deepEqual(act(), {})
assert.match(t.declined.reason, /recovering/)
p.busy = 0
assert.deepEqual(act(), {})
p.kits = 0
key('KeyC')
assert.deepEqual(act(), {})
assert.match(t.declined.reason, /No repair kits/)
p.kits = 2
p.hp = p.max_hp
key('KeyC')
assert.deepEqual(act(), {})
assert.match(t.declined.reason, /Full integrity/)
p.hp = 95
key('KeyC')
assert.deepEqual(t.command(w, 0, true), {})
assert.equal(t.command(w, 0, false).op, 'repair')
assert.deepEqual(act(), {})
key('KeyC')
w.stage = 'night1'
assert.deepEqual(act(), {})
w.stage = 'day1'
assert.deepEqual(act(), {})
assert(!t.declined)
press('KeyQ')
lift('KeyQ')
t.queue.expires = 0
assert.deepEqual(act(), {})
press('KeyE')
lift('KeyE')
p.cd[1] = 50
assert.deepEqual(act(), {})
assert.match(t.declined.reason, /Cooling down/)
p.cd[1] = 0
assert.deepEqual(act(), {})
press('Space')
lift('Space')
p.hp = 0
assert.deepEqual(act(), {})
p.hp = 95
assert.deepEqual(act(), {})
q.hp = 0
assert.equal(usable(s, w).ally, 1)
q.revives = 2
q.reboots = 2
assert.equal(usable(s, w).ally, 1)
w.stage = 'night1'
assert.equal(usable(s, w), undefined)
w.stage = 'day1'
s.info.sites = [{ id: 0, pos: [4, 3], kind: 'station' }]
q.pos = [203, 207]
p.kits = 0
assert.equal(usable(s, w).op, 'use')
const recall = () => {
  press('Digit5')
  lift('Digit5')
}
recall()
assert.deepEqual(act(), { op: 'recall', ally: 1 })
p.busy = 2
recall()
assert.deepEqual(act(), {})
p.busy = 0
w.cleared = [0]
assert.deepEqual(act(), {})
w.cleared = []
recall()
q.hp = 68
assert.deepEqual(act(), {})
q.hp = 0
recall()
q.travel = [[203, 207], [220, 230], 0]
assert.deepEqual(act(), {})
q.travel = null
recall()
p.pos = [200, 207]
assert.deepEqual(act(), {})
p.kits = 2
p.pos = [2, 4]
q.pos = [2, 4]
s.info.sites = []
q.hp = 120
assert(canSupply(p, q))
q.height = 8
assert(!canSupply(p, q))
p.class = 5
s.info.kits[0] = ref.kits[5]
t.ally = 1
press('KeyE')
lift('KeyE')
assert.deepEqual(act(), {})
assert.equal(repairLink(s, w, t.ally).reason, 'Different level')
q.height = 0
press('KeyE')
assert.deepEqual(act(), { op: 'secondary', ally: 1 })
lift('KeyE')
q.pos = [21.05, 4]
press('KeyE')
lift('KeyE')
assert.deepEqual(act(), {})
assert.equal(repairLink(s, w, t.ally).reason, 'Out of range')
q.hp = 0
press('KeyE')
lift('KeyE')
assert.deepEqual(act(), {})
q.hp = 50
q.pos = [8, 4]
q.travel = [[8, 4], [200, 4], 19]
press('KeyE')
lift('KeyE')
assert.deepEqual(act(), {})
q.travel = null
t.ally = null
press('KeyE')
lift('KeyE')
assert.deepEqual(act(), { op: 'secondary', ally: 1 })
q.hp = 0
q.height = 0
q.pos = p.pos
q.revives = 0
q.travel = [[8, 4], [200, 4], 19]
assert.equal(usable(s, w), undefined)
q.travel = null
assert.equal(usable(s, w).ally, 1)
press('KeyD')
press('KeyJ')
t.primary = true
t.touch = [1, 0]
p.hp = 0
s.disabled = true
assert.deepEqual(act(), {})
assert(!t.keys.size && !t.queue && !t.tap && !t.primary && !t.fast)
press('KeyD')
press('KeyJ')
press('KeyZ')
assert.deepEqual(act(), { ping: { kind: 'help', pos: p.pos } })
p.down = 42
press('KeyW')
press('KeyE')
assert.equal(act().move[1], -1)
assert.equal(act().op, undefined)
s.vantage = 2
assert.deepEqual(act(), {})
s.vantage = 0
w.stage = 'night1'
press('KeyW')
assert.deepEqual(act(), {})
w.stage = 'day1'
assert.deepEqual(act(), {})
p.hp = 67
s.disabled = false
assert.deepEqual(act(), {})
lift('KeyD')
lift('KeyJ')
press('KeyW')
assert.deepEqual(act().move, [0, -1])
console.log('Taps, recovery, evasion, changed repair range, shutdown, signals and reboot passed')

// The browser releases pointer lock asynchronously on opening the manual.
let dismissed
t.cmd = (cmd) => (dismissed = cmd)
s.open = 'guide'
s.mouseLook = true
press('Escape')
assert.equal(dismissed, 'close')
