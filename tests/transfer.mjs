import assert from 'node:assert/strict'
import { transfer, matchTransfer, kitReason } from '../web/transfer.js'
import { Controls } from '../web/controls.js'

const p = () => ({ pos: [4, 4], height: 9, hp: 122, gear: [3, 0, 7], kits: 2, gift_cd: 0 })
const [pilot, peer, third] = [p(), p(), p()]
const w = { team: [pilot, peer, third], enemies: [], stage: 'day1' }
const s = { w, slot: 0, open: 'pack', canPilot: true }
const t = Object.assign(Object.create(Controls.prototype), {
  s,
  rig: { yaw: 0 },
  keys: new Set(),
  queue: null,
  touch: [0, 0],
  extra: {},
  phase: 'day1',
})
const command = () => t.command(w)
assert.equal(transfer(w, 0, 1, 1).blocked, 'Installed')
peer.gear = [2, 8]
assert(t.give(1, 1))
assert.deepEqual(command(), { give: 1, ally: 1 })
assert.deepEqual(command(), {})
assert(t.give(1, 1))
pilot.gear[1] = 9
assert.deepEqual(command(), {})
assert(t.give(1, 1))
peer.gear.push(14)
assert.deepEqual(command(), {})
assert.equal(transfer(w, 0, 1, 1).mode, 'Offer')
assert(t.give(1, 1))
peer.trade = { from: 2, item: 0, slot: 1, until: 240 }
assert.deepEqual(command(), {})
assert(!t.give(1, 1))
peer.trade = null
pilot.trade = { from: 1, item: 8, slot: 1, until: 240 }
assert(t.give(1, 1))
assert.equal(t.gift.mode, 'Swap')
assert.deepEqual(command(), { give: 1, ally: 1 })
assert(t.give(1, 1))
pilot.trade = null
assert.deepEqual(command(), {})
pilot.trade = { from: 1, item: 8, slot: 1, until: 312 }
assert(t.give(1, 1))
pilot.trade.until++
assert.deepEqual(command(), {})
const quote = transfer(w, 0, 1, 0)
peer.pos[0] = 13.2
assert.equal(matchTransfer(w, quote), null)
assert.equal(kitReason(pilot, peer), 'Out of range')
peer.pos[0] = 8
peer.kits = 4
assert.equal(kitReason(pilot, peer), 'Full')
peer.height = 5.01
assert.equal(kitReason(pilot, peer), 'Other level')
peer.height = 9
peer.kits = 0
assert(!kitReason(pilot, peer))
peer.travel = [peer.pos, [120, 39], 3]
assert.equal(kitReason(pilot, peer), 'In transit')
console.log('Gift, proposal, exchange, expiry, changed item, capacity and distance checks passed')
