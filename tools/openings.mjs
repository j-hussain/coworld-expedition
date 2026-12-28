// Inspect public boss observations on an evenly spaced grid. Duration
// estimates are for developing the movesets, never used for scoring.
import { openEpisode } from './episode-reader.mjs'

const stride = Number(process.env.SAMPLE ?? 6) * 3
if (!Number.isInteger(stride) || stride <= 0 || stride % 3)
  throw Error('Choose a positive integer sample interval')
const names = ['day1', 'night1', 'day2', 'night2', 'prepare', 'final']
for (const file of process.argv.slice(2)) {
  const run = await openEpisode(file),
    r = run.results
  let start = 0
  const joint = run.journal().events.filter((e) => e.kind === 'couple')
  for (let k = 0; k < 6; k++) {
    const end = start + r.periods[k]
    if (k % 2 && end > start) {
      const count = {}
      // Offset the first sample by half an interval. Never round across
      // the transition or count a core's dismantled satellite as a boss.
      for (let t = Math.ceil(start / 3) * 3 + Math.floor(stride / 6) * 3; t < end; t += stride) {
        const w = run.tick(t)
        const b = w.enemies.find((e) => e.kind >= 20 && e.kind < 38)
        if (!b) continue
        const q = (count[b.phase] ??= {
          stage: names[k],
          machine: b.kind,
          phase: b.phase,
          changing: 0,
          stagger: 0,
          opening: 0,
          active: 0,
          charging: 0,
          ticks: 0,
          couplings: 0,
          breaks: 0,
          support: 0,
          seatTools: [0, 0, 0],
          nearby: 0,
          all: 0,
        })
        q.begin ??= t
        q.end = t
        q.ticks += stride
        if (b.change) q.changing += stride
        else {
          q.active += stride
          if (b.charge) q.charging += stride
          if (b.break_left) q.stagger += stride
          if (b.vulnerable) q.opening += stride
          if (b.support) q.support += stride
          if (b.break_left && t - (q.last ?? -Infinity) > stride) q.breaks++
          if (b.break_left) q.last = t
          const near = w.team.filter(
            (p) => p.hp > 0 && Math.hypot(p.pos[0] - b.pos[0], p.pos[1] - b.pos[1]) - b.radius < 14
          )
          if (near.length) q.nearby += stride
          if (near.length === 3) q.all += stride
        }
        q.id = b.id
      }
      for (const a of Object.values(count)) {
        const from = a.phase === 2 ? a.begin - stride / 2 : start
        const to = a.phase === 1 && count[2] ? count[2].begin - stride / 2 : end
        for (const e of joint)
          if (e.id === a.id && e.tick >= from && e.tick < to) {
            a.couplings++
            a.seatTools[e.agent]++
          }
        delete a.last
        console.log(
          JSON.stringify({ file, seed: r.seed, classes: r.classes, outcome: r.outcome, stride, ...a })
        )
      }
    }
    start = end
  }
}
