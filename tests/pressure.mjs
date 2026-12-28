// Measure actual motion at the decision boundary immediately after a hit.
// Compare separate builds by using each one's matching RULES_WASM.
import { openEpisode } from '../tools/episode-reader.mjs'
import assert from 'node:assert/strict'
const delta = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
const hits = [],
  traces = []
let n = 0
for (const file of process.argv.slice(2)) {
  const ep = await openEpisode(file)
  const events = ep.journal().events
  const start = events.find((e) => e.kind === 'stage' && e.stage === 'final')?.tick
  for (const e of events) {
    if (e.kind !== 'damage' || e.pattern !== 'tractor') continue
    const { tick, agent, source } = e
    const w = ep.tick(tick - 1)
    const h = w.hazards.find((h) => h.id === e.hazard)
    if (!h?.pull) continue
    const next = ep.tick(tick + 2),
      p = next.team[agent]
    if (!p.hp || next.stage !== w.stage) continue
    const pre = w.team[agent].pos
    const diff = delta(pre, p.pos)
    const row = { file, agent, tick, source, diff }
    hits.push(row)
    if (!p.impulse) continue
    n++
    assert(Math.hypot(...p.impulse) <= 12.01)
    const body = w.enemies.find((x) => x.id === source)
    const length = Math.hypot(...p.impulse)
    if (!body || length < 2.5 || w.stage !== 'final') continue
    let stroke = diff,
      x = p.pos
    for (let u = next.tick + 3; u <= Math.min(ep.results.ticks, next.tick + 21); u += 3) {
      const actor = ep.tick(u).team[agent]
      stroke = Math.max(stroke, delta(actor.pos, x))
      x = actor.pos
    }
    traces.push({
      ...row,
      length,
      stroke,
      at: tick + 150,
      approach: delta(pre, body.pos) - delta(x, body.pos),
      clearance: delta(x, body.pos) - body.radius,
      since: tick - start,
    })
  }
}
hits.sort((a, b) => b.diff - a.diff)
traces.sort((a, b) => b.stroke - a.stroke)
const f = (x) => Math.round(x * 100) / 100
console.log(
  JSON.stringify({
    hits: hits.length,
    withForce: n,
    finalTrials: traces.length,
    p95: f(hits[Math.floor(hits.length * 0.05)]?.diff),
    worst: hits[0],
    stroke: traces[0],
  })
)
if (process.env.STRICT) {
  assert(n > 0)
  assert(traces.length > 0)
  assert(hits[0].diff < 5)
  assert(traces[0].stroke < 6)
}
