// Inspect archived night fights for escapes across the storm wall.
import { openEpisode } from './episode-reader.mjs'
const interval = +process.env.STEP || 15
for (const file of process.argv.slice(2)) {
  const { results, tick } = await openEpisode(file)
  for (const [index, start] of [
    [1, results.periods[0]],
    [3, results.periods.slice(0, 3).reduce((a, b) => a + b, 0)],
  ]) {
    if (!results.periods[index]) continue
    const r = {
      file,
      night: (index + 1) / 2,
      frames: 0,
      near: 0,
      over: 0,
      out: 0,
      whole: 0,
      furthest: 0,
      tick: 0,
      planned: 0,
    }
    for (let i = start; i < start + results.periods[index]; i += interval) {
      const w = tick(i)
      const e = w.enemies.find((e) => e.kind >= 20 && e.kind < 32)
      if (!e) continue
      const [x, z] = w.storm.center,
        k = w.storm.radius
      const d = ([a, b]) => Math.hypot(a - x, b - z)
      const gap = d(e.pos)
      r.kind = e.kind
      r.frames++
      if (gap > k - 11) r.near++
      if (gap + e.radius > k) r.over++
      if (gap > k) r.out++
      if (gap > k + e.radius) r.whole++
      for (let h of w.hazards)
        if (h.source === e.id && h.pattern === 'rush' && h.shape === 'line')
          r.planned = Math.max(r.planned, d(h.b))
      if (gap > r.furthest) {
        r.furthest = gap
        r.tick = w.tick
      }
    }
    console.log(JSON.stringify(r))
  }
}
