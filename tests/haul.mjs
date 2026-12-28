// Validate the physical cable, aim marker and lock point independently.
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { machine } from '../web/machines/catalog.js'
import { openEpisode } from '../tools/episode-reader.mjs'
import { alerts, chainPath } from '../web/warnings.js'

const q = machine(36, { uniforms: { dirt: { value: null } } }, 0)
const wire = q.drawChain
const geo = wire.children[0].geometry
const pos = geo.attributes.position
const point = new Vector3()
let tracking = 0,
  locks = 0,
  held = 0,
  maxError = 0,
  taut = 0,
  snags = 0
const origin = [0, 0]
for (const file of process.argv.slice(2)) {
  const ep = await openEpisode(file)
  const r = ep.results,
    seen = new Map()
  if (r.stage !== 'final' || r.boss !== 4) continue
  for (let i = Math.ceil((r.ticks - r.periods[5]) / 3); i <= ep.length; i++) {
    const w = ep.seek(i)
    const e = w.enemies.find((v) => v.kind === 36)
    if (!e || e.phase !== 2) continue
    q.root.position.set(e.pos[0], 0, e.pos[1])
    // A camera cut never rewinds the chain or rotates its endpoints.
    q.root.rotation.y = i * 0.419
    q.update(e, w, w.tick, w.tick / 30)
    const h = w.hazards.find((v) => v.haul)
    assert.equal(wire.visible, !!h)
    for (const x of w.events) {
      if (x.kind !== 'snag' && x.kind !== 'taut') continue
      const inside = chainPath(x, e.pos) <= 5
      assert.equal(inside, x.kind === 'snag')
      if (inside) snags++
      else taut++
    }
    if (!h) continue
    const [a, b, lock] = h.haul
    if (w.tick < lock) {
      tracking++
      const isCaught = chainPath(h, e.pos) <= h.inner
      if (isCaught) held++
      if (w.team[a].hp) assert.equal(alerts(w, a).haul.ready, isCaught)
      if (b != null && w.team[b].hp) assert.equal(alerts(w, b).haul.ready, isCaught)
    } else {
      if (!seen.has(h.id)) seen.set(h.id, [h.a, h.b])
      assert.deepEqual([h.a, h.b], seen.get(h.id))
      locks++
    }
    q.root.updateMatrixWorld(true)
    const count = geo.drawRange.count
    assert(Number.isInteger(count) && count % 3 === 0 && count <= pos.count)
    // Inspect the actual first and last iron links, including the small
    // overlap between the final ring and its mechanical clamp.
    for (const [base, tip] of [
      [0, h.a],
      [Math.max(0, count - 216), h.b],
    ]) {
      let nearest = Infinity
      for (let k = base; k < Math.min(base + 216, count); k++) {
        point.fromBufferAttribute(pos, k).applyMatrix4(wire.matrixWorld)
        nearest = Math.min(nearest, Math.hypot(point.x - tip[0], point.z - tip[1]))
      }
      maxError = Math.max(maxError, nearest)
      assert(nearest < 0.39, 'chain detached from clamp by ' + nearest)
    }
  }
}
assert(!chainPath({ a: [1, 0], b: [-1, 0] }, origin))
assert.equal(chainPath({ a: [6, 0], b: [9, 0] }, origin), 6)
assert.equal(chainPath({ a: [3, 4], b: [3, 4] }, origin), 5)
console.log({ tracking, held, locks, maxError, taut, snags })
assert(tracking && locks && held && snags && taut)
