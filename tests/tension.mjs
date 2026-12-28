// Replay pinning, release and escape. The archive must have the same
// wheel orientation following a direct seek as after continuous play.
import assert from 'node:assert/strict'
import { terminal } from '../web/machines/terminal.js'
import { openEpisode } from '../tools/episode-reader.mjs'
import { alerts } from '../web/warnings.js'

const stats = {
  clamps: 0,
  held: 0,
  cut: 0,
  free: 0,
  detached: 0,
  release: 0,
  rolls: 0,
  hits: 0,
  contacts: 0,
  seeks: 0,
}
let maxError = 0
const norm = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
const pose = (q, w) => {
  const e = w.enemies.find((e) => e.kind === 37)
  q.root.rotation.y = e.phase === 1 ? 0 : Math.atan2(...e.face)
  q.root.position.set(e.pos[0], 0, e.pos[1])
  q.update(e, w, w.tick, w.tick / 30)
  q.root.updateMatrixWorld(true)
  return q.vault.matrixWorld.toArray()
}
const live = terminal(37, { uniforms: { dirt: { value: null } } })
const jump = terminal(37, { uniforms: { dirt: { value: null } } })
for (const file of process.argv.slice(2)) {
  const ep = await openEpisode(file)
  if (ep.results.boss !== 5 || ep.results.stage !== 'final') continue
  const since = ep.results.periods.slice(0, 5).reduce((x, y) => x + y, 0)
  let last = null
  const clamps = new Set()
  const orientations = []
  for (let n = Math.ceil(since / 3); n <= ep.length; n++) {
    const w = ep.seek(n)
    const shell = w.enemies.find((e) => e.kind === 37)
    if (!shell) continue
    const matrix = pose(live, w)
    if (shell.phase === 2) {
      assert(shell.rolled >= 0)
      if (last?.rolled != null) {
        assert(last.rolled <= shell.rolled)
        const distance = norm(last.pos, shell.pos)
        const delta = shell.rolled - last.rolled
        const residual = distance - delta
        assert(residual <= 0.027, 'distance lost')
        maxError = Math.max(maxError, residual)
      }
      if (n % 43 === 0) orientations.push({ n, matrix })
    }
    last = shell
    const clamp = w.enemies.find((e) => e.kind === 46)
    if (clamp) {
      clamps.add(clamp.id)
      const [start, end] = clamp.timing
      assert(w.tick >= start && w.tick < end)
      assert.equal(end - w.tick, clamp.charge)
      assert.equal(shell.charge, clamp.charge)
      assert.equal(shell.pattern, 'tension')
      const line = w.hazards.find((h) => h.feed === clamp.id && h.shape === 'line')
      assert(line && line.pattern === 'tension' && line.source === shell.id)
      assert(norm(line.b, clamp.pos) < 0.02)
    }
    for (const [i, p] of w.team.entries()) {
      if (!p.tether) continue
      const [id, point, radius, release] = p.tether
      assert(p.hp && clamp && clamp.id === id && radius === 5.5)
      assert.deepEqual(point, clamp.pos)
      assert.equal(release, clamp.timing[1])
      assert(alerts(w, i).tension.includes('Caught'))
    }
    for (const h of w.hazards) {
      if (h.pattern !== 'tension' || h.shape !== 'line' || w.tick < h.impact || shell.phase === 1) continue
      const u = (w.tick - h.impact) / (h.end - h.impact)
      const expected = h.a.map((v, i) => v + (h.b[i] - v) * u)
      assert(norm(expected, shell.pos) < 0.03, 'vault away from its advertised path')
      stats.rolls++
    }
  }
  for (const { n, matrix } of orientations.reverse()) {
    const w = ep.seek(n)
    assert.deepEqual(pose(jump, w), matrix)
    stats.seeks++
  }
  stats.clamps += clamps.size
  for (const e of ep.journal().events) {
    if (e.kind === 'tether') stats.held++
    if (e.kind === 'sever') {
      stats.cut++
      stats.free += e.crew.filter(Boolean).length
    }
    if (e.kind === 'detach') stats.detached++
    if (e.kind === 'reel') stats.release++
    if (e.kind === 'damage' && e.pattern === 'tension') stats.hits++
    if (['airborne', 'evade', 'block', 'damage'].includes(e.kind) && e.pattern === 'tension')
      stats.contacts++
  }
}
console.log({ stats, maxError })
assert(stats.clamps && stats.seeks && stats.rolls, 'Pass full expeditions with a rolling encounter')
