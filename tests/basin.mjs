import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { elevation, ground, terrainIndices } from '../web/ground.js'
import { escarpment } from '../web/basin.js'

await elevation(async (path) => new Response(await readFile('public/' + path)))
function perimeter(index, coord) {
  const edges = new Map()
  let area = 0
  for (let k = 0; k < index.length; k += 3) {
    const a = index[k],
      b = index[k + 1],
      c = index[k + 2]
    const [x, y] = coord(a),
      [u, v] = coord(b),
      [q, r] = coord(c)
    const measure = (v - y) * (q - x) - (u - x) * (r - y)
    assert(measure > 0, 'All triangles must face up')
    area += measure * 0.5
    for (let [from, to] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      const key = Math.min(from, to) + ':' + Math.max(from, to)
      const edge = edges.get(key)
      if (edge) {
        assert(edge.length === 2 && edge[0] === to && edge[1] === from, 'Interior edge must cancel once')
        edge.length = 0
      } else edges.set(key, [from, to])
    }
  }
  const boundary = [...edges.values()].filter((e) => e.length)
  return { boundary, area }
}
const { fine, coarse } = terrainIndices()
const coords = (i) => [i % 41, Math.floor(i / 41)]
const near = perimeter(fine, coords),
  far = perimeter(coarse, coords)
assert.equal(near.area, 1600)
assert.equal(far.area, near.area)
assert.equal(near.boundary.length, 160)
assert.deepEqual(near.boundary.sort(), far.boundary.sort())
const edge = escarpment()
const p = edge.attributes.position
const { boundary } = perimeter(edge.index.array, (i) => [p.getX(i), p.getZ(i)])
assert.equal(boundary.length, 1920 * 2)
let exterior = 0,
  field = 0
for (const [a, b] of boundary) {
  const x = p.getX(a),
    z = p.getZ(a),
    y = p.getY(a)
  if (Math.max(Math.abs(x), Math.abs(z)) === 480) {
    field++
    assert.equal(Math.hypot(x - p.getX(b), z - p.getZ(b)), 2)
    assert(Math.abs(ground(x, z) - y) < 0.0001)
  } else {
    exterior++
    assert(Math.hypot(x, z) > 666 && y < -97)
  }
}
assert.equal(exterior, 1920)
assert.equal(field, 1920)
console.log(
  'Continuous terrain,',
  fine.length / 3,
  'or',
  coarse.length / 3,
  'triangles per tile and',
  field,
  'survey edges'
)
