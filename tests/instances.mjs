// Movement across a turf cell used to send all sixteen transform arrays
// even in regions where most were empty. Check the exact ranges on a
// warm renderer, including return visits and changes of density.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Group, MeshBasicMaterial, DynamicDrawUsage } from 'three'
import { terrain, elevation } from '../web/ground.js'
import { verge } from '../web/foliage.js'
import { grades } from '../web/quality.js'

await elevation(async (file) => new Response(await readFile('public/' + file)))
const root = new Group()
const material = new MeshBasicMaterial()
const move = terrain(root, material)
const vergePlants = verge(root, material)
const streams = []
root.traverse((mesh) => {
  if (mesh.isInstancedMesh) streams.push(mesh)
})
assert.equal(streams.length, 22)
const meadow = streams.slice(0, 16)
let total = 0,
  full = 0,
  updates = 0
const last = new Map()
const sites = []
for (const grade of grades) {
  for (const [x, z, region] of [
    [205, 123, 3],
    [190, 133, 3],
    [-190, -330, 0],
    [198, -173, 1],
    [-286, 132, 2],
    [31, -22, null],
    [205, 123, 3],
  ]) {
    const before = streams.map((m) => m.instanceMatrix.version)
    move(x, z, grade.grass, sites)
    vergePlants(x, z, grade.grass)
    let bytes = 0
    for (const [i, m] of streams.entries()) {
      const buffer = m.instanceMatrix
      assert.equal(buffer.usage, DynamicDrawUsage)
      assert.equal(m.visible, m.count > 0)
      assert(m.count < buffer.count)
      if (i < 16 && region != null && Math.floor(i / 4) !== region) assert(!m.visible)
      if (m.visible) {
        assert.deepEqual(buffer.updateRanges, [{ start: 0, count: 16 * m.count }])
        assert.equal(buffer.version, before[i] + 1)
        assert(buffer.array.subarray(0, m.count * 16).every(Number.isFinite))
      } else {
        assert.equal(buffer.version, before[i])
        assert.equal(buffer.updateRanges.length, 0)
      }
      bytes += m.count * 64
      full += buffer.array.byteLength
      buffer.clearUpdateRanges()
    }
    assert(bytes > 0)
    if (region === 3) assert(bytes < 250000)
    total += bytes
    updates++
    const versions = streams.map((m) => m.instanceMatrix.version)
    const counts = meadow.map((m) => m.count)
    const key = [grade.grass, x, z].join(',')
    if (last.has(key)) assert.deepEqual(last.get(key), counts)
    last.set(key, counts)
    move(x, z, grade.grass, sites)
    vergePlants(x, z, grade.grass)
    assert.deepEqual(
      streams.map((m) => m.instanceMatrix.version),
      versions
    )
  }
}
console.log(updates, 'region updates,', total, 'transform bytes,', full, 'bytes at full capacity')
