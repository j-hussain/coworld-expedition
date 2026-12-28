// Diagnostic only. Compare frame intervals when individual rendering operations
// are skipped. These clips never enter the unmodified performance distributions.
// node tools/frame-cost.mjs replay out.json [height] [seconds] [cuts] [interventions]
import { withViewer, cuts } from './inspect.mjs'
import { writeFile } from 'node:fs/promises'
const [
  file,
  out,
  height = '2160',
  duration = '3.5',
  which = 'storm,night2,change',
  tests = 'full,mirror,post,shadow,field,full',
] = process.argv.slice(2)
const options = {
  height: +height,
  width: Math.round((+height * 16) / 9),
  scale: 1,
  grade: 2,
  reflect: true,
  flags: ['--disable-frame-rate-limit', '--disable-gpu-vsync'],
}
if (process.env.CLIENT) options.root = process.env.CLIENT
const fixed = (v) => Number(v.toFixed(3))
function stats(rows, idx) {
  const a = rows.map((q) => q[idx]).sort((a, b) => a - b)
  const pct = (k) => fixed(a[Math.floor((a.length - 1) * k)])
  return {
    mean: fixed(a.reduce((s, v) => s + v, 0) / a.length),
    p50: pct(0.5),
    p95: pct(0.95),
    p99: pct(0.99),
  }
}
await withViewer(file, options, async ({ p, info, version, move }) => {
  const report = { file, options, version, gl: info.gl, viewport: info.viewport, tests: [] }
  await move({ at: info.end - 1 })
  await p.evaluate(() => {
    const { stage } = window.expedition
    const film = stage.film.draw,
      shade = stage.light.shade,
      mirror = stage.mirror.draw
    const draw = stage.renderer.render
    const solid = stage.light.solid,
      masks = { ...solid.defines }
    window.specialize = (skip) => {
      solid.defines = { ...masks }
      if (skip === 'mask' || skip === 'leaves') delete solid.defines.FOLIAGE
      if (skip === 'mask' || skip === 'sight') delete solid.defines.CUTAWAY
      solid.needsUpdate = true
    }
    stage.film.draw = function (r, scene, c, post, overhead, sky) {
      film.call(
        this,
        r,
        scene,
        c,
        window.skip === 'post' ? 0 : post,
        window.skip === 'cutaway' ? null : overhead,
        sky
      )
    }
    stage.light.shade = function (...args) {
      if (window.skip !== 'shadow') shade.apply(this, args)
    }
    stage.mirror.draw = function (r, scene, c, y, s) {
      mirror.call(this, r, scene, c, y, window.skip === 'mirror' ? 0 : s)
    }
    stage.renderer.render = function (scene, camera) {
      const hidden = []
      if (
        camera === stage.camera &&
        ['field', 'meadow', 'solid', 'effects', 'weather', 'site', 'units', 'terrain', 'bulk'].includes(
          window.skip
        )
      ) {
        const ignore = (object) => {
          if (object?.visible) {
            hidden.push(object)
            object.visible = false
          }
        }
        if (window.skip === 'field') ignore(stage.path)
        if (window.skip === 'terrain') for (let m of stage.light.terrain) ignore(m)
        if (window.skip === 'bulk') ignore(stage.light.material)
        if (window.skip === 'units') ignore(stage.people)
        if (window.skip === 'site') ignore(stage.markers)
        if (window.skip === 'effects')
          for (const effect of ['dots', 'glow', 'soft']) ignore(stage.fx[effect].mesh)
        if (window.skip === 'weather')
          for (const layer of Object.values(stage.weather)) if (layer?.isObject3D) ignore(layer)
        if (['meadow', 'solid'].includes(window.skip)) ignore(stage.light[window.skip])
      }
      draw.call(this, scene, camera)
      for (const object of hidden) object.visible = true
    }
  })
  for (const shot of cuts(info).filter((c) => which.split(',').includes(c.name))) {
    for (const skip of tests.split(',')) {
      await p.evaluate(() => (window.skip = null))
      await move(shot)
      const rows = await p.evaluate(
        async ({ skip, duration }) => {
          const exp = window.expedition
          window.specialize(skip)
          window.skip = skip
          await new Promise((done) => setTimeout(done, 390))
          exp.s.paused = false
          exp.frames.length = 0
          exp.enabled = true
          await new Promise((done) => setTimeout(done, +duration * 1000))
          exp.enabled = false
          exp.s.paused = true
          if (exp.s.error) throw Error(exp.s.error)
          return exp.frames
        },
        { skip, duration }
      )
      const summary = {
        scene: shot.name,
        skip,
        frames: rows.length,
        frame: stats(rows, 0),
        cpu: stats(rows, 1),
        draws: stats(rows, 3),
        triangles: stats(rows, 4),
      }
      report.tests.push(summary)
      console.log(
        summary.scene,
        skip,
        summary.frame.mean,
        summary.frame.p50,
        summary.frame.p95,
        summary.draws.p50,
        summary.triangles.p50
      )
      await writeFile(out, JSON.stringify(report, null, 2) + '\n')
    }
  }
})
