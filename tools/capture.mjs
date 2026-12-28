// Unmodified gameplay captures from a recorded episode, through the bundled
// spectator client. Cut times are the viewer playhead in 30ths of a second.
// node tools/capture.mjs replay output-directory [shots.json] [height]
import { withViewer, cuts } from './inspect.mjs'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
const [file, out, manifest, height = '1080'] = process.argv.slice(2)
if (!file || !out) throw Error('Supply an episode replay and an output directory')
const width = Math.round((+height * 16) / 9)
await mkdir(out, { recursive: true })
let shots = manifest && manifest !== 'auto' ? JSON.parse(await readFile(manifest, 'utf8')) : null
const options = { width, height: +height, grade: +(process.env.GRADE || 2) }
if (process.env.CLIENT) options.root = process.env.CLIENT
await withViewer(file, options, async ({ p, info, move }) => {
  if (!shots) shots = cuts(info)
  const results = []
  let hidden = false
  const thumbs = []
  for (let shot of shots) {
    if (shot.at < 0 || shot.at > info.end) continue
    if (!/^[a-zA-Z0-9_-]+$/.test(shot.name)) throw Error('Invalid shot name')
    const [tick, stage, pos, near, hazards] = await move(shot)
    if (!!shot.clean !== hidden) {
      await p.keyboard.press('u')
      hidden = !hidden
    }
    if (shot.key) await p.keyboard.press(shot.key)
    await p.waitForTimeout(shot.wait ?? 165)
    const pic = await p.screenshot({ path: path.join(out, shot.name + '.jpg'), quality: 96 })
    if (process.env.SHEET) thumbs.push({ name: shot.name, data: pic.toString('base64') })
    const observations = await p.evaluate(() => {
      const { stage, s } = window.expedition
      const focus = stage.players[s.slot].root.position
      const ndc = focus.clone().project(stage.camera)
      const camera = stage.camera
      const machines = []
      for (const e of s.w.enemies) {
        const q = stage.foes.get(e.id)
        if (!q) continue
        const p = q.root.position
        const frame = (y) => {
          const a = p.clone()
          a.y += y
          return a
            .project(camera)
            .toArray()
            .map((v) => +v.toFixed(3))
        }
        const h = q.frameHeight ?? q.tall
        if (Math.hypot(focus.x - p.x, focus.z - p.z) - e.radius > 60) continue
        machines.push({
          id: e.id,
          kind: e.kind,
          p: p.toArray(),
          h,
          tall: q.tall,
          pivot: q.pivot,
          base: frame(0),
          centre: frame(q.pivot),
          top: frame(h),
        })
      }
      return {
        eye: camera.position.toArray(),
        fov: camera.fov,
        focus: focus.toArray(),
        machines,
        tick: s.w.tick,
        yaw: stage.rig.yaw,
        ndc: ndc.toArray(),
        height: focus.y,
        phase: s.w.enemies.find((v) => v.kind >= 20 && v.kind < 38)?.phase,
      }
    })
    results.push({ ...shot, tick, stage, pos, near, hazards, observations })
    console.log(shot.name, tick, stage, pos.map(Math.round).join(','), near.join(','), hazards)
    if (shot.key) await p.keyboard.press('Escape')
  }
  await writeFile(
    path.join(out, 'captures.json'),
    JSON.stringify(
      {
        source: path.basename(file),
        seed: info.results.seed,
        boss: info.results.boss,
        width,
        height: +height,
        shots: results,
      },
      null,
      2
    ) + '\n'
  )
  if (thumbs.length) {
    const n = +process.env.SHEET || 3
    const q = await p.context().newPage()
    await q.setViewportSize({ width: n * 400, height: Math.ceil(thumbs.length / n) * 225 })
    await q.setContent(
      '<style>*{margin:0;color:white}body{display:grid;grid-template-columns:repeat(' +
        n +
        ',400px);background:#111}div{position:relative;font:12px monospace}span{background:#111b;position:absolute;bottom:1px;left:1px;padding:4px}img{display:block}</style>' +
        thumbs
          .map(
            ({ data, name }) =>
              '<div><img width=400 height=225 src="data:image/jpeg;base64,' +
              data +
              '"><span>' +
              name +
              '</span></div>'
          )
          .join('')
    )
    await q.screenshot({ path: path.join(out, 'sheet.jpg'), quality: 92 })
  }
})
