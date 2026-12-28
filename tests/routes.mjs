// Inspect both halves of the same study pair offline and through the launcher's
// checked sample route. Run with no arguments for the standalone page.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const [origin, out] = process.argv.slice(2)
if (origin && !/^http:\/\/127\.0\.0\.1:\d+$/.test(origin)) throw Error('Use the local launcher')
const address = origin
  ? origin + '/routes?a=sample-p0198-0-solo&b=sample-p0198-0-crew&at=final&seat=0'
  : pathToFileURL('evidence/studies/routes.html').href
const errors = []
const browser = await chromium.launch({ channel: process.env.CHROME || 'chrome' })
try {
  const p = await browser.newPage({ viewport: { width: 1500, height: 950 } })
  if (out) await mkdir(out, { recursive: true })
  const capture = async (name) => {
    if (out) await p.screenshot({ path: path.join(out, name + '.jpg'), quality: 93, fullPage: true })
  }
  p.on('pageerror', (e) => errors.push(e.message))
  if (!origin)
    await p.route('http**://**/*', (r) => {
      errors.push(r.request().url())
      return r.abort()
    })
  p.setDefaultTimeout(18000)
  await p.goto(address)
  await p.locator('main').waitFor()
  assert.equal(await p.locator('article').count(), 2)
  assert.deepEqual(errors, [])
  const slider = p.locator('#slider')
  const sides = async (field) => p.locator('article ' + field).allInnerTexts()
  const jump = async (t) =>
    slider.evaluate((e, t) => {
      e.value = t
      e.dispatchEvent(new Event('input'))
    }, t)
  const link = () => p.locator('.moves a').evaluateAll((all) => all.map((e) => e.getAttribute('href')))
  assert.deepEqual(await sides('h2'), ['Pilot 1 · Solo', 'Pilot 1 · Crew'])
  if (origin) {
    assert.equal(await p.locator('#stage').inputValue(), '5')
    assert.deepEqual(await link(), [
      '/?replay=/samples/sample-p0198-0-solo&tick=41977&seat=0&trace=team',
      '/?replay=/samples/sample-p0198-0-crew&tick=41980&seat=0&trace=team',
    ])
  } else assert.deepEqual(await link(), [null, null])
  await p.selectOption('#stage', '-1')
  assert.equal(await slider.getAttribute('max'), '53470')
  await p.selectOption('#focus', '0')
  await p.locator('.next').first().click()
  assert.equal(await slider.inputValue(), '2275')
  assert.match((await sides('.event'))[0], /down/)
  await p.keyboard.press('Tab')
  await slider.focus()
  await p.keyboard.press('ArrowLeft')
  assert.equal(await slider.inputValue(), '2245')
  await jump(14910)
  await capture('front')
  await jump(18032)
  assert((await sides('.digits')).every((k) => /first night/i.test(k)))
  await p.selectOption('#stage', '2')
  await jump(11880)
  await capture('paths')
  const original = await p.locator('.map').evaluateAll((m) => m.map((c) => c.toDataURL()))
  await p.selectOption('#focus', '1')
  await p.selectOption('#trails', '15')
  const changed = await p.locator('.map').evaluateAll((m) => m.map((c) => c.toDataURL()))
  assert(original.every((s, i) => s !== changed[i]))
  await p.selectOption('#stage', '5')
  await jump(9200)
  const values = await sides('.status')
  assert.deepEqual(
    values.map((x) => x.toLowerCase()),
    ['run complete', 'final arena']
  )
  await capture('held')
  if (origin) assert((await link())[0].includes('tick=49333'))
  await jump(11490)
  const facts = await sides('.facts')
  assert.match(facts[0], /Downs\s+10\b/i)
  assert.match(facts[1], /Downs\s+16\b/i)
  await p.locator('#play').click()
  await p.waitForTimeout(230)
  await p.locator('#play').click()
  const progressed = +(await slider.inputValue())
  assert(progressed > 0 && progressed < 1000)
  for (const [w, h] of [
    [1280, 720],
    [940, 650],
    [725, 604],
    [390, 820],
    [320, 582],
  ]) {
    await p.setViewportSize({ width: w, height: h })
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
      0,
      'Overflow at ' + w
    )
    if ([1280, 390].includes(w)) await capture('paths-' + w)
  }
  if (origin) {
    await p.goto(origin + '/routes?a=other&b=sample-p0198-0-crew')
    await p.getByText('Could not load these routes.', { exact: false }).waitFor()
  }
  assert.deepEqual(errors, [])
  console.log(origin ? 'Study recordings and exact tick links passed' : 'Offline route study passed')
} finally {
  await browser.close()
}
