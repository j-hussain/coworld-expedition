import { strict as assert } from 'node:assert'
import { readFile } from 'node:fs/promises'
import { machine, machineCount } from '../web/machines/catalog.js'
import { loadShells, mill } from '../web/machines/milled.js'

const mat = { uniforms: { dirt: { value: null } } },
  finish = {}
const read = (path) => readFile('public/' + path).then((file) => new Response(file))
await loadShells(read)
let count = 0,
  processed = 0,
  ao = 0,
  normal = 0
for (let id = 0; id < machineCount; id++) {
  const q = machine(id, mat, id % 3)
  const present = new Map()
  q.root.traverse((o) => {
    if (o.isMesh && o.material === mat) present.set(o, o.geometry.attributes.normal.array.slice())
  })
  assert(present.size > 0)
  const start = performance.now()
  assert.equal(mill(q, finish), present.size)
  processed += performance.now() - start
  for (const [o, prior] of present) {
    const { position, ambient, pigment, edge, normal: n } = o.geometry.attributes
    assert.equal(ambient.count, position.count)
    assert.equal(n.count, position.count)
    assert.equal(edge.count, position.count)
    assert.equal(o.material, finish)
    for (let i = 0; i < n.count; i++) {
      const k = i * 3,
        f = pigment.array[i * 4 + 3]
      if (f >= 19 && f <= 22) {
        assert.deepEqual(n.array.subarray(k, k + 3), prior.subarray(k, k + 3))
      } else if (
        n.array[k] !== prior[k] ||
        n.array[k + 1] !== prior[k + 1] ||
        n.array[k + 2] !== prior[k + 2]
      ) {
        normal++
      }
      if (ambient.array[i] !== 255) ao++
      const r = edge.array[k + (i % 3)]
      assert(r > 0)
      count++
    }
  }
}
assert(ao > count * 0.5)
assert(normal > count * 0.15)
console.log(
  machineCount +
    ' machines, ' +
    count +
    ' vertices, ' +
    ao +
    ' occluded, ' +
    normal +
    ' softened, ' +
    processed.toFixed(1) +
    ' ms CPU unpacking all parts'
)
