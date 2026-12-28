import assert from 'node:assert/strict'
import { Radio, calls, siteTitle, fieldHint, destination, nearestHelper } from '../web/ui/radio.js'
const crew = Array.from({ length: 3 }, (_, i) => ({
  pos: [10 * i, 0],
  gear: [],
  kits: 2,
  hp: 60,
  max_hp: 100,
  signal: null,
  revives: 0,
}))
const site = { kind: 'camp', affinity: 1, pos: [26, 7], id: 6 }
const w = {
  stage: 'day1',
  since: 0,
  storm: { center: [132, 45], closing: false },
  cleared: [],
  team: crew,
  tick: 30,
}
const s = {
  w,
  info: { sites: [site], weakness: 0 },
  names: ['a', 'b', 'c'],
  slot: 0,
  settings: { hints: true },
  canPilot: true,
  point() {
    assert.fail('must not send actions')
  },
}
const radio = new Radio(s)
const route = (pos, kind = 'route') => [{ kind, pos }, w.tick + 150]
crew[1].signal = route([26.3, 7])
crew[2].signal = route([26, 6])
const copy = structuredClone(w)
assert.equal(calls(s).length, 1)
assert.deepEqual(calls(s)[0].seats, [1, 2])
radio.listen()
assert.equal(radio.seat, 1)
assert.equal(radio.pin, site)
assert.equal(s.mark, site.pos)
assert.equal(siteTitle(radio.pin), 'Work camp')
assert.deepEqual(w, copy)
assert.match(fieldHint(s, radio, false), /Before nightfall/)
assert.equal(fieldHint(s, radio, true), '')
assert.equal(destination(s, [133, 44]).kind, 'night')
assert.equal(siteTitle(destination(s, [0, -4])), 'Waypoint')
w.tick = 300
crew[1].signal = null
radio.update()
assert.equal(radio.pin, site)
w.tick = 510
radio.update()
assert.equal(radio.pin.kind, 'crew')
assert.equal(s.mark, crew[1].pos)
crew[1].signal = route([26, 7])
radio.update()
assert.equal(radio.pin, site)
w.cleared.push(6)
radio.update()
assert.equal(radio.pin.kind, 'crew')
assert.equal(radio.calls.length, 0)
w.cleared = []
for (let q of crew.slice(1)) {
  q.signal = route(site.pos, 'help')
  q.hp = 0
}
radio.update()
assert.equal(radio.calls.length, 2)
assert.equal(s.mark, crew[1].pos)
assert.match(fieldHint(s, radio, false), /Restart/)
radio.listen(2)
assert.equal(s.mark, crew[2].pos)
crew[2].hp = 98
crew[2].signal = route(site.pos)
radio.update()
assert.equal(radio.pin, site)
w.storm.closing = true
radio.update()
assert.equal(radio.pin.kind, 'crew')
assert.equal(fieldHint(s, radio, false), '')
s.disabled = true
radio.update()
assert.equal(s.mark, null)
s.disabled = false
w.stage = 'day2'
w.storm.closing = false
crew[2].signal = null
radio.update()
assert.equal(radio.pin.kind, 'crew')
radio.listen()
assert.equal(s.mark, null)
assert.equal(radio.seat, null)
radio.listen(1)
radio.set(site)
assert.equal(radio.seat, null)
assert.equal(radio.pin, site)
radio.set()
const near = { id: 21, pos: [44, -50], kind: 'station' },
  far = { id: 22, pos: [212, 87], kind: 'station' }
s.info.sites.push(far, near)
crew[1].pos = [-100, 190]
assert.match(fieldHint(s, radio, false), /Mark a station/)
radio.rescue(1)
assert.equal(s.mark, near.pos)
crew[0].pos = near.pos
crew[0].height = 0
assert.match(fieldHint(s, radio, false), /spends this station/)
crew[0].cast = { op: 'recall', ally: 1 }
assert.equal(fieldHint(s, radio, false), '')
crew[0].cast = null
crew[0].pos = [0, 0]
assert.equal(nearestHelper(w, crew[1]).seat, 0)
crew[0].kits = 0
assert.equal(nearestHelper(w, crew[1]).seat, 2)
crew[0].kits = 2
assert.match(fieldHint(s, radio, false), /Recall them/)
crew[1].hp = 4
radio.update()
assert.equal(s.mark, null)
crew[1].hp = 0
w.cleared = [near.id]
radio.rescue(1)
assert.equal(s.mark, far.pos)
w.cleared.push(far.id)
radio.update()
assert.equal(s.mark, null)
radio.rescue(1)
assert.equal(s.mark, null)
w.cleared = []
crew[2].cast = { op: 'use', target: near.id }
radio.rescue(1)
assert.equal(s.mark, far.pos)
w.storm.closing = true
radio.update()
assert.equal(s.mark, null)
s.canPilot = false
radio.listen(1)
assert.equal(radio.seat, null)
console.log(
  'Radio deduplication, routes, timeouts, downed crew, stage priority and observer boundaries passed'
)
