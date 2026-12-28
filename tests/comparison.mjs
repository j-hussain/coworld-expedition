// Compare the rendered numbers in the documented Ranger decision to the
// CLI trial. This uses the loopback launcher and public sample library.
import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { chromium } from 'playwright'
import { OrderTrial } from '../web/ui/trial.js'
import { openEpisode } from '../tools/episode-reader.mjs'

const [origin = 'http://127.0.0.1:8077', out] = process.argv.slice(2)
if (new URL(origin).hostname !== '127.0.0.1') throw Error('Start the local launcher')
const sample = 'evidence/replays/sample-pilot.replay'
const entry = '/?replay=/samples/sample-pilot&tick=20892&seat=0&view=track&trace=trial&test=repair,same,60'
const trial = new OrderTrial()
for (const wrong of [
  '',
  null,
  'repair,back,60',
  'jump,left,61',
  'idle,same,60,',
  'toString,same,60',
  'jump,right,0.4',
  'repair,same,20'.repeat(10),
]) {
  trial.restore(wrong)
  assert.equal(trial.bookmark(), '&test=jump,same,20')
}
const ep = await openEpisode(sample)
const expected = JSON.parse(await readFile('evidence/inputs/repair-trial.json'))
assert.deepEqual(ep.trial({ seat: 0, tick: 20892, steps: 60, action: { op: 'repair' } }), expected)
const browser = await chromium.launch({ channel: process.env.CHROME || 'chrome' })
try {
  if (out) await mkdir(out, { recursive: true })
  const p = await browser.newPage()
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(origin + entry)
  await p.getByRole('table', { name: 'Trial comparison' }).waitFor({ timeout: 14000 })
  const compare = async () => {
    assert.equal(await p.locator('#trace-link').getAttribute('href'), entry)
    const rows = await p
      .locator('#trace-log table tbody tr')
      .evaluateAll((rows) => rows.map((tr) => [...tr.querySelectorAll('td')].map((el) => +el.textContent)))
    const row = ({ team }) => [
      team[0].hp,
      team[0].energy,
      team[0].taken,
      team[0].damage,
      team.reduce((t, q) => t + q.downed, 0),
    ]
    assert.deepEqual(rows, [row(expected.recorded), row(expected.trial)])
    assert.match(await p.locator('#trace-log .refused').textContent(), /20919/)
  }
  await compare()
  for (const [width, height] of [
    [1680, 945],
    [1381, 751],
    [1280, 720],
    [1080, 610],
    [1024, 768],
    [875, 510],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height })
    await p.waitForTimeout(230)
    const size = await p
      .locator('#trace-log')
      .evaluate((el) => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight])
    console.log('Viewport', width, height, 'overflow', size)
    assert.equal(size[0], 0)
    if (width >= 1080) {
      const title = await p.locator('.boss-name').boundingBox()
      const timer = await p.locator('#mission .schedule').boundingBox()
      const buttons = await p.locator('#tools').boundingBox()
      const names = await p.locator('.crew').boundingBox()
      assert(title && timer && buttons && names)
      assert(timer.y + timer.height <= title.y, 'Clock and boss name overlap')
      assert(names.x + names.width <= title.x, 'Roster and boss name overlap')
      assert(buttons.x >= timer.x + timer.width, 'Toolbar obscures the clock')
    }
    if (out) await p.screenshot({ path: path.join(out, 'trial-' + width + '.jpg'), quality: 95 })
  }
  for (const steps of [10, 20, 40, 60]) {
    await p.locator('[data-cmd=testWindow][data-val="' + steps + '"]').click()
    assert.match(
      await p.locator('.trial-end').textContent(),
      new RegExp('Trial · active ' + (20892 + steps * 3))
    )
  }
  await compare()
  assert.deepEqual(errors, [])
  console.log('Saved trial reconstructed. One repair saves Ranger at 21072, one later order unavailable.')
} finally {
  await browser.close()
}
