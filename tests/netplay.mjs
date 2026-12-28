// Use an actual browser seat with delay on both WebSocket directions.
// Independent teammate policies have ordinary loopback latency. Preserve
// ordering even with jitter, never modify a frame or the game's clock.
import { withSession } from './host.mjs'
import { strict as assert } from 'node:assert'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'

const scenarios = (process.env.LAGS || '22,130,222').split(',').map(Number)
for (const rtt of scenarios) {
  if (process.exitCode) break
  await withSession({ policies: [null, 'crew', 'crew'] }, async ({ browser, url, out }) => {
    const p = await browser.newPage({ viewport: { width: 1366, height: 768 } })
    const trace = [],
      sent = []
    let step = 0,
      finished = false
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    await p.routeWebSocket('**/player?*', (socket) => {
      const game = socket.connectToServer()
      const forward = (to, data) => {
        // Aim for +/- 8 ms each way on top of the local proxy.
        const delay = rtt * 0.5 + Number(process.env.JITTER || 8) * Math.sin(step++ * 3.45)
        setTimeout(
          () => {
            if (!finished) to.send(data)
          },
          Math.max(0, delay)
        )
      }
      socket.onMessage((data) => {
        const m = JSON.parse(data)
        if (m.tick != null) sent.push(m)
        forward(game, data)
      })
      game.onMessage((data) => {
        const m = JSON.parse(data)
        if (m.type === 'observation') {
          const { tick, team } = m.world
          const { pos, cast } = team[0]
          trace.push({ tick, pos, cast: cast?.op, last: m.last, ms: m.link_ms })
        }
        forward(socket, data)
      })
    })
    try {
      await p.goto(url(0))
      await p.locator('#lobby').waitFor()
      await p.locator('[data-cmd=deploy]').click()
      const reach = (t) => p.waitForFunction((t) => window.expedition.s.w?.tick >= t, t, { timeout: 14000 })
      await reach(36)
      await p.keyboard.down('w')
      await reach(69)
      await p.keyboard.press('Space')
      await reach(99)
      await p.keyboard.up('w')
      await reach(120)
      await p.keyboard.press('j')
      await reach(180)
      await p.keyboard.press('g')
      await reach(210)
      const settled = trace.filter((x) => x.tick >= 36)
      const lead = Math.max(...sent.map((m) => m.lead || 0))
      const responses = trace
        .map((m) => m.ms)
        .filter(Number.isFinite)
        .sort((a, b) => a - b)
      const summary = {
        rtt,
        lead,
        samples: trace.length,
        openingFaults: trace.filter((x) => x.tick < 36 && x.last).length,
        settledFaults: settled.filter((x) => x.last).length,
        median: responses[responses.length >> 1],
        distance: +Math.hypot(...settled.at(-1).pos.map((x, i) => x - settled[0].pos[i])).toFixed(2),
        actions: [...new Set(settled.map((x) => x.cast).filter(Boolean))],
      }
      console.log(summary)
      if (out)
        await writeFile(
          path.join(out, 'link-' + rtt + '.json'),
          JSON.stringify({ summary, trace, sent }, null, 2)
        )
      assert.deepEqual(errors, [])
      if (!process.env.BASELINE) {
        assert.deepEqual(summary.actions, ['dodge', 'primary'])
        assert(summary.distance > 8)
        assert(summary.settledFaults <= 1)
        assert.equal(lead, rtt > 185 ? 2 : rtt > 85 ? 1 : 0)
        const targets = sent.map((m) => m.tick + (m.lead || 0) * 3)
        assert.equal(new Set(targets).size, targets.length)
      }
    } finally {
      finished = true
    }
  })
}
