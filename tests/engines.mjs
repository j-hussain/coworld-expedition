// Optional portability smoke. Run after starting the loopback launcher.
// Uses isolated Playwright profiles. Never touches a personal browser profile.
import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { withSession } from './host.mjs'

const [dir, engine = 'chrome', origin = 'http://127.0.0.1:8077'] = process.argv.slice(2)
if (
  !dir ||
  !['chrome', 'webkit', 'firefox'].includes(engine) ||
  !/^http:\/\/127\.0\.0\.1:\d+$/.test(origin)
)
  throw Error('Pass a new capture folder, chrome/webkit/firefox and a loopback address')
const sample = 'sample-d'
const { samples, rules } = JSON.parse(await readFile('evidence/replays/catalogue.json', 'utf8'))
const source = samples.find((row) => row.key === sample)
const config = { player_connect_timeout_seconds: 60, selection_seconds: 48, classes: [2, 0, 5], boss: 3 }
const viewport = { width: 1440, height: 900 }
function report() {
  const { s, stage } = window.expedition
  const gl = stage.renderer.getContext()
  const i = gl.getExtension('WEBGL_debug_renderer_info')
  return {
    kind: s.kind,
    slot: s.slot,
    tick: Math.round(s.w?.tick),
    stage: s.w?.stage,
    phase: s.phase,
    version: gl.getParameter(gl.VERSION),
    renderer: gl.getParameter(i ? i.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
    contextLost: gl.isContextLost(),
    draws: stage.renderer.info.render.calls,
  }
}
await withSession(
  { engine, policies: [null, 'crew', 'crew'], configuration: config, out: dir },
  async ({ browser, url, out, capture }) => {
    const errors = []
    async function open(link) {
      const p = await browser.newPage({ viewport })
      p.setDefaultTimeout(40000)
      p.on('pageerror', (e) => errors.push(e.name))
      p.on('console', (e) => {
        if (e.type() === 'error' && /(?:[sS]hader|WebGL|compilation)/.test(e.text()))
          errors.push('Graphics error')
      })
      await p.goto(link)
      return p
    }
    const launch = Date.now()
    const p = await open(url(0))
    await p.locator('#lobby').waitFor()
    await p.waitForTimeout(600)
    const session = {
      engine,
      version: browser.version(),
      rules,
      replay: source.digest,
      viewport,
      selection: await p.evaluate(report),
      startup_ms: Date.now() - launch,
    }
    await capture(p, 'selection')
    await p.locator('[data-cmd=deploy]').click()
    await p.waitForFunction(
      () => window.expedition.s.phase === 'active' && window.expedition.s.w?.team[0].hp
    )
    const pos = () => p.evaluate(() => window.expedition.s.w.team[0].pos)
    const before = await pos()
    await p.keyboard.down('w')
    await p.waitForTimeout(1050)
    await p.keyboard.up('w')
    await p.waitForTimeout(250)
    const after = await pos()
    session.travel = Math.round(Math.hypot(before[0] - after[0], before[1] - after[1]) * 100) / 100
    assert(session.travel > 2)
    await p.keyboard.press('g')
    await p.waitForFunction(() => window.expedition.s.w.team[0].signal?.[0]?.kind === 'regroup')
    session.player = await p.evaluate(report)
    assert.equal(session.player.kind, 'player')
    await capture(p, 'travel')
    await p.keyboard.press('m')
    await p.waitForFunction(() => window.expedition.s.open === 'map')
    await capture(p, 'map')
    await p.keyboard.press('Escape')
    const observer = await open(url(3))
    await observer.waitForFunction(() => window.expedition?.s?.w?.tick > 10)
    await observer.keyboard.press('2')
    await observer.keyboard.press('v')
    await observer.waitForTimeout(450)
    session.spectator = await observer.evaluate(report)
    assert.equal(session.spectator.kind, 'global')
    assert.equal(session.spectator.slot, 1)
    await capture(observer, 'watch')
    await observer.close()
    await p.close()
    const scene = await open(
      origin +
        '/?measure&replay=/samples/' +
        sample +
        '&seat=1&view=track&hold=1&tick=' +
        (source.ticks - 2700)
    )
    await scene.waitForFunction(() => window.expedition?.s?.w?.stage === 'final')
    await scene.waitForTimeout(510)
    session.final = await scene.evaluate(report)
    assert.equal(session.final.kind, 'replay')
    assert.equal(session.final.slot, 1)
    await capture(scene, 'final')
    await scene.keyboard.press('ArrowLeft')
    await scene.waitForFunction((t) => window.expedition.s.w.tick === t, session.final.tick - 150)
    await scene.keyboard.press('Space')
    await scene.waitForFunction((t) => window.expedition.s.w.tick >= t - 132, session.final.tick)
    session.playing = await scene.evaluate(report)
    for (const key of ['selection', 'player', 'spectator', 'final', 'playing']) {
      const entry = session[key]
      assert.match(entry.version, /WebGL 2/)
      assert(!entry.contextLost && entry.draws > 20, key)
    }
    assert.deepEqual(errors, [])
    session.errors = errors
    await writeFile(path.join(out, 'engine.json'), JSON.stringify(session, null, 2) + '\n')
    console.log(
      engine,
      session.version,
      session.player.version,
      session.player.renderer,
      session.travel,
      'metres',
      session.final.tick
    )
  }
)
