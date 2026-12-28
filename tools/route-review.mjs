// Inspect preparation decisions using the same recording and public map
// as a spectator. Pipe the JSON lines to tools/route-review.py for totals.
import { openEpisode } from './episode-reader.mjs'

export function survey(ep) {
  const { results: r, info } = ep
  const { events, samples } = ep.journal()
  const core = info.weakness
  const staged = []
  const endRack = []
  const picked = events.filter((e) => e.kind === 'equip' && e.amount === core)
  const order = events.filter((e) => e.kind === 'clear')
  const cleared = new Set()
  const field = [0, 0, 0]
  const camp = [0, 0]
  let start = 0
  for (let [i, period] of r.periods.entries()) {
    if (!period) break
    const end = start + period
    const stage = ['day1', 'night1', 'day2', 'night2', 'prepare', 'final'][i]
    if (i % 2 === 0 && i < 3) {
      for (const e of order.filter((e) => start < e.tick && e.tick <= end)) {
        const s = info.sites[e.site]
        if (s.installation >= 47) {
          const live = info.sites.filter((c) => c.grid === e.site && !cleared.has(c.id)).length
          field[live]++
        }
        if (s.grid != null) camp[Number(!cleared.has(s.grid))]++
        cleared.add(e.site)
      }
    }
    const w = ep.tick(Math.max(start, end - 3))
    const rack = w.team.map((p) => p.gear)
    if (i === 4) endRack.push(...rack)
    const tune = rack.filter((g) => g.find((id) => id < 3) === core).length
    const carry = rack.filter((g) => g.includes(core)).length
    const tools = rack.flat().filter((k) => k >= 12).length
    const kits = w.team.reduce((n, p) => n + p.kits, 0)
    const disabled = events.filter((e) => e.kind === 'down' && start <= e.tick && e.tick < end).length
    staged.push({ stage, tune, carry, tools, kits, disabled, level: w.level, cleared: cleared.size })
    start = end
  }
  const span = [...samples].filter(
    (s) =>
      s.tick < r.periods[0] ||
      (s.tick >= r.periods[0] + r.periods[1] && s.tick < r.periods[0] + r.periods[1] + r.periods[2])
  )
  const d = (p, q) => Math.hypot(p.pos[0] - q.pos[0], p.pos[1] - q.pos[1]) * 0.01
  let split = 0,
    close = 0
  for (let {
    team: [a, b, c],
  } of span) {
    const r = Math.max(d(a, b), d(b, c), d(a, c))
    if (r > 80) split++
    if (r < 30) close++
  }
  const ratio = (x) => Math.round((1000 * x) / Math.max(1, span.length)) * 0.001
  const gave = events.filter((e) => e.kind === 'transfer')
  const first = picked.map((e) => e.tick)
  const seen = new Set(picked.filter((e) => e.tick < r.periods[0]).map((e) => e.agent))
  return {
    profile: r.profile,
    seed: r.seed,
    boss: r.boss,
    picked: seen.size,
    at: first.length ? first[0] / 30 : null,
    core,
    classes: r.classes,
    win: r.outcome === 'victory',
    outcome: r.outcome,
    stage: r.stage,
    score: r.scores[0],
    staged,
    split: ratio(split),
    close: ratio(close),
    field,
    camp,
    endRack,
    transfers: gave.length,
    coreTrades: gave.filter((e) => e.item === core).length,
    firstClear: order[0] ? info.sites[order[0].site].kind : null,
  }
}
for (const file of process.argv.slice(2)) {
  const ep = await openEpisode(file)
  console.log(JSON.stringify({ file, ...survey(ep) }))
}
