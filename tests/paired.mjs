// Use the launcher with --study runs/panel35a to verify original recording links.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const [server, out] = process.argv.slice(2)
const online = Boolean(server)
if (online && !/^http:\/\/127\.0\.0\.1:\d+$/.test(server)) throw Error('Only a loopback launcher')
const origin = online ? server + '/study/' : pathToFileURL('evidence/studies/compare.html').href
if (out) await mkdir(out, { recursive: true })
const browser = await chromium.launch({ channel: process.env.CHROME || 'chrome' })
const errors = []
try {
  const p = await browser.newPage({ viewport: { width: 1536, height: 1020 } })
  p.on('pageerror', (e) => errors.push(e.message))
  const photo = async (name) => {
    if (out) await p.screenshot({ path: path.join(out, name + '.jpg'), fullPage: true, quality: 93 })
  }
  const text = (selector) => p.locator(selector).innerText()
  await p.goto(origin)
  assert.equal(await p.locator('#links').isVisible(), online)
  assert.match(await text('#count'), /216 seeds · 216 pairs/i)
  assert.match(await text('#stats'), /\+39\.81/)
  assert.match(await text('#stats'), /108.{0,4}→.{0,4}194/)
  assert.match(await text('#nextLoss'), /2 lost/)
  assert.equal(await p.locator('.world').count(), 216)
  await photo('teams')
  const mark = await text('#seed')
  await p.locator('.current').press('ArrowRight')
  assert.notEqual(await text('#seed'), mark)
  await p.selectOption('#left', 'formation')
  assert.match(await text('#stats'), /\+12\.04/)
  await p.selectOption('#boss', '2')
  assert.match(await text('#count'), /36 seeds · 36 pairs/i)
  await p.selectOption('#boss', 'all')
  await p.click('#mixed')
  assert.match(await text('#count'), /216 seeds · 648 pairs/i)
  assert.match(await text('#nextLoss'), /23 lost/)
  assert.match(await text('#nextWin'), /71 gained/)
  assert.match(await text('#stats'), /\+7\.41/)
  assert.match(await text('#stats'), /\+0\.0842/)
  assert.match(await text('#stats'), /132.{0,4}→.{0,4}180/)
  await p.click('#nextLoss')
  assert.match(await text('#result'), /Victory/)
  assert.match(await text('#result'), /Timeout|Wipe/)
  await p.selectOption('#partners', 'escort+solo')
  assert.match(await text('#count'), /72 seeds · 216 pairs/i)
  assert.match(await text('#stats'), /\+6\.02/)
  await p.selectOption('#seat', '2')
  await p.selectOption('#boss', '4')
  assert.match(await text('#count'), /12 seeds · 12 pairs/i)
  assert.match(await p.locator('#command').textContent(), /examples\/js-player\/pilot\.mjs/)
  await p.goto(origin + '#mode=mixed&seed=4264500698&focus=0&at=final')
  await p.reload()
  assert.match(await text('#result'), /0\.8882/)
  assert.equal(await text('#seed').then((v) => v.toLowerCase()), 'seed 4264500698')
  await photo('mixed')
  if (online) {
    const page = await browser.newPage({ viewport: { width: 1366, height: 800 } })
    page.on('pageerror', (e) => errors.push(e.message))
    const audit = []
    for (const [id, style] of [
      ['openA', 'solo'],
      ['openB', 'crew'],
    ]) {
      const href = await p.locator('#' + id).getAttribute('href')
      assert.equal(href, '/?replay=/samples/sample-p0198-0-' + style + '&chapter=final&seat=0&trace=team')
      await page.goto(server + href)
      await page.locator('#trace-link').waitFor({ timeout: 19000 })
      const link = await page.locator('#trace-link').getAttribute('href')
      assert(link.includes('sample-p0198-0-' + style) && link.includes('trace=team'))
      audit.push(link)
    }
    console.log('Verified same-stage replay links', audit)
    await page.close()
    await p.selectOption('#chapter', 'before')
    for (const id of ['openA', 'openB'])
      assert.match(await p.locator('#' + id).getAttribute('href'), /&tick=48973&/)
    for (const tail of [
      'sample-p0198-0-config.json',
      'sample-p0198-0-crew%2Frun',
      'sample-p0198-0-formation',
      'sample-p4000-t-solo',
    ]) {
      assert.equal((await p.request.get(server + '/samples/' + tail)).status(), 404)
    }
  }
  await p.locator('details summary').click()
  for (const [width, height] of [
    [1440, 900],
    [1080, 690],
    [921, 611],
    [811, 900],
    [390, 844],
    [320, 568],
  ]) {
    await p.setViewportSize({ width, height })
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
      0,
      'Width ' + width
    )
    if ([1080, 390].includes(width)) await photo('comparison-' + width)
  }
  assert.deepEqual(errors, [])
  console.log(online ? 'Paired study and local replays passed' : 'Offline study passed')
} finally {
  await browser.close()
}
