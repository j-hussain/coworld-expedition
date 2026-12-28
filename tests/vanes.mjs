// node tests/vanes.mjs [episode replays] [--shots=selection.json]
// The HUD and external policies use the same public bearings. In a
// replay, collect representative strikes and check station attribution.
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { openEpisode } from '../tools/episode-reader.mjs'
import { guarded } from '../web/vanes.js'
import { shutterRing } from '../web/vanes.js'
import { Group, MeshBasicMaterial } from 'three'

const p = new Group(),
  draw = shutterRing(p, new MeshBasicMaterial())
const base = { id: 1, pos: [4, -3], radius: 4 }
const positions = new Map([[1, { root: p }]])
for (let i = 0; i < 12; i++) {
  let e = { ...base, vanes: 1 << i }
  for (let da of [-0.499, 0.02, 0.499, 0.501, -0.501]) {
    const a = ((i + da) * Math.PI) / 6
    assert.equal(guarded(e, { pos: [4 + 10 * Math.cos(a), -3 + 10 * Math.sin(a)] }), Math.abs(da) < 0.5)
  }
  draw({ stage: 'day1', enemies: [e] }, 12, positions, false)
  const rack = p.children[0]
  assert.equal(rack.count, 1)
  const x = rack.instanceMatrix.array[8],
    z = rack.instanceMatrix.array[10]
  assert(guarded(e, { pos: [4 + x, -3 + z] }))
}
draw({ stage: 'day2', enemies: [{ ...base, vanes: 0x7ff }] }, 21, positions, true)
assert.equal(p.children[0].count, 11)
draw({ stage: 'final', enemies: [] }, 300, positions, true)
assert.equal(p.children[0].visible, false)
const argv = process.argv.slice(2)
const summaries = []
for (let file of argv.filter((x) => !x.startsWith('--'))) {
  const ep = await openEpisode(file)
  const out = [],
    picked = new Set()
  let shields = 0,
    salvage = 0,
    refill = 0
  for (let i = 0; i < ep.length; i += 300) {
    const { events } = ep.decisions(i)
    for (const e of events) {
      if (e.kind === 'salvage') salvage++
      if (e.kind === 'refill') refill++
      if (!e.guarded) continue
      shields++
      assert(e.kind === 'hit' && !e.punish)
      if (picked.has(e.id)) continue
      const w = ep.tick(e.tick - 1)
      const heavy = w.enemies.find((o) => o.id === e.id)
      if (!heavy?.vanes) continue
      const n = heavy.vanes.toString(2).split('1').length - 1
      if (heavy.kind === 34) {
        assert(w.stage === 'final' && heavy.phase === 2)
        assert.equal(n, 5)
        assert(w.hazards.some((h) => h.source === e.id && h.pattern === 'lens'))
      } else {
        assert(w.stage.startsWith('day'))
        assert(n >= 3 && n <= 9)
      }
      picked.add(e.id)
      out.push({
        at: e.tick + 1,
        seat: e.agent,
        name: 'bearing' + heavy.kind + 't' + e.tick,
        mode: 'track',
        lead: 33,
        wait: 65,
        speed: 2,
      })
    }
  }
  console.log(
    file,
    shields,
    'shutter contacts on',
    picked.size,
    'machines,',
    salvage,
    'spares and',
    refill,
    'refills'
  )
  summaries.push(out)
}
const path = argv.find((x) => x.startsWith('--shots='))?.slice(8)
if (path) await writeFile(path, JSON.stringify(summaries))
