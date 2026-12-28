// Pose actual renderer meshes at late expedition times, including a seek
// into the middle of a cast and a per-tick pass over the phase transition.
import { strict as assert } from 'node:assert'
import { Vector3, Quaternion } from 'three'
import { machine, machineCount, regionalKind, shifts } from '../web/machines/catalog.js'

const ids =
  process.argv.length > 2
    ? process.argv.slice(2).map(Number)
    : Array.from({ length: machineCount }, (_, i) => i)
const sampleGround = process.env.GROUND === '1'
function pose(q, tick, phase = 1, change = 0, pattern = null, until = 0, stun = 0) {
  const signal = pattern ? [tick + until - 34, tick + until] : null
  const e = {
    id: 91,
    kind: q.id,
    phase,
    change,
    hit: 0,
    charge: Math.max(0, until),
    timing: signal,
    pattern,
    aim: [0.1, 0.99],
    vulnerable: 0,
    break_left: stun,
  }
  const w = { tick, since: 40170, hazards: [] }
  q.update(e, w, tick, tick / 30, 1, 0.63)
  q.root.updateMatrixWorld(true)
}
for (const id of ids) {
  const q = machine(id, { uniforms: { dirt: { value: null } } }, id % 3)
  let tris = 0,
    batches = 0,
    maxTurn = 0,
    maxOffset = 0,
    low = 1e7,
    lowestIndex
  const records = []
  q.root.traverse((o) => {
    if (!o.isMesh || o.geometry.isInstancedBufferGeometry) return
    const { position, pigment, normal } = o.geometry.attributes
    assert.equal(position.count, pigment.count)
    assert.equal(normal.count, position.count)
    assert.equal(position.count % 3, 0)
    assert(position.array.every(Number.isFinite), 'bad vertex ' + id)
    tris += position.count / 3
    batches++
    records.push({ o, center: o.geometry.boundingSphere.center, n: new Quaternion(), p: new Vector3() })
  })
  const v = new Vector3(),
    n = new Quaternion()
  const minimum = () => {
    for (const [j, { o }] of records.entries()) {
      if (!o.visible || !o.parent.visible) continue
      const a = o.geometry.attributes.position.array
      const m = o.matrixWorld.elements
      for (let i = 0; i < a.length; i += 3) {
        const y = a[i] * m[1] + a[i + 1] * m[5] + a[i + 2] * m[9] + m[13]
        if (y < low) {
          low = y
          lowestIndex = j
        }
      }
    }
  }
  assert(tris > 500 && batches > 0, id + ' has missing geometry')
  if (shifts(id)) {
    const length = regionalKind(id) ? 32 : 77
    for (let k = -1; k <= length + 1; k++) {
      pose(q, 50377 + k, k < 0 ? 1 : 2, k < 0 ? 0 : Math.max(0, length - k))
      for (const record of records) {
        const { o, center } = record
        let world = n.copy(o.parent.quaternion)
        v.copy(center).applyMatrix4(o.matrixWorld)
        if (k >= 0 && o.parent.visible) {
          maxOffset = Math.max(maxOffset, v.distanceTo(record.p))
          maxTurn = Math.max(maxTurn, world.angleTo(record.n))
        }
        record.p.copy(v)
        record.n.copy(world)
      }
      if (sampleGround && k % 4 === 0) minimum()
    }
    assert(
      maxTurn < 0.52,
      id + ' turns ' + Math.round((maxTurn * 180) / Math.PI) + ' deg/tick during transition'
    )
  }
  for (const phase of shifts(id) ? [1, 2] : [1]) {
    for (const [i, pattern] of [
      'rush',
      'beam',
      'chains',
      'slam',
      'grid',
      'traverse',
      'winnow',
      'pour',
      'sluice',
    ].entries()) {
      const tick = 41771 + i * 547 + phase * 127
      const release = tick + 34
      for (const until of [34, 17, 8, 3, 1, 0, -1, -9, -19]) {
        pose(q, release - until, phase, 0, pattern, until)
        for (const { o } of records) assert(o.matrixWorld.elements.every(Number.isFinite), 'bad pose ' + id)
        if (sampleGround) minimum()
      }
    }
    const checkpoint = () => {
      pose(q, 47782, phase, 0, 'beam', -3)
      return records.flatMap(({ o }) => o.matrixWorld.toArray().concat(o.parent.visible))
    }
    const first = checkpoint()
    pose(q, 35205, phase, 0, 'rush', 6)
    assert.deepEqual(checkpoint(), first, 'scrubbing changes the pose of ' + id)
  }
  if (!sampleGround) minimum()
  console.log(
    id,
    tris,
    'tris',
    batches,
    'batches',
    low.toFixed(2) + 'm at #' + lowestIndex,
    'max °/tick',
    ((maxTurn * 180) / Math.PI).toFixed(1),
    'step',
    maxOffset.toFixed(2)
  )
}

if (ids.includes(27)) {
  const q = machine(27, {})
  const p = new Vector3()
  // The camera may jump directly into either active frame while the base
  // turns. The flail centre must still be on the announced azimuth.
  for (const impact of [24393, 41022, 53426]) {
    for (const d of [14, -4, 0, 14]) {
      const tick = impact + d
      const angle = impact * 7.386
      const forward = [Math.sin(angle), Math.cos(angle)]
      const b = forward.map((v) => -v)
      q.root.rotation.y = angle + 0.23
      const w = { tick, hazards: [{ shape: 'fan', source: 38, impact: impact + 14, pattern: 'sweep', b }] }
      q.update(
        {
          id: 38,
          kind: 27,
          phase: 2,
          change: 0,
          pattern: 'sweep',
          timing: [impact - 38, impact],
          aim: forward,
          charge: Math.max(0, -d),
          break_left: 0,
          vulnerable: 0,
        },
        w,
        tick,
        tick / 30
      )
      q.root.updateMatrixWorld(true)
      q.flail.getWorldPosition(p)
      if (d < 0) continue
      const reach = d ? -20 : 15
      assert(
        Math.hypot(p.x - forward[0] * reach, p.z - forward[1] * reach) < 0.25,
        'sweep leaves the advertised rim'
      )
      assert(p.y > 3 && p.y < 4.9, 'sweep misses the combat plane')
    }
  }
}
