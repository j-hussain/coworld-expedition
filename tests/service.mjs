// Check every possible cache socket, including the fallback locations,
// and all repair stations. Test the actual baked terrain and display mesh.
import { readFile } from 'node:fs/promises'
import { strict as assert } from 'node:assert'
import { Group, Box3 } from 'three'
import { Form, TAU, random, GLOW } from '../web/form.js'
import { elevation, map, floorAt, pavement, deck, maintenance, region } from '../web/ground.js'
import { station, cache, magazine, present, cradle } from '../web/service.js'
await elevation(async (path) => new Response(await readFile('public/' + path)))
const directions = [1, 0.70710677, 0, -0.70710677, -1, -0.70710677, 0, 0.70710677]
const possible = []
for (let [kind, x, z] of map.sites) {
  if (kind !== 'station' && kind !== 'cache') continue
  if (kind === 'station') {
    possible.push({ kind, pos: [x, z] })
    continue
  }
  const locations = new Map()
  for (let i = 0; i < 8; i++) {
    let px = Math.fround(x + Math.fround(19 * directions[i]))
    let pz = Math.fround(z + Math.fround(19 * directions[(i + 6) % 8]))
    if (map.landmarks.some(([, a, b, r]) => Math.hypot(px - a, pz - b) < r + 7)) {
      px = x
      pz = z
    }
    locations.set(px + ',' + pz, [px, pz])
  }
  for (let pos of locations.values()) possible.push({ kind, pos })
}
const count = { station: 0, cache: 0 }
let lowest = 100,
  highest = -100,
  buried = 0,
  total = 0,
  samples = 0,
  under = 50
for (const [id, s] of possible.entries()) {
  const [x, z] = s.pos,
    r = region(x, z)
  const y = floorAt(x, z),
    isPad = s.kind === 'station'
  count[s.kind]++
  for (const step of [10, 24]) {
    const zones = maintenance([s], step)
    if (deck(x, z) > pavement(x, z) + 2) {
      assert.equal(zones.size, 0)
      continue
    }
    for (let i = 0; i < 32; i++) {
      const dx = Math.cos((i * TAU) / 32) * 4,
        dz = Math.sin((i * TAU) / 32) * 4
      const key = Math.floor((x + dx) / step) + 1000 * Math.floor((z + dz) / step)
      assert(zones.has(key))
    }
  }
  const a = new Form(),
    b = new Form(),
    args = [a, b, 0x83cdff, random(id), s, r]
  if (isPad) station(...args)
  else cache(...args)
  for (let mesh of [a, b]) {
    assert.equal(mesh.n.length, mesh.p.length)
    for (let k = 0; k < mesh.p.length; k += 9) {
      let lit = mesh.c[(4 * k) / 3 + 3] === GLOW
      for (let j = 0; j < 4; j++) {
        let xyz =
          j < 3
            ? mesh.p.slice(k + 3 * j, k + 3 * j + 3)
            : [0, 1, 2].map((i) => (mesh.p[k + i] + mesh.p[k + i + 3] + mesh.p[k + i + 6]) / 3)
        let [vx, h, vz] = xyz
        const rise = y + h - Math.max(pavement(x + vx, z + vz), deck(x + vx, z + vz))
        assert(Number.isFinite(rise))
        if (lit) {
          lowest = Math.min(lowest, rise)
          if (rise < 0) buried++
          total++
        }
        highest = Math.max(highest, rise)
        samples++
      }
    }
  }
  const p = new Group()
  if (isPad) {
    const run = cradle(p, {}, 0xabcdef, r)
    for (let t = 0; t < 300; t += 3) {
      run(true, { elapsed: t % 72, wind: 72 }, t / 30)
      const rotor = p.children[0]
      p.updateMatrixWorld(true)
      const body = new Box3().setFromObject(rotor.children[0])
      under = Math.min(under, body.min.y)
      assert(rotor.children[1].visible)
    }
    run(false, undefined, 1)
    assert(!p.children[0].children[1].visible)
  } else {
    const mover = magazine(p, {}, 0xffcc80, r)
    const walker = { pos: [x + 7, z] }
    present(mover, true, s.pos, [walker], 45, id, 0)
    assert(mover.visible)
    assert(new Box3().setFromObject(mover).max.y > 2)
    walker.pos = [x + 2.72, z]
    present(mover, true, s.pos, [walker], 45, id, 0)
    assert(!mover.visible)
    walker.pos = [x + 4.95, z]
    walker.cast = { op: 'use', target: id, wind: 12, elapsed: 11 }
    present(mover, true, s.pos, [walker], 45, id, 0)
    assert(!mover.visible)
    present(mover, false, s.pos, [], 45, id, 0)
    assert(!mover.visible)
  }
}
console.log({ count, lowest, highest, buried, total, samples, under })
assert.equal(count.station, 8)
assert(count.cache >= 65)
assert(highest < 0.32)
assert(buried === 0)
assert(under > 5.3)
