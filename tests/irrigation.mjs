import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Group } from 'three'
import { outlets } from '../web/mills.js'
import { Form } from '../web/form.js'
import { elevation, pavement, pathDistance, flood, map } from '../web/ground.js'
import { fieldRuns, runDistance, surveyRuns } from '../web/irrigation.js'

await elevation(async (file) => new Response(await readFile('public/' + file)))
const g = new Group(),
  water = new Form(),
  stone = {},
  reeds = {}
const show = fieldRuns(g, stone, water, pavement, pathDistance, reeds)
let total = 0,
  high = 0,
  clear = Infinity
for (let run of surveyRuns()) {
  for (let i = 0; i < run.length; i++) {
    const { x, z, u, v } = run[i]
    assert(runDistance(x, z) < -0.17)
    assert.equal(flood(x, z), pavement(x, z) + 0.105)
    assert(Math.abs(Math.hypot(u, v) - 1) < 1e-6)
    if (i) total += Math.hypot(x - run[i - 1].x, z - run[i - 1].z)
    clear = Math.min(clear, Math.hypot(x - map.night[1][0], z - map.night[1][1]))
  }
}
assert.equal(surveyRuns().length, 11)
assert(total > 2100)
assert(clear > 43)
for (let mesh of g.children) {
  const { position, pigment } = mesh.geometry.attributes
  assert(position.array.every(Number.isFinite))
  assert(position.count > 0)
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      z = position.getZ(i)
    assert(x > 23 && z < -23 && x < 480 && z > -480)
    if (mesh.material === stone) {
      high = Math.max(high, position.getY(i) - pavement(x, z))
      assert(pigment.array[4 * i + 3] < 19)
    } else assert.equal(mesh.material, reeds)
  }
}
assert(high < 0.51)
let worst = 0
for (let x = 70; x < 480; x += 20)
  for (let z = -472; z < 0; z += 20) {
    show(x, z)
    const count = g.children.reduce(
      (n, m) => (m.visible ? n + m.geometry.attributes.position.count / 3 : n),
      0
    )
    worst = Math.max(worst, count)
  }
const ports = map.landmarks.flatMap(([k, x, z, r]) =>
  k === 'pump' || k === 'mill' ? outlets(x, z, r, 0) : []
)
assert.equal(ports.length, 20, 'Two lines terminate at the fields by the camp and cache')
assert(worst < 100000)
const waterGeo = water.geometry()
for (let attr of Object.values(waterGeo.attributes)) assert(attr.array.every(Number.isFinite))
console.log(
  Math.round(total),
  'm on',
  surveyRuns().length,
  'runs. Bank relief',
  high.toFixed(3),
  'm. Night clearance',
  clear.toFixed(2),
  'm.',
  waterGeo.attributes.position.count / 3,
  'water and up to',
  worst,
  'bank and plant triangles'
)
