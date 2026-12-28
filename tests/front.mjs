// Surveyed edge of the closing storm. A delayed render may interpolate
// one decision interval, but must never advance through future decisions.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Vector2 } from 'three'
import { elevation, ground, map } from '../web/ground.js'
import { frontRadius, frontMesh, traceFront } from '../web/weather.js'

await elevation(async (p) => new Response(await readFile('public/' + p)))
let samples = 0
for (const [start, seconds] of [
  [110, 10],
  [1220, 79],
  [1220, 135],
]) {
  const duration = seconds * 30
  const edge = (remaining) => 45 + (start - 45) * (Math.max(0, remaining) / duration) ** 2
  for (let remaining = 0; remaining <= duration; remaining++) {
    const state = { closing: true, remaining, radius: Math.fround(edge(remaining)) }
    for (const delay of [-3, 0, 0.5, 1, 1.25, 2.5, 3, 60]) {
      const expected = edge(remaining - Math.max(0, Math.min(3, delay)))
      assert(Math.abs(frontRadius(state, delay) - expected) < 0.0001)
      samples++
    }
  }
}
assert.equal(frontRadius({ closing: false, remaining: 100, radius: 1220 }, 3), 1220)
const mesh = frontMesh()
const { position, shore } = mesh.attributes
const n = position.count / 2
assert(n >= 513)
for (const [x, z] of map.night) {
  for (const radius of [1220, 405, 218, 107, 62, 45]) {
    const revision = shore.version
    traceFront(mesh, new Vector2(x, z), radius)
    assert(shore.version > revision)
    for (let i = 0; i < n; i++) {
      const a = (2 * Math.PI * i) / (n - 1)
      const h = ground(x + radius * Math.sin(a), z + radius * Math.cos(a))
      assert(Math.abs(shore.getX(i) - h) < 0.001)
      assert.equal(shore.getX(i + n), shore.getX(i))
      samples++
    }
    assert.equal(shore.getX(0), shore.getX(n - 1))
  }
}
mesh.dispose()
console.log(samples, 'storm radius and contour samples passed')
