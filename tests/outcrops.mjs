// Radial audit at construct height. Cover the blocking cylinder without
// allowing the new granite spurs to intrude into adjacent paths.
import { strict as assert } from 'node:assert'
import { readFile } from 'node:fs/promises'
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import { elevation, map, pavement } from '../web/ground.js'
import { Form } from '../web/form.js'
import { outcrop } from '../web/outcrops.js'
globalThis.fetch = async (f) => new Response(await readFile('public/' + f))
await elevation()
const cliffs = map.landmarks.filter((d) => d[0] === 'scar')
const errors = []
let largest = 0
for (const desc of cliffs) {
  const [, x, z, r] = desc
  let turn = Math.atan2(-x, -z) + 0.39
  const b = new Form()
  outcrop(b, desc, turn)
  assert(b.p.every(Number.isFinite) && b.n.every(Number.isFinite))
  largest = Math.max(largest, b.p.length / 9)
  for (let k = 0; k < b.c.length / 4; k++)
    if (b.c[k * 4 + 3] === 31) {
      assert(Math.hypot(b.p[k * 3], b.p[k * 3 + 2]) <= r * 1.011)
    }
  const body = new Mesh(b.geometry(), new MeshBasicMaterial({ side: DoubleSide }))
  body.rotation.y = turn
  body.position.set(x, pavement(x, z), z)
  body.updateMatrixWorld()
  const rays = new Raycaster()
  const gaps = []
  for (let j = 0; j < 144; j++) {
    const theta = (j * Math.PI) / 72
    const dir = new Vector3(Math.cos(theta), 0, Math.sin(theta))
    const edge = new Vector3(x, 0, z).addScaledVector(dir, r)
    edge.y = pavement(edge.x, edge.z) + 1.13
    rays.set(edge.addScaledVector(dir, 2), dir.negate())
    const hit = rays
      .intersectObject(body, false)
      .find(({ faceIndex }) => body.geometry.attributes.pigment.array[faceIndex * 12 + 3] === 31)
    gaps.push(hit ? hit.distance - 2 : Infinity)
  }
  errors.push(...gaps)
  if (process.env.REPORT)
    console.log(x, z, 'p95 / max', gaps.sort((a, b) => a - b)[136].toFixed(2), gaps.at(-1).toFixed(2), 'm')
}
errors.sort((a, b) => a - b)
const q = (f) => errors[Math.floor((errors.length - 1) * f)]
console.log(
  cliffs.length,
  'outcrops',
  largest,
  'max triangles',
  errors.length,
  'sightlines',
  ...[0, 0.5, 0.95, 1].map((f) => q(f).toFixed(2) + 'm')
)

assert.equal(cliffs.length, 22)
assert(largest < 12000)
assert(q(0) > -0.14 && q(0.95) < 0.3 && q(1) < 0.39)
