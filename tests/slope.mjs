// Daylight targeting across the four slopes. Follow the pilot's actual
// choice of target from each submitted recording. Camera centre, weapon
// carriage and the highest point of the machine are measured separately.
import { PerspectiveCamera, Vector3 } from 'three'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { machine } from '../web/machines/catalog.js'
import { openEpisode } from '../tools/episode-reader.mjs'
const { CameraRig } = await import(process.env.RIG || '../web/camera.js')
const { elevation } = await import(process.env.RIG?.replace('camera.js', 'ground.js') || '../web/ground.js')
await elevation(async (path) => new Response(await readFile('public/' + path)))
global.innerHeight = 900
const sizes = new Map()
const body = (q) => {
  const root = { position: new Vector3(q.pos[0], q.height, q.pos[1]) }
  if (q.kind == null) return { root }
  if (!sizes.has(q.kind)) {
    const { pivot, tall, frameHeight } = machine(q.kind, { uniforms: {} }, 0)
    sizes.set(q.kind, { pivot, tall, frameHeight })
  }
  return { root, ...sizes.get(q.kind) }
}
const files = process.argv.slice(2)
const frames = {}
const speeds = [1, 4]
const modes = ['player', 'replay']
for (const [f, path] of files.entries()) {
  const ep = await openEpisode(path)
  const runs = ep.info.classes.flatMap((_, vantage) =>
    modes.map((kind, i) => {
      const c = new PerspectiveCamera(57, 16 / 9, 0.17, 2300)
      const rig = new CameraRig(c)
      rig.reset('track')
      return { c, rig, vantage, kind, speed: speeds[i], lock: null, age: 0 }
    })
  )
  for (let i = 0; i < ep.length; i += 1) {
    const w = ep.seek(i)
    if (!w.stage.startsWith('day')) {
      if (w.stage === 'night1') i = Math.max(i, Math.floor((w.since + ep.results.periods[1]) / 3) - 2)
      else break
      continue
    }
    const pilots = w.team.map(body)
    const foes = new Map(w.enemies.map((e) => [e.id, body(e)]))
    for (const r of runs) {
      const { c, rig, vantage, kind, speed } = r
      const player = w.team[vantage]
      const target = player.cast?.target
      const chosen = w.enemies.find((e) => e.id === target)
      if (chosen) r.lock = target
      rig.play(
        { vantage, kind, lock: r.lock, watching: kind === 'replay', tick: w.tick, speed },
        w,
        pilots,
        foes,
        i * 0.1,
        0.1 / speed
      )
      const match = kind === 'replay' ? rig.preferred : r.lock
      if (match === r.previous) r.age += 3
      else r.age = 0
      r.previous = match
      if (!chosen || chosen.id !== match || player.travel || !player.hp || r.age < 12 || chosen.kind > 11)
        continue
      const actor = pilots[vantage].root.position
      const foe = foes.get(chosen.id)
      const pos = foe.root.position
      const grade = pos.y - actor.y
      const hill = grade > 3 ? 'rise' : grade < -3 ? 'fall' : 'flat'
      const k = kind + ' ' + hill
      const stat = (frames[k] ??= {
        n: 0,
        top: 0,
        muzzle: 0,
        lost: 0,
        pilot: 0,
        far: 0,
        depth: 0,
        maximum: -1,
      })
      const lift = (y) =>
        pos
          .clone()
          .add(new Vector3(0, y, 0))
          .project(c)
      const top = lift(foe.tall),
        centre = lift(foe.pivot)
      const own = actor
        .clone()
        .add(new Vector3(0, 0.83, 0))
        .project(c)
      stat.n++
      assert(Number.isFinite(centre.x + centre.y + top.y + own.x + own.y))
      if (top.y > 0.78) stat.top++
      if (centre.y > 0.81 || centre.y < -0.72) stat.muzzle++
      if (Math.abs(centre.y) > 1 || centre.z > 1 || centre.z < -1) stat.lost++
      if (Math.abs(own.y) > 0.81 || Math.abs(own.x) > 0.84) stat.pilot++
      if (c.position.distanceTo(actor) > 15) stat.far++
      stat.depth += c.position.distanceTo(actor)
      if (centre.y > stat.maximum) {
        stat.maximum = centre.y
        stat.example = [f, vantage, w.tick]
      }
    }
  }
}
for (const [key, s] of Object.entries(frames)) {
  s.depth = +(s.depth / s.n).toFixed(2)
  s.maximum = +s.maximum.toFixed(3)
  console.log(key, JSON.stringify(s))
  if (process.env.STRICT) assert.equal(s.pilot, 0)
}
