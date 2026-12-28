// Match the severed cable with its last decision frame and check that
// the second return has a real, destructible origin.
import assert from 'node:assert/strict'
import { openEpisode } from '../tools/episode-reader.mjs'
import { terminal } from '../web/machines/terminal.js'
import { chainPath } from '../web/warnings.js'

const counts = { spools: 0, windups: 0, pairs: 0, shears: 0, crushed: 0, casts: 0 }
const source = terminal(51, { uniforms: { dirt: { value: null } } })
for (const file of process.argv.slice(2)) {
  const round = await openEpisode(file)
  const start = round.results.timeline.find((e) => e.kind === 'phase' && e.enemy === 37)?.tick
  if (!start) continue
  const lines = new Map(),
    bases = new Map()
  for (let frame = Math.floor(start / 3); frame <= round.length; frame++) {
    const w = round.seek(frame)
    const posts = w.enemies.filter((e) => e.kind === 51)
    assert(posts.length <= 2)
    for (const e of posts) {
      assert.equal(e.max_hp, 206)
      source.update(e, w, w.tick, w.tick / 30)
      assert(Number.isFinite(source.drum.rotation.x))
      assert(source.drum.position.y <= 2.85)
      if (bases.has(e.id)) assert.deepEqual(e.pos, bases.get(e.id))
      bases.set(e.id, e.pos)
    }
    for (const h of w.hazards.filter((e) => e.pattern === 'tripline')) {
      const id = h.feed ?? h.source
      const post = posts.find((e) => e.id === id)
      assert(post && post.break_left === 0 && post.change === 0)
      assert(posts.some((e) => e.id === h.source))
      assert(Math.hypot(h.a[0] - post.pos[0], h.a[1] - post.pos[1]) < 0.02)
      assert.equal(h.impact - h.guide[1], 19)
      assert.equal(h.impact - h.start, h.feed == null ? 34 : 50)
      const prior = lines.get(h.id)
      if (prior?.locked) assert.deepEqual(prior.h.b, h.b)
      if (!prior && h.feed != null) counts.pairs++
      lines.set(h.id, { locked: w.tick >= h.guide[1], h })
    }
    for (const e of w.events) {
      if (e.kind === 'spool') counts.spools++
      if (e.kind === 'windup' && e.pattern === 'tripline') counts.windups++
      if (e.kind === 'overrun') counts.crushed++
      if (e.kind !== 'shear') continue
      counts.shears++
      const { h } = lines.get(e.hazard)
      assert(h.guide[1] < e.tick && e.tick <= h.impact)
      assert(chainPath(h, [e.x, e.y]) < h.radius + 0.02)
      assert(w.team[e.agent].class < 2)
      assert(!w.enemies.some((post) => post.id === e.id))
      assert(!w.hazards.some((h) => h.source === e.id || h.feed === e.id))
      assert(Math.hypot(e.to[0] - h.a[0], e.to[1] - h.a[1]) < 0.001)
    }
  }
  counts.casts += lines.size
}
console.log(counts)
assert(counts.spools && counts.windups)
if (process.env.STRICT) assert(counts.pairs && counts.shears && counts.crushed)
