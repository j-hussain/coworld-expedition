// Check floor detail against the survey, and sweep the moving skips over
// every support. The night site must stay open in the middle of a lift.
import { strict as assert } from 'node:assert'
import { readFile } from 'node:fs/promises'
import { Box3, Group } from 'three'
import { terraces } from '../web/terraces.js'
import { nightWorks } from '../web/nightworks.js'
import { elevation, pavement, map } from '../web/ground.js'
globalThis.fetch = async (f) => new Response(await readFile('public/' + f))
await elevation()
const g = new Group(),
  show = terraces(g, {})
let ceiling = 0,
  peak = 0
for (let cell of g.children) {
  const p = cell.geometry.attributes.position
  assert(p.array.every(Number.isFinite))
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i)
    const delta = p.getY(i) - pavement(x, z)
    assert(x <= -25 && x >= -480 && z >= 25 && z <= 480)
    ceiling = Math.max(ceiling, delta)
  }
}
for (let x = -480; x <= 0; x += 18)
  for (let z = 0; z <= 480; z += 18) {
    show(x, z)
    const count = g.children.reduce(
      (n, mesh) => n + (mesh.visible ? mesh.geometry.attributes.position.count / 3 : 0),
      0
    )
    peak = Math.max(peak, count)
  }
assert(ceiling < 0.59)
assert(peak < 65000, peak + ' triangles in view')
const root = new Group()
const play = nightWorks(root, {}, [], [])
const [x, z] = map.night[2]
const active = []
root.traverse((a) => {
  if (a.name.startsWith('ore-')) active.push(a)
})
assert(active.length >= 4)
let clearance = Infinity,
  offset = 0
for (let i = 0; i < 240; i++) {
  play(x, z, i * 0.19, null, 0)
  for (const rail of active) {
    rail.updateWorldMatrix(true, true)
    const bounds = new Box3().setFromObject(rail)
    offset = Math.max(offset, Math.abs(rail.children[0].position.x))
    for (let u = bounds.min.x; u <= bounds.max.x; u += 1.5)
      for (let v = bounds.min.z; v <= bounds.max.z; v += 1.5) {
        clearance = Math.min(clearance, bounds.min.y - pavement(u, v))
      }
  }
}
console.log(
  'Maximum walking relief',
  ceiling.toFixed(3),
  'm, maximum triangles',
  peak,
  ',',
  active.length,
  'skips, minimum clearance',
  clearance.toFixed(2),
  'm'
)
assert(clearance > 6.5 && offset > 20)
