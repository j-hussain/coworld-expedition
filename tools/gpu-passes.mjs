// Breakdown of GPU work in the same cuts as bench-browser.mjs. Private lab tool.
// node tools/gpu-passes.mjs replay destination.json [height] [seconds] [scene,...]
import { withViewer, cuts } from './inspect.mjs'
import { readFile, writeFile } from 'node:fs/promises'

const [file, destination, height = '1080', secs = '4', scenes = 'crossing,storm,night2,entry,change'] =
  process.argv.slice(2)
const options = {
  height: +height,
  width: Math.round((+height * 16) / 9),
  grade: Number(process.env.GRADE ?? 2),
  scale: Number(process.env.SCALE ?? 1),
  reflect: process.env.REFLECT !== 'off',
}
if (process.env.CLIENT) options.root = process.env.CLIENT
const fixed = (value) => Number(value.toFixed(3))
function distribution(series) {
  if (!series.length) return
  series.sort((a, b) => a - b)
  const pct = (p) => fixed(series[Math.floor(((series.length - 1) * p) / 100)])
  return {
    samples: series.length,
    mean: fixed(series.reduce((a, b) => a + b, 0) / series.length),
    p50: pct(50),
    p95: pct(95),
    p99: pct(99),
    max: pct(100),
  }
}
await withViewer(file, options, async ({ p, info, initMs, version, move }) => {
  const report = {
    date: new Date().toISOString(),
    file,
    options,
    version,
    device: info.gl,
    viewport: info.viewport,
    gpuTimer: info.timer,
    seed: info.results.seed,
    boss: info.results.boss,
    seconds: +secs,
    tests: [],
  }
  console.log(info.gl, version, 'init', initMs, info.viewport, 'GPU timer', info.timer)
  if (!info.timer) throw Error('No EXT_disjoint_timer_query_webgl2 available')
  await move({ at: info.end - 1 })
  const paths = process.env.SHOTS ? JSON.parse(await readFile(process.env.SHOTS, 'utf8')) : cuts(info)
  for (const shot of paths.filter((c) => !scenes || scenes.split(',').includes(c.name))) {
    const start = await move(shot)
    await p.waitForTimeout(500)
    const measures = await p.evaluate(async (ms) => {
      const { stage, s } = window.expedition
      const r = stage.renderer,
        gl = r.getContext(),
        ext = stage.gpu,
        render = r.render
      const todo = [],
        results = [],
        stats = r.info.render
      let disjoint = 0,
        frames = 0,
        skipped = 0
      function flush() {
        const dirty = gl.getParameter(ext.GPU_DISJOINT_EXT)
        if (dirty) disjoint++
        while (todo.length && (dirty || gl.getQueryParameter(todo[0].handle, gl.QUERY_RESULT_AVAILABLE))) {
          const { handle, ...m } = todo.shift()
          if (!dirty) {
            m.gpu = gl.getQueryParameter(handle, gl.QUERY_RESULT) / 1e6
            results.push(m)
          }
          gl.deleteQuery(handle)
        }
      }
      r.render = function (scene, camera) {
        const pass =
          scene === stage.film.spreadScene
            ? 'indirect'
            : r.getRenderTarget() === stage.film.detail
              ? 'cutaway'
              : camera === stage.light.shadowCamera
                ? 'shadow'
                : camera === stage.camera
                  ? 'color'
                  : camera === stage.film.camera
                    ? 'finish'
                    : camera === stage.mirror.camera
                      ? 'mirror'
                      : 'other'
        if (pass === 'shadow') {
          flush()
          frames++
        }
        if (todo.length > 48) {
          skipped++
          return render.call(r, scene, camera)
        }
        const item = {
          handle: gl.createQuery(),
          pass,
          frame: frames,
          draws: stats.calls,
          triangles: stats.triangles,
        }
        gl.beginQuery(ext.TIME_ELAPSED_EXT, item.handle)
        const t = performance.now()
        render.call(r, scene, camera)
        item.cpu = performance.now() - t
        gl.endQuery(ext.TIME_ELAPSED_EXT)
        item.draws = stats.calls - item.draws
        item.triangles = stats.triangles - item.triangles
        todo.push(item)
      }
      s.paused = false
      await new Promise((done) => setTimeout(done, ms))
      s.paused = true
      r.render = render
      if (s.error) throw Error(s.error)
      for (let i = 0; i < 16 && todo.length; i++) {
        await new Promise(requestAnimationFrame)
        flush()
      }
      return { frames, skipped, disjoint, pending: todo.length, results }
    }, +secs * 1000)
    const { results, ...samples } = measures
    const passes = {}
    for (let key of new Set(results.map((x) => x.pass))) {
      const rows = results.filter((x) => x.pass === key)
      passes[key] = Object.fromEntries(
        ['gpu', 'cpu', 'draws', 'triangles'].map((k) => [k, distribution(rows.map((x) => x[k]))])
      )
    }
    console.log(
      shot.name,
      samples,
      'mean ms',
      Object.fromEntries(Object.entries(passes).map(([k, p]) => [k, p.gpu.mean]))
    )
    report.tests.push({ ...shot, start, ...samples, passes })
    await writeFile(destination, JSON.stringify(report, null, 2) + '\n')
  }
})
