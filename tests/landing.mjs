// Exercise the collision boundary published over the wire against the
// animated broadside, counterweights and landing gear in the renderer.
import { strict as assert } from 'node:assert'
import { Vector3 } from 'three'
import { machine } from '../web/machines/catalog.js'
import { openEpisode } from '../tools/episode-reader.mjs'

const q = machine(35, { uniforms: { dirt: { value: null } } }, 0),
  v = new Vector3()
let min = 1e9,
  max = -1e9,
  worst = -1e9,
  flight = 0,
  frames = 0
const gap = (p, a, b) => {
  const dx = b[0] - a[0],
    dz = b[1] - a[1]
  return ((p.x - a[0]) * dz - (p.z - a[1]) * dx) / Math.hypot(dx, dz)
}
function pose(e, w) {
  q.root.position.set(e.pos[0], e.height, e.pos[1])
  q.root.rotation.y = Math.atan2(...e.face)
  q.update(e, w, w.tick, w.tick / 30)
  q.root.updateMatrixWorld(true)
}
for (const file of process.argv.slice(2)) {
  const sim = await openEpisode(file)
  const phase = sim.results.timeline.find((e) => e.kind === 'phase' && e.enemy === 35)
  if (!phase) continue
  for (let dt = -96; dt < 78; dt += 3) {
    const w = sim.tick(phase.tick + dt)
    const e = w.enemies.find((e) => e.kind === 35)
    pose(e, w)
    if (dt >= 36) assert(!q.inductor.visible)
    if (!e.hull) assert(!e.contact)
    if (dt >= 0) continue
    assert(q.inductor.visible)
    q.winding.traverseVisible((o) => {
      if (!o.isMesh) return
      const a = o.geometry.attributes.position
      for (let i = 0; i < a.count; i++) {
        v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld)
        const r = Math.hypot(v.x - e.pos[0], v.z - e.pos[1])
        min = Math.min(min, v.y)
        max = Math.max(max, r - e.radius)
      }
    })
    flight++
  }
  const last = Math.min(sim.results.ticks - 1, phase.tick + 1800)
  for (let t = phase.tick + 84; t < last; t += 51) {
    const w = sim.tick(t)
    const e = w.enemies.find((e) => e.kind === 35)
    if (!e) continue
    pose(e, w)
    const outline = e.hull
    assert.equal(outline.length, 9)
    const clear = Array(9).fill(-Infinity)
    for (const [i, p] of e.contact.entries()) {
      v.set(p[0], 1, p[1])
      const d = Math.max(...outline.map((a, j) => gap(v, a, outline[(j + 1) % 9])))
      assert(Math.abs(d) < 0.018)
      const pilot = w.team[i].pos
      assert(Math.hypot(pilot[0] - p[0], pilot[1] - p[1]) >= 0.65)
    }
    q.hull.traverseVisible((o) => {
      if (!o.isMesh || o.geometry.isInstancedBufferGeometry) return
      const a = o.geometry.attributes.position
      for (let i = 0; i < a.count; i += 3) {
        const points = [0, 1, 2].map((k) =>
          new Vector3().fromBufferAttribute(a, i + k).applyMatrix4(o.matrixWorld)
        )
        // Clip the triangle to the band a pilot actually occupies.
        if (points.every((p) => p.y < 0) || points.every((p) => p.y > 2.3)) continue
        for (let j = 0; j < 3; j++) {
          const p = points[j],
            end = points[(j + 1) % 3]
          for (const h of [0, 2.3]) {
            if ((p.y - h) * (end.y - h) < 0) points.push(p.clone().lerp(end, (h - p.y) / (end.y - p.y)))
          }
        }
        for (const p of points)
          if (p.y >= -0.001 && p.y <= 2.301) {
            for (let j = 0; j < 9; j++)
              clear[j] = Math.max(clear[j], gap(p, outline[j], outline[(j + 1) % 9]))
          }
      }
    })
    worst = Math.max(worst, ...clear)
    frames++
  }
}
console.log({ flight, frames, lowest: min, outerOffset: max, outsideHull: worst })
assert(flight && frames && min > 0.1 && max < 0.08 && max > -0.12)
assert(worst < 0.32, 'ground debris clips into the pilots')
