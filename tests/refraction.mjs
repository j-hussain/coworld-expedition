import { strict as assert } from 'node:assert'
import { spawnSync } from 'node:child_process'
import { openEpisode } from '../tools/episode-reader.mjs'
import { crest, crossing } from '../web/refraction.js'
import { alerts } from '../web/warnings.js'

const contacts = [],
  points = []
let waves = 0,
  echoes = 0,
  open = 0,
  passes = 0,
  interrupted = 0
const results = { evade: 0, airborne: 0, damage: 0, block: 0 }
for (const file of process.argv.slice(2)) {
  const ep = await openEpisode(file)
  if (ep.results.boss !== 2 || ep.results.stage !== 'final') continue
  const since = ep.results.periods.slice(0, 5).reduce((x, y) => x + y, 0)
  const signals = new Map()
  for (let n = Math.ceil(since / 3); n <= ep.length; n++) {
    const w = ep.seek(n)
    for (const h of w.hazards.filter((h) => h.front)) {
      if (!signals.has(h.id)) {
        assert.equal(h.shape, 'low')
        assert(h.start < h.impact && h.impact < h.end)
        assert.equal(crest(h, h.start), h.front[0])
        assert.equal(crest(h, h.end), h.front[1])
        if (h.echo) {
          assert(signals.has(h.echo))
          assert.deepEqual(h.front, [...signals.get(h.echo).front].reverse())
          echoes++
        } else waves++
        signals.set(h.id, h)
      }
      for (const [i, p] of w.team.entries()) {
        if (!p.hp) continue
        const [a, b] = crossing(h, p.pos)
        assert.equal(
          a <= w.tick && b >= w.tick,
          Math.abs(Math.hypot(h.a[0] - p.pos[0], h.a[1] - p.pos[1]) - crest(h, w.tick)) <= h.inner &&
            w.tick >= h.impact &&
            w.tick <= h.end
        )
        if (a <= b && b >= w.tick) assert(alerts(w, i).front.date <= a)
        points.push([h, p.pos, [a, b]])
      }
    }
    for (const e of w.events) {
      if (e.kind === 'overload') {
        open++
        assert(signals.has(e.hazard))
        assert.equal(e.tick, signals.get(e.hazard).end)
        continue
      }
      if (e.pattern !== 'refraction' || !(e.kind in results)) continue
      const h = signals.get(e.hazard)
      assert(h, 'unannounced pass')
      assert(e.tick >= h.impact && e.tick <= h.end)
      if (e.kind === 'damage' || e.kind === 'evade') {
        const [a, b] = crossing(h, [e.x, e.y])
        assert(e.tick >= a - 1 && e.tick <= b + 1, 'away from crest')
        contacts.push(e.tick)
      }
      results[e.kind]++
    }
  }
  const journal = ep.journal()
  for (const h of signals.values()) {
    const triggered = journal.events.filter((e) => e.kind === 'echo' && e.hazard === h.id)
    const breaches = journal.events.filter((e) => e.kind === 'damage' && e.hazard === h.id)
    if (triggered.length) {
      assert(!h.echo)
      assert.equal(triggered.length, 1)
      assert.equal(triggered[0].tick, breaches[0].tick)
      if (!signals.has(triggered[0].return)) interrupted++
    }
    if (h.echo && breaches.length) passes++
  }
}
const pilot = spawnSync(
  process.env.PYTHON || 'python3',
  [
    '-c',
    [
      'import sys,json',
      'sys.path.insert(0,"policies")',
      'from geometry import pulse_dates',
      'for h,pos,times in json.load(sys.stdin):',
      '    assert list(pulse_dates(h,pos))==times',
    ].join('\n'),
  ],
  { input: JSON.stringify(points), encoding: 'utf8' }
)
assert.equal(pilot.status, 0, pilot.stderr)
console.log({
  predictions: points.length,
  contacts: contacts.length,
  waves,
  open,
  echoes,
  passes,
  interrupted,
  results,
})
assert(waves && open && echoes && contacts.length, 'Pass full runs with the spherical machine')
