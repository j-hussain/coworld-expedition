// Use the exact triangle diagonal, rise and wave envelope of surface.js.
// Include the two oblique views that once crossed the surface in Monuma.
import { PerspectiveCamera, Vector3 } from 'three'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { elevation, flood, pavement, ground, floorAt } from '../web/ground.js'
import { CameraRig } from '../web/camera.js'
import { PI } from '../web/form.js'

await elevation(async (path) => new Response(await readFile('public/' + path)))
global.innerHeight = 900
function crest(x, z) {
  if (x < 24 || x > 296 || z < 24 || z > 296) return -Infinity
  const X = Math.min(288, Math.floor(x / 8) * 8),
    Z = Math.min(288, Math.floor(z / 8) * 8),
    u = (x - X) / 8,
    v = (z - Z) / 8
  const a = flood(X, Z),
    b = flood(X + 8, Z),
    c = flood(X, Z + 8),
    d = flood(X + 8, Z + 8)
  const h = u + v <= 1 ? (1 - u - v) * a + u * b + v * c : (u + v - 1) * d + (1 - u) * c + (1 - v) * b
  return h + 0.032
}
const camera = new PerspectiveCamera(57, 16 / 9, 0.17, 2300)
const rig = new CameraRig(camera)
const root = { position: new Vector3() }
const s = { kind: 'player', vantage: 0, tick: 24960 }
const w = { stage: 'day2', since: 20105, enemies: [], team: [{ lift: 0, velocity: [4, 0] }] }
let least = Infinity,
  minimum = Infinity,
  shots = 0,
  deep = 0
function check(x, z, yaw, zoom, tilt = -0.129) {
  const pos = root.position.set(x, floorAt(x, z), z)
  rig.reset()
  rig.yaw = yaw
  rig.pitch = tilt
  rig.zoom = zoom
  rig.manual = 4
  rig.play(s, w, [{ root }], new Map(), 310, 1 / 60)
  const eye = camera.position
  const lens = eye.y - crest(eye.x, eye.z)
  assert(lens > 0.31, 'lens under water at ' + [x, z, yaw, zoom, tilt])
  least = Math.min(least, lens)
  for (let i = 1; i <= 12; i++) {
    const t = i / 12
    const h = eye.y + (pos.y + 1.11 - eye.y) * t
    const gap = h - crest(eye.x + (x - eye.x) * t, eye.z + (z - eye.z) * t)
    assert(gap > 0.261, 'sightline enters water at ' + [x, z, yaw, zoom, tilt, t, gap])
    minimum = Math.min(minimum, gap)
  }
  shots++
}
for (const yaw of [-2.580408, -1.738132]) check(162.46, 95.47, yaw, 10.34, -0.128)
for (let x = 24; x < 296; x++)
  for (let z = 24; z < 296; z++) {
    const y = crest(x, z),
      d = y - Math.min(ground(x, z), pavement(x, z))
    deep = Math.max(d, deep)
    if (x % 4 || z % 4 || d < -0.1) continue
    for (let j = 0; j < 12; j++)
      for (const zoom of [5.86, 10.34, 32])
        for (const tilt of [-0.129, -0.437, -0.889]) check(x, z, (j * PI) / 6, zoom, tilt)
  }
assert(deep < 0.73)
console.log(
  shots,
  'views. Minimum lens clearance',
  least.toFixed(3),
  'm, sightline',
  minimum.toFixed(3),
  'm, deepest crest',
  deep.toFixed(3),
  'm'
)
