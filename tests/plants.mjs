// Check both ends of the daylight grid using decoded observations, then
// compare the articulated mirrors with the authoritative bearings. Set
// FIELD_SHOTS to make a list of ordinary spectator cuts for inspection.
import assert from 'node:assert/strict'
import { writeFile, mkdir } from 'node:fs/promises'
import { Vector3 } from 'three'
import { openEpisode } from '../tools/episode-reader.mjs'
import { machine } from '../web/machines/catalog.js'
import { connections, liveLine } from '../web/grid.js'
import { tip } from '../web/sweep.js'
import { crest, crossing } from '../web/refraction.js'
import { alerts } from '../web/warnings.js'

const tolerance = 0.016
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
const counts = { arcs: 0, crossings: 0, connections: 0, live: 0, disabled: 0, grounded: 0 }
const variants = new Map(),
  cases = new Map()
const scanner = machine(47, {}, 1)
let worst = 0
for (const file of process.argv.slice(2)) {
  const ep = await openEpisode(file)
  const { info, results } = ep
  if (info.profile === 'fixture') continue
  const mesh = info.sites.filter((s) => s.installation >= 47)
  assert.equal(mesh.length, 4)
  const watched = new Map()
  for (const site of mesh) {
    const links = connections(info, site)
    assert.equal(links.length, 2)
    for (const c of links) {
      assert.equal(c.kind, 'camp')
      assert.equal(c.grid, site.id)
      counts.connections++
    }
  }
  const charts = new Map()
  const limits = results.periods
  const firstEnd = limits[0],
    secondStart = firstEnd + limits[1],
    secondEnd = secondStart + limits[2]
  for (let i = 0; i < ep.length; i += 3) {
    if (i * 3 >= firstEnd && i * 3 < secondStart) continue
    if (i * 3 >= secondEnd) break
    const w = ep.seek(i)
    if (!w.stage.startsWith('day')) continue
    const { tick } = w
    for (const e of w.enemies) {
      if (!e.aggro || e.site == null) continue
      const site = info.sites[e.site]
      if (e.kind !== site.installation) continue
      const live = connections(info, site).filter((c) => liveLine(w, site, c)).length
      assert.equal(e.grid?.[0] ?? 0, live)
      if (live) counts.live++
      else if (e.kind >= 47 || site.grid != null) counts.disabled++
      if (e.kind < 47 && site.grid == null) continue
      const kind = e.kind >= 47 ? e.kind : 12 + e.affinity
      const list = w.hazards.filter((h) => h.source === e.id && (e.kind >= 47 || h.pattern === 'discharge'))
      if (!list.length) continue
      const watch = w.team
        .map((p, index) => ({ index, distance: distance(p.pos, e.pos) }))
        .filter((x) => w.team[x.index].hp > 0)
        .sort((a, b) => Math.abs(a.distance - 20) - Math.abs(b.distance - 20))[0]
      const at = (key, t) => {
        if (!watch) return
        let set = charts.get(kind)
        if (!set) charts.set(kind, (set = new Map()))
        const err = Math.abs(watch.distance - 20)
        if (!set.has(key) || set.get(key).err > err)
          set.set(key, {
            name: key,
            at: Math.max(0, t),
            mode: 'track',
            seat: watch.index,
            lead: 51,
            speed: 3,
            err,
          })
      }
      if (e.kind === 47) {
        scanner.root.position.set(e.pos[0], e.height, e.pos[1])
        scanner.root.rotation.y = Math.atan2(...e.face) + 0.018
        scanner.update(e, w, tick, tick / 30, 1, 0)
        scanner.root.updateMatrixWorld(true)
      }
      for (let h of list) {
        const id = h.id
        const phase = e.phase
        const key = h.pattern + '-' + h.shape + '-' + phase + '-' + (h.port ?? 0)
        if (!watched.has(id)) {
          watched.set(id, key)
          if (['sluice', 'traverse', 'winnow', 'pour', 'discharge'].includes(h.pattern))
            variants.set(key, (variants.get(key) || 0) + 1)
        }
        if (h.sweep) {
          assert(h.beam)
          assert.equal(e.kind, 47)
          const dest = tip(h, tick)
          assert(distance(h.b, dest) < tolerance)
          if (tick < h.impact) continue
          const marker = new Vector3()
          scanner.scans[h.port].getWorldPosition(marker)
          const dx = dest[0] - e.pos[0],
            dz = dest[1] - e.pos[1]
          const error =
            Math.abs((marker.x - e.pos[0]) * dz - (marker.z - e.pos[1]) * dx) / Math.hypot(dx, dz)
          worst = Math.max(worst, error)
          assert(error < tolerance, 'drift at ' + tick + ' ' + error)
          assert(!alerts(w, e.focus).winch?.includes('chain'))
          counts.arcs++
        }
        if (h.front) {
          const dir = Math.sign(h.front[1] - h.front[0])
          assert.equal(dir === 1 ? h.front[0] : h.front[1], 4)
          for (const p of w.team) {
            const [a, b] = crossing(h, p.pos)
            const inside =
              tick >= h.impact &&
              tick <= h.end &&
              Math.abs(crest(h, tick) - distance(h.a, p.pos)) <= h.inner
            assert.equal(tick >= a && tick <= b, inside)
            counts.crossings++
          }
        }
        if (h.shape === 'share' && h.pattern === 'discharge') counts.grounded++
        if (h.pattern === 'discharge') {
          at(h.shape + '-aim', h.impact - 9)
          at(h.shape + '-release', h.impact + 1)
        } else if (['sluice', 'winnow', 'traverse', 'pour'].includes(h.pattern)) {
          if (h.impact > tick) at('phase' + phase + '-charge', h.impact - 13)
          const fired = h.impact + (h.front || h.sweep ? 14 : 1)
          at(
            'phase' +
              phase +
              '-' +
              h.shape +
              (h.front && h.front[1] < 10 ? '-in' : h.port === 1 ? '-reverse' : ''),
            fired
          )
        }
      }
    }
  }
  for (const [id, frames] of charts) {
    const shots = [...frames.values()].sort((a, b) => a.at - b.at)
    const score = shots.length * 10 - shots.reduce((n, x) => n + Math.min(9, x.err), 0)
    if (!cases.has(id) || cases.get(id).score < score) cases.set(id, { file, shots, score })
  }
}
console.log(counts, 'offset', worst, [...variants.entries()].sort())
for (const [id, { file, shots }] of cases) {
  if (process.env.FIELD_SHOTS) {
    const dir = process.env.FIELD_SHOTS + '/' + id
    await mkdir(dir, { recursive: true })
    await writeFile(dir + '/source.txt', file + '\n')
    await writeFile(dir + '/shots.json', JSON.stringify(shots, null, 2))
  }
}
assert(
  counts.arcs > 0 && counts.crossings > 0 && counts.live > 0 && counts.disabled > 0 && counts.grounded > 0
)
for (let i = 47; i <= 50; i++) assert(cases.has(i), 'Need a replay of ' + i)
