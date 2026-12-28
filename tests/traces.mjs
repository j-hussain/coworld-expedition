import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Group, Vector3 } from 'three'
import { elevation, flood, floorAt } from '../web/ground.js'
import { Traces } from '../web/traces.js'

await elevation(async (path) => new Response(await readFile('public/' + path)))
const scene = new Group()
const tracks = new Traces(scene, { u: { dirt: {}, night: { value: 0 } } })
const rig = { root: { position: new Vector3() } }
const p = { class: 0, hp: 94, drop: 0, lift: 0 }
const tick = (x, z, t) => {
  rig.root.position.set(x, floorAt(x, z), z)
  tracks.add(rig, p, 0, t, false)
}
tick(162.46, 95.47, 30)
tick(162.84, 95.47, 31)
const uid = tracks.head
assert(uid > 2 && tracks.cursor === 0)
for (let i = 0; i < uid; i++) {
  const y = tracks.source.getY(i)
  const vy = tracks.motion.getY(i)
  const end = (2 * vy) / 9.81
  assert(Math.abs(y - flood(162.84, 95.47) - 0.024) < 1e-5)
  assert(vy > 0.1 && vy < 3)
  assert(end > 0 && end < 0.63)
  assert(tracks.source.getW(i) >= 30 && tracks.source.getW(i) <= 31)
  assert(tracks.motion.getW(i) < 0)
}
tracks.clear()
tick(362, 311, 41)
tick(362.48, 311, 42)
tick(362.98, 311, 43)
assert.equal(tracks.cursor, 2)
assert.equal(tracks.head, 4)
for (let i = 0; i < 4; i++) assert(tracks.motion.getW(i) > 0)
p.lift = 1
tick(363.46, 311, 44)
assert.equal(tracks.paths[0], null)
assert.equal(tracks.cursor, 2)
p.lift = 0
for (let i = 0; i < 3100; i++)
  tick(360 + 2.79 * Math.sin(i * 0.239), 320 + 2.79 * Math.cos(i * 0.239), i + 44)
for (let attr of [tracks.source, tracks.motion, tracks.band, tracks.ink, tracks.pos]) {
  assert(attr.array.every(Number.isFinite))
}
assert(tracks.cursor * 6 < tracks.pos.count)
assert(tracks.head < tracks.motion.count)
tracks.animate([rig, rig, rig], { stage: 'day2', team: [p, p, p] }, 1, true)
assert(!tracks.puffs.visible && !tracks.marks.visible)
assert.equal(tracks.cursor + tracks.head, 0)
console.log(
  uid,
  'ballistic wake samples, dry tread offsets, launch suppression, bounded buffers and rewind reset'
)
