// Exercise the read-only review both from disk and through the loopback server.
import assert from 'node:assert/strict'
import { readFile, mkdir } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'
import { chromium } from 'playwright'

const [origin, out] = process.argv.slice(2)
if (origin && !/^http:\/\/127\.0\.0\.1:\d+$/.test(origin)) throw Error('Use the local launcher')
if (out) await mkdir(out, { recursive: true })
const page = origin ? origin + '/review/' : pathToFileURL('evidence/index.html').href
const list = JSON.parse(await readFile('evidence/review.json'))
const movie = JSON.parse(await readFile('evidence/expedition.json'))
if (origin) {
  const clip = page + 'expedition.mp4'
  const full = await fetch(clip, { method: 'HEAD' })
  assert.equal(full.status, 200)
  assert.equal(+full.headers.get('content-length'), movie.bytes)
  for (const [Range, code, n] of [
    ['bytes=24-32', 206, 9],
    ['bytes=-1', 206, 1],
    ['bytes=' + (movie.bytes - 16) + '-', 206, 16],
    ['bytes=100-2', 416, 0],
    ['bytes=0-1,3-5', 416, 0],
  ]) {
    const response = await fetch(clip, { headers: { Range } })
    assert.equal(response.status, code)
    assert.equal((await response.arrayBuffer()).byteLength, n)
  }
  for (const url of [
    '../review/official/agent-1/config.json',
    'official/no-run/results.json',
    'official/agent-1/logs',
    '../samples/sample-run-unlisted',
    'build/expedition',
    'review.json',
    'screenshots/test.jpg',
    'official/compact/screens/index.json',
    'official/local/screens/secret.jpg',
    'official/agent-1/screens/summary.jpg',
  ]) {
    const response = await fetch(new URL(url, page))
    assert.equal(response.status, 404)
  }
  const kit = await fetch(page + 'author/pilot.zip')
  assert.equal(kit.headers.get('content-type'), 'application/zip')
  assert.equal(
    createHash('sha256')
      .update(Buffer.from(await kit.arrayBuffer()))
      .digest('hex'),
    list.pilot
  )
  for (const [url, digest] of Object.entries(list.screens)) {
    const response = await fetch(origin + url)
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('content-type'), 'image/jpeg')
    assert.equal(
      createHash('sha256')
        .update(Buffer.from(await response.arrayBuffer()))
        .digest('hex'),
      digest
    )
  }
  for (const [key, hash] of Object.entries(list.recordings)) {
    const replay = await fetch(origin + '/samples/sample-run-' + key)
    assert.equal(replay.status, 200)
    assert.equal(
      createHash('sha256')
        .update(Buffer.from(await replay.arrayBuffer()))
        .digest('hex'),
      hash
    )
  }
}

const errors = []
const browser = await chromium.launch({ channel: process.env.CHROME || 'chrome' })
try {
  const p = await browser.newPage({ viewport: { width: 1470, height: 950 } })
  p.on('pageerror', (e) => errors.push(e.message))
  if (!origin)
    await p.route('http**://**/*', (r) => {
      errors.push(r.request().url())
      return r.abort()
    })
  const capture = async (name) => {
    if (out) await p.screenshot({ fullPage: true, quality: 91, path: path.join(out, name + '.jpg') })
  }
  await p.goto(page)
  await p.waitForFunction(() => document.querySelector('#film').readyState >= 1)
  const film = p.locator('#film')
  await film.evaluate((v) => {
    v.muted = true
  })
  const initial = await film.evaluate((v) => [v.duration, v.videoWidth, v.videoHeight])
  assert(Math.abs(initial[0] - movie.frames / 30) < 0.05)
  assert.deepEqual(initial.slice(1), [movie.settings.width, movie.settings.height])
  const num = Object.keys(list.recordings).length
  assert.equal(await p.locator('#cases option').count(), num)
  assert.equal(await p.locator('#steps a').count(), 6)
  assert.equal(await p.locator('#times .bar').count(), 13)
  assert.equal(await p.locator('#wins .bar').count(), 5)
  assert.equal(await p.locator('#scenes option').count(), movie.clips.length)
  await capture('wide')
  for (const i of [movie.clips.length - 1, Math.floor(movie.clips.length / 2), 1]) {
    await p.selectOption('#scenes', { index: i })
    await p.waitForFunction(
      ([start, end]) => {
        const v = document.querySelector('#film')
        return (
          !v.paused &&
          !v.seeking &&
          v.readyState >= 2 &&
          v.currentTime >= start + 0.12 &&
          v.currentTime < end
        )
      },
      [movie.clips[i].start_frame / 30, (movie.clips[i].start_frame + movie.clips[i].frames) / 30],
      { timeout: 8000 }
    )
    await film.evaluate((v) => v.pause())
    const target = new URL(await p.locator('#inside').getAttribute('href'))
    assert.equal(+target.searchParams.get('at'), movie.clips[i].at)
    assert.equal(target.searchParams.get('replay'), '/samples/sample-' + movie.clips[i].take)
  }
  await p.click('#back')
  await film.evaluate((v) => v.pause())
  assert.equal(await p.locator('#scenes').evaluate((q) => q.selectedIndex), 0)
  for (const [name, hash] of Object.entries(list.recordings)) {
    await p.selectOption('#cases', name)
    const data = JSON.parse(await readFile('evidence/official/' + name + '/summary.json'))
    assert.equal(hash, data.replay_sha256)
    assert.equal(await p.locator('#steps a').count(), data.periods.filter((v) => v > 0).length)
    assert.equal(await p.locator('#roster tr').count(), 3)
    assert((await p.locator('#moment option').count()) > 0)
    assert(!(await p.locator('#moment').textContent()).includes('undefined'))
    if (name === 'vault') {
      const target = new URL(await p.locator('#decision').getAttribute('href'))
      assert.equal(target.searchParams.get('tick'), '48777')
      assert.equal(target.searchParams.get('seat'), '0')
      assert.equal(target.searchParams.get('trace'), 'team')
      assert.equal(
        new URL(await p.locator('#runup').getAttribute('href')).searchParams.get('tick'),
        '48673'
      )
      await p.click('#prev-moment')
      assert.notEqual(await p.locator('#decision').getAttribute('href'), target.href)
    }
    assert.equal(await p.locator('#summary dd').first().textContent(), data.scores[0].toFixed(4))
    assert((await p.locator('#begin').getAttribute('href')).includes('/samples/sample-run-' + name))
  }
  await p.selectOption('#cases', 'vault-solo')
  for (const v of ['1440', '2160', '1080']) {
    const item = p.locator('#rates button[value="' + v + '"]')
    await item.click()
    assert.equal(await item.getAttribute('aria-pressed'), 'true')
    assert.equal(await p.locator('#rates button[aria-pressed=true]').count(), 1)
  }
  for (const mode of ['local', 'compact']) {
    const stats = JSON.parse(await readFile('evidence/official/' + mode + '/render.json', 'utf8')).groups
    await p.locator('#pacedRates button[value="' + mode + '"]').click()
    for (const key of Object.keys(stats)) {
      await p.selectOption('#stretch', key)
      assert(
        (await p.locator('#liveShot').getAttribute('src')).startsWith('official/' + mode + '/screens/')
      )
      await p.locator('#liveShot').evaluate(async (img) => {
        img.loading = 'eager'
        await img.decode()
      })
      const link = new URL(await p.locator('#nearby').getAttribute('href'))
      assert.equal(link.searchParams.get('replay'), '/samples/sample-run-' + mode)
      assert.equal(link.searchParams.get('seat'), '1')
      assert.equal(+link.searchParams.get('tick') % 3, 0)
      assert.equal(
        await p.locator('#intervals dd').last().textContent(),
        stats[key].frame.max.toFixed(1) + ' ms'
      )
    }
    const index = JSON.parse(await readFile('evidence/official/' + mode + '/screens/index.json', 'utf8'))
    assert.equal(await p.locator('#images option').count(), Object.keys(index).length)
    await p.selectOption('#images', 'selection')
    await p.click('#after-image')
    assert.equal(await p.locator('#stretch').inputValue(), 'deploy')
    await p.click('#before-image')
    assert.equal(await p.locator('#images').inputValue(), 'selection')
    await p.locator('#liveStart').click()
    assert.equal(await p.locator('#cases').inputValue(), mode)
  }
  await p.selectOption('#cases', 'vault-solo')
  for (const width of [1280, 980, 834, 720, 390, 320]) {
    await p.setViewportSize({ width, height: 860 })
    assert(
      await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'Overflow at ' + width
    )
    if (width === 390 || width === 834) await capture(String(width))
  }
  if (origin) {
    await p.setViewportSize({ width: 1280, height: 780 })
    await p.selectOption('#cases', 'drydock')
    const stage = new URL(await p.locator('#steps a').last().getAttribute('href'))
    stage.searchParams.set('measure', '')
    await p.goto(stage.toString())
    await p.waitForFunction(() => window.expedition?.s?.w?.stage === 'final', null, { timeout: 22000 })
    assert.equal(await p.evaluate(() => window.expedition.s.info.boss), 3)
    await capture('chapter')
  }
  assert.deepEqual(errors, [])
  console.log(
    JSON.stringify({
      local: !!origin,
      recordings: num,
      frames: movie.frames,
      clips: movie.clips.length,
      dimensions: initial.slice(1),
      widths: 7,
      errors: errors.length,
    })
  )
} finally {
  await browser.close()
}
