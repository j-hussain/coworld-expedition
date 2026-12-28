// Exercise the same compressed attributes and dynamic meshes as the game.
import { strict as assert } from 'node:assert'
import { readFile } from 'node:fs/promises'
import { Box3 } from 'three'
import { chassis } from '../web/chassis.js'
import { loadCastings, finishCasting } from '../web/constructs/polish.js'
import { aimBody, Differential } from '../web/constructs/drive.js'
import { Presentation } from '../web/anticipation.js'

await loadCastings(async (path) => new Response(await readFile('public/' + path)))
const before = [-0.152, -0.988],
  after = [0.98, -0.19]
const actor = {
  face: before,
  cast: { op: 'secondary', aim: before, elapsed: 45, total: 46 },
  pos: [54, 67],
  height: 3.7,
  lift: 0,
}
const later = { ...actor, cast: null, face: after, pos: [54.1, 67] }
const motion = new Presentation({}, 1, [actor, later])
const basis = {}
const yaw = Math.atan2(...before)
assert.equal(aimBody(basis, actor, 18330, 1 / 60, true), yaw)
for (let i = 0; i < 4; i++) {
  const local = motion.sample(i / 4)
  assert.equal(local.face, before)
  assert(Math.abs(local.velocity[0] - 3) < 1e-6)
  assert.equal(aimBody(basis, { ...actor, ...local }, 18330 + i / 4, 1 / 120), yaw)
}
assert.equal(aimBody(basis, later, 18332, 1 / 60), yaw)
assert.notEqual(aimBody(basis, later, 18334, 1 / 60), yaw)
assert.equal(aimBody(basis, later, 400, 1 / 60, true), Math.atan2(...after))

for (let id = 0; id < 6; id++) {
  const model = chassis(id),
    mat = { name: 'cast' }
  const shoe = model.rig.treads?.children[0].geometry
  const oldNormal = shoe?.attributes.normal
  finishCasting(model.body, id, mat)
  model.body.traverse((o) => {
    if (!o.isMesh) return
    const { position, normal, pigment, ambient, edge } = o.geometry.attributes
    assert.equal(o.material, mat)
    assert.equal(ambient.count, position.count)
    assert.equal(edge.count, position.count)
    assert.equal(normal.count, pigment.count)
    for (let i = 0; i < edge.count; i += 3)
      for (let k = 0; k < 3; k++) {
        const alt = edge.array[3 * (i + k) + k]
        assert(alt > 0)
        assert.equal(edge.array[3 * (i + ((k + 1) % 3)) + k], alt === 65535 ? 65535 : 0)
      }
  })
  if (!shoe) continue
  assert.equal(shoe.attributes.normal, oldNormal, 'tread binding preserved')
  const model1 = chassis(id)
  finishCasting(model1.body, id, mat)
  const still = model1.rig.treads.children[0].geometry
  const vertices = Array.from(shoe.attributes.position.array)
  const normals = Array.from(shoe.attributes.normal.array)
  const differential = new Differential(0.698)
  for (let i = 0; i < 135; i++) {
    const velocity = [6 * Math.sin(i / 25), 6 * Math.cos(i / 25)]
    const steering = differential.drive(1 / 60, 0, velocity, i === 0)
    model.pose(i / 60, { hp: 100, face: [0, 1], velocity }, i * 0.5, false, 0, 0, i === 0)
    assert(Math.abs(model.rig.treads.rotation.y - steering) < 1e-8)
    assert.equal(model.rig.saddle.rotation.y, 0)
    assert(Math.abs(model.rig.armor.rotation.y - steering) < 1e-8)
    const box = new Box3().setFromObject(model.rig.treads, true)
    assert(box.min.y > -0.051 && box.min.y < 0.104)
    assert(Math.abs(differential.left - differential.right - differential.angle * 1.396) < 1e-6)
  }
  const delta = (attr) => Array.from(attr.array).some((v, k) => v !== normals[k])
  assert(delta(shoe.attributes.normal), 'rolling shoe normals change')
  assert(!delta(still.attributes.normal), 'a second Artillerist is independent')
  assert.deepEqual(Array.from(still.attributes.position.array), vertices)
  assert(Math.abs(model.muzzle()[0]) < 0.1, 'gun remains trained')
}
// Reversing along the same line leaves the drive frame in place.
const gear = new Differential(0.698)
gear.drive(0, 0, [0, 0], true)
assert.equal(gear.drive(0.1, 0, [0, -8]), 0)
assert.equal(gear.left, -0.8)
assert.equal(gear.right, -0.8)
console.log('Verified all six meshes, sequential aim, split tread motion, isolated normals and reversing')
