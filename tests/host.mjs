// Ephemeral native listener for short interactive checks. Each player is a
// separate browser context or a real external policy. Don't log seat URLs.
import { chromium, firefox, webkit } from 'playwright'
import { mkdtemp, writeFile, rm, mkdir } from 'node:fs/promises'
import path from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { randomUUID } from 'node:crypto'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { setTimeout as wait } from 'node:timers/promises'

export async function withSession(
  { policies = [], configuration = {}, out = process.argv[2], simultaneous = false, engine = 'chrome' },
  run
) {
  if (out) await mkdir(out, { recursive: true })
  const reserve = createServer()
  await new Promise((done) => reserve.listen(0, '127.0.0.1', done))
  const port = reserve.address().port
  await new Promise((done) => reserve.close(done))
  const temp = await mkdtemp(path.join(tmpdir(), 'expedition-input-'))
  const uri = (p) => pathToFileURL(path.join(temp, p)).href
  const base = '127.0.0.1:' + port
  const tokens = [randomUUID(), randomUUID(), randomUUID()]
  const tail = (i) => (i === 3 ? '/global' : '/player?slot=' + i + '&token=' + tokens[i])
  const url = (i) => 'http://' + base + '/client' + tail(i) + (i === 3 ? '?' : '&') + 'measure'
  const children = []
  let browser
  try {
    await writeFile(
      path.join(temp, 'game.json'),
      JSON.stringify({
        profile: 'compact',
        classes: [3, 0, 5],
        players: ['Tester', 'Receiver', 'Carrier'].map((name) => ({ name })),
        seed: 8,
        player_connect_timeout_seconds: 20,
        ...configuration,
        tokens,
      })
    )
    browser =
      engine === 'webkit'
        ? await webkit.launch()
        : engine === 'firefox'
          ? await firefox.launch()
          : await chromium.launch({
              channel: process.env.CHROME || 'chrome',
              args: simultaneous
                ? [
                    '--disable-background-timer-throttling',
                    '--disable-renderer-backgrounding',
                    '--disable-backgrounding-occluded-windows',
                  ]
                : [],
            })
    const server = spawn('target/release/expedition', [], {
      env: {
        ...process.env,
        COGAME_HOST: '127.0.0.1',
        COGAME_PORT: String(port),
        COGAME_CONFIG_URI: uri('game.json'),
        COGAME_RESULTS_URI: uri('results.json'),
        COGAME_SAVE_REPLAY_URI: uri('replay'),
      },
    })
    children.push(server)
    for (let tries = 0; tries <= 100; tries++) {
      try {
        if ((await fetch('http://' + base + '/healthz')).ok) break
      } catch {
        /* Service may not have bound its port yet. */
      }
      if (tries === 100 || server.exitCode != null) throw Error('Game failed to start')
      await wait(20)
    }
    for (const [i, policy] of policies.entries())
      if (policy) {
        children.push(
          spawn('python', ['policies/client.py', policy], {
            env: { ...process.env, COWORLD_PLAYER_WS_URL: 'ws://' + base + tail(i) },
          })
        )
      }
    const capture = async (p, name) => {
      if (out) await p.screenshot({ path: path.join(out, name + '.jpg'), quality: 94 })
    }
    await run({ browser, url, out, capture })
  } catch (e) {
    let msg = String(e.stack || e).replace(/token=[^\s'"]+/g, '[private]')
    for (const value of tokens) msg = msg.replaceAll(value, '[private]')
    console.error(msg)
    process.exitCode = 1
  } finally {
    await browser?.close()
    await Promise.all(
      children.map(async (p) => {
        if (p.exitCode === null && p.signalCode === null) {
          const done = once(p, 'exit')
          p.kill('SIGTERM')
          await done
        }
      })
    )
    await rm(temp, { recursive: true, force: true })
  }
}
