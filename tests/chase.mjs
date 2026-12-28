// Camera-only trajectory test using public decision frames. Physical
// occlusion, pose offsets, UI and rendering are verified in the browser.
import { PerspectiveCamera, Vector3 } from 'three'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const { transit } = await import(process.env.RIG?.replace('camera.js', 'flight.js') || '../web/flight.js')
const { CameraRig } = await import(process.env.RIG || '../web/camera.js')
const { elevation, ground } = await import(
  process.env.RIG?.replace('camera.js', 'ground.js') || '../web/ground.js'
)
import { machine } from '../web/machines/catalog.js'
import { openEpisode } from '../tools/episode-reader.mjs'
await elevation(async (path) => new Response(await readFile('public/' + path)))
global.innerHeight = 900
const sizes = new Map()
const body = (q) => {
  const root = { position: new Vector3(q.pos[0], q.height, q.pos[1]) }
  if (q.kind == null) return { root, motion: { flight: transit(q, q, 0, 3, 0, null) } }
  if (q.kind < 12) return { root }
  if (!sizes.has(q.kind)) {
    const { pivot, tall, frameHeight } = machine(q.kind, { uniforms: {} }, 0)
    sizes.set(q.kind, { pivot, tall, frameHeight })
  }
  return { root, ...sizes.get(q.kind) }
}
const speed = +process.env.PLAY || 32
const stride = Math.max(3, speed * 0.5)
const delta = stride / (30 * speed)
const files = process.argv.slice(2)
const records = {}
const open = {}
for (const [f, file] of files.entries()) {
  const { tick, results } = await openEpisode(file)
  const rigs = {}
  const vantage = f % 3
  for (let i = 0; i < results.ticks; i += stride) {
    const w = tick(i),
      team = w.team.map(body),
      foes = new Map(w.enemies.map((e) => [e.id, body(e)]))
    for (const mode of ['track', 'director']) {
      const k = mode + (w.team[vantage].travel ? 'Rail' : w.stage.startsWith('day') ? 'Field' : 'Fight')
      const r = (records[k] ??= { frames: 0, cropped: 0, outer: 0 })
      if (!rigs[mode]) {
        rigs[mode] = new CameraRig(new PerspectiveCamera(57, 16 / 9, 0.17, 2300))
        rigs[mode].reset(mode)
      }
      const rig = rigs[mode]
      rig.play(
        { vantage, kind: 'replay', watching: true, tick: w.tick, speed },
        w,
        team,
        foes,
        i / 30,
        delta
      )
      const center = team[vantage].root.position.clone()
      center.y += 0.84
      const v = center.project(rig.camera)
      assert(Number.isFinite(v.x + v.y + v.z), 'nonfinite projection at ' + i)
      r.frames++
      if (process.env.SCENERY && k.endsWith('Field')) {
        const q = w.team[vantage]
        const [x, z] = q.pos
        if (
          Math.hypot(...q.velocity) > 5 &&
          !q.busy &&
          w.enemies.every((e) => Math.hypot(e.pos[0] - x, e.pos[1] - z) - e.radius > 42)
        ) {
          // Portion of the viewport above the geometric terrain silhouette,
          // looking down the centre of the view. Excludes structures, UI and fog.
          const eye = rig.camera.position
          const direction = rig.camera.getWorldDirection(new Vector3())
          direction.y = 0
          direction.normalize()
          let slope = 0
          for (let d = 3; d < 380; d = d * 1.12 + 1) {
            const height = ground(eye.x + d * direction.x, eye.z + d * direction.z)
            slope = Math.max(slope, (height - eye.y) / d)
          }
          const point = eye.clone().addScaledVector(direction, 280)
          point.y += 280 * slope
          const sky = Math.max(0, (1 - point.project(rig.camera).y) * 0.5)
          ;(open[mode] ??= []).push(sky)
        }
      }
      if (Math.abs(v.x) > 0.95 || Math.abs(v.y) > 0.95 || v.z >= 1 || v.z < -1) {
        r.cropped++
        r.example ??= [f, i]
      }
      if (Math.abs(v.x) > 0.72 || v.y < -0.53 || v.y > 0.69) r.outer++
    }
  }
}
console.log({ speed, records })
for (const [mode, a] of Object.entries(open)) {
  a.sort((u, v) => u - v)
  const pct = (n) => Number((n * 100).toFixed(2))
  const quantile = (q) => pct(a[Math.floor(q * a.length)])
  console.log(mode, a.length, {
    bare: pct(a.filter((x) => x < 0.1).length / a.length),
    p10: quantile(0.1),
    p50: quantile(0.5),
    p90: quantile(0.9),
  })
}
if (process.env.STRICT) for (const r of Object.values(records)) assert.equal(r.cropped, 0)
