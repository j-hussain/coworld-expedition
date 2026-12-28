// Camera regressions at surveyed heights. Reproduces field encounters on
// both sides of Precipia's ridges, including a scanner behind a sentry.
import { strict as assert } from 'node:assert'
import { readFile } from 'node:fs/promises'
import { PerspectiveCamera, Vector3 } from 'three'
import { CameraRig } from '../web/camera.js'
import { elevation, ground } from '../web/ground.js'
import { regional } from '../web/machines/regional.js'

global.fetch = async (file) => new Response(await readFile('public/' + file))
global.innerHeight = 900
await elevation()
function place(x, z) {
  return { position: new Vector3(x, ground(x, z), z) }
}
const camera = new PerspectiveCamera(57, 16 / 9, 0.15, 4200)
const field = regional(16, { uniforms: { dirt: { value: null } } }, 1)
const normal = regional(2, { uniforms: { dirt: { value: null } } }, 0)
const rig = new CameraRig(camera)
const foes = new Map([
  [141, field],
  [142, normal],
])
const positions = [
  [-193.07, -375.72, -179.25, -392.39],
  [-179.73, -375.85, -170.16, -397.6],
  [-408.75, -296.51, -390.11, -307.82],
]
for (const [x, z, u, v] of positions) {
  const s = { watching: true, kind: 'replay', tick: 29000, vantage: 0 }
  const boss = { id: 141, kind: 16, pos: [u, v], radius: 3 }
  const other = { id: 142, kind: 2, pos: [x - 6, z + 9], radius: 2.1 }
  field.root.position.copy(place(u, v).position)
  normal.root.position.copy(place(...other.pos).position)
  const root = place(x, z)
  const player = { lift: 0, cast: { target: 141 }, velocity: [0, 0] }
  const world = { stage: 'day2', team: [player], enemies: [other, boss], since: 22000 }
  for (let human of [false, true]) {
    rig.reset()
    if (human) Object.assign(s, { watching: false, kind: 'player', lock: 141 })
    for (let j = 0; j < 4; j++) {
      rig.play({ ...s, cut: j === 0 }, world, [{ root }], foes, 991, 1 / 60)
      const foot = root.position.clone().project(camera)
      const crown = field.root.position.clone()
      crown.y += field.tall
      crown.project(camera)
      assert(Math.abs(crown.x) < 0.29, 'lost target')
      assert(crown.y > 0.31 && crown.y < 0.955, 'cropped instrument ' + crown.y)
      assert(foot.y < -0.29 && foot.y > -0.54, 'cropped construct ' + foot.y)
    }
    rig.turn(72, 0)
    const yaw = rig.yaw
    rig.play(s, world, [{ root }], foes, 991, 1 / 60)
    assert.equal(rig.yaw, yaw, 'disregarded manual aiming')
    if (!human) {
      const held = { ...s, rec: true, paused: true }
      rig.restore('0.408,-0.045,12.95', world.stage)
      for (let i = 0; i < 300; i++) rig.play(held, world, [{ root }], foes, 991, 1 / 60)
      const expected = '&pose=0.408,-0.045,12.95'
      assert.equal(rig.bookmark(), expected)
      for (const input of [
        '45,0.25,11',
        'NaN,0.1,7',
        '1e27,0.95,8',
        '',
        '1,1,5',
        '2.3,1.9,24',
        '1,1,1,1',
        null,
      ]) {
        rig.restore(input, world.stage)
        assert.equal(rig.bookmark(), expected)
      }
      held.paused = false
      for (let i = 0; i < 300; i++) rig.play(held, world, [{ root }], foes, 991 + i / 60, 1 / 60)
      assert.equal(rig.bookmark(), '')
      rig.zoom = 10.34
    }
  }
}
console.log('Three steep encounters, follow and lock, manual override retained')
