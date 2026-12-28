// A small coordinate trace from the verified, read-only replay journal.
// Keep arbitrary player names and event text out of the portable page.
export function routesModel(ep) {
  const { info, results } = ep
  const { samples, events, enemies } = ep.journal()
  const take = new Set([
    'level',
    'clear',
    'storm',
    'down',
    'revive',
    'reboot',
    'boss',
    'recover',
    'transfer',
    'dispatch',
    'phase',
    'salvage',
    'recall',
  ])
  const relevant = events
    .filter((e) => take.has(e.kind) && (e.kind !== 'phase' || (e.enemy >= 20 && e.enemy <= 37)))
    .map((e) => {
      switch (e.kind) {
        case 'level':
          return [e.tick, e.kind, e.level]
        case 'clear':
          return [e.tick, e.kind, e.site]
        case 'storm':
          return [e.tick, e.kind, ...e.center]
        case 'boss':
        case 'phase':
          return [e.tick, e.kind, e.enemy]
        case 'down':
          return [e.tick, e.kind, e.agent, e.storm ? -1 : (enemies[e.source] ?? -2), e.x, e.y]
        default:
          return [e.tick, e.kind, e.agent ?? -1, e.to ?? -1]
      }
    })
  const sites = info.sites.map((s) => [s.kind, ...s.pos])
  return {
    seed: results.seed,
    boss: results.boss,
    success: results.outcome,
    score: results.scores[0],
    periods: results.periods,
    ticks: results.ticks,
    profile: results.profile,
    classes: results.classes,
    closing: info.closing_ticks,
    checksum: results.checksum,
    sites,
    events: relevant,
    // Position in hundredths of metres, one entry per simulated second plus the last decision.
    samples: samples.map((s) => [s.tick, ...s.team.map((p) => [...p.pos, p.hp, p.max_hp, p.kits])]),
  }
}
