// Sample both the transition and later swings. The physical roller on each
// fired track must lie on the same fraction of that track as in Rust.
import { strict as assert } from 'node:assert'
import { readFile } from 'node:fs/promises'
import { Group, Matrix4 } from 'three'
import { elevation } from '../web/ground.js'
import { fieldGear } from '../web/fieldgear.js'
import { alerts, changeCue } from '../web/warnings.js'
import { openEpisode } from '../tools/episode-reader.mjs'
await elevation(async (path) => new Response(await readFile('public/' + path)))
const root = new Group(),
  draw = fieldGear(root, {})
const wheels = root.getObjectByName('detached rail drums')
const patterns = new Map()
const sample = new Matrix4()
let wheelSamples = 0,
  maxError = 0,
  frames = 0,
  parts = 0
for (const file of process.argv.slice(2)) {
  const ep = await openEpisode(file)
  for (const e of ep.results.timeline) {
    if (e.kind !== 'phase' || e.enemy < 20 || e.enemy >= 32) continue
    const at = e.tick
    for (let i = Math.ceil(at / 3); i <= ep.length && i * 3 <= at + 126; i++) {
      const w = ep.seek(i)
      const tick = w.tick
      const boss = w.enemies.find((x) => x.kind === e.enemy)
      if (!boss) break
      if (tick < at + 77) {
        assert(!changeCue(boss).includes('Reconfiguring'))
        assert.equal(boss.charge, Math.max(at + 43 - tick, 0))
        if (!patterns.has(e.enemy)) patterns.set(e.enemy, boss.pattern)
        else assert.equal(patterns.get(e.enemy), boss.pattern)
      }
      if (tick < at + 43) assert(w.hazards.filter((h) => h.pattern === boss.pattern).length >= 2)
      if (e.enemy === 31) {
        const first = w.hazards.find((h) => h.pattern === 'cascade' && h.impact > tick)
        if (first && w.team[first.bound].hp) assert.equal(alerts(w, first.bound).link.impact, first.impact)
      }
      draw(w, tick, tick / 30)
      for (const mesh of root.children) {
        if (!mesh.visible) continue
        assert(mesh.count > 0)
        parts += mesh.count
        assert(mesh.instanceMatrix.array.subarray(0, 16 * mesh.count).every(Number.isFinite))
      }
      const cars = w.hazards.filter(
        (h) => h.pattern === 'crossing' && tick >= h.impact - 24 && tick <= h.end + 1
      )
      assert.equal(wheels.count, cars.length)
      for (const [j, h] of cars.entries()) {
        if (tick < h.impact || tick > h.end) continue
        wheels.getMatrixAt(j, sample)
        const f = (tick - h.impact) / (h.end - h.impact)
        const [x, z] = h.a.map((p, k) => p * (1 - f) + h.b[k] * f)
        const [u, , v] = sample.elements.slice(12)
        maxError = Math.max(maxError, Math.hypot(x - u, z - v))
        wheelSamples++
      }
      frames++
    }
  }
}
console.log({ distinct: patterns.size, wheelSamples, maxError, frames, parts })
assert.equal(patterns.size, 12)
assert.equal(new Set(patterns.values()).size, 12)
assert(wheelSamples && maxError < 0.0001)
