// The airship's flight envelope excludes the ground wreck. Roots and
// machinery buried on purpose are checked separately from floating loads.
import { strict as assert } from 'node:assert'
import { machine } from '../web/machines/catalog.js'
const ids = process.argv.length > 2 ? process.argv.slice(2).map(Number) : [33, 34, 35, 36]
const material = { uniforms: { dirt: { value: null } } }
const min = (rig, floor, tag) => {
  let low = 100,
    mesh = 0
  rig.traverseVisible((q) => {
    if (!q.isMesh || q.geometry.isInstancedBufferGeometry) return
    const v = q.geometry.getAttribute('position').array,
      m = q.matrixWorld.elements
    mesh++
    for (let i = 0; i < v.length; i += 3) {
      const y = v[i] * m[1] + v[i + 1] * m[5] + v[i + 2] * m[9] + m[13]
      if (y < low) low = y
    }
  })
  if (low < (floor[tag] ?? Infinity) && mesh) floor[tag] = low
}
for (let id of ids) {
  const q = machine(id, material, 0)
  const floor = {}
  let frames = 0
  for (const phase of id === 35 ? [1] : [1, 2]) {
    const rounds = phase === 1 ? 381 : 579
    for (let i = 0; i < rounds; i++) {
      const tick = 42653 + i * 19
      const change = phase === 2 && i <= 250 ? 77 - (i % 78) : 0
      const arrival = phase === 1 && i < 51 ? i / 50 : 1
      const e = {
        kind: id,
        pos: [0, 0],
        face: [0, 1],
        phase,
        change,
        hit: i % 11 === 6 ? tick - 1 : 0,
        id: 2067,
        pattern: 'beam',
        charge: (i % 48) - 9,
        aim: [0, 1],
        break_left: i % 47 > 32 ? 14 : 0,
        timing: [tick - 43 + (i % 48), tick - 9 + (i % 48)],
      }
      const w = { tick, since: 41697, enemies: [e], hazards: [] }
      q.root.rotation.y = i * 0.3532
      q.update(e, w, tick, tick / 30, arrival, 0.51)
      q.root.updateMatrixWorld(true)
      frames++
      const tag = arrival < 1 ? 'intro' : change ? 'change' : 'phase' + phase
      if (id === 36) {
        min(q.foundry, floor, tag + '-axle')
        for (let k = 0; k < q.drum.length; k++) min(q.drum[k], floor, tag + '-drum' + (k < 2 ? '1' : '2'))
        min(q.root, floor, tag + '-all')
      } else min(q.root, floor, tag)
    }
  }
  console.log(id, frames, Object.fromEntries(Object.entries(floor).map(([k, v]) => [k, +v.toFixed(3)])))
  for (let [tag, height] of Object.entries(floor)) {
    if (id === 36) {
      assert(height > 0, tag + ' clips ' + height)
      if (tag.startsWith('phase2-drum')) assert(height >= 4.4, tag + ' dropped to ' + height)
    } else if (id >= 33 && id <= 35) assert(height > 0.11, tag + ' clips ' + height)
  }
}
