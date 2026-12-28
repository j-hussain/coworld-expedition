// Usage: node tools/pacing.mjs runs/<study>/*/team/crew/replay
// Per live second in a night or final. Counts successful releases,
// committed time, free decisions waiting for energy and absorbed damage.
import { openEpisode } from './episode-reader.mjs'
const rows = Array.from({ length: 6 }, () => ({
  episodes: 0,
  live: 0,
  free: 0,
  below: 0,
  idle: 0,
  conservative: 0,
  available: 0,
  energy: 0,
  damage: 0,
  break: 0,
  shield: 0,
  loss: 0,
  hp: 0,
  evade: 0,
  jump: 0,
  uses: [0, 0, 0, 0],
}))
for (const file of process.argv.slice(2)) {
  const ep = await openEpisode(file)
  let combat = false
  const parties = ep.info.classes.map((i) => rows[i])
  for (const q of parties) q.episodes++
  for (let i = 0; i < ep.length; i += 300) {
    const { states, actions, events, offsets } = ep.decisions(i)
    for (let j = 0; j < actions.length; j++) {
      if (combat) {
        for (let k = 0; k < 3; k++) {
          const pilot = states[j].team[k],
            r = parties[k]
          if (!pilot.hp) continue
          r.live++
          r.energy += pilot.energy
          r.hp += pilot.hp / pilot.max_hp
          if (pilot.energy < pilot.evade_cost) r.below++
          if (!pilot.busy) {
            r.free++
            if (actions[j][k].op === 'idle') {
              r.idle++
              if (pilot.energy < pilot.evade_cost + ep.info.kits[k][0].cost) r.conservative++
              if (pilot.energy >= pilot.evade_cost + ep.info.kits[k][2].cost) r.available++
            }
          }
        }
      }
      for (let p = offsets[j]; p < offsets[j + 1]; p++) {
        const e = events[p]
        if (e.kind === 'stage') combat = e.stage === 'final' || e.stage.startsWith('night')
        if (!combat || e.agent == null) continue
        const r = parties[e.agent]
        if (e.kind === 'hit') {
          r.damage += e.amount
          if (e.punish) r.break += e.amount
        }
        if (e.kind === 'strike') r.uses[e.ability]++
        if (e.kind === 'damage') r.loss += e.amount
        if (e.kind === 'absorb' || e.kind === 'block') r.shield += e.amount
        if (e.kind === 'evade') r.evade++
        if (e.kind === 'airborne') r.jump++
      }
    }
  }
}
for (const [cls, row] of rows.entries()) {
  if (!row.live) continue
  const sec = row.live / 10
  const rate = (n, d = sec) => Math.round((n / d) * 100) / 100
  const mean = (n) => rate(n, row.live)
  console.log(
    JSON.stringify({
      cls,
      n: row.episodes,
      seconds: sec,
      energy: mean(row.energy),
      hp: mean(row.hp),
      below: mean(row.below),
      free: mean(row.free),
      idle: mean(row.idle),
      reserve: mean(row.conservative),
      spare: mean(row.available),
      dps: rate(row.damage),
      punish: rate(row.break, row.damage),
      taken: rate(row.loss),
      prevented: rate(row.shield),
      casts: row.uses.map((x) => rate(60 * x)),
      dodges: rate(60 * row.evade),
      jumps: rate(60 * row.jump),
    })
  )
}
