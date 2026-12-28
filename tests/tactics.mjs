// Re-read the public records with the shipped replay kernel. Compare actual
// releases with the preceding decision and the final accounting, even at
// decision-window boundaries. Pass recordings covering the four mechanics.
import assert from 'node:assert/strict'
import { openEpisode } from '../tools/episode-reader.mjs'
import { inWinding } from '../web/constructs/station.js'
import { shelter } from '../web/contacts.js'

const plate = [3, 0.71, 7]
let lines = []
shelter({ beam: (a, b) => lines.push(a, b) }, { face: [0, -1] }, plate)
for (const [x, , z] of lines) {
  assert(Math.abs(x - 3) <= 3.151)
  assert(z >= 7 - 1.711)
  assert(Math.hypot(x - 3, z - 7) <= 6.001)
}
const p = { hp: 1, height: 7, pos: [0, 0], zone: [[0, 5], 181, 7, 0] }
assert.equal(inWinding(p, 149), true)
assert.equal(inWinding(p, 150), false)
assert.equal(inWinding({ ...p, height: 1.99 }, 15), false)
assert.equal(inWinding({ ...p, pos: [0, -0.01] }, 15), false)

const totals = { precision: 0, taps: 0, glancing: 0, guard: 0 }
for (const path of process.argv.slice(2)) {
  const ep = await openEpisode(path)
  const totalsPerSeat = [0, 0, 0]
  const refunded = new Set()
  for (let i = 0; i < ep.length; i += 300) {
    const { events } = ep.decisions(i)
    for (const e of events) {
      const cls = ep.info.classes[e.agent]
      if (e.kind === 'strike' && e.tap) {
        assert.equal(cls, 5)
        assert.equal(e.ability, 0)
        totals.taps++
        totalsPerSeat[e.agent]++
        const [[x, z]] = e.tap
        assert(Math.hypot(e.from[0] - x, e.from[1] - z) <= 5.016)
        const before = ep.tick(e.tick - 1).team[e.agent]
        assert(before.zone && before.zone[1] > e.tick + 31)
        assert(before.zone[3] < e.tick)
        assert.equal(before.cast.op, 'primary')
        assert(Math.hypot(before.zone[0][0] - x, before.zone[0][1] - z) < 0.008)
        const after = ep.tick(e.tick + 2).team[e.agent]
        if (after.zone) assert.equal(after.zone[1], before.zone[1] - 30)
      } else if (e.kind === 'evade' && e.refund != null) {
        assert.equal(cls, 1)
        totals.precision++
        const after = ep.tick(e.tick + 2).team[e.agent]
        assert(Number.isInteger(e.refund) && e.refund >= 0 && e.refund <= 13)
        const id = [e.agent, after.evaded].join('/')
        assert(!refunded.has(id))
        refunded.add(id)
        if (after.cast?.op === 'dodge') {
          assert(e.tick > after.evaded && e.tick <= after.evaded + 5)
          assert.equal(after.cd[2], 0)
        }
      } else if (e.kind === 'hit' && e.glancing) {
        assert.equal(cls, 3)
        assert(e.amount > 0)
        totals.glancing++
      } else if (e.kind === 'block' && e.to !== e.agent && !e.intercept) {
        assert.equal(cls, 0)
        totals.guard++
      }
    }
  }
  assert.deepEqual(
    totalsPerSeat,
    ep.results.players.map((x) => x.stats.taps)
  )
}
console.log(totals)
if (process.argv.length > 2) for (const count of Object.values(totals)) assert(count > 0)
