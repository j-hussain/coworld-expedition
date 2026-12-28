// No invisible ledge or chunk of masonry in the final combat circle.
// Clip decorative architecture to floor height, then project the remaining
// triangles onto the playable plane. Include joints and oblique edges.
import assert from 'node:assert/strict'
import { Group, MeshBasicMaterial, Vector3 } from 'three'
import { area } from '../web/arenas.js'
import { LEAF } from '../web/form.js'

function segment(a, b) {
  const x = b.x - a.x,
    z = b.z - a.z
  const t = Math.max(0, Math.min(1, -(a.x * x + a.z * z) / (x * x + z * z || 1)))
  return Math.hypot(a.x + t * x, a.z + t * z)
}
function clear(pts) {
  let near = Infinity
  let sign = 0,
    inside = true
  for (let j = 0; j < pts.length; j++) {
    const a = pts[j],
      b = pts[(j + 1) % pts.length]
    const side = Math.sign(a.x * b.z - a.z * b.x)
    if (sign && sign !== side) inside = false
    sign = side
    near = Math.min(near, segment(a, b))
  }
  return inside && sign ? 0 : near
}
function above(pts, limit) {
  const out = []
  for (let j = 0; j < pts.length; j++) {
    const a = pts[j],
      b = pts[(j + 1) % pts.length]
    if (a.y >= limit) out.push(a)
    if (a.y < limit !== b.y < limit) out.push(a.clone().lerp(b, (limit - a.y) / (b.y - a.y)))
  }
  return out
}

const scene = new Group()
const stone = new MeshBasicMaterial(),
  floor = new MeshBasicMaterial()
const lighting = {
  solid: stone,
  material: floor,
  moving: new MeshBasicMaterial(),
  u: { time: { value: 0 } },
}
for (let id = 0; id < 6; id++) {
  const a = area(scene, lighting, id)
  a.advance(2.5)
  a.root.updateMatrixWorld()
  let nearest = Infinity,
    tallest = 0,
    checked = 0
  const tri = [new Vector3(), new Vector3(), new Vector3()]
  a.root.traverseVisible((mesh) => {
    if (![stone, floor].includes(mesh.material)) return
    const g = mesh.geometry
    const { position, pigment } = g.attributes
    assert(position.array.every(Number.isFinite))
    const n = g.index?.count ?? position.count
    for (let i = 0; i < n; i += 3) {
      for (let j = 0; j < 3; j++)
        tri[j].fromBufferAttribute(position, g.index?.getX(i + j) ?? i + j).applyMatrix4(mesh.matrixWorld)
      if (mesh.material === floor) {
        if (pigment.array[4 * (g.index?.getX(i) ?? i) + 3] !== LEAF) {
          for (const p of tri) if (Math.hypot(p.x, p.z) < 52) tallest = Math.max(tallest, p.y)
        }
        continue
      }
      const y = 0.28
      if (tri.every((p) => p.y < y)) continue
      checked++
      const pts = tri.every((p) => p.y >= y) ? tri : above(tri, y)
      nearest = Math.min(nearest, clear(pts))
    }
  })
  console.log({ id, checked, nearest, tallest })
  assert(checked > 11000)
  assert(tallest <= 0.32, 'The debris should sit below the chassis')
  assert(nearest >= 52, 'Architecture inside playable radius')
  a.dispose()
  assert.equal(scene.children.length, 0)
}
