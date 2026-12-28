// node tools/bench-browser.mjs path/to/replay out.json [height] [seconds] [cut,cut,...]
import { withViewer, cuts } from './inspect.mjs'
import { readFile, writeFile, appendFile } from 'node:fs/promises'

const [file, destination, height = '1080', secs = '6', scenes = ''] = process.argv.slice(2)
const options = {
  height: +height,
  width: Number(process.env.WIDTH ?? Math.round((+height * 16) / 9)),
  pixelRatio: Number(process.env.DPR ?? 1),
  profile: true,
  grade: Number(process.env.GRADE ?? 2),
  scale: Number(process.env.SCALE ?? 1),
  reflect: process.env.REFLECT !== 'off',
  cutaway: process.env.CUTAWAY !== 'off',
}
if (process.env.CLIENT) options.root = process.env.CLIENT
if (process.env.UNCAP) options.flags = ['--disable-frame-rate-limit', '--disable-gpu-vsync']
const raw = process.env.SAMPLES ? destination + '.frames.jsonl' : null
if (raw) await writeFile(raw, '')
const fixed = (x) => Number(x.toFixed(2))
function distribution(series) {
  series = series.filter((v) => v != null)
  if (!series.length) return
  const total = series.reduce((a, b) => a + b, 0)
  series.sort((a, b) => a - b)
  const pct = (p) => fixed(series[Math.floor(((series.length - 1) * p) / 100)])
  return {
    samples: series.length,
    mean: fixed(total / series.length),
    p50: pct(50),
    p90: pct(90),
    p95: pct(95),
    p99: pct(99),
    max: pct(100),
  }
}
await withViewer(file, options, async ({ p, info, initMs, version, args, memory, move }) => {
  const report = {
    date: new Date().toISOString(),
    file,
    options,
    initMs,
    version,
    args,
    device: info.gl,
    viewport: info.viewport,
    gpuTimer: info.timer,
    seed: info.results.seed,
    boss: info.results.boss,
    seconds: +secs,
    tests: [],
  }
  console.log(info.gl, version, 'init', initMs, info.viewport, 'GPU timer', info.timer)
  await move({ at: info.end - 1 })
  const paths = process.env.SHOTS ? JSON.parse(await readFile(process.env.SHOTS, 'utf8')) : cuts(info)
  const tests = paths.filter((c) => !scenes || scenes.split(',').includes(c.name))
  for (let t of tests) {
    const start = await move(t)
    await p.waitForTimeout(640)
    const { frames, sizes } = await p.evaluate(async (ms) => {
      const exp = window.expedition
      const sizes = []
      const { stage } = exp
      const rescale = stage.rescale
      if (exp.settings.scale === 0) {
        // Record only changes, leaving fixed-scale profiling untouched.
        const note = () => {
          const { width, height } = stage.renderer.domElement
          sizes.push([exp.frames.length, width, height])
        }
        stage.rescale = function () {
          rescale.call(stage)
          note()
        }
        exp.frames.length = 0
        note()
      }
      exp.s.paused = false
      exp.frames.length = 0
      exp.enabled = true
      await new Promise((r) => setTimeout(r, ms))
      exp.enabled = false
      exp.s.paused = true
      // Give outstanding timer queries a chance to update their own rows.
      // This drain happens after collection and does not advance playback.
      for (let i = 0; i < 12 && exp.stage.probes.some((x) => x.frame); i++)
        await new Promise(requestAnimationFrame)
      if (exp.s.error) throw Error(exp.s.error)
      if (sizes.length) delete stage.rescale
      return { frames: exp.frames, sizes }
    }, +secs * 1000)
    const columns = [
      'frame',
      'cpu',
      'gpu',
      'draws',
      'triangles',
      'geometries',
      'textures',
      'tick',
      'nearby',
      'zones',
    ]
    const raster = await p.evaluate(() => {
      const { width, height } = window.expedition.stage.renderer.domElement
      return [width, height]
    })
    if (raw) await appendFile(raw, JSON.stringify({ file, group: t.name, raster, sizes, frames }) + '\n')
    let result = { ...t, raster, sizes, start, count: frames.length, memory: await memory() }
    if (!frames.length) throw Error('No frames collected')
    for (let [i, k] of columns.entries()) result[k] = distribution(frames.map((x) => x[i]))
    result.fps = fixed((1000 * frames.length) / frames.reduce((sum, row) => sum + row[0], 0))
    result.over25 = frames.filter((row) => row[0] > 25).length
    report.tests.push(result)
    console.log(
      t.name,
      result.fps,
      'fps',
      result.frame.p50,
      result.frame.p95,
      result.frame.p99,
      'cpu',
      result.cpu.mean,
      'gpu',
      result.gpu?.mean,
      'calls',
      result.draws.p50,
      'tris',
      result.triangles.p50,
      'mem',
      result.memory.jsMiB
    )
    await writeFile(destination, JSON.stringify(report, null, 2) + '\n')
  }
})
