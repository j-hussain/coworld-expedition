// Measure the first crossing into each encounter using the actual viewer.
// Unlike the steady-state benchmark, do not visit a boss once before timing it.
import { withViewer } from './inspect.mjs'
import { writeFile } from 'node:fs/promises'
const [file, dest, only] = process.argv.slice(2)
if (!file || !dest) throw Error('Pass replay, destination.json, and optional comma-separated event labels')
const h = Number(process.env.HEIGHT || 1080)
const options = {
  height: h,
  width: Math.round((h * 16) / 9),
  root: process.env.CLIENT || 'build/client',
  profile: true,
}
await withViewer(file, options, async ({ p, move, memory, info, initMs, version }) => {
  const prep = await p.evaluate(() => {
    const { stage } = window.expedition
    return { primeMs: stage.primeMs, prepared: stage.prepared?.size }
  })
  const report = {
    file,
    options,
    initMs,
    version,
    gl: info.gl,
    prep,
    initial: await memory(),
    segments: [],
  }
  console.log('init', initMs, 'ms', prep, 'js', report.initial.jsMiB, 'MiB')
  const events = info.markers.slice(1).map(({ stage, at }) => ({ name: stage, at }))
  for (const evt of info.results.timeline) {
    if (!['phase', 'storm'].includes(evt.kind)) continue
    const at = evt.tick + (evt.tick >= info.intro ? 150 : 0)
    const stage = info.markers.findLast((e) => e.at <= at).stage
    events.push({
      name: stage + '-' + evt.kind + (stage.startsWith('day') && evt.enemy != null ? '-' + evt.enemy : ''),
      at,
    })
  }
  await p.evaluate(() => {
    globalThis.stalls = []
    for (let type of ['longtask', 'long-animation-frame']) {
      if (PerformanceObserver.supportedEntryTypes.includes(type))
        new PerformanceObserver((list) => {
          for (let frame of list.getEntries())
            globalThis.stalls.push([type, frame.startTime, frame.duration])
        }).observe({ type })
    }
  })
  for (const { at, name } of events.sort((a, b) => a.at - b.at)) {
    if (only && !only.split(',').includes(name)) continue
    await move({ at: at - 36, seat: 1 })
    await p.waitForTimeout(480)
    const { frames, errors, stalls } = await p.evaluate(async () => {
      const exp = window.expedition
      globalThis.stalls.length = 0
      exp.frames.length = 0
      exp.enabled = true
      exp.s.paused = false
      await new Promise((r) => setTimeout(r, 2660))
      exp.enabled = false
      exp.s.paused = true
      return { frames: exp.frames, errors: exp.s.error, stalls: globalThis.stalls }
    })
    if (errors || !frames.length) throw Error(errors || 'No frame evidence')
    const fmt = (v) => (v == null ? null : Math.round(v * 100) / 100)
    const series = (k) =>
      frames
        .map((f) => f[k])
        .filter((x) => x != null)
        .sort((a, b) => a - b)
    const summary = (k) => {
      const a = series(k)
      if (a.length) return [0.5, 0.95, 0.99, 1].map((q) => fmt(a[Math.ceil(q * a.length) - 1]))
    }
    const slow = frames
      .filter((row) => row[0] > 25 || row[1] > 10 || row[2] > 15)
      .map((r) => r.slice(0, 8).map(fmt))
    const segment = {
      name,
      at,
      count: frames.length,
      frame: summary(0),
      cpu: summary(1),
      gpu: summary(2),
      slow,
      stalls,
      memory: await memory(),
    }
    console.log(
      name,
      at,
      segment.count,
      'frames',
      segment.frame,
      'CPU',
      segment.cpu[3],
      'GPU',
      segment.gpu?.[3],
      'slow',
      slow.length
    )
    report.segments.push(segment)
    await writeFile(dest, JSON.stringify(report, null, 2) + '\n')
  }
})
