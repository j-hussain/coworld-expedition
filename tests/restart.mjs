import { openEpisode } from '../tools/episode-reader.mjs'
import { crossing } from '../web/refraction.js'
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'

const out = []
const covered = new Set()
let scheduled = 0
let releases = 0,
  hit = 0,
  air = 0
for (const file of process.argv.slice(2).filter((k) => !k.startsWith('--'))) {
  const ep = await openEpisode(file)
  let night = 0,
    before = 0,
    after = 0,
    cut = null
  // Check every earned restart even if a wipe prevents the crew from
  // staggering the main mechanism again after a phase change.
  const { events: journal } = ep.journal()
  const releasesHere = new Set(
    journal.filter((e) => e.kind === 'auxiliary' && e.pattern === 'recoil').map((e) => e.tick)
  )
  for (const e of journal) {
    const expected = e.tick + 86
    if (e.kind !== 'stagger' || expected > ep.results.ticks) continue
    const w = ep.seek(Math.ceil(expected / 3))
    if (!['night2', 'final'].includes(w.stage)) continue
    const boss = w.enemies.find((m) => m.kind >= 20 && m.kind < 38)
    if (!boss || boss.change || boss.break_left !== 23 - (w.tick - expected)) continue
    assert(releasesHere.has(expected), 'missing restart warning at ' + expected)
    scheduled++
  }
  for (let i = 0; i < ep.length; i += 300) {
    const { events } = ep.decisions(i)
    for (const e of events)
      if (e.pattern === 'recoil') {
        if (e.kind === 'damage') hit++
        if (e.kind === 'airborne') air++
        if (e.kind !== 'auxiliary') continue
        const w = ep.seek(Math.ceil(e.tick / 3))
        const m = w.enemies.find((q) => q.id === e.source)
        const front = w.hazards.find((q) => q.source === e.source && q.pattern === 'recoil')
        if (!front && (!m || m.change || w.result)) continue // crossed phase on the warning frame
        assert(m && front, 'no driver')
        assert(['night2', 'final'].includes(w.stage))
        const until = m.break_left
        assert(until >= 21 && until <= 23)
        assert.equal(w.tick + until + 7, front.impact)
        assert.equal(front.start, e.tick)
        for (let p of w.team) {
          const [first, last] = crossing(front, p.pos)
          if (first > last) continue
          assert(first >= front.impact && last <= front.end)
        }
        if (w.stage === 'night2') night++
        else if (m.phase === 1) before++
        else {
          after++
          const score = w.team.filter(
            (p) => p.hp && Math.hypot(p.pos[0] - front.a[0], p.pos[1] - front.a[1]) < 24
          ).length
          if (!cut || score > cut.score) cut = { score, at: e.tick + 150, seat: e.agent }
        }
        releases++
      }
  }
  console.log(file, night, before, after, cut?.at)
  if (night) covered.add('night')
  if (before) covered.add('phase-one')
  if (after) covered.add('phase-two')
  out.push({ file, ...cut })
}
assert.equal(covered.size, 3)
assert(scheduled > 0)
console.log({ releases, scheduled, air, hit })
const shots = process.argv.find((x) => x.startsWith('--shots='))
if (shots) await writeFile(shots.slice(8), JSON.stringify(out))
