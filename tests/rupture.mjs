// The exposed valve and sleeve outlets stay on the same physical plates
// across a seek, even when the crew has separated around the wreck.
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { machine } from '../web/machines/catalog.js'
import { openEpisode } from '../tools/episode-reader.mjs'
import { alerts } from '../web/warnings.js'
const rigs = [35, 36].map((id) => machine(id, { uniforms: { dirt: { value: null } } }, 0))
const point = new Vector3()
let calls = 0,
  vents = 0,
  aligned = 0,
  off = 0,
  sleeves = 0,
  peak = 0
for (const file of process.argv.slice(2)) {
  const sim = await openEpisode(file)
  const { boss, ticks, periods, stage } = sim.results
  const q = rigs[boss - 3]
  if (!q || stage !== 'final') continue
  for (let i = Math.ceil((ticks - periods[5]) / 3); i < sim.length; i++) {
    const w = sim.seek(i),
      tick = w.tick
    const e = w.enemies.find((e) => e.kind === q.id)
    if (!e || e.phase !== 2) continue
    q.root.position.set(e.pos[0], e.height, e.pos[1])
    q.root.rotation.y = Math.atan2(...e.face)
    q.update(e, w, tick, tick / 30)
    q.root.updateMatrixWorld(true)
    if (boss === 4) {
      for (const h of w.hazards)
        if (h.source === e.id && h.port != null && h.pattern === 'furnace') {
          assert(q.drum[h.port]?.visible)
          assert.equal(h.shape, 'line')
          assert(Math.hypot(h.a[0] - h.b[0], h.a[1] - h.b[1]) > 66.9)
          sleeves++
        }
      continue
    }
    const h = w.hazards.find((h) => h.pattern === 'blowdown' && h.shape === 'fan')
    if (h) calls++
    const valve = e.vent?.[0] ?? h?.a
    assert.equal(q.valve.visible, !!valve)
    if (!valve) continue
    q.valve.getWorldPosition(point)
    peak = Math.max(peak, Math.hypot(point.x - valve[0], point.z - valve[1]))
    if (!e.vent) continue
    vents++
    for (let seat = 0; seat < 3; seat++) {
      const pilot = w.team[seat]
      if (!pilot.hp) continue
      const [x, z] = e.contact[seat]
      const near = Math.hypot(x - valve[0], z - valve[1]) <= e.vent[1]
      assert.equal(alerts(w, seat).vent.startsWith('Vent exposed'), near)
      if (near) aligned++
      else off++
    }
  }
}
console.log({ calls, vents, aligned, off, sleeves, peak })
assert(calls && vents && aligned && off && sleeves && peak < 0.51)
