// The mechanical region bit can change in a metre. The light should vary
// continuously even if replay playback starts right on that boundary.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Group, MeshBasicMaterial } from 'three'
import { elevation, region, terrain } from '../web/ground.js'
import { climate } from '../web/light.js'
import { civilWorks } from '../web/monuments.js'
import { nightWorks } from '../web/nightworks.js'
import { sedimentMap } from '../web/sediment.js'
import { loadSkylight, applySkylight, indexStone } from '../web/skylight.js'

function air(x, z, dawn, night) {
  const out = new Float32Array(19)
  climate(region(x, z), { x, z }, dawn, night, out)
  assert(out.every(Number.isFinite))
  assert(out[18] > 100)
  return out
}
for (const [dawn, night] of [
  [0, 0],
  [1, 0],
  [0, 1],
  [0.52, 0.19],
]) {
  for (const offset of [-360, 0, 360]) {
    for (const across of [(d) => air(d, offset, dawn, night), (d) => air(offset, d, dawn, night)]) {
      const a = across(-0.001),
        b = across(0.001)
      assert(a.every((v, i) => Math.abs(v - b[i]) < 0.005))
    }
  }
}
assert.notDeepEqual(air(-240, -240, 0, 0), air(240, 240, 0, 0))
assert.notDeepEqual(air(0, 0, 1, 0), air(0, 0, 0, 1))

const load = (f) => new Response(readFileSync('public/' + f))
await elevation(load)
await loadSkylight(load)
const runoff = await sedimentMap(load)
assert.equal(runoff.image.data.length, 1920 * 1920 * 2)

const field = new Group(),
  material = new MeshBasicMaterial()
terrain(field, material)
civilWorks(field, material, [], [], [])
nightWorks(field, material, [], [])
field.updateMatrixWorld(true)
const batches = []
field.traverse((mesh) => {
  if (mesh.userData.permanent) batches.push(mesh.geometry)
})
const initial = batches.map((g) => g.attributes.pigment.array.slice())
applySkylight(field)

let input = 0,
  output = 0,
  shaded = 0
for (const [batch, geometry] of batches.entries()) {
  const { pigment } = geometry.attributes
  assert(pigment.version > 0, 'Missing lighting on batch ' + batch)
  const prior = initial[batch]
  for (let i = 0; i < prior.length; i += 4) {
    const ink = pigment.array
    if (ink[i + 3] !== prior[i + 3]) assert.fail('Surface material changed')
    if (ink[i] !== prior[i]) shaded++
  }
  if (geometry.index) continue
  const original = geometry.clone()
  input += original.attributes.position.count
  indexStone(geometry)
  output += geometry.attributes.position.count
  if (!geometry.index) continue
  // Expand every uploaded triangle again to check order and material seams.
  assert.equal(geometry.index.count, original.attributes.position.count)
  for (const [key, attr] of Object.entries(original.attributes)) {
    const compact = geometry.attributes[key]
    for (let i = 0; i < attr.count; i++) {
      const j = geometry.index.array[i]
      for (let k = 0; k < attr.itemSize; k++) {
        if (attr.array[i * attr.itemSize + k] !== compact.array[j * compact.itemSize + k])
          assert.fail(key + ' mismatch at vertex ' + i)
      }
    }
  }
}
assert(shaded > 0)
assert(output < input * 0.8)
console.log(
  batches.length,
  'batches,',
  shaded,
  'vertices shaded,',
  input - output,
  'duplicate corners removed'
)
