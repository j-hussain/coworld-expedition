// Timing adaptation changes only the explicitly reserved decision. No
// action should be sent twice or replayed after a break in the sequence.
import assert from 'node:assert/strict'
import { Link } from '../web/link.js'

const pipe = new Link(),
  issued = new Map()
let input = 0,
  calls = 0
const press = (w, ahead, busy) => {
  calls++
  assert([0, 3, 6].includes(ahead))
  if (input && !busy) {
    input--
    return { op: 'dodge' }
  }
  return { move: [0, 1] }
}
function step(i, ms, stage = 'day1') {
  const tick = i * 3
  const action = pipe.respond({ link_ms: ms, last: null, world: { tick, stage } }, press, (frame) => {
    assert.equal(frame.tick, tick)
    const target = frame.tick + (frame.lead || 0) * 3
    assert(!issued.has(target))
    issued.set(target, frame.action)
  })
  assert.deepEqual(action, issued.get(tick) ?? {})
  assert(pipe.booked.size <= 3)
}
for (let i = 0; i < 33; i++) step(i, i === 16 ? 190 : 31)
assert.equal(pipe.lead, 0)
for (let i = 33; i < 48; i++) step(i, 119)
assert.equal(pipe.lead, 1)
input++
step(48, 110)
assert.equal(pipe.waiting, 'dodge')
step(49, 117)
assert.equal(pipe.waiting, null)
for (let i = 50; i < 87; i++) step(i, 218)
assert.equal(pipe.lead, 2)
for (let i = 87; i < 200; i++) step(i, 21)
assert.equal(pipe.lead, 0)
assert.equal(calls, 198)
assert.equal([...issued.values()].filter((a) => a.op === 'dodge').length, 1)

pipe.lead = 2
input++
step(200, 213)
assert.equal(pipe.waiting, 'dodge')
issued.clear()
step(201, 222, 'night1')
assert.equal(pipe.waiting, null)
step(202, 224, 'night1')
assert(!issued.has(606))
console.log('Input scheduling passed through a spike, sustained delay, recovery and stage change')
