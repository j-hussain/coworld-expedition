// Replay through the public surface and compare the effect system with
// the authoritative lock position, active geometry and ground shield.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { openEpisode } from '../tools/episode-reader.mjs'
import { tip } from '../web/sweep.js'
import { guarded } from '../web/warnings.js'

const counts = { tracking: 0, committed: 0, winch: 0, screen: 0 }
const norm = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
let drift = 0
const arcs = []
for (const file of process.argv.slice(2)) {
  const episode = await openEpisode(file)
  const r = episode.results
  const frames = r.periods.slice(0, 5).reduce((x, y) => x + y, 0)
  if (r.stage !== 'final' || ![0, 1, 4].includes(r.boss)) continue
  const locks = new Map(),
    traces = new Map()
  for (let n = Math.ceil(frames / 3); n < episode.length; n++) {
    const w = episode.seek(n)
    for (const h of w.hazards) {
      if (h.guide) {
        const [pilot, lock] = h.guide
        assert(lock > h.start && lock < h.impact)
        assert(w.team[pilot])
        if (w.tick >= lock) {
          if (locks.has(h.id)) assert.deepEqual([h.a, h.b], locks.get(h.id), 'moved after clamping')
          else locks.set(h.id, [h.a, h.b])
          counts.committed++
        } else counts.tracking++
      }
      if (h.screen) {
        assert(h.beam)
        const [seat, foot] = h.screen
        assert(!guarded(h, w.team, seat))
        assert(norm(w.team[seat].pos, foot) < 4)
        counts.screen++
      }
      if (h.sweep && w.tick >= h.impact) {
        if (!traces.has(h.id)) {
          const arc = { h, t: w.tick, points: [] }
          traces.set(h.id, arc)
          arcs.push(arc)
        }
        traces.get(h.id).points.push([w.tick, h.b])
        const spot = tip(h, w.tick)
        drift = Math.max(drift, norm(spot, h.b))
        counts.winch++
      }
    }
  }
}
assert(
  counts.tracking && counts.committed && counts.winch && counts.screen,
  'Pass full runs with bosses 0, 1, 4 and Vanguard'
)
assert(drift < 0.008, 'moving chain and warning line have drifted apart')
const pilot = spawnSync(
  process.env.PYTHON || 'python3',
  [
    '-c',
    [
      'import math,json,sys',
      'sys.path.insert(0,"policies")',
      'from geometry import rotating_lanes',
      'largest=0',
      'for arc in json.load(sys.stdin):',
      '  locations={p["impact"]:p["b"] for p in rotating_lanes(arc["h"],arc["t"])}',
      '  for t,b in arc["points"]:largest=max(largest,math.dist(locations[t],b))',
      'print(largest)',
    ].join('\n'),
  ],
  { input: JSON.stringify(arcs), encoding: 'utf8' }
)
assert.equal(pilot.status, 0, pilot.stderr)
const forecast = Number(pilot.stdout.trim())
assert(forecast < 0.008)
console.log({ counts, drift, forecast })
