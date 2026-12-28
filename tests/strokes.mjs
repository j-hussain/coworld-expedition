import { strict as assert } from 'node:assert'
import { chassis } from '../web/chassis.js'
import { cutterBody, leadingEdge } from '../web/constructs/cutting.js'
import { cut, ram, sparks } from '../web/contacts.js'
import { channel, conductive } from '../web/ui/marks.js'

const rule = { native: [2, 2, 1, 0, 1, 1], coupling: { residue: 116, window: 36, force: 16 } }
const crew = { class: 1, gear: [3, 0, 2] }
assert.deepEqual(
  [0, 1, 2, 3, 4].map((i) => channel(rule, crew, i)),
  [0, 2, 2, 0, null]
)
assert.equal(channel(rule, { class: 5, gear: [] }, 1), null)
const s = { vantage: 0, info: rule, w: { team: [crew] } }
const e = { state: [80, 81, 116], state_by: [2, 1, 1] }
assert.deepEqual(
  [0, 1, 2].map((i) => conductive(s, e, i)),
  [false, true, false]
)
e.state_by[1] = 0
assert.equal(conductive(s, e, 1), false)
const c = chassis(1)
const offsets = []
for (const [t, dx, dz] of [
  [0, 0.75, 0.66],
  [1, 0.28, 0.96],
  [2, -0.28, 0.96],
  [3, -0.75, 0.66],
]) {
  // Independent geometry readout of the ceramic's outer midpoint.
  c.pose(1.97, { cast: { op: 'primary', wind: 5, active: 4, total: 16, elapsed: 5 + t } }, 5 + t)
  const [x, , z] = c.muzzle(1)
  const err = Math.atan2(x, z) - Math.atan2(dx, dz)
  offsets.push(err)
  assert(Math.abs(err) < 0.04, 'leading blade missed collision sample')
  assert(Math.abs(leadingEdge(t) - Math.atan2(dx, dz)) < 0.01)
}
assert(
  Math.abs(Math.cos(cutterBody({ op: 'ultimate', elapsed: 44, wind: 10, active: 18, total: 44 })) - 1) <
    0.0001
)

let points = 0
const check = (...args) => {
  for (const item of args.flat()) {
    assert(Number.isFinite(item))
    points++
  }
}
const mock = {
  along: ([x, z], r, angle, y) => [x + Math.sin(angle) * r, y, z + Math.cos(angle) * r],
  beam: check,
  glow: { quad: check },
  point: check,
  ring: check,
}
for (let ability = 0; ability < 4; ability++) {
  const mark = {
    from: [0, 0],
    dir: [0.63, -0.41],
    reach: [4.2, 6, 13, 9][ability],
    source: [-1, 1, 0],
    offhand: [1, 0.6, 0.4],
    ability,
  }
  for (let i = 0; i < 36; i++) {
    cut(mock, mark, i * 0.5, { cast: { op: 'skill' }, pos: [0.57 * i, 0] })
    ram(mock, mark, i * 0.5)
    sparks(mock, { agent: 1, amount: 44, id: 21, tick: 313, contact: [5, 3, 4], back: 2.17 }, i * 0.25)
  }
}
console.log(
  'Contact errors in degrees',
  offsets.map((x) => ((x * 180) / Math.PI).toFixed(2)),
  'checked',
  points,
  'scalars'
)
