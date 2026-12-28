// Validate the browser's animated player geometry independently of a GPU.
import { strict as assert } from 'node:assert'
import { Box3 } from 'three'
import { chassis } from '../web/chassis.js'
const cast = (op, elapsed) => ({ op, wind: 10, active: 15, total: 35, elapsed })
const kinds = ['idle', 'primary', 'secondary', 'skill', 'ultimate', 'jump', 'dodge', 'repair', 'revive']
for (let id = 0; id < 6; id++) {
  const hero = chassis(id)
  let triangles = 0,
    draws = 0
  hero.body.traverse((mesh) => {
    if (!mesh.isMesh) return
    const { position, pigment, normal } = mesh.geometry.attributes
    triangles += position.count / 3
    draws++
    assert(position.array.every(Number.isFinite), 'non-finite position')
    assert.equal(position.count, normal.count)
    assert.equal(position.count, pigment.count)
    assert.equal(position.count % 3, 0)
  })
  assert(triangles < 25000 && draws <= 12, 'player model exceeds draw budget')
  const box = new Box3()
  let time = 110,
    minimum = 1
  for (const move of [0, 12, -6])
    for (const op of kinds) {
      for (let frame = 0; frame <= 34; frame += 2) {
        const p = {
          hp: 100,
          face: [0, 1],
          velocity: [0, move],
          cast: op === 'idle' ? null : cast(op, frame),
          kits: 2,
        }
        time += 1 / 15
        hero.pose(time, p, frame, false, 0.12)
        const b = new Box3().setFromObject(hero.body, true)
        minimum = Math.min(minimum, b.min.y)
        box.union(b)
        for (let index = 0; index < 3; index++) {
          const pos = hero.muzzle(index)
          assert(pos.every(Number.isFinite) && pos.every((n) => Math.abs(n) < 4))
        }
        if (id === 5) {
          assert(hero.rig.cell1.visible)
          assert(!hero.rig.cell2.visible)
        }
      }
    }
  assert(minimum > -0.11, id + ' goes underground ' + minimum)
  assert(box.max.y < 4, 'chassis extends too high')
  console.log(id, triangles, 'tris', draws, 'batches', minimum.toFixed(3), 'minimum y')
}
