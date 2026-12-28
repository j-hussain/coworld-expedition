import assert from 'node:assert/strict'
import { alerts, circuit } from '../web/warnings.js'
import { deployment } from '../web/lift.js'

const team = [0, 1, 2].map((i) => ({ pos: [0, i * 4], hp: 100, lift: 0, drop: 0, travel: null, invuln: 0 }))
const share = { shape: 'share', a: [0, 0], bound: 0, impact: 210, radius: 8 }
const pool = { shape: 'pool', a: [0, 0], impact: 100, end: 206, radius: 4 }
const w = { tick: 107, team, hazards: [share, pool] }
assert.deepEqual(circuit(share, team), [0, 1, 2])
assert.equal(alerts(w, 0).link.text, 'Linked · stay grounded')
assert.equal(alerts(w, 0).pool.next, 118)
assert.equal(alerts(w, 1).pool.depth, 0)
assert.equal(alerts(w, 2).pool, null)
team[1].invuln = 1
team[2].drop = 0.69
assert.deepEqual(circuit(share, team), [0])
assert.match(alerts(w, 0).link.text, /evade/)
team[1].hp = 0
team[1].invuln = 0
team[2].drop = 0
team[2].travel = [0, 1, 4]
assert.deepEqual(circuit(share, team), [0])
assert.deepEqual(alerts(w, 1), {})
w.tick = 191
assert.equal(alerts(w, 0).pool, null)
w.tick = 210
assert.equal(alerts(w, 0).link, null)

for (let k = 20; k < 32; k++) {
  const sample = (t) => deployment(k, t, 25)
  const startsHigh = k === 27 || k === 31
  assert.equal(sample(0) > 0, startsHigh)
  for (let t = 1; t <= 55; t++) {
    assert(Math.abs(sample(t) - sample(t - 1)) < 0.68)
    if (t >= 43) assert.equal(Math.abs(sample(t)), 0)
  }
}
console.log('Ground contact, pulse timing and all twelve night lifts passed.')
const { changeCue } = await import('../web/warnings.js')
for (const kind of [32, 33, 34, 35, 36, 37]) {
  assert.equal(changeCue({ kind, change: 0 }), '')
  assert(changeCue({ kind, change: 77 }).length >= 15)
  if (kind !== 33) assert.notEqual(changeCue({ kind, change: 75 }), changeCue({ kind, change: 12 }))
}

const { guarded } = await import('../web/warnings.js')
const barrier = {
  beam: true,
  shape: 'line',
  radius: 3,
  a: [-20, 0],
  b: [40, 0],
  screen: [1, [0, 0]],
  impact: 123,
}
const formation = [
  [-4, 0],
  [0, 1.8],
  [32, -2.8],
].map((pos) => ({ pos, hp: 200, height: 0 }))
assert.deepEqual(
  formation.map((_, i) => guarded(barrier, formation, i)),
  [false, false, true]
)
assert.equal(alerts({ team: formation, hazards: [barrier], tick: 122 }, 2).cover.seat, 1)
formation[2].height = 5
assert(!guarded(barrier, formation, 2))
formation[2].height = 0
formation[2].pos = [43.2, 0]
assert(!guarded(barrier, formation, 2))

const scope = { ...barrier, screen: null, guide: [2, 164], impact: 183 }
for (const tick of [130, 163, 164, 167, 182]) {
  const f = { hazards: [scope], tick, team: formation }
  assert.equal(alerts(f, 1).guide.tracking, tick < 164)
  assert(alerts(f, 1).guide.text.includes('03'))
  assert(alerts(f, 2).guide.text.includes(tick < 164 ? 'you' : 'fixed'))
}
assert(!alerts({ hazards: [scope], tick: 183, team: formation }, 2).guide)

const relays = [{ ...scope, a: [0, 0], inner: 4.4, pattern: 'backfeed' }]
const operators = formation.map((q) => ({ ...q, drop: 0, lift: 0 }))
const panel = { hazards: relays, tick: 139, team: operators }
assert.match(alerts(panel, 1).guide.text, /stay in blue/)
assert.match(alerts(panel, 2).guide.text, /02 grounding/)
operators[1].stagger = 3
assert.match(alerts(panel, 0).guide.text, /stay in blue/)
operators[0].invuln = 1
assert.match(alerts(panel, 2).guide.text, /tracking you/)
assert.match(alerts(panel, 1).guide.text, /Land/)
operators[1].stagger = 0
operators[1].pos = [12, 0]
assert.match(alerts(panel, 1).guide.text, /Intercept in blue/)
panel.tick = 176
assert.match(alerts(panel, 1).guide.text, /clear the lane/)

const { arriving } = await import('../web/warnings.js')
const burst = { shape: 'disk', a: [0, 0], impact: 116, end: 120, radius: 12 }
const edge = {
  shape: 'fan',
  a: [0, -2],
  b: [0, 1],
  impact: 103,
  end: 107,
  radius: 32,
  inner: 0.48,
  pattern: 'blowdown',
}
const low = { shape: 'low', a: [0, 0], impact: 135, end: 139, radius: 28 }
for (const hazards of [
  [burst, edge, low],
  [edge, low, burst],
  [low, edge, burst],
]) {
  const test = (tick) => arriving({ team, hazards, tick }, 0)
  assert.equal(test(100), 'Steam 0.1s  ›  Burst 0.6s')
  assert.equal(test(106), 'Burst 0.4s  ›  Low wave 1.0s')
  assert.equal(test(117), 'Low wave 0.6s')
  assert.equal(test(122), 'Low wave · jump now')
  assert.equal(test(136), null)
}
assert.equal(arriving({ team, hazards: [low, { ...edge, b: [0, -1] }], tick: 103 }, 0), 'Low wave 1.1s')

const ram = { shape: 'line', a: [-35, 0], b: [5, 0], pattern: 'rush', radius: 5, impact: 102, end: 122 }
assert.equal(arriving({ team, hazards: [ram, low], tick: 111 }, 0), 'Rush 0.2s  ›  Low wave 0.8s')

const { attackCue } = await import('../web/warnings.js')
const draw = { ...burst, source: 81, start: 80, pattern: 'tractor', pull: 11 }
const late = { ...draw, pull: 0, impact: 137 }
const otherDraw = { ...draw, start: 17, impact: 102 }
const source = { id: 81, pattern: 'tractor', timing: [80, 128], charge: 27 }
const cue = (tick) => attackCue(source, { tick, hazards: [otherDraw, late, draw] })
assert.equal(cue(101), 'Tractor pull · 0.5s')
assert.equal(cue(115), 'Tractor pull · 0.1s')
assert.equal(cue(116), 'Tractor burst · 0.7s')
source.charge = 0
assert.equal(cue(136), 'Tractor burst · 0.1s')
assert.equal(cue(137), '')
assert.equal(arriving({ team, hazards: [late, draw], tick: 102 }, 0), 'Pull 0.5s  ›  Burst 1.2s')
for (const limited of [
  { busy: 11 },
  { stagger: 5 },
  { cd: [0, 0, 0, 0, 0, 7, 0] },
  { energy: 6, cost: [2, 3, 5, 8, 27, 9] },
]) {
  const pilot = { ...team[0], ...limited }
  assert.equal(arriving({ team: [pilot], hazards: [low], tick: 122 }, 0), 'Low wave 0.5s')
}
