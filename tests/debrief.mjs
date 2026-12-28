// Verify analysis of public replays using only their resolved decisions,
// the Rust viewer and the episode results. Include both failures and wins.
import assert from 'node:assert/strict'
import { openEpisode } from '../tools/episode-reader.mjs'
import { analyse, inspect } from '../tools/debrief.mjs'

const files = process.argv.slice(2)
if (!files.length) throw Error('Supply at least one replay')
let shutdowns = 0,
  commands = 0,
  intercepts = 0,
  faults = 0
for (const file of files) {
  const record = await openEpisode(file),
    r = record.results
  const journal = record.journal()
  const report = analyse(record)
  assert.equal(
    report.periods.reduce((t, p) => t + p.end - p.start, 0),
    r.ticks
  )
  assert.deepEqual(
    report.periods.flatMap((p) => p.cleared),
    r.cleared
  )
  const fields = {
    taken: 'taken',
    damage: 'damage',
    punish: 'punish',
    revive: 'revives',
    reboots: 'reboots',
    recalls: 'recalls',
    evaded: 'evades',
    help: 'ally_repairs',
    protect: 'ally_prevented',
    splits: 'shared',
    couplings: 'couplings',
    supplied: 'supplied',
    combos: 'combos',
  }
  for (let i = 0; i < 3; i++) {
    const stats = r.players[i].stats
    const pilot = report.periods.map((p) => p.seats[i])
    for (let [field, stat] of Object.entries(fields)) {
      assert.equal(
        pilot.reduce((v, s) => v + s[field], 0),
        stats[stat],
        stat + ' ' + file + ' @' + i
      )
    }
    for (const s of pilot) {
      const categories = Object.values(s.threats)
      assert.equal(categories.reduce((v, a) => v + a.taken, 0) + (s.patterns.storm ?? 0), s.taken)
      for (const k of ['evaded', 'shielded', 'airborne']) {
        assert.equal(
          categories.reduce((v, a) => v + a[k], 0),
          s[k]
        )
      }
    }
    const orders = pilot.reduce((n, s) => n + Object.values(s.orders).reduce((a, b) => a + b, 0), 0)
    assert.equal(orders, record.length)
    commands += orders
    const downs = pilot.flatMap((p) => p.downs)
    shutdowns += downs.length
    assert.equal(downs.length, stats.downed)
    for (const d of downs) {
      if (d.source !== 'Storm') {
        assert(d.hazard > 0 && d.pattern && d.shape && d.impact <= d.tick)
      }
      const [row] = inspect(record, i, d.issued, 0)
      assert.equal(row.order.op, d.op)
      assert.equal(row.hp, d.hp)
      assert(row.hp > 0, 'Last pre-failure sample should precede the fatal hit at ' + d.tick)
      assert(row.events.some((e) => e.kind === 'down' && e.machine === d.source && e.tick === d.tick))
    }
    for (const event of journal.fallbacks?.[i] ?? []) {
      const [row] = inspect(record, i, event.tick, 0)
      assert.equal(row.fallback, event.reason)
      assert.equal(row.order.op, 'idle')
      faults += event.count
    }
  }
  for (const kind of ['echo', 'overload', 'tether', 'sever', 'detach', 'reel', 'grounded']) {
    const counted = report.periods.reduce((n, s) => n + (s.interactions[kind] ?? 0), 0)
    assert.equal(counted, journal.events.filter((e) => e.kind === kind).length)
  }
  for (let e of journal.events.filter((e) => e.kind === 'dispatch')) {
    const close = journal.events.filter((x) => x.id === e.id && ['recover', 'dock'].includes(x.kind))
    if (r.ticks >= e.dock) assert.equal(close.length, 1)
    if (close.length) {
      const [last] = close
      if (last.kind === 'recover') {
        assert(last.tick <= e.dock)
        intercepts++
      } else assert.equal(last.tick, e.dock)
    }
  }
}
console.log(
  files.length,
  'verified episodes,',
  commands,
  'resolved orders,',
  faults,
  'fallbacks,',
  shutdowns,
  'shutdowns,',
  intercepts,
  'intercepts'
)
