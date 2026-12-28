// Compare the firing contraption with the actual network footprint.
// This checks that beams remain on the correct side of the wreck after
// free aiming has been replaced by the two fixed lines of guns.
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { terminal } from '../web/machines/terminal.js'
import { alerts } from '../web/warnings.js'
import { openEpisode } from '../tools/episode-reader.mjs'

const rig = terminal(35, { uniforms: { dirt: { value: null } } })
assert.equal(rig.galleries.length, 6)
let tested = [0, 0],
  maxGap = [0, 0],
  feed = 0,
  minClearance = 1e8
const ports = new Set()
for (const file of process.argv.slice(2)) {
  const ep = await openEpisode(file)
  if (ep.results.boss !== 3 || ep.results.stage !== 'final') continue
  const since = ep.results.periods.slice(0, 5).reduce((x, y) => x + y, 0)
  let braced = null
  for (let n = Math.ceil(since / 3); n <= ep.length; n++) {
    const w = ep.seek(n)
    const boss = w.enemies.find((e) => e.kind === 35)
    if (!boss) continue
    const phase = boss.phase - 1
    if (phase === 1) {
      if (braced) assert.deepEqual(boss.face, braced)
      else braced = boss.face
    }
    const salvos = w.hazards.filter((h) => h.pattern === 'broadside')
    if (!salvos.length) continue
    rig.root.position.set(boss.pos[0], boss.height, boss.pos[1])
    rig.root.rotation.y = Math.atan2(...boss.face)
    rig.update(boss, w, w.tick, w.tick / 30)
    rig.root.updateMatrixWorld(true)
    for (const h of salvos) {
      if (h.feed != null && h.impact > w.tick) {
        const provider = w.enemies.find((e) => e.id === h.feed)
        assert(provider && provider.hp > 0 && !provider.break_left)
        assert.equal(phase, 0)
        assert.equal(provider.kind, h.port % 3 === 0 ? 41 : 42)
        assert(
          alerts(
            w,
            w.team.findIndex((p) => p.hp)
          ).broadside.includes('battery')
        )
        feed++
      }
      if (w.tick - h.impact > 0 || h.impact - w.tick > 2) continue
      assert.equal(h.source, boss.id)
      assert(h.beam)
      const point = rig.galleries[h.port].localToWorld(new Vector3(0, 0, 3.29))
      const x = point.x - h.a[0],
        z = point.z - h.a[1]
      const dx = h.b[0] - h.a[0],
        dz = h.b[1] - h.a[1]
      const along = Math.max(0, Math.min(1, (x * dx + z * dz) / (dx * dx + dz * dz)))
      const gap = Math.hypot(x - along * dx, z - along * dz)
      maxGap[phase] = Math.max(maxGap[phase], gap)
      minClearance = Math.min(minClearance, point.y)
      tested[phase]++
      ports.add(h.port)
      assert(gap < h.radius * 0.69, 'turret ' + h.port + ' is ' + gap + 'm from the target lane')
      assert(point.y > 0, 'turret ' + h.port + ' buried at impact')
    }
  }
}
assert(
  tested.every((n) => n > 0) && ports.size === 6 && feed > 0,
  'Pass full expeditions with the aerial machine'
)
console.log({ tested, maxGap, minClearance, ports: ports.size, feed })
