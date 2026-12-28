// Browser controls over states from a verified expedition. The Rust tests
// cover interruption, simultaneous callers, dusk and actual rescue costs.
import { strict as assert } from 'node:assert'
import { withViewer } from '../tools/inspect.mjs'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
const [file, out] = process.argv.slice(2)
if (!file) throw Error('Supply a replay with a station recall')
if (out) await mkdir(out, { recursive: true })
const width = +(process.env.WIDTH || 1440)
await withViewer(file, { width, height: Math.ceil((width * 9) / 16) }, async ({ p, info }) => {
  const events = info.results.timeline
  const event = events.find((e) => e.kind === 'recall')
  assert(event)
  const { tick, agent, to } = event
  const start = tick - 72,
    key = 'Digit' + (4 + to)
  const shot = async (name) => {
    if (out) await p.screenshot({ path: path.join(out, name + '.jpg'), quality: 94 })
  }
  const step = async (at, seat = agent) =>
    p.evaluate(
      async ([at, seat]) => {
        const { s, stage, controls } = window.expedition
        s.kind = 'player'
        s.slot = seat
        s.observer = null
        s.jump(at, true)
        stage.rig.reset('track')
        controls.clear()
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
        controls.command(s.w)
        return [s.w.tick, s.w.stage, s.vantage, s.disabled]
      },
      [at, seat]
    )
  const action = () =>
    p.evaluate(() => {
      const { s, controls } = window.expedition
      return controls.command(s.w)
    })
  const point = await step(start)
  assert(!point[3])
  await p.waitForTimeout(125)
  const prompt = p.locator('#prompt .recall[data-val="' + to + '"]')
  await prompt.waitFor({ timeout: 2000 })
  await shot('offer')
  await p.keyboard.press(key)
  assert.deepEqual(await action(), { op: 'recall', ally: to })
  await prompt.click()
  assert.deepEqual(await action(), { op: 'recall', ally: to })
  await step(tick - 18)
  await p.waitForTimeout(125)
  assert.equal(await prompt.count(), 0)
  assert.match(await p.locator('#commitment').textContent(), /Recalling/)
  await shot('charge')
  await step(tick - 18, to)
  assert.match(await p.locator('#relay').textContent(), /Station recall in progress/)
  await shot('target')
  await step(tick + 3, to)
  await p.waitForTimeout(125)
  assert.equal(await p.locator('#relay').isVisible(), false)
  await shot('returned')
  const down = events.findLast((e) => e.kind === 'down' && e.agent === to && e.tick < start)
  assert(down)
  if (start - down.tick > 100) {
    await step(start - 51, to)
    await p.waitForTimeout(150)
    await shot('drive')
    await p.keyboard.down('w')
    let order = await action()
    assert(order.move)
    assert(!order.sprint && !order.op)
    await p.keyboard.press('Digit' + (agent + 1))
    await p.keyboard.up('w')
    await p.keyboard.press('w')
    assert(!(await action()).move)
  }
  console.log('Passed recall', tick, 'caller', agent, 'receiver', to, point)
})
