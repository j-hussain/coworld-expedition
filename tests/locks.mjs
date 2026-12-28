// Confirm the visual gate framing matches the blocking columns in the
// survey. Compare both levels of detail, including their exact swap point.
import { strict as assert } from 'node:assert'
import { readFile } from 'node:fs/promises'
import { Group } from 'three'
import { elevation, map, pavement } from '../web/ground.js'
import { locks } from '../web/locks.js'
globalThis.fetch = async (f) => new Response(await readFile('public/' + f))
await elevation()
const g = new Group(),
  tick = locks(g, {})
const detailed = g.children.filter((o) => o.name.startsWith('lock-'))
const supports = map.landmarks.filter(([type]) => type === 'abutment')
assert.equal(detailed.length, 8)
assert.equal(supports.length, 32)
const matched = new Set()
for (const mesh of detailed) {
  const v = mesh.geometry.attributes.position.array
  assert(v.every(Number.isFinite))
  const { center } = mesh.geometry.boundingSphere
  const cx = Math.round(center.x),
    cz = Math.round(center.z)
  assert(Math.min(Math.abs(cx), Math.abs(cz)) <= 1)
  const nearby = supports.filter(([, x, z]) => Math.hypot(x - cx, z - cz) < 21.5)
  assert.equal(nearby.length, 4)
  for (const p of nearby) {
    const [, x, z, , h] = p
    let high = -Infinity,
      dist = Infinity
    for (let i = 0; i < v.length; i += 3) {
      const d = Math.hypot(x - v[i], z - v[i + 2])
      if (d < 1.573) high = Math.max(high, v[i + 1])
      if (v[i + 1] > 1.6) dist = Math.min(dist, d)
    }
    assert(high >= h - 0.028 && high <= h + 1.78, `Support at ${x},${z} height ${high} vs ${h}`)
    assert(dist < 1.5)
    matched.add(p)
  }
  const axial = Math.abs(cx) > Math.abs(cz)
  const mid = map.bridges.find((a) => Math.abs(a - (axial ? cx : cz)) < 2)
  assert(mid)
  for (let i = 0; i < v.length; i += 3) {
    const x = v[i],
      z = v[i + 2],
      y = v[i + 1],
      cross = (axial ? x : z) - mid
    if (Math.abs(cross) > 3.8) continue
    assert(y < 0.31 || y > 5.42, `Blocked road at ${x},${y},${z}`)
    if (y >= 0 && y < 0.31) assert(Math.abs(pavement(x, z) - y) < 0.24)
  }
}
assert.equal(matched.size, 32)
let maximum = 0
for (let x = -480; x <= 480; x += 12)
  for (let z = -480; z <= 480; z += 12) {
    tick(x, z)
    let triangles = 0
    for (const o of g.children) if (o.visible) triangles += o.geometry.attributes.position.count / 3
    maximum = Math.max(maximum, triangles)
  }
assert(maximum < 80000, `${maximum} visible triangles`)
const count = (id) => g.children.filter((o) => o.visible && o.name === id).length
for (let d of [132.999, 133, 133.001]) {
  tick(d, -317)
  assert.equal(count('lock-0--317'), +(d < 133))
  assert.equal(
    g.children.filter(
      (o) => o.visible && o.name === 'far-lock' && o.geometry.boundingSphere.center.z < -290
    ).length,
    +(d >= 133)
  )
}
console.log('8 gates and 32 supports, maximum ' + maximum + ' triangles before frustum culling')
