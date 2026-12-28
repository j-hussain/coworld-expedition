// Estimate running clearances of the Precipia equipment. Project each
// moving surface around its altitude axis through the specified travel.
// Probe the resulting swept volume with the surveyed supports, wiring and
// nearby masonry in the same coordinate system. Ignore only bearing seats.
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { Group, Matrix4, Vector3, Sphere } from 'three'
import { elevation, map } from '../web/ground.js'
import { receiver } from '../web/astrometry.js'
import { civilWorks } from '../web/monuments.js'
await elevation(async (path) => new Response(await readFile('public/' + path)))

const scene = new Group(),
  animated = []
civilWorks(scene, {}, animated, [], [])
scene.updateMatrixWorld(true)
const pos = new Vector3(),
  copies = [new Vector3(), new Vector3(), new Vector3()]
let checks = 0
const n = 180,
  layers = 180,
  half = 90,
  step = (Math.PI * 2) / layers
const sector = (angle) => ((Math.floor(angle / step) % layers) + layers) % layers
// Cache the outer radius in every angular section through the shaft.
function section(u, v, w) {
  return Math.round(half * Math.abs(u)) * layers + sector(Math.atan2(w, v))
}

function probe(mesh, frame, visit) {
  const { position } = mesh.geometry.attributes
  const transform = frame.clone().multiply(mesh.matrixWorld)
  const data = position.array
  if (
    !mesh.geometry.boundingSphere
      .clone()
      .applyMatrix4(transform)
      .intersectsSphere(new Sphere(new Vector3(), 1.48))
  )
    return
  for (let i = 0; i < data.length; i += 9) {
    const [a, b, c] = copies
    for (let j = 0; j < 3; j++) copies[j].fromArray(data, i + 3 * j).applyMatrix4(transform)
    if (
      Math.min(a.x, b.x, c.x) > 1.21 ||
      Math.max(a.x, b.x, c.x) < -1.21 ||
      Math.min(a.y, b.y, c.y) > 1.27 ||
      Math.max(a.y, b.y, c.y) < -1.27 ||
      Math.min(a.z, b.z, c.z) > 1.27 ||
      Math.max(a.z, b.z, c.z) < -1.27
    )
      continue
    const k = Math.ceil(Math.max(a.distanceTo(b), a.distanceTo(c), b.distanceTo(c)) / 0.023) + 1
    for (let j = 0; j <= k; j++)
      for (let l = 0; l <= k - j; l++) {
        pos
          .copy(a)
          .multiplyScalar((k - j - l) / k)
          .addScaledVector(b, j / k)
          .addScaledVector(c, l / k)
        visit(pos.x, pos.y, pos.z)
        checks++
      }
  }
}
let failures = 0
for (let desc of map.landmarks) {
  const [kind, x, z] = desc
  if (!['dish', 'array', 'lens'].includes(kind)) continue
  const root = scene.children[0].children.find((v) => v.position.x === x && v.position.z === z)
  const carrier = root.children[0]
  const { radius, pivot } = receiver(desc)
  const surface = carrier.children.at(-1)
  const coords = carrier.matrixWorld.clone().invert()
  const outer = new Float32Array(n * layers)
  const [centre, width] =
    kind === 'array' ? [-0.33, 0.55] : kind === 'dish' ? [-0.643, 0.39] : [-0.434, 0.361]
  const lo = Math.floor((centre - width) / step),
    hi = Math.ceil((centre + width) / step)
  probe(surface, coords, (u, v, w) => {
    const a = Math.atan2(w, v),
      r = Math.hypot(v, w)
    for (let j = lo; j <= hi; j++) {
      const idx = layers * Math.round(half * Math.abs(u)) + sector(a + j * step)
      outer[idx] = Math.max(outer[idx], r)
    }
  })
  if (kind === 'array') {
    let limit = 0
    const rotor = carrier.children[0]
    probe(rotor.children[0], rotor.matrixWorld.clone().invert(), (u, v, w) => {
      // The drive stubs are designed to run through the sleeve bearing.
      if (Math.hypot(u, w) > 0.114) limit = Math.max(limit, Math.hypot(u, v, w))
    })
    let gap = Infinity
    probe(surface, coords, (u, v, w) => {
      if (Math.hypot(u, w) > 0.114) gap = Math.min(gap, Math.hypot(u, v, w) - limit)
    })
    console.log(x, 'central gimbal', +(gap * radius).toFixed(2), 'm')
    assert(gap * radius > 0.1, 'Inner gimbal intersects outer ring')
  }
  const tx = new Matrix4()
    .makeScale(1 / radius, 1 / radius, 1 / radius)
    .multiply(new Matrix4().makeTranslation(0, -pivot, 0))
    .multiply(root.matrixWorld.clone().invert())
  let minimum = Infinity,
    violations = 0,
    hits = []
  scene.traverse((m) => {
    if (!m.geometry || m === surface || m.parent.parent === carrier) return
    let worst = Infinity,
      hit = null
    probe(m, tx, (u, v, w) => {
      const r = Math.hypot(v, w)
      if (Math.abs(u) > 0.93 && r < 0.18) return
      const extent = outer[section(u, v, w)]
      if (!extent) return
      const margin = (r - extent) * radius
      if (margin < worst) {
        worst = margin
        hit = [u, v, w].map((i) => +i.toFixed(3))
      }
      if (margin < 0.064) violations++
      minimum = Math.min(minimum, margin)
    })
    if (worst < 0.064)
      hits.push({ tris: m.geometry.attributes.position.count / 3, point: hit, worst: +worst.toFixed(3) })
  })
  console.log(x, z, kind, 'altitude bearing', +minimum.toFixed(3), 'm', hits.length ? hits : '')
  failures += violations
}
console.log(checks, 'samples')
assert.equal(failures, 0)
