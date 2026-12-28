// A returned shot cancels one projected fan. Follow the actual replay
// poses and sample the same wheel bearings the pilot sees in the HUD.
import assert from 'node:assert/strict'
import { openEpisode } from '../tools/episode-reader.mjs'
import { dial, guarded } from '../web/vanes.js'
import { alerts } from '../web/warnings.js'
const totals = { shots: 0, casts: 0, interrupts: 0, damage: 0, views: 0 }
for (const file of process.argv.slice(2)) {
  const ep = await openEpisode(file)
  const change = ep.results.timeline.find((e) => e.kind === 'phase' && e.enemy === 34)
  if (!change) continue
  const lenses = new Map()
  for (let i = Math.floor(change.tick / 3); i <= ep.length; i++) {
    const w = ep.seek(i)
    const lens = w.hazards.find((h) => h.pattern === 'lens')
    const core = w.enemies.find((e) => e.kind === 34)
    if (lens) {
      assert.equal(lens.shape, 'fan')
      assert.equal(lens.impact - lens.start, 71)
      const theta = (lens.port * Math.PI) / 6
      assert(Math.abs(1 + lens.b[0] * Math.cos(theta) + lens.b[1] * Math.sin(theta)) < 0.0001)
      if (!lenses.has(lens.id)) totals.casts++
      lenses.set(lens.id, lens)
      if (core && w.tick < lens.impact) {
        assert.equal(core.vanes.toString(2).split('1').length - 1, 5)
        assert(Math.hypot(lens.a[0] - core.pos[0], lens.a[1] - core.pos[1]) < 0.02)
        for (const [slot, p] of w.team.entries()) {
          if (!p.hp) continue
          const wheel = dial(core, p, lens.port)
          assert(wheel.includes('#7cfff5'))
          const dir = Math.atan2(p.pos[1] - core.pos[1], p.pos[0] - core.pos[0])
          const dot = Math.cos(dir - theta)
          const cue = alerts(w, slot).lens
          assert(cue)
          // The fan includes both boundary rays. Quantised pilot
          // coordinates can lie right on the tie between two shutters.
          if (Math.abs(dot + lens.inner) > 1e-6) assert.equal(guarded(core, p), dot < -lens.inner)
          assert.equal(
            cue.hot,
            dot <= -lens.inner && Math.hypot(p.pos[0] - lens.a[0], p.pos[1] - lens.a[1]) <= lens.radius
          )
          if (Math.abs(dot - Math.cos(Math.PI / 12)) > 1e-6)
            assert.equal(/^(Primary|Blue contact)/.test(cue.text), dot > Math.cos(Math.PI / 12))
          totals.views++
        }
      }
    } else if (core) assert(!core.vanes)
    for (const e of w.events) {
      if (e.pattern !== 'lens') continue
      if (e.kind === 'damage') totals.damage++
      if (e.kind === 'auxiliary') totals.shots++
      if (e.kind === 'short') {
        const beam = lenses.get(e.hazard)
        assert(beam && e.tick >= beam.start + 9 && e.tick <= beam.impact && e.port === beam.port)
        assert(!w.hazards.some((m) => m.id === e.hazard))
        assert(
          w.events.some((a) => a.kind === 'hit' && !a.glancing && a.agent === e.agent && a.id === e.source)
        )
        totals.interrupts++
      }
    }
  }
}
console.log(totals)
assert(totals.views && totals.interrupts && totals.casts)
if (process.env.STRICT) assert(totals.damage)
