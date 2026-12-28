// Sample the fallen paving between vertices too. No decorative masonry
// should rise above a chassis, creep into the boss apron or hide a lane.
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { Form, PI, random, STONE, BRASS, WET } from '../web/form.js'
import { elevation, map, pavement, pathDistance } from '../web/ground.js'
import { debris, rampart } from '../web/quays.js'
import { terminus, terraces, outfall } from '../web/waterfront.js'

await elevation(async (path) => new Response(await readFile('public/' + path)))
const b = new Form()
debris(() => b)
let peak = 0,
  clear = 1e4,
  road = 1e4,
  samples = 0
const [x, z] = map.night[3]
for (let j = 0; j < b.p.length; j += 9) {
  const f = b.c[(j / 3) * 4 + 3]
  if (![STONE, BRASS, WET].includes(f)) continue
  const n = 4
  for (let k = 0; k <= n; k++)
    for (let l = 0; l <= n - k; l++) {
      const axis = (a) => (b.p[a + j] * k + b.p[a + j + 3] * l + b.p[a + j + 6] * (n - k - l)) / n
      const u = axis(0),
        v = axis(2)
      peak = Math.max(peak, axis(1) - pavement(u, v))
      clear = Math.min(clear, Math.hypot(x - u, z - v))
      road = Math.min(road, pathDistance(u, v))
      samples++
    }
}
console.log(
  samples,
  'samples, paving',
  peak.toFixed(3),
  'm. Night clearance',
  clear.toFixed(1),
  'm, road',
  road.toFixed(1),
  'm'
)
assert(samples > 1e5)
assert(peak < 0.6)
assert(clear > 49)
assert(road > 3.8)

for (let [X, Z, rot, fn] of [
  [649, 246, -PI * 0.5, terminus],
  [259, 593, PI, terraces],
  [554, 551, -0.75 * PI, outfall],
  [0, 0, 0, rampart],
]) {
  const b = new Form()
  b.at([X, 0, Z], rot, () => fn(b, random(723)))
  let reach = Infinity
  for (let j = 0; j < b.p.length; j += 9) {
    assert(b.p.slice(j, j + 9).every(Number.isFinite))
    const nearest = (i) => Math.min(b.p[j + i], b.p[j + i + 3], b.p[j + i + 6])
    const diagonal = Math.min(...[0, 3, 6].map((k) => (b.p[j + k] + b.p[j + k + 2]) * 0.5))
    reach = Math.min(reach, Math.max(nearest(0), nearest(2), diagonal) - 480)
  }
  console.log(fn.name, b.p.length / 9, 'triangles, minimum distance off map', reach.toFixed(3), 'm')
  assert(reach > 3.4)
}
