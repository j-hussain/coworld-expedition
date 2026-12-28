// Short native input smoke. This deliberately terminates the match after
// testing the controls. For full episodes use coworld play and tools/live-test.
import { support } from './support.mjs'
import { checkLook } from './look.mjs'
import { measureInput } from './input.mjs'
import { withSession } from './host.mjs'
import { setTimeout as wait } from 'node:timers/promises'
import assert from 'node:assert/strict'

await withSession({ policies: [null, 'crew', 'crew'] }, async ({ browser, url, out, capture }) => {
  const messages = []
  const p = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('websocket', (socket) => socket.on('framesent', (e) => messages.push(JSON.parse(e.payload))))
  const shot = (name) => capture(p, name)
  await p.goto(url(0))
  await p.locator('#lobby').waitFor()
  const healer = !!process.env.SUPPORT_TEST
  await p.locator(healer ? '.option[data-val="5"]' : '.option[data-val="3"]').click()
  await p.locator('[data-cmd=boss]').first().click()
  await p.locator('.option[data-val="3"]').click()
  await shot('boss')
  await p.locator('[data-cmd=deploy]').click()
  await p.locator('#flight').waitFor({ timeout: 15000 })
  await p.waitForFunction(() => window.expedition.s.phase === 'active' && window.expedition.s.w?.team[0].hp)
  const point = () => p.evaluate(() => window.expedition.s.w.team[0])
  if (healer) await support(p, shot, messages)
  else {
    const from = (await point()).pos
    await p.keyboard.down('Shift')
    await p.keyboard.down('w')
    await wait(680)
    await p.keyboard.up('Shift')
    await p.keyboard.up('w')
    const to = (await point()).pos
    assert(Math.hypot(from[0] - to[0], from[1] - to[1]) > 3)
    await p.mouse.move(1150, 550)
    await p.keyboard.down('v')
    await p.waitForFunction(() => window.expedition.s.aimPoint()?.length === 2)
    await shot('aim')
    await p.mouse.click(1150, 550)
    await p.keyboard.up('v')
    await p.waitForFunction(() => window.expedition.s.w.team[0].cast?.op === 'primary', null, {
      timeout: 2300,
    })
    const first = messages.find((m) => m.action?.op === 'primary')?.action
    assert(first.aim?.length === 2 && !first.target)
    const cast = await point()
    const aim = first.aim.map((v, i) => v - cast.pos[i])
    assert(cast.class === 3 && cast.cast.aim[0] * aim[0] + cast.cast.aim[1] * aim[1] > 0)
    await shot('shot')
    await p.waitForFunction(() => !window.expedition.s.w.team[0].busy)
    await p.keyboard.down('a')
    await p.keyboard.press('Space')
    await p.waitForFunction(() => window.expedition.s.w.team[0].cast?.op === 'dodge', null, {
      timeout: 2300,
    })
    await p.keyboard.up('a')
    await p.keyboard.press('g')
    await wait(200)
    assert(messages.some((m) => m.action?.ping?.kind === 'regroup'))
    for (const k of ['m', 'i', 'h', 'o']) {
      await p.keyboard.press(k)
      await p.waitForFunction(() => !!window.expedition.s.open)
      await wait(208)
      await shot('drawer-' + k)
      await p.keyboard.press('Escape')
      await p.waitForFunction(() => !window.expedition.s.open)
    }
    if (process.env.CAMERA_TEST) await checkLook(p, shot, messages)
    if (process.env.INPUT_TEST) await measureInput(p, out, +process.env.INPUT_TEST)
  }
  assert.equal(errors.length, 0, errors.join(' '))
  assert((await point()).hp > 0)
  if (!healer)
    console.log(
      'Native browser smoke passed • selection, sprint, manual aim, attack, dodge, ping, map, inventory, guide, settings'
    )
})
