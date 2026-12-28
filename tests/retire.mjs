// Exercise an uninterrupted break, seek out, seek back, replay it, then
// confirm the debrief and the intact rig on rewind. Pass a victorious run.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { withViewer } from '../tools/inspect.mjs'

const [file, dir] = process.argv.slice(2)
if (dir) await mkdir(dir, { recursive: true })
await withViewer(file, { width: 1440, height: 810 }, async ({ move, p, info }) => {
  assert.equal(info.results.outcome, 'victory')
  async function measure() {
    return p.evaluate(() => {
      const { stage, s } = window.expedition
      if (s.error) throw Error(s.error)
      const unit = stage.rig.remnant
      const { u } = stage.light
      return {
        kind: unit?.e.kind ?? null,
        age: unit?.age,
        parts: unit?.parts.length,
        night: u.night.value,
        wall: stage.weather.wall.visible,
        danger: u.storm.value,
        alive: s.w.enemies.find((e) => e.kind >= 20 && e.kind < 38)?.kind ?? null,
        valid: unit?.parts.every(
          (b) =>
            b.shard.matrixWorld.elements.every(Number.isFinite) &&
            b.shard.geometry.hasAttribute('pigment') &&
            !b.shard.geometry.isInstancedBufferGeometry
        ),
        hidden: document.querySelector('#reviews').hidden,
        ending: stage.finishing,
        tail: stage.tail,
      }
    })
  }
  const photo = async (name) => dir && p.screenshot({ path: dir + '/' + name + '.jpg', quality: 96 })
  for (const stage of ['day2', 'prepare']) {
    const at = info.markers.find((m) => m.stage === stage).at
    await move({ at: at + 12, lead: 28, speed: 1.5 })
    const shot = await measure()
    assert(shot.kind >= 20 && shot.kind < 32)
    assert(shot.valid && shot.parts > 1 && shot.wall && shot.night > 0.79 && shot.danger === 0)
    await photo(stage)
    await move({ at: at + 109 })
    assert.equal((await measure()).kind, null)
    await move({ at: at + 35 })
    assert.equal((await measure()).kind, shot.kind)
    await move({ at: at - 27 })
    const old = await measure()
    assert.equal(old.kind, null)
    assert.equal(old.alive, shot.kind)
    assert(old.danger > 0.93)
    if (info.results.profile !== 'fixture') {
      await move({ at: at + 175 })
      const later = await measure()
      assert(!later.wall && later.danger === 0 && later.night < 0.01)
    }
    console.log(stage, shot.kind, shot.parts, 'parts')
  }
  await move({ at: info.end, lead: 49, speed: 1.5, mode: 'director' })
  const frame = await measure()
  assert.equal(frame.kind, 32 + info.results.boss)
  assert(frame.hidden && frame.ending && frame.valid)
  for (const seconds of [0.18, 0.71, 1.34, 2.31, 3.51]) {
    await p.waitForFunction((n) => window.expedition.stage.tail >= n, seconds, { timeout: 6500 })
    await photo('last' + Math.round(seconds * 100))
  }
  assert(!(await measure()).hidden)
  await move({ at: info.end - 78 })
  const back = await measure()
  assert.equal(back.alive, frame.kind)
  assert.equal(back.kind, null)
  assert(back.hidden && !back.ending)
  console.log('victory', frame.kind, frame.parts, 'parts, report and rewind OK')
})
