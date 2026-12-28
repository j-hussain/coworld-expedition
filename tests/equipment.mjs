// Give the browser real, read-only decision frames. Check that following
// the same exchange through the controls emits the accepted seat command.
import { strict as assert } from 'node:assert'
import { mkdir } from 'node:fs/promises'
import { withViewer } from '../tools/inspect.mjs'
import { openEpisode } from '../tools/episode-reader.mjs'
const [, , file, out] = process.argv
const replay = await openEpisode(file)
const events = replay.journal().events
const swap = events.find(
  (e) => e.kind === 'exchange' && e.tick < 24000 * 2 && replay.tick(e.tick).team[e.agent].trade
)
assert(swap, 'Use a replay containing an accepted exchange')
const offer = events.find((e) => {
  if (e.kind !== 'equip') return false
  const p = replay.tick(e.tick).team[e.agent]
  return p.offer && p.gear.length === 3
})
assert(offer, 'Use a replay containing an offer for a full rack')
if (out) await mkdir(out, { recursive: true })
await withViewer(file, { width: 1600, height: 900 }, async ({ p, info, move }) => {
  p.setDefaultTimeout(4200)
  const shot = async (name) => {
    await p.waitForTimeout(136)
    if (out) await p.screenshot({ path: out + '/' + name + '.jpg', quality: 94 })
    const stats = await p.evaluate(() => {
      const el = document.querySelector('#drawer .sheet')
      const { width } = el.getBoundingClientRect()
      return {
        width,
        overflow: el.scrollWidth - el.clientWidth,
        scroll: el.scrollHeight - el.clientHeight,
        placeholders: /undefined|NaN/.test(el.textContent),
      }
    })
    console.log(name, stats)
    assert(!stats.placeholders && stats.overflow <= 1)
  }
  const open = async (tick, seat) => {
    await move({ at: tick + (tick >= info.intro ? 150 : 0), seat })
    await p.keyboard.press('i')
    await p.locator('.pack .sheet').waitFor()
  }
  await p.evaluate(() => {
    const { s } = window.expedition
    s.kind = 'player'
    s.names = ['Crew 01 / Ground test', 'Cycling pressure regulator', 'Counterweight assembly']
  })
  await open(swap.tick, swap.agent)
  await shot('exchange')
  assert(await p.locator('.main-rack .pending').count())
  const actor = replay.tick(swap.tick).team[swap.agent]
  const give = actor.gear.indexOf(swap.item)
  assert(give >= 0)
  const selector = '[data-cmd=give][data-val="' + (give * 3 + swap.to) + '"]'
  assert.match(await p.locator(selector).innerText(), /Swap/)
  await p.locator(selector).click()
  await p.locator('.pack .sheet').waitFor({ state: 'hidden' })
  const submit = () =>
    p.evaluate(() => {
      const { s } = window.expedition
      return s.commands(s.w)
    })
  const action = await submit()
  assert.equal(action.give, give)
  assert.equal(action.ally, swap.to)
  assert.equal((await submit()).give, undefined)
  const next = replay.tick(swap.tick + 3).team[swap.agent]
  assert.equal(next.gear[give], swap.received)
  await open(offer.tick, offer.agent)
  await shot('offer')
  const initial = await p.evaluate(() => window.expedition.s.socketChoice)
  await p.keyboard.press(']')
  await p.waitForFunction((old) => window.expedition.s.socketChoice === (old + 1) % 3, initial)
  await p.locator('.main-rack .device[data-val="2"]').click()
  assert.equal(await p.evaluate(() => window.expedition.s.socketChoice), 2)
  for (const [width, height] of [
    [1280, 720],
    [850, 600],
    [400, 800],
  ]) {
    await p.setViewportSize({ width, height })
    await shot('offer-' + width)
  }
  await p.keyboard.press('Digit3')
  assert.equal((await submit()).choose, 2)
  await p.keyboard.press('Escape')
  await p.setViewportSize({ width: 1366, height: 768 })
  await p.evaluate(() => {
    window.expedition.s.kind = 'replay'
  })
  await open(swap.tick, swap.agent)
  assert.equal(await p.locator('.pack [data-cmd=give],.pack [data-cmd=supply]').count(), 0)
  await shot('spectator')
  console.log(
    'Pass, exchange on tick',
    swap.tick,
    'accepted in matching slot',
    give,
    'and no observer controls'
  )
})
