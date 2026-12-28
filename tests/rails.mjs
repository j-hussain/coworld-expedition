import * as T from 'three'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { rail } from '../web/induction.js'
import { Form } from '../web/form.js'
import { crossing } from '../web/ui/rail.js'
import { transit } from '../web/flight.js'
import { civilWorks } from '../web/monuments.js'
import { elevation, map, floorAt } from '../web/ground.js'
import { nightWorks } from '../web/nightworks.js'
await elevation(async (path) => new Response(await readFile('public/' + path)))
const g = new T.Group()
civilWorks(g, {}, [], [], [])
nightWorks(g, {}, [], [])
g.updateMatrixWorld(true)
const heights = new Float32Array(962 * 962).fill(-99)
let total = 0
const v = [0, 1, 2].map(() => new T.Vector3())
g.traverse((node) => {
  const geo = node.geometry
  if (!geo) return
  const p = geo.attributes.position
  for (let index = 0; index < (geo.index?.count ?? p.count); index += 3) {
    let tri = index
    for (const u of v) {
      u.fromBufferAttribute(p, geo.index?.getX(tri) ?? tri)
      u.applyMatrix4(node.matrixWorld)
      tri++
    }
    total++
    const [a, b, c] = v
    const n =
      1 +
      Math.ceil(
        Math.max(Math.abs(a.x - b.x), Math.abs(a.z - b.z), Math.abs(a.x - c.x), Math.abs(a.z - c.z)) / 0.9
      )
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= n - i; j++) {
        const x = Math.round((a.x * (n - i - j) + b.x * i + c.x * j) / n)
        const z = Math.round((a.z * (n - i - j) + b.z * i + c.z * j) / n)
        if (Math.max(Math.abs(x), Math.abs(z)) > 480) continue
        const y = (a.y * (n - i - j) + b.y * i + c.y * j) / n,
          k = x + 480 + (z + 480) * 962
        heights[k] = Math.max(heights[k], y)
      }
  }
})

// Rasterize the reference pose of the civil works, including suspended
// pipes and arches that have no ground collider. Test offsets near the
// input boundary as well as launches down the middle. This conservative
// check covers the swept air corridor, not foliage or moving machinery.
const high = (x, z) => {
  const id = Math.round(x) + 480 + (Math.round(z) + 480) * 962
  let y = heights[id]
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) y = Math.max(y, heights[id + j * 962 + i])
  return y
}
// The pads have the same physical envelope in every region. Even
// at an offset of 5 m, the hull needs another 1.5 m on both sides.
const coils = new Form()
rail(coils, coils, 0xffffff, () => 0.5, null, 0)
let clearance = 99
for (let i = 0; i < coils.p.length; i += 3) {
  const [x, y, z] = coils.p.slice(i, i + 3)
  assert(Number.isFinite(x + y + z))
  if (y > 0.49) clearance = Math.min(clearance, Math.abs(x))
}
assert(clearance >= 6.5, 'Induction supports enter the pickup zone')
console.log('Cradle clearance beyond the last valid centre', (clearance - 5).toFixed(2))
const failures = []
let flights = 0
for (const [index, pair] of map.rails.entries()) {
  const ticks = map.launch_ticks[index]
  let worst = 1000,
    tightest = Infinity,
    deck = Infinity,
    detail
  for (const dir of [0, 1]) {
    const end = pair[dir],
      pad = pair[1 - dir]
    const site = { pos: pad, to: end, launch_ticks: ticks }
    const info = { profile: 'agent', hz: 30, closing_ticks: 4050 }
    const w = { storm: { center: pad, remaining: ticks + 120 } }
    const forecast = crossing(info, w, site)
    assert.equal(forecast.seconds, ticks / 30)
    assert(forecast.unsafe)
    w.storm.remaining = 16000
    assert.equal(crossing(info, w, site).alert, '')
    for (let j = 0; j < ticks; j += 3) {
      const at = (n) => ({
        pos: n === 0 ? pad : end,
        busy: ticks - n,
        travel: !n || n >= ticks ? null : [pad, end, n],
      })
      for (let f = 0; f < 1; f += 0.125) {
        const m = j + 3 * f
        const frame = transit(at(j), at(j + 3), f, 3, m, null)
        assert.equal(frame.until, ticks)
        assert.equal(frame.elapsed, m)
        assert(Number.isFinite(frame.pitch + frame.yaw))
        if (!j) {
          const local = transit(at(0), at(0), f, 3, m, null, { launch: [pad, end, 0, ticks] })
          assert.deepEqual(local, frame)
        }
      }
    }
    for (let start = -1; start < 24; start++) {
      const angle = (start * Math.PI) / 12,
        d = start < 0 ? 0 : 4.99
      const from = [pad[0] + d * Math.cos(angle), pad[1] + d * Math.sin(angle)]
      const y0 = floorAt(...from),
        y1 = floorAt(...end)
      flights++
      // Sample more finely than the steps of the 30 Hz authority.
      for (let i = 0; i <= ticks * 7; i++) {
        const t = i / (ticks * 7)
        const [x, z] = from.map((p, k) => p + (end[k] - p) * t)
        const y = y0 * (1 - t) + y1 * t + (t * (1 - t) * ticks * ticks) / 15
        const h = high(x, z),
          floor = floorAt(x, z)
        if (t > 0.015 && t < 0.985) deck = Math.min(deck, y - floor)
        const gap = y - h
        if (h > floor + 1.85 && gap < worst) {
          worst = gap
          detail = { index, dir, start, t, x, z, h, y }
        }
        if (gap < tightest) tightest = gap
      }
    }
  }
  if (worst < 1 || tightest < -0.6 || deck < 1) failures.push({ index, worst, tightest, deck, detail })
  console.log(
    'route',
    index + 1,
    'ticks',
    ticks,
    'structure',
    worst === 1000 ? 'clear' : worst.toFixed(1),
    'm',
    'terrain',
    deck.toFixed(1),
    'm'
  )
}
console.log(total, 'triangles', flights, 'departures in both directions')
if (failures.length) {
  console.error(failures)
  process.exitCode = 1
}
