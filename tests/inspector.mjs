// Exercise the same controls and the same verified record as the viewer.
import { withViewer } from '../tools/inspect.mjs'
import { openEpisode } from '../tools/episode-reader.mjs'
import { strict as assert } from 'node:assert'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
const [file, out] = process.argv.slice(2)
if (!file) throw Error('Pass a full recording')
if (out) await mkdir(out, { recursive: true })
const rec = await openEpisode(file, { commands: true })
const journal = rec.journal()
let previous = -1
for (let i = 0; i < rec.length; i += 300) {
  const chunk = rec.decisions(i)
  assert.deepEqual(chunk.actions, rec.actions.slice(i, i + 300))
  assert.equal(chunk.states.length, chunk.actions.length + 1)
  for (const e of chunk.events) {
    assert(e.tick >= previous)
    previous = e.tick
  }
  const verify = rec.seek(i)
  assert.equal(verify.tick, chunk.states[0].tick)
  for (const [j, p] of verify.team.entries()) {
    const q = chunk.states[0].team[j]
    assert.equal(p.hp, q.hp)
    assert.equal(p.energy, q.energy)
    assert.equal(p.shield, q.shield)
    assert.equal(p.stability, q.stability)
  }
}
assert.equal(journal.samples.at(-1).tick, rec.results.ticks)
const first =
  journal.events.find((e) => e.kind === 'down' && e.tick > 300) ||
  journal.events.find((e) => e.kind === 'damage' && e.tick > 300)
let decision = first ? Math.floor(first.tick / 3) : 100
const seat = first?.agent || 0
console.log(
  'Verified',
  rec.length,
  'decisions,',
  previous,
  'last event tick,',
  rec.elapsed.toFixed(1),
  'ms replay check'
)
await withViewer(file, { width: 1600, height: 900 }, async ({ p, move, info }) => {
  const screen = async (name) => {
    await p.waitForTimeout(145)
    const error = await p.evaluate(() => window.expedition.s.error)
    if (error) throw Error(error)
    if (out) await p.screenshot({ path: path.join(out, name + '.jpg'), quality: 96 })
  }
  const tick = async () => p.evaluate(() => window.expedition.s.w.tick)
  await move({ at: decision * 3 + (decision * 3 >= info.intro ? 150 : 0), seat })
  await p.locator('#transport [data-cmd=analysis]').click()
  assert(await p.locator('#inspector').isVisible())
  assert.equal(await tick(), decision * 3)
  await screen('current')
  await p.locator('[data-cmd=analyzeTab][data-val=input]').click()
  assert.deepEqual(JSON.parse(await p.locator('#trace-log pre').textContent()), rec.actions[decision][seat])
  await p.keyboard.press('Period')
  assert.equal(await tick(), decision * 3 + 3)
  await p.keyboard.press('Comma')
  assert.equal(await tick(), decision * 3)
  for (const tab of ['risk', 'gear', 'team', 'recent']) {
    await p.locator('[data-cmd=analyzeTab][data-val=' + tab + ']').click()
    await screen(tab)
    const e = p.locator('#trace-log button').first()
    if (await e.isVisible()) {
      const when = Number(await e.getAttribute('data-val'))
      await e.click()
      assert.equal(await tick(), Math.min(Math.ceil(when / 3) * 3, rec.results.ticks))
    }
  }
  await p.locator('#trace-seats [data-val="1"]').click()
  await p.waitForTimeout(70)
  assert.equal(await p.evaluate(() => window.expedition.s.slot), 1)
  await p.locator('#trace-chart canvas').click({ position: { x: 51, y: 24 } })
  for (const [width, height] of [
    [1920, 1080],
    [1080, 675],
    [780, 600],
    [394, 780],
    [1280, 720],
  ]) {
    await p.setViewportSize({ width, height })
    await screen('size' + width)
    const fit = await p.locator('#inspector').evaluate((e) => e.scrollWidth - e.clientWidth)
    assert(fit <= 2, 'Overflow ' + fit + ' at ' + width)
  }
  for (const at of [0, info.end - 1, info.intro + 30, info.intro + 152, info.end].filter(
    (t) => t <= info.end
  )) {
    await move({ at, seat: 2 })
    await screen('seek' + at)
  }
  await p.keyboard.press('Escape')
  assert(!(await p.locator('#inspector').isVisible()))
  await p.keyboard.press('n')
  await screen('finish')
  await p.keyboard.press('Space')
  await p.waitForTimeout(310)
  const t = await tick()
  assert(t > 0 && t < 120)
  await p.keyboard.press('n')
  assert(!(await p.locator('#inspector').isVisible()))
})
console.log('Decision charts, seat, orders, event filters, seeks, playback and panel sizes passed')
