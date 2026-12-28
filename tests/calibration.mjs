// Follow the angle of each measuring strip across seams in the terrain.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { map, elevation, pavement } from '../web/ground.js'
import { scales } from '../web/calibration.js'
await elevation(async (path) => new Response(await readFile('public/' + path)))
const { lines, stand, markers } = scales()
let samples = 0,
  high = -Infinity,
  near = Infinity
for (const b of [lines, stand]) for (const data of [b.p, b.n, b.c]) assert(data.every(Number.isFinite))
for (let j = 0; j < lines.p.length; j += 9) {
  for (let a = 0; a <= 4; a++)
    for (let b = 0; b <= 4 - a; b++) {
      const at = (k) => (lines.p[j + k] * (4 - a - b) + lines.p[j + 3 + k] * a + lines.p[j + 6 + k] * b) / 4
      const h = at(1) - pavement(at(0), at(2))
      high = Math.max(high, h)
      samples++
    }
}
for (const [x, h, z] of markers) {
  assert.equal(h, pavement(x, z))
  for (const pair of map.rails) for (const [a, b] of pair) near = Math.min(near, Math.hypot(a - x, b - z))
}
assert(high > 0.08 && high <= 0.3)
assert(markers.length >= 29 && near >= 15)
console.log(
  samples,
  'strip samples, highest relief',
  high.toFixed(3),
  'm,',
  markers.length,
  'markers, nearest pad',
  near.toFixed(2),
  'm'
)
