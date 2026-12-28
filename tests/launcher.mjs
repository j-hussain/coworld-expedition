// Local process integration. Uses temporary games and stops them on exit.
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import path from 'node:path'
import assert from 'node:assert/strict'
import { createInterface } from 'node:readline'

const [, , out] = process.argv
if (out) await mkdir(out, { recursive: true })
const host = spawn('python', ['tests/serve.py'], { stdio: ['ignore', 'pipe', 'inherit'] })
const lines = createInterface({ input: host.stdout })
// Start consuming stdout before Chrome boots. readline drops a line
// delivered before attaching its iterator on a fast fixture.
const firstAddress = lines[Symbol.asyncIterator]().next()
const browser = await chromium.launch({ channel: process.env.CHROME || 'chrome' })
let p
try {
  const { value: address } = await firstAddress
  assert.match(address, /^http:\/\/127\.0\.0\.1:[0-9]+$/)
  const [record, sample] = await fetch(address + '/api/runs').then((r) => r.json())
  assert.deepEqual(
    Object.keys(record).sort(),
    ['key', 'bytes', 'ticks', 'boss', 'seed', 'classes', 'outcome', 'stage', 'profile', 'score'].sort()
  )
  assert.equal(sample.key, 'sample-check')
  assert.equal(sample.sample, 'Commissioning')
  assert.equal(sample.stage, 'final')
  const key = record.key
  for (const path of [
    '/runs/' + key + '/config.json',
    '/viewer/' + key + '/assets/config.json',
    '/api/start',
    '/samples/sample-other',
    '/gallery/gallery.json',
    '/gallery/screenshots/config.json',
    '/gallery/screenshots/unused.jpg',
    '/gallery/replays/catalogue.json',
    '/samples/notrecording',
    '/runs/' + key + '/game.log',
    '/viewer/' + key + '/rules/credentials',
  ]) {
    assert.equal((await fetch(address + path)).status, 404)
  }
  assert.equal((await fetch(address + '/api/start', { method: 'POST' })).status, 403)
  p = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  const errors = []
  p.on('pageerror', (error) => errors.push(error.message))
  p.setDefaultTimeout(15000)
  const shot = async (name) => {
    if (out) await p.screenshot({ path: path.join(out, name + '.jpg'), quality: 95 })
  }
  const url = address + '/?measure'
  await p.goto(url)
  const button = (name) => p.locator('[data-cmd="' + name + '"]:visible').first()
  await p.locator('#lobby').waitFor()
  await p.waitForTimeout(990)
  await shot('home')
  // Exercise every choice with the actual selection buttons and displayed
  // kit. Restore the two choices before opening the field manual.
  for (const kind of ['class', 'boss']) {
    await button(kind).click()
    const all = p.locator('.option[data-view="' + kind + '"]')
    const original = await p
      .locator('.option[data-view="' + kind + '"][aria-pressed=true]')
      .getAttribute('data-val')
    assert.equal(await all.count(), 6)
    for (let id = 0; id < 6; id++) {
      await all.nth(id).click()
      await p
        .locator('.option[data-view="' + kind + '"][data-val="' + id + '"][aria-pressed=true]')
        .waitFor()
      await p.mouse.move(800, 110)
      await p.waitForTimeout(720)
      const details = await p.locator('.specifics').innerText()
      const label = await all.nth(id).locator('span').last().textContent()
      assert(!/undefined|NaN/.test(details))
      assert(details.replace(/\s/g, '').toLowerCase().includes(label.replace(/\s/g, '').toLowerCase()))
      assert.equal(
        await p.evaluate((k) => {
          const { s } = window.expedition
          return k === 'boss' ? s.boss : s.classId
        }, kind),
        id
      )
      assert(await p.locator('#lobby').evaluate((e) => e.scrollWidth <= e.clientWidth + 1))
      await shot(kind + '-' + id)
    }
    await all.nth(Number(original)).click()
  }
  await button('class').click()
  const chosen = await p.evaluate(() => window.expedition.s.classes.slice())
  await p.locator('.loadout button').first().click()
  const sheet = p.locator('.guide .sheet')
  await sheet.waitFor()
  assert.equal(await p.locator('.manual-kit .ability').count(), 4)
  for (const role of [1, 0, 2, 4, 3, 5]) {
    await p.locator('.manual-classes button').nth(role).click()
    assert.equal(await p.locator('.manual-kit .timing i').count(), 12)
    assert(!/undefined|NaN/.test(await sheet.textContent()))
  }
  await shot('kit')
  for (const [width, height] of [
    [1280, 720],
    [820, 480],
    [390, 844],
    [1600, 900],
  ]) {
    await p.setViewportSize({ width, height })
    for (const tab of ['plan', 'kit', 'tactics', 'controls']) {
      await p.locator('.manual-nav [data-val="' + tab + '"]').click()
      assert(
        await sheet.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
        tab + ' overflows ' + width
      )
      if (width === 1600 || width === 390) await shot('manual-' + tab + '-' + width)
    }
  }
  assert.deepEqual(await p.evaluate(() => window.expedition.s.classes), chosen)
  await p.keyboard.press('Escape')
  await button('library').click()
  await p.locator('.record').waitFor()
  assert.match(await p.locator('.record').textContent(), /Seed 123/)
  await shot('archive')
  await p.locator('.record button').click()
  await p.locator('#seek').waitFor()
  assert.ok(p.url().includes('/viewer/' + key + '/'))
  await p.keyboard.press('Space')
  await p.keyboard.press('n')
  await p.waitForTimeout(320)
  await shot('decision')
  await p.locator('#trace-seats [data-val="2"]').click()
  await button('traceNext').last().click()
  await p.locator('button[data-cmd="analyzeTab"][data-val="input"]').click()
  const choice = await p.locator('#trace-log').textContent()
  const localLink = await p.locator('#trace-link').getAttribute('href')
  assert(localLink.startsWith('/viewer/' + key + '/?replay=/runs/' + key + '/replay&tick='))
  assert(localLink.endsWith('&seat=2&view=director&trace=input'))
  await p.goto(address + localLink)
  await p.locator('#trace-log').waitFor()
  assert.equal(await p.locator('#trace-log').textContent(), choice)
  await p.goto(url)
  await button('library').click()
  await p.locator('button[data-val="samples"]').click()
  assert.match(await p.locator('.record').textContent(), /Commissioning/)
  await shot('examples')
  await button('chapter').click()
  await p.locator('#seek').waitFor()
  assert.ok(p.url().includes('/?replay=/samples/sample-check&chapter=final'))
  assert.ok((await p.locator('#seek').evaluate((el) => +el.value / +el.max)) > 0.5)
  await p.locator('#seek').click({ position: { x: 2, y: 4 } })
  assert.ok((await p.locator('#seek').evaluate((el) => +el.value / +el.max)) < 0.2)
  await button('home').click()
  await p.locator('#lobby').waitFor()
  assert.equal(p.url(), address + '/')
  await p.goto(url + '&replay=/samples/sample-check&at=159&view=track&hold=1&seat=1')
  await p.locator('#seek').waitFor()
  assert.deepEqual(
    await p.evaluate(() => {
      const { s, stage } = window.expedition
      return [s.playhead, stage.rig.mode, s.paused, s.slot]
    }),
    [159, 'track', true, 1]
  )
  await p.keyboard.press('n')
  assert.equal(
    await p.locator('#trace-link').getAttribute('href'),
    '/?replay=/samples/sample-check&tick=159&seat=1&view=track&trace=recent'
  )
  const bookmark =
    '/?replay=/samples/sample-check&tick=159&seat=1&view=track&pose=-2.08,0.123,11.4&trace=team'
  await p.goto(address + bookmark)
  await p.locator('#trace-log').waitFor()
  assert.equal(await p.locator('#trace-link').getAttribute('href'), bookmark)
  await p.locator('[data-cmd=analyzeTab][data-val=trial]').click()
  for (const [cmd, value] of [
    ['testOp', 'repair'],
    ['testDir', 'reverse'],
    ['testWindow', '60'],
  ])
    await p.locator(`[data-cmd="${cmd}"][data-val="${value}"]`).click()
  const trialLink = bookmark.replace('trace=team', 'trace=trial&test=repair,reverse,60')
  assert.equal(await p.locator('#trace-link').getAttribute('href'), trialLink)
  await p.goto(address + trialLink)
  await p.locator('#trace-log .trial').waitFor()
  assert.equal(await p.locator('#trace-link').getAttribute('href'), trialLink)
  assert.deepEqual(await p.locator('.trial [aria-pressed=true]').allTextContents(), [
    'Repair',
    'Back',
    '6 s',
  ])
  await shot('proposal')
  await p.goto(url)
  await p.locator('#lobby').waitFor()
  await p.keyboard.press('o')
  await p.locator('select[data-setting=scale]').selectOption('0.67')
  await p.locator('input[data-setting=sound]').uncheck()
  await p.keyboard.press('Escape')
  await button('mode').click()
  await p.locator('select[data-setting=pace]').selectOption('compact')
  await p.locator('select[data-setting=class0]').selectOption('3')
  await p.locator('select[data-setting=class1]').selectOption('4')
  await p.locator('select[data-setting=class2]').selectOption('1')
  await p.locator('#seed').fill('31337')
  await shot('team')
  await p.keyboard.press('Escape')
  await button('boss').click()
  await p.locator('.option[data-val="2"]').click()
  await button('deploy').click()
  await p.waitForFunction(() => window.expedition.s.phase === 'active' && window.expedition.s.w?.team[0].hp)
  assert(!p.url().includes('token=') && p.url().startsWith(address + '/?measure#join='))
  const state = () =>
    p.evaluate(() => {
      const { s, settings } = window.expedition
      return [settings.scale, settings.sound, s.slot, s.classes, s.boss, s.profile, s.w.tick]
    })
  const first = await state()
  assert.deepEqual(first.slice(0, -1), [0.67, false, 0, [3, 4, 1], 2, 'compact'])
  await p.locator('#orders .transmission').first().waitFor()
  await shot('field')
  const track = () => p.evaluate(() => window.expedition.s.mark)
  await p.keyboard.press('n')
  await p.waitForFunction(() => !!window.expedition.s.mark)
  const route = await track()
  assert(route?.length === 2)
  assert.deepEqual(await p.evaluate(() => window.expedition.s.w.team[0].signal), null)
  await shot('tracking')
  await p.keyboard.press('n')
  await p.waitForFunction(() => !window.expedition.s.mark)
  await p.locator('#orders .transmission').first().click()
  await p.waitForFunction(() => !!window.expedition.s.mark)
  await p.keyboard.press('m')
  await p.locator('#atlas').waitFor()
  await shot('chart')
  await p.locator('#atlas').click({ position: { x: 84, y: 92 } })
  assert.notDeepEqual(await track(), route)
  await p.waitForFunction(() => window.expedition.s.w.team[0].signal?.[0].kind === 'route')
  await button('unpin').click()
  assert.equal(await track(), null)
  await p.keyboard.press('Escape')
  await p.keyboard.down('d')
  await p.waitForTimeout(450)
  await p.keyboard.up('d')
  await p.reload()
  await p.waitForFunction(() => window.expedition?.s?.w?.team[0].hp)
  const second = await state()
  assert.deepEqual(second.slice(0, -1), first.slice(0, -1))
  assert(second.at(-1) > first.at(-1))
  assert.deepEqual(errors, [])
  console.log(
    'Archive isolation, viewer, launcher preferences, independent pilots and live seat recovery passed',
    first,
    second.at(-1)
  )
} catch (e) {
  if (out && p) await p.screenshot({ path: path.join(out, 'error.jpg') }).catch(() => {})
  console.error(String(e).replace(/token=[^\s'"]+/g, '[private]'))
  process.exitCode = 1
} finally {
  await browser.close()
  lines.close()
  if (host.exitCode === null && host.signalCode === null) {
    const done = once(host, 'exit')
    host.kill('SIGINT')
    await done
  }
}
