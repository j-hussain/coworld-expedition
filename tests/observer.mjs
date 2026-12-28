// Exercise the live pilot camera over recorded public frames. Requires
// a replay containing a successful revival at least 2.5 s after a knockdown.
import { strict as assert } from 'node:assert'
import { withViewer } from '../tools/inspect.mjs'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
const [file, out] = process.argv.slice(2)
if (!file) throw Error('Supply a replay')
if (out) await mkdir(out, { recursive: true })
await withViewer(file, { width: 1440, height: 810 }, async ({ p, info }) => {
  const events = info.results.timeline
  const down = events.find(
    (e) =>
      e.kind === 'down' &&
      e.tick >= info.intro &&
      events.some((q) => q.kind === 'revive' && q.to === e.agent && q.tick > e.tick + 85)
  )
  assert(down, 'Requires a knockdown during the final encounter')
  const up = events.find((e) => e.kind === 'revive' && e.to === down.agent && e.tick > down.tick)
  const slot = down.agent,
    third = 3 - slot - up.agent
  const step = async (tick) =>
    p.evaluate(async (at) => {
      const { s } = window.expedition
      s.jump(at + s.delay, true)
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
      return [s.vantage, s.disabled, s.slot]
    }, tick)
  const shot = async (name) => {
    if (out) await p.screenshot({ path: path.join(out, name + '.jpg'), quality: 93 })
  }
  await p.evaluate((slot) => {
    const { s } = window.expedition
    s.kind = 'player'
    s.slot = slot
  }, slot)
  assert.deepEqual(await step(down.tick - 6), [slot, false, slot])
  assert.deepEqual(await step(down.tick + 6), [slot, true, slot])
  const [followed, disabled, seat] = await step(down.tick + 78)
  assert.notEqual(followed, slot)
  assert(disabled)
  assert.equal(seat, slot)
  await p.keyboard.press('Digit' + (third + 1))
  assert.deepEqual(await step(down.tick + 81), [third, true, slot])
  await shot('disabled')
  await p.locator('#crew [data-val="' + up.agent + '"]').click()
  assert.deepEqual(await step(up.tick - 6), [up.agent, true, slot])
  await shot('revival')
  assert.deepEqual(await step(up.tick + 6), [slot, false, slot])
  await p.locator('#buttons').waitFor()
  await shot('restarted')
  console.log('pass', down.tick, up.tick, 'authenticated seat remained', slot)
})
