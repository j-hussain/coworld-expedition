// Verify the actual local Coworld replay surface, including the iframe
// readiness contract and the visible transport controls. No SDK internals.
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { strict as assert } from 'node:assert'
import { setTimeout as wait } from 'node:timers/promises'

const [manifest, file, dest = '.work/viewer-test'] = process.argv.slice(2)
if (!manifest || !file) throw Error('Pass manifest and replay paths, optionally a capture directory.')
await mkdir(dest, { recursive: true })
const cli = spawn('coworld', ['replay', manifest, file, '--no-open-browser'], {
  env: { ...process.env, PYTHONUNBUFFERED: '1' },
  stdio: ['ignore', 'pipe', 'pipe'],
})
const done = once(cli, 'exit')
let output = '',
  browser,
  parent
for (let stream of [cli.stdout, cli.stderr])
  stream.on('data', (chunk) => {
    output += chunk
  })
try {
  let until = Date.now() + 30000
  while (!output.match(/^Replay client: http.+#replay=\S+$/m) && cli.exitCode == null && Date.now() < until)
    await wait(40)
  const matched = output.match(/^Replay client: (http\S+)/m)
  if (!matched) throw Error('No CLI viewer. ' + output.slice(-1200))
  const url = new URL(matched[1])
  assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname))
  url.searchParams.set('measure', '')
  parent = createServer((req, res) => {
    res.setHeader('content-type', 'text/html')
    res.end(`<style>body{margin:0}iframe{width:100%;height:100%;border:none}</style>
      <script>globalThis.events=[];onmessage=e=>{if(e.data?.src==='coworld-replay')events.push(e.data)}</script>
      <iframe src="${url.href.replaceAll('&', '&amp;').replaceAll('"', '&quot;')}"></iframe>`)
  })
  await new Promise((ok) => parent.listen(0, '127.0.0.1', ok))
  browser = await chromium.launch({
    channel: process.env.CHROME || 'chrome',
    args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
  })
  const p = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('console', (e) => {
    if (e.type() === 'error' && !e.text().includes('404')) errors.push(e.text())
  })
  await p.goto('http://127.0.0.1:' + parent.address().port)
  const frame = p.frames().find((q) => q.url().startsWith(url.origin))
  await p.waitForFunction(() => events.some((e) => ['ready', 'error'].includes(e.type)))
  const events = await p.evaluate(() => events)
  console.log('Messages', events.map((e) => e.phase || e.type).join(' '))
  assert.ok(
    events.find((e) => e.type === 'ready'),
    JSON.stringify(events)
  )
  const state = () =>
    frame.evaluate(() => {
      const { s, stage } = window.expedition
      return {
        tick: s.w.tick,
        stage: s.w.stage,
        phase: s.phase,
        paused: s.paused,
        seat: s.slot,
        camera: stage.rig.mode,
        playhead: s.playhead,
        speed: s.speed,
        end: s.end,
        markers: s.markers,
        error: s.error,
      }
    })
  const click = (selector) => frame.locator(selector).first().click({ timeout: 5000 })
  const key = (key) => p.keyboard.press(key)
  let shots = []
  async function snap(name) {
    await wait(180)
    await p.screenshot({ path: dest + '/' + name + '.jpg', quality: 95 })
    const current = await state()
    if (current.error) throw Error(current.error)
    shots.push({ name, ...current })
    console.log(name, current.tick, current.stage, current.phase, current.camera)
    return current
  }
  await click('[data-cmd="pause"]')
  const first = await snap('start')
  assert.ok(first.paused)
  await key('.')
  assert.ok((await state()).tick === first.tick + 3)
  await key(',')
  assert.equal((await state()).tick, first.tick)
  await key('2')
  assert.equal((await state()).seat, 1)
  await click('#camera')
  assert.notEqual((await state()).camera, first.camera)
  await click('#speed')
  assert.equal((await state()).speed, 2)
  await key('m')
  await snap('map')
  await key('Escape')
  await key('i')
  await snap('equipment')
  await key('Escape')
  await click('#transport [data-cmd=timeline]')
  const box = frame.locator('#loop')
  if (await box.isChecked()) await box.uncheck()
  await snap('events')
  await key('Escape')
  await key('3')
  const seek = frame.locator('#seek')
  const bounds = await seek.boundingBox()
  const x = bounds.x + bounds.width * 0.67,
    y = bounds.y + bounds.height * 0.5
  await p.mouse.move(x, y)
  await p.mouse.down()
  await p.mouse.move(x + bounds.width * 0.056, y, { steps: 6 })
  await p.mouse.up()
  await wait(190)
  let scrolled = await snap('seek')
  assert.ok(Math.abs(scrolled.playhead / scrolled.end - 0.726) < 0.035)
  for (let q of first.markers.slice(1)) {
    // Native range input, including the final arrival before the first action.
    await seek.evaluate(
      (node, at) => {
        node.value = at
        node.dispatchEvent(new Event('input', { bubbles: true }))
        node.dispatchEvent(new Event('change', { bubbles: true }))
      },
      Math.ceil(q.at / 3) * 3 + (q.stage === 'final' ? 80 : 12)
    )
    await key('v')
    const view = await snap(q.stage)
    assert.equal(view.stage, q.stage)
    if (q.stage === 'final') assert.equal(view.phase, 'arrival')
  }
  await seek.evaluate((node) => {
    node.value = node.max
    node.dispatchEvent(new Event('input', { bubbles: true }))
  })
  const last = await snap('results')
  assert.equal(last.phase, 'end')
  await click('[data-cmd=restart]')
  const rewound = await snap('rewound')
  assert.equal(rewound.stage, 'day1')
  assert.ok(!rewound.paused)
  await p.setViewportSize({ width: 894, height: 540 })
  await snap('compact')
  await p.setViewportSize({ width: 390, height: 813 })
  await snap('mobile')
  await writeFile(
    dest + '/inspection.json',
    JSON.stringify({ file, events, shots, errors }, null, 2) + '\n'
  )
  assert.deepEqual(errors, [])
  console.log('Viewer checks passed.')
} finally {
  if (browser) await browser.close()
  if (parent) parent.close()
  if (cli.exitCode == null) {
    cli.kill('SIGINT')
    const kill = setTimeout(() => cli.kill('SIGTERM'), 3500)
    try {
      await done
    } finally {
      clearTimeout(kill)
    }
  }
}
