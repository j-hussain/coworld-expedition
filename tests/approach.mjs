// Compare the player camera to the displayed contact and raised top of
// a machine. Use the observation from a verified replay for each marked cut.
import { withViewer } from '../tools/inspect.mjs'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const [file, dest, seat = '1'] = process.argv.slice(2)
if (!file) throw Error('Supply replay and optional output folder')
if (dest) await mkdir(dest, { recursive: true })
const height = Number(process.env.HEIGHT ?? 900)
await withViewer(file, { width: Math.round((height * 16) / 9), height }, async ({ p, info }) => {
  for (const { at, stage } of info.markers.filter(
    (m) => m.stage.startsWith('night') || m.stage === 'final'
  )) {
    const begin = at + (stage === 'final' ? 150 : 0)
    const test = async (slot, f = 0, hold = false) =>
      p.evaluate(
        async ({ slot, step, hold }) => {
          const { s, controls, stage } = window.expedition
          s.kind = 'player'
          s.slot = slot
          s.jump(step, true)
          s.lock = null
          stage.rig.reset('track')
          controls.phase = ''
          if (hold) stage.rig.turn(40, 0)
          s.commands(s.w)
          await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
          const e = s.w.enemies.find((v) => v.kind >= 20 && v.kind < 38)
          const q = stage.foes.get(e.id)
          const world = q.root.position
          const top = world.clone()
          top.y += q.frameHeight || q.tall
          const report = (point) => Number(((1 - point.clone().project(stage.camera).y) * 0.5).toFixed(3))
          return {
            tick: s.w.tick,
            id: e.id,
            target: s.lock,
            kind: e.kind,
            slot,
            player: report(stage.players[slot].root.position),
            bottom: report(world),
            top: report(top),
            manual: stage.rig.manual,
          }
        },
        { slot, step: begin + f, hold }
      )
    const manual = await test(1, 0, true)
    assert(!manual.target, 'manual aim preserved')
    for (const slot of [0, 1, 2]) {
      const v = await test(slot)
      console.log(stage, v.kind, slot, v.target, v.player, v.top, v.bottom)
    }
    for (const f of [0, 12, 30, 52]) {
      const slot = +seat
      await test(slot)
      const switched = await p.evaluate(async (step) => {
        const { s } = window.expedition
        if (step > s.playhead) s.jump(step, true)
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
        return s.lock
      }, begin + f)
      if (!switched) continue
      if (dest) await p.screenshot({ path: dest + '/' + stage + '-' + f + '.jpg', quality: 92 })
    }
    await p.keyboard.press('l')
    const released = await p.evaluate(() => {
      const { s } = window.expedition
      s.commands(s.w)
      return s.lock
    })
    assert.equal(released, null, 'release must persist through subsequent decisions')
  }
})
