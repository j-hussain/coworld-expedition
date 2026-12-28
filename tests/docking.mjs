// Test the unarmoured gaps in the drydock with the full Three.js model.
import assert from 'node:assert/strict'
import { CameraRig, entryFraction } from '../web/camera.js'
import { area } from '../web/arenas.js'
import { machine } from '../web/machines/catalog.js'
import { Group, MeshBasicMaterial, Box3, Triangle, PerspectiveCamera } from 'three'
const g = new Group(),
  solid = new MeshBasicMaterial()
let l = { solid, material: solid, moving: solid, u: { time: { value: 0 } } }
const h = area(g, l, 3)
h.advance(2.5)
h.root.updateMatrixWorld()
const tris = []
let index = -1
h.root.traverseVisible((e) => {
  if (!e.geometry || e.isInstancedMesh || e.geometry.isInstancedBufferGeometry) return
  index++
  const { position: v } = e.geometry.attributes

  for (let i = 0; i < v.count; i += 3) {
    const q = new Triangle()
    q.setFromAttributeAndIndices(v, i, i + 1, i + 2)
    for (const p of [q.a, q.b, q.c]) p.applyMatrix4(e.matrixWorld)
    const box = new Box3().setFromPoints([q.a, q.b, q.c])
    if (box.min.x > 0 || box.min.z > 10 || box.max.z < -84 || box.max.y < 8 || box.min.y > 66) continue
    tris.push({ q, box, index })
  }
})
console.log('static triangles on approach', tris.length)
const q = machine(35, { uniforms: { dirt: { value: null } } }, 1)
// Intersect the static mesh with oriented bounds around each actual
// moving assembly, allowing room for decorative fittings.
function approach(j, yaw, base) {
  const tick = 42093
  const e = {
    kind: 35,
    pos: [0, 0],
    face: [0, 1],
    phase: 1,
    change: 0,
    id: 2277,
    pattern: null,
    charge: 0,
    aim: [0, 1],
    break_left: 0,
  }
  const w = { tick, since: 42093, enemies: [e], hazards: [] }
  const join = entryFraction(j / 150)
  q.root.rotation.y = yaw * join
  q.root.position.set(yaw * join, 0, join * 0.4)
  q.update(e, w, tick, base + j / 30, j / 150)
  q.root.updateMatrixWorld(true)
  const shipBox = new Box3(),
    intrusions = {},
    parts = []
  q.root.traverseVisible((part) => {
    if (!part.isMesh || part.geometry.isInstancedBufferGeometry) return
    const geom = part.geometry
    if (!geom.boundingBox) geom.computeBoundingBox()
    const b = geom.boundingBox.clone().applyMatrix4(part.matrixWorld).expandByScalar(0.29)
    parts.push({
      b,
      local: geom.boundingBox.clone().expandByScalar(0.27),
      from: part.matrixWorld.clone().invert(),
    })
    shipBox.union(b)
  })
  for (const { q: t, box, index } of tris) {
    if (!shipBox.intersectsBox(box)) continue
    for (const { b, local, from } of parts) {
      if (!b.intersectsBox(box)) continue
      const localTri = t.clone()
      for (const p of [localTri.a, localTri.b, localTri.c]) p.applyMatrix4(from)
      if (local.intersectsTriangle(localTri)) {
        if (!intrusions[index]) intrusions[index] = new Box3()
        intrusions[index].union(box)
      }
    }
  }
  const show = (b) => [...b.min.toArray(), ...b.max.toArray()].map((v) => Math.round(v)).join(',')
  assert.equal(
    Object.keys(intrusions).length,
    0,
    'Dock collision at ' + j + ' ' + Object.values(intrusions).map(show)
  )
}
assert(tris.length > 10000)
const cases = [
  [-0.2, 1405],
  [0, 1438],
  [0.2, 1152.7],
]
for (let [yaw, base] of cases) for (let i = 0; i <= 150; i++) approach(i, yaw, base)
console.log(cases.length * 151, 'clear approaches')
h.dispose()

const cam = new PerspectiveCamera(57, 16 / 9, 0.12, 2100)
const rig = new CameraRig(cam)
for (let i = 0; i < 6; i++) {
  let nearest = Infinity
  for (let j = 0; j <= 600; j++) {
    rig.cinematic(i, j / 600, null, 1 / 120)
    const { x, y, z } = cam.position
    assert(y > 1 && Math.hypot(x, z) < 51)
    for (let u of [-5, 0, 5]) nearest = Math.min(nearest, Math.hypot(x - u, z - 29))
  }
  console.log(i, nearest.toFixed(2), 'metres from crew')
  assert(nearest > 4.5)
}
