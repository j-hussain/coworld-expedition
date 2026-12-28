// Verify every live articulation can be retired without losing triangles,
// reusing a GPU buffer after release, or making a smoke card into armour.
import { strict as assert } from 'node:assert'
import { Group, ShaderMaterial } from 'three'
import { machine, machineCount, shifts } from '../web/machines/catalog.js'
import { Shards } from '../web/scrap.js'
const u = { dirt: { value: null }, clockTime: { value: 0 } }
const parent = new Group()
const base = new ShaderMaterial({ uniforms: u })
const released = new Set()
const sh = new Shards(parent, (q) => released.add(q), { u })
let trials = 0,
  parts = 0,
  count = 0,
  splits = 0
for (let kind = 0; kind < machineCount; kind++)
  for (const phase of shifts(kind) ? [1, 2] : [1]) {
    const q = machine(kind, base, kind % 3)
    const tick = 54060
    const e = {
      id: 91,
      kind,
      phase,
      change: 0,
      hit: 0,
      charge: 0,
      aim: [0.1, 0.99],
      pos: [27, 14],
      vulnerable: 0,
      break_left: 0,
    }
    const w = { tick, since: 40170, hazards: [] }
    q.update(e, w, tick, tick / 30, 1, 0.63)
    q.root.position.set(27, 0, 14)
    q.root.rotation.y = 0.74
    parent.add(q.root)
    let expected = 0,
      loss = false,
      returned = 0
    q.root.traverseVisible((m) => {
      if (!m.isMesh || m.geometry.isInstancedBufferGeometry) return
      expected += m.geometry.attributes.position.count
      m.geometry.addEventListener('dispose', () => {
        loss = true
      })
    })
    sh.detach(q, e, tick, () => 0)
    const unit = sh.list[0]
    let actual = 0,
      allocated = 0
    for (const b of unit.parts) {
      const g = b.shard.geometry
      actual += g.attributes.position.count
      assert(!g.isInstancedBufferGeometry && g.hasAttribute('pigment'))
      if (b.owned) {
        allocated++
        g.addEventListener('dispose', () => returned++)
      }
    }
    assert(expected > 0 && expected === actual, 'missing material on ' + kind)
    for (let dt = 0; dt <= unit.life * 30; dt += 0.41) {
      sh.update(tick + dt)
      parent.updateMatrixWorld(true)
      for (const b of unit.parts) {
        assert(b.shard.matrixWorld.elements.every(Number.isFinite), 'bad matrix on ' + kind)
        count++
      }
    }
    assert(!released.has(q))
    sh.update(tick + 300)
    assert(released.has(q) && sh.list.length === 0 && parent.children.length === 0)
    assert(!loss && returned === allocated && base.uniforms.erosion == null)
    trials++
    parts += unit.parts.length
    splits += allocated
  }
assert(splits >= 30)
console.log(trials, 'poses,', parts, 'sections,', splits, 'individual panels,', count, 'transforms')
