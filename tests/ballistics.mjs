import { strict as assert } from 'node:assert'
import { chassis } from '../web/chassis.js'
import { service, fieldPulse } from '../web/constructs/station.js'
import { destination, trajectory, chamber, detonate, charge, converge, rail } from '../web/ballistics.js'
import { openEpisode } from '../tools/episode-reader.mjs'
import { Group } from 'three'

assert.deepEqual(destination([0, 0], [0, 50], 22), [0, 22])
assert.deepEqual(destination([2, 4], [4, 1], 22), [4, 1])
const from = [0, 1, 0],
  to = [0, 2, -30]
assert.deepEqual(trajectory(from, to, 0, 6), from)
assert.deepEqual(trajectory(from, to, 1, 6), to)
assert.deepEqual(trajectory(from, to, 0.5, 6), [0, 7.5, -15])
let checked = 0
const check = (...args) => {
  for (const v of args.flat()) {
    assert(Number.isFinite(v), 'invalid effect coordinate')
    checked++
  }
}
const fx = {
  pt: ([x, z], h) => [x, h, z],
  along: ([x, z], r, a, h) => [x + Math.sin(a) * r, h, z + Math.cos(a) * r],
  beam: check,
  arc: check,
  point: check,
  ring: check,
  burst: check,
  ground: () => 0,
}
for (const op of ['primary', 'secondary', 'skill', 'ultimate']) {
  for (let id of [2, 3, 5]) {
    const q = chassis(id)
    q.root = new Group()
    q.root.add(q.body)
    const c = { op, wind: 22, active: 3, total: 40, aim: [0.6, 0.8], pos: [40, 30] }
    for (let tick = 0; tick < 22; tick += 0.5) {
      c.elapsed = tick
      q.pose(tick / 30, { class: id, cast: c, velocity: [0, 0], face: c.aim }, tick)
      const spec = { reach: 22, area: 7 }
      if (id === 2) charge(fx, q, c, tick / 22, true, spec)
      if (id === 3) chamber(fx, q, c, spec, tick / 22, true, tick)
    }
    for (let dt = 0; dt < 18; dt += 0.5) {
      const e = {
        ability: ['primary', 'secondary', 'skill', 'ultimate'].indexOf(op),
        tick: 441,
        from: [0, 0],
        to: [4, 22],
        source: q.muzzle(0),
        offhand: q.muzzle(1),
        affinity: id % 3,
        contact: 217,
        radius: 6,
      }
      if (id === 2) rail(fx, e, [4, 2, 22], dt)
      if (id === 3) detonate(fx, e, dt)
      if (id === 5) converge(fx, e, [4, 2, 22], dt)
    }
  }
}

const s = service()
const record = { zone: [[51, 23], 202, 7] }
for (let tick = 21; tick <= 201; tick += 0.5) {
  s.update(record.zone, tick, () => 19)
  assert(s.root.visible)
  assert.equal(s.root.position.y, 7)
  fieldPulse(fx, record, { team: [{ hp: 48, pos: [52, 21], height: 7 }] }, tick)
}
s.update(null, 205)
assert(!s.root.visible)
console.log('Checked', checked, 'finite scalars, six station cycles, attack trajectories')

let shots = 0,
  bad = 0,
  maxDrift = 0,
  overshoot = 0,
  induction = 0
for (let path of process.argv.slice(2)) {
  const ep = await openEpisode(path)
  for (let i = 0; i < ep.length; i += 300) {
    const { events } = ep.decisions(i)
    for (let e of events) {
      if (e.kind === 'induction') {
        induction++
        assert(e.sources.some((n) => n != null && n !== e.agent))
      }
      if (e.kind !== 'strike') continue
      const id = ep.info.classes[e.agent],
        spec = ep.info.kits[e.agent][e.ability]
      if (id <= 1) continue
      shots++
      const dx = e.to[0] - e.from[0],
        dz = e.to[1] - e.from[1],
        d = Math.hypot(dx, dz)
      if (d > spec.reach + 0.05) bad++
      overshoot = Math.max(overshoot, d - spec.reach)
      if (id === 2 || (e.ability === 0 && id !== 3)) {
        const drift = Math.abs(dx * e.direction[1] - dz * e.direction[0])
        maxDrift = Math.max(maxDrift, drift)
        if (e.ability === 3 || e.contact === null) assert(Math.abs(d - spec.reach) < 0.05)
      }
    }
  }
}
if (process.argv.length > 2) assert(shots > 0, 'Pass a recording with ranged shots')
if (shots) {
  console.log({ shots, induction, maxDrift, overshoot })
  assert.equal(bad, 0)
  assert(maxDrift < 0.019)
}
