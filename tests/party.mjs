// Three independent input streams and one live spectator on the public
// surfaces. This short test does not resolve an episode or write a result.
import { withSession } from './host.mjs'
import { setTimeout as wait } from 'node:timers/promises'
import assert from 'node:assert/strict'

async function launch(page, capture) {
  const state = () =>
    page.evaluate(() => {
      const { s, stage } = window.expedition
      const p = s.w.team[s.slot]
      return { pos: p.pos, travel: p.travel, yaw: stage.rig.yaw, busy: p.busy }
    })
  const rail = await page.evaluate(() => window.expedition.s.info.sites.find((a) => a.id === 62))
  const keys = new Set()
  const steer = async (next) => {
    for (const key of keys)
      if (!next.includes(key)) {
        await page.keyboard.up(key)
        keys.delete(key)
      }
    for (const key of next)
      if (!keys.has(key)) {
        await page.keyboard.down(key)
        keys.add(key)
      }
  }
  for (let i = 0; i < 90; i++) {
    const { pos, yaw } = await state()
    const [dx, dz] = rail.pos.map((v, j) => v - pos[j])
    const d = Math.hypot(dx, dz)
    if (d < 3.7) break
    const x = dx * Math.cos(yaw) - dz * Math.sin(yaw)
    const z = -dx * Math.sin(yaw) - dz * Math.cos(yaw)
    const next = d > 7 ? ['Shift'] : []
    if (Math.abs(x) > 0.37 * d) next.push(x < 0 ? 'a' : 'd')
    if (Math.abs(z) > 0.37 * d) next.push(z < 0 ? 's' : 'w')
    await steer(next)
    await wait(80)
  }
  await steer([])
  await wait(240)
  const near = await state()
  assert(Math.hypot(...near.pos.map((v, i) => v - rail.pos[i])) < 5, JSON.stringify(near))
  await capture(page, 'departure')
  await page.keyboard.press('f')
  await page.waitForFunction(() => window.expedition.s.w.team[0].travel, null, { timeout: 2200 })
  await wait(1070)
  await capture(page, 'flight')
  await page.waitForFunction(() => !window.expedition.s.w.team[0].travel, null, { timeout: 4300 })
  const landing = await state()
  assert(Math.hypot(...landing.pos.map((v, i) => v - rail.to[i])) < 0.02, JSON.stringify(landing))
  await wait(320)
  await capture(page, 'arrival')
  console.log('Keyboard launch', rail.pos, 'to', landing.pos, 'in', rail.launch_ticks, 'simulation ticks')
}
const group = process.env.SECOND === '1'
const classes = group ? [2, 3, 5] : [0, 1, 4]
const votes = group ? [3, 0, 0] : [5, 5, 1]
const boss = votes[1]
await withSession(
  { simultaneous: true, configuration: { classes: [1, 2, 3] } },
  async ({ browser, url, capture }) => {
    const errors = [],
      sends = [[], [], [], []],
      feeds = [[], [], [], []]
    const pages = await Promise.all(
      [0, 1, 2, 3].map(async (i) => {
        const p = await browser.newPage({ viewport: { width: 1200, height: 700 } })
        await p.addInitScript(() =>
          localStorage.setItem('expedition.v1', JSON.stringify({ grade: 1, scale: 0.75, sound: false }))
        )
        p.on('pageerror', (e) => errors.push(e.message))
        p.on('websocket', (socket) => {
          feeds[i].push(new URL(socket.url()).pathname)
          socket.on('framesent', (e) => sends[i].push(JSON.parse(e.payload)))
        })
        await p.goto(url(i))
        p.setDefaultTimeout(8000)
        return p
      })
    )
    const pilots = pages.slice(0, 3)
    const global = pages[3]
    const see = (fn) => Promise.all(pages.map((p) => p.waitForFunction(fn, null, { timeout: 4900 })))
    await Promise.all(
      pilots.map(async (p, i) => {
        await p.locator('#lobby').waitFor({ timeout: 20200 })
        const choice = (type, value) => p.locator(`.option[data-view="${type}"][data-val="${value}"]`)
        const select = async (type, value) => {
          const option = choice(type, value)
          await option.click()
          await p
            .locator(`.option[data-view="${type}"][data-val="${value}"][aria-pressed="true"]`)
            .waitFor({ timeout: 3500 })
        }
        await select('class', classes[i])
        await p.locator('[data-cmd=boss]').first().click()
        await select('boss', votes[i])
        await p.waitForFunction(() => window.expedition.s.primed, null, { timeout: 20200 })
      })
    )
    await Promise.all(
      pages.map((p) =>
        p.waitForFunction(
          (classes) => window.expedition.s.selection?.roster.every((p, i) => p.class === classes[i]),
          classes
        )
      )
    )
    await capture(pilots[0], 'choice')
    await capture(global, 'muster')
    // A carefully timed click can span the next countdown update.
    const button = pilots[0].locator('[data-cmd=deploy]')
    const rect = await button.boundingBox()
    const first = pilots[0]
    await first.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2)
    await first.mouse.down()
    const seconds = await first.evaluate(() => window.expedition.s.seconds)
    await first.waitForFunction((n) => window.expedition.s.seconds !== n, seconds)
    await first.mouse.up()
    await first.waitForFunction(() => window.expedition.s.ready)
    await Promise.all(pilots.slice(1).map((p) => p.locator('[data-cmd=deploy]').click()))
    await see(() => window.expedition.s.phase === 'active' && window.expedition.s.w?.team[0].hp)
    for (const [i, p] of pages.entries()) {
      const result = await p.evaluate(() => {
        const { s } = window.expedition
        return [s.kind, s.slot, s.boss, s.w.team.map((p) => p.class), s.profile]
      })
      assert.deepEqual(result, [i === 3 ? 'global' : 'player', i === 3 ? 0 : i, boss, classes, 'compact'])
      if (i < 3)
        assert.deepEqual(
          sends[i].find((v) => v.ready),
          { class: classes[i], boss: votes[i], ready: true }
        )
    }
    console.log('Distinct seats', classes, 'split vote', votes, 'resolved to', boss)
    // Compact starts with two kits each. Check both sides of one gift on every feed.
    await see(() => window.expedition.s.w.team.map((p) => p.kits).join('') === '222')
    await pilots[0].keyboard.press('i')
    await pilots[0].locator('#drawer [data-cmd=supply][data-val="1"]').click()
    await see(() => window.expedition.s.w.team.map((p) => p.kits).join('') === '132')
    await pilots[2].keyboard.press('g')
    await see(() => window.expedition.s.w.team[2].signal?.[0].kind === 'regroup')
    await global.keyboard.press('3')
    const before = await global.evaluate(() => window.expedition.stage.rig.mode)
    await global.keyboard.press('v')
    await global.waitForFunction(
      (mode) => window.expedition.s.vantage === 2 && window.expedition.stage.rig.mode !== mode,
      before
    )
    await capture(global, 'relay')
    assert.equal(sends[0].filter((m) => m.action?.op === 'supply' && m.action.ally === 1).length, 1)
    assert.equal(sends[2].filter((m) => m.action?.ping?.kind === 'regroup').length, 1)
    console.log('All four observers saw the handoff and regroup. Checking committed actions')
    for (const [k, op] of [
      ['j', 'primary'],
      ['e', 'secondary'],
      ['q', 'skill'],
      ['r', 'ultimate'],
    ]) {
      await Promise.all(
        pilots.map(async (p, i) => {
          await p.waitForFunction((i) => !window.expedition.s.w.team[i].busy, i)
          await p.keyboard.press(k)
          await p.waitForFunction(([i, op]) => window.expedition.s.w.team[i].cast?.op === op, [i, op], {
            timeout: 2400,
          })
          assert(sends[i].some((m) => m.action?.op === op))
        })
      )
      await capture(global, op)
      console.log(op, classes)
    }
    await pilots[0].waitForFunction(() => !window.expedition.s.w.team[0].busy)
    await launch(pilots[0], capture)
    await see(() => window.expedition.s.w.team[0].pos[0] === 355)
    assert.deepEqual(sends[3], [])
    assert.deepEqual(feeds, [['/player'], ['/player'], ['/player'], ['/global']])
    assert.deepEqual(errors, [])
    console.log('Three pilots and one read-only global view passed')
  }
)
