// Mineral seams follow the branch through every turn. Neither triangle
// should interpolate from the last stripe through the rest of the trunk.
import assert from 'node:assert/strict'
import { Form, random } from '../web/form.js'
import { timber, tendril } from '../web/roots.js'

const path = [
  [-2, 0, -1],
  [0, 3, 0],
  [1, 4, 2],
  [0, 6, 2],
  [-2, 7, 3],
]
for (const sculpture of [timber, tendril]) {
  const build = () => {
    const b = new Form()
    sculpture(b, path, 1.04, 0xbb915a, random(114))
    return b
  }
  const b = build()
  assert.deepEqual(build().c, b.c)
  assert(b.p.every(Number.isFinite))
  const seams = new Map()
  let count = 0
  for (let i = 0; i < b.c.length; i += 12) {
    if (b.c[i + 3] !== 35) continue
    count++
    const row = [i, i + 4, i + 8]
    const uv = (coord) => row.map((v) => b.c[v + coord])
    assert.deepEqual(uv(3), [35, 35, 35])
    for (const q of [1, 2]) {
      const width = Math.max(...uv(q)) - Math.min(...uv(q))
      assert(width >= 1 && width <= (q === 1 ? 29 : 16))
    }
    for (const j of row) {
      const u = b.c[j + 1],
        v = b.c[j + 2]
      if (u === 0 || u === 255) {
        const start = (j / 4) * 3
        const point = b.p.slice(start, start + 3)
        if (seams.has(v)) assert.deepEqual(point, seams.get(v))
        else seams.set(v, point)
      }
    }
  }
  assert.equal(seams.size, 17)
  assert.equal(count, 16 * 2 * (sculpture === timber ? 11 : 9))
  console.log(sculpture.name, count, 'triangles across', seams.size, 'sections')
}
