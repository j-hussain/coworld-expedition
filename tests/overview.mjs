// Evaluate projected points from real expeditions. No requirement that an
// overhead camera frame a partner at the other end of a region.
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { readFile } from 'node:fs/promises'
import { CameraRig } from '../web/camera.js'
import { elevation } from '../web/ground.js'
import { openEpisode } from '../tools/episode-reader.mjs'
await elevation(async (path) => new Response(await readFile('public/' + path)))
global.innerHeight = 900
const root = (a) => ({ root: { position: new Vector3(a.pos[0], a.height, a.pos[1]) } })
const speed = +process.env.PLAY || 0
const stride = +(process.env.STEP || (speed ? speed * 0.5 : 30))
const sets = new Map()
const files = process.argv.slice(2)
for (const file of files) {
  const { results, tick } = await openEpisode(file)
  const rigs = {}
  for (let i = 0; i < results.ticks; i += stride) {
    const w = tick(i)
    const team = w.team.map(root)
    const enemy = w.enemies.find((e) => e.kind >= 20 && e.kind < 38)
    const enemies = new Map(enemy ? [[enemy.id, root(enemy)]] : [])
    for (const [key, aspect] of [
      ['wide', 16 / 9],
      ['square', 1],
      ['tall', 9 / 16],
    ]) {
      const name = key + (enemy ? 'Battle' : 'Field')
      const r = sets.get(name) ?? {
        name,
        n: 0,
        bad: 0,
        near: 0,
        cut: 0,
        covered: 0,
        selected: 0,
        boss: 0,
        zoom: 0,
      }
      sets.set(name, r)
      const rig = (speed && rigs[key]) || new CameraRig(new PerspectiveCamera(57, aspect, 0.17, 2300))
      const camera = rig.camera
      if (!speed || !rigs[key]) rig.reset('overview')
      rigs[key] = rig
      rig.yaw = -0.51 + (speed ? (i / stride) * 0.004 : ((i / stride) % 4) * Math.PI * 0.5)
      const vantage = speed ? files.indexOf(file) % 3 : ((i / stride) | 0) % 3
      const s = { kind: 'replay', watching: true, vantage, speed: speed || 1 }
      rig.play(s, w, team, enemies, i / 30, 1 / 60)
      r.n++
      r.zoom += camera.position.y - rig.look.y
      const off = ({ x, y, z }) => Math.abs(x) > 0.97 || Math.abs(y) > 0.97 || z >= 1 || z <= -1
      for (const [j, q] of team.entries()) {
        const point = q.root.position
        if (point.distanceTo(team[vantage].root.position) > 60) continue
        r.near++
        const v = point.clone()
        v.y += 0.84
        v.project(camera)
        if (off(v)) {
          r.cut++
          if (j === vantage) r.selected++
          r.example ??= {
            file,
            i,
            j,
            vantage,
            yaw: rig.yaw,
            view: v
              .toArray()
              .slice(0, 2)
              .map((n) => +n.toFixed(2)),
          }
        }
        if (v.y < -0.56 || v.y > (enemy ? 0.57 : 0.74) || Math.abs(v.x) > 0.86) r.covered++
        if (!Number.isFinite(v.x + v.y)) r.bad++
      }
      if (enemy) {
        const boss = enemies.get(enemy.id).root.position.clone()
        boss.y += 3
        if (off(boss.project(camera))) r.boss++
      }
    }
  }
}
assert(sets.size)
for (const r of sets.values()) {
  r.zoom = +(r.zoom / r.n).toFixed(1)
  console.log(JSON.stringify(r))
  assert(!r.bad)
  if (process.env.STRICT) {
    assert.equal(r.selected, 0)
    assert.equal(r.cut, 0)
    assert.equal(r.boss, 0)
  }
}
