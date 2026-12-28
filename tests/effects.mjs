// Drive actual emitters, poses and CPU vertex generation from the same
// reconstructed observations as the browser. WebGL remains a separate test.
// STRIDE=1 evaluates every recorded decision, START and END are simulation ticks.
import { readFile } from 'node:fs/promises'
import { strict as assert } from 'node:assert'
import { Group, PerspectiveCamera, Scene } from 'three'
import { elevation } from '../web/ground.js'
import { machine, machineCount } from '../web/machines/catalog.js'
import { transit } from '../web/flight.js'
import { chassis } from '../web/chassis.js'
import { Effects } from '../web/fx.js'
import { openEpisode } from '../tools/episode-reader.mjs'
await elevation(async (path) => new Response(await readFile('public/' + path)))
const stride = Number(process.env.STRIDE || 4)
const start = Math.floor(Number(process.env.START || 0) / 3),
  end = Math.ceil(Number(process.env.END || Infinity) / 3)
assert(Number.isInteger(stride) && stride > 0 && start >= 0 && end > start)
const fx = new Effects(new Scene()),
  camera = new PerspectiveCamera(),
  material = { uniforms: { dirt: { value: null } } }
const kinds = new Set(),
  moves = new Set(),
  patterns = new Set(),
  events = new Set(),
  stages = new Set()
const highs = {},
  pool = new Map()
let file = '',
  tick = 0,
  vertices = 0,
  poses = 0
for (const name of ['soft', 'glow', 'dots']) {
  const stream = fx[name],
    vertex = stream.vertex
  highs[name] = 0
  stream.vertex = function (point, c, a, size = 1) {
    if (!Number.isFinite(point[0] + point[1] + point[2] + c + a + size)) {
      throw Error(
        `Invalid ${name} vertex [${point}] colour ${c} opacity ${a} size ${size} in ${file} @ ${tick}`
      )
    }
    if (this.count >= this.n) throw Error(`${name} overflow in ${file} @ ${tick}`)
    vertices++
    vertex.call(this, point, c, a, size)
    if (this.count > highs[name]) highs[name] = this.count
  }
}
const ring = fx.ring
fx.ring = function (p, r, w, c, a, from = 0, to = 2 * Math.PI, ...rest) {
  assert(
    Math.abs(to - from) <= Math.PI * 2 + 0.0001,
    'Arc spans more than one turn at ' + file + ' tick ' + tick
  )
  return ring.call(this, p, r, w, c, a, from, to, ...rest)
}
function rig(e, ordinal) {
  // Several copies of a machine can be in the same observation.
  const key = [e.kind, e.affinity, ordinal].join('-')
  if (!pool.has(key)) pool.set(key, machine(e.kind, material, e.affinity))
  return pool.get(key)
}
for (file of process.argv.slice(2)) {
  fx.reset()
  const ep = await openEpisode(file)
  const { info, results } = ep
  const players = results.classes.map((id) => {
    const q = chassis(id, material)
    q.root = new Group()
    q.root.add(q.body)
    q.id = id
    return q
  })
  for (let frame = start; frame <= Math.min(ep.length, end); frame += stride) {
    const w = ep.seek(frame)
    tick = w.tick + (frame % 3) * 0.29
    const slot = Math.floor(frame / 71) % 3
    const t = tick / 30
    stages.add(w.stage)
    const foes = new Map(),
      counts = new Map()
    for (const [i, p] of w.team.entries()) {
      const q = players[i]
      q.root.position.set(p.pos[0], p.height, p.pos[1])
      q.root.rotation.y = q.angle = Math.atan2(...p.face)
      const flight = transit(p, p, 0, info.step, tick, q.motion?.flight)
      q.motion = flight ? { ...p, flight } : p
      q.pose(t, q.motion, tick, false, 0, q.angle, true)
      q.root.updateMatrixWorld(true)
      if (p.cast) moves.add(p.class + '-' + p.cast.op)
    }
    camera.position.copy(players[slot].root.position)
    camera.position.y += 5
    camera.position.z += 8
    for (const e of w.enemies) {
      kinds.add(e.kind)
      const n = counts.get(e.kind) ?? 0
      counts.set(e.kind, n + 1)
      const q = rig(e, n)
      foes.set(e.id, q)
      q.root.position.set(e.pos[0], e.height, e.pos[1])
      q.root.rotation.y = q.angle = Math.atan2(...e.face)
      q.fx = q.update(e, w, tick, t, 1, 0.53)
      q.root.updateMatrixWorld(true)
    }
    for (const h of w.hazards) patterns.add(h.pattern + '-' + h.shape)
    for (const e of w.events) events.add(e.kind)
    const lock = w.enemies[0]?.id
    const s = { info, slot, lock, vantage: slot }
    fx.draw(camera, w, players, foes, s, tick, t, 1080)
    poses++
  }
  console.log(`${file}   ${poses} poses   ${kinds.size} models   ${patterns.size} attacks`)
}
assert(poses > 0)
if (process.env.FULL) {
  assert.deepEqual(
    [...kinds].sort((a, b) => a - b),
    Array.from({ length: machineCount }, (_, i) => i)
  )
  assert(patterns.has('winnow-low'))
  assert(stages.has('final'))
}
console.log({ vertices, highs, actions: moves.size, events: events.size, stages: [...stages] })
