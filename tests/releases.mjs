// Compare the rig in the renderer with actual Rust contact positions during
// phase two. Pass full episode files. No implementation constants are used
// for the contact date, heading or location of a danger zone.
import { strict as assert } from 'node:assert'
import { Vector3 } from 'three'
import { terminal } from '../web/machines/terminal.js'
import { openEpisode } from '../tools/episode-reader.mjs'

const rigs = new Map()
function rig(id) {
  if (!rigs.has(id)) rigs.set(id, terminal(id, { uniforms: { dirt: { value: null } } }))
  return rigs.get(id)
}
const v = new Vector3()
function distanceToLine(pt, h) {
  const [x, z] = h.a,
    dx = h.b[0] - x,
    dz = h.b[1] - z
  const t = Math.max(0, Math.min(1, ((pt.x - x) * dx + (pt.z - z) * dz) / (dx * dx + dz * dz)))
  return Math.hypot(pt.x - x - t * dx, pt.z - z - t * dz)
}

const samples = [0, 0, 0, 0, 0, 0]
let plateOffset = 0,
  broadsideOffset = 0,
  supportOffset = 0,
  releaseOffset = 0
for (const file of process.argv.slice(2)) {
  const sim = await openEpisode(file)
  const phase = sim.results.timeline.find((e) => e.kind === 'phase' && e.enemy >= 32 && e.enemy < 38)
  if (!phase) continue
  const world = sim.tick(phase.tick + 2)
  const id = phase.enemy,
    slots = world.hazards.filter((h) => h.start === phase.tick)
  const q = rig(id)
  const trim = (h) => slots.filter((x) => x.pattern === h)
  function contact({ impact }) {
    const w = sim.tick(impact)
    const e = w.enemies.find((t) => t.kind === id)
    assert(e, 'lost boss during phase transition')
    q.root.position.set(e.pos[0], e.height, e.pos[1])
    q.root.rotation.y = Math.atan2(...e.face)
    q.update(e, w, impact, impact / 30)
    q.root.updateMatrixWorld(true)
  }
  if (id === 32) {
    const drops = trim('jettison').filter((h) => h.shape === 'disk')
    assert.equal(drops.length, q.panels.length)
    for (const [i, h] of drops.entries()) {
      contact(h)
      const panel = q.panels[i]
      assert(panel.visible && panel.scale.x > 0.96)
      panel.getWorldPosition(v)
      const offset = Math.hypot(v.x - h.a[0], v.z - h.a[1])
      plateOffset = Math.max(plateOffset, offset)
      assert(offset < h.radius * 0.21 && Math.abs(v.y) < 3, 'plate outside its own footprint')
    }
  } else if (id === 33) {
    const previous = sim.tick(phase.tick - 1)
    const body = previous.enemies.find((t) => t.kind === id)
    q.root.position.set(body.pos[0], body.height, body.pos[1])
    q.root.rotation.y = Math.atan2(...body.face)
    q.update(body, previous, previous.tick, previous.tick / 30)
    q.root.updateMatrixWorld(true)
    for (const [i, relay] of q.relays.entries()) {
      const m = world.enemies.find((e) => e.kind === 38 + i)
      const head = rig(m.kind)
      head.root.position.set(m.pos[0], m.height, m.pos[1])
      head.root.rotation.y = Math.atan2(...m.face)
      head.update(m, world, world.tick, world.tick / 30)
      head.root.updateMatrixWorld(true)
      const a = relay.getWorldPosition(v)
      assert(Math.hypot(a.x - body.orbit[i][0], a.z - body.orbit[i][1]) < 0.024)
      const gap = head.cradle.getWorldPosition(new Vector3()).distanceTo(a)
      assert(head.cradle.visible && !head.body.visible && relay.visible)
      assert(gap < 1.22, 'discontinuity on release ' + gap)
      releaseOffset = Math.max(releaseOffset, gap)
      const after = sim.tick(phase.tick + 42)
      const module = after.enemies.find((e) => e.kind === 38 + i)
      if (!module) continue
      head.update(module, after, after.tick, after.tick / 30)
      assert(!head.cradle.visible && head.body.visible)
      head.update(m, world, world.tick, world.tick / 30)
      assert.equal(head.cradle.getWorldPosition(new Vector3()).distanceTo(a), gap)
    }
    assert.equal(trim('link').length, 3)
    for (const h of trim('link')) {
      const satellite = world.enemies.find((e) => e.id === h.source)
      assert(satellite.kind >= 38 && satellite.kind <= 40)
      assert.equal(h.impact, satellite.timing[1])
      assert.deepEqual(h.a, satellite.pos)
      assert.deepEqual(
        h.b,
        [phase.x, phase.y].map((x) => Math.round(x * 100) / 100)
      )
    }
  } else if (id === 34) {
    const [outer, inner] = trim('inversion')
    assert(outer.impact < inner.impact && outer.inner < inner.radius)
    contact(outer)
    assert(q.ports.length >= 3)
    contact(inner)
    q.emitter.getWorldPosition(v)
    assert(Math.hypot(v.x - inner.a[0], v.z - inner.a[1]) < inner.radius)
  } else if (id === 35) {
    const h = trim('keel').find((h) => h.shape === 'line')
    contact(h)
    for (const d of [-19, 0, 21]) {
      v.set(0, 0, d).applyMatrix4(q.hull.matrixWorld)
      const delta = distanceToLine(v, h)
      broadsideOffset = Math.max(broadsideOffset, delta)
      assert(delta < h.radius * 0.19, 'landed hull not over the forecast capsule')
      if (d === 0) assert(v.y < 5.5 && v.y > 2.8)
    }
    for (const b of trim('capacitor').filter((h) => h.shape === 'disk')) {
      const battery = world.enemies.find((e) => e.id === b.source)
      assert.equal(b.impact, battery.timing[1])
      assert.deepEqual(b.a, battery.pos)
    }
  } else if (id === 36) {
    const [a, b, c, d] = trim('vortex')
    assert(a.impact < b.impact && b.impact < c.impact && d.impact > c.impact)
    assert(a.pull > b.pull && b.pull > 0 && c.shape === 'disk' && d.shape === 'pool')
  } else if (id === 37) {
    const faults = trim('fracture').filter((h) => h.shape === 'line')
    assert.equal(faults.length, q.supports.length)
    for (const [i, h] of faults.entries()) {
      contact(h)
      const support = q.supports[i]
      assert(support.visible)
      v.set(0, 15, 0).applyMatrix4(support.matrixWorld)
      const delta = distanceToLine(v, h)
      supportOffset = Math.max(supportOffset, delta)
      assert(delta < h.radius * 0.52 && Math.abs(v.y) < 4, 'collapse outside its forecast line')
    }
  }
  samples[id - 32]++
}
console.log({ samples, plateOffset, broadsideOffset, supportOffset, releaseOffset })
assert(
  samples.every((n) => n > 0),
  'Pass at least one transformed replay of each final boss'
)
