// Inspect every thumbnail and link. Spot check seeking on the loopback launcher.
// node tests/gallery.mjs http://127.0.0.1:8077/gallery/ build/gallery-check
import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const [source = 'evidence/gallery.html', out] = process.argv.slice(2)
const online = /^http:\/\/127\.0\.0\.1:\d+\/gallery\/$/.test(source)
const url = online ? new URL(source) : pathToFileURL(path.resolve(source))
const plan = JSON.parse(await readFile('tools/collection.json', 'utf8'))
if (out) await mkdir(out, { recursive: true })
const browser = await chromium.launch({ channel: process.env.CHROME || 'chrome' })
const errors = []
function check(p) {
  p.setDefaultTimeout(19000)
  p.on('pageerror', (e) => errors.push(e.message))
}
try {
  const page = await browser.newPage()
  check(page)
  const pic = async (name) => {
    if (out) await page.screenshot({ path: path.join(out, name + '.jpg'), quality: 95 })
  }
  await page.goto(url.href)
  const cards = page.locator('main .gallery-shot')
  assert.equal(await cards.count(), plan.length)
  assert.equal(await page.locator('main section').count(), 5)
  const drawings = await cards.locator('img').evaluateAll(async (nodes) => {
    await Promise.all(
      nodes.map((n) => {
        n.loading = 'eager'
        return n.decode()
      })
    )
    return nodes.map((n) => [n.getAttribute('src'), n.naturalWidth, n.naturalHeight])
  })
  for (let i = 0; i < drawings.length; i++) {
    assert.equal(drawings[i][0], 'screenshots/' + plan[i].name + '.jpg')
    if (online) assert.deepEqual(drawings[i].slice(1), [1920, 1080])
  }
  for (const [width, height] of [
    [1560, 960],
    [390, 844],
    [915, 412],
  ]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(() => window.scrollTo(0, 0))
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'page overflows')
    await pic('home-' + width)
    await page.locator('#hero').click()
    await page.locator('#full').evaluate((node) => node.decode())
    await pic('image-' + width)
    assert(
      await page.evaluate(() => {
        const n = document.querySelector('dialog')
        return n.open && n.scrollWidth <= n.clientWidth && n.scrollHeight <= n.clientHeight
      }),
      'dialog overflows at ' + width
    )
    assert.match(await page.locator('#watch').getAttribute('href'), /sample-d&at=/)
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ArrowRight')
    assert.equal(await page.locator('#subject').innerText(), 'Aerial dreadnought')
    await page.keyboard.press('Escape')
    await page.locator('dialog').waitFor({ state: 'hidden' })
  }
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.locator('nav [href="#final"]').click()
  await pic('chapter')
  const viewer = online ? await browser.newPage({ viewport: { width: 1440, height: 900 } }) : null
  if (viewer) check(viewer)
  await cards.first().click()
  for (const item of plan) {
    const link = new URL(await page.locator('#watch').getAttribute('href'))
    assert.equal(link.origin, online ? url.origin : 'http://127.0.0.1:8077')
    assert.equal(link.pathname, '/')
    const q = link.searchParams
    assert.equal(q.get('replay'), '/samples/sample-' + item.take)
    assert.equal(q.get('at'), String(item.at))
    assert.equal(q.get('view'), item.mode)
    assert.equal(q.get('hold'), '1')
    assert.equal(q.get('seat'), String(item.seat))
    assert.equal(q.get('pose'), item.pose?.join(',') ?? null)
    if (
      viewer &&
      ['mill2a', 'night-30', 'dock-arrival', 'front-15436', 'archive-2', 'cutaway-b'].includes(item.name)
    ) {
      q.set('measure', '')
      await viewer.goto(link.href)
      await viewer.waitForFunction(() => window.expedition?.s.w && !!document.querySelector('#seek'))
      await viewer.waitForTimeout(370)
      const frame = await viewer.evaluate(() => {
        const { stage, s } = window.expedition
        return [s.playhead, s.paused, s.slot, s.w.stage, stage.rig.mode, stage.rig.bookmark()]
      })
      assert.deepEqual(frame, [
        item.at,
        true,
        item.seat,
        item.stage,
        item.mode,
        item.pose ? '&pose=' + item.pose.join(',') : '',
      ])
      if (out) await viewer.screenshot({ path: path.join(out, item.name + '.jpg'), quality: 95 })
      await viewer.keyboard.press('Space')
      await viewer.waitForFunction((at) => window.expedition?.s.playhead > at + 2, item.at)
      await viewer.goto('about:blank')
    }
    await page.keyboard.press('ArrowRight')
  }
  assert.deepEqual(errors, [])
  console.log(
    drawings.length,
    'images with valid links.',
    online ? 'Camera positions, chapters and resume passed' : 'Offline gallery passed'
  )
} finally {
  await browser.close()
}
