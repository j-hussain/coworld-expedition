// Measure from a cold seat navigation through the first three seconds of
// active play. Optional DOWN is a synthetic bandwidth limit in megabits/s.
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { withSession } from './host.mjs'

const down = Number(process.env.DOWN) || 0
const latency = Number(process.env.RTT) || 0
const n = Number(process.env.REPEAT) || 1

for (let j = 0; j < n && !process.exitCode; j++)
  await withSession(
    { policies: [null, 'crew', 'crew'], configuration: { player_connect_timeout_seconds: 55 } },
    async ({ browser, url, capture, out }) => {
      const width = 1920,
        height = 1080
      const messages = []
      const page = await browser.newPage({ viewport: { width, height } })
      const client = await page.context().newCDPSession(page)
      if (down || latency) {
        await client.send('Network.enable')
        await client.send('Network.emulateNetworkConditions', {
          offline: false,
          latency,
          downloadThroughput: down ? down * 125000 : -1,
          uploadThroughput: -1,
        })
      }
      await page.addInitScript(() => {
        const tasks = (window.tasks = [])
        const startup = (window.startup = {})
        const record = new PerformanceObserver((list) => {
          for (const { startTime, duration } of list.getEntries())
            tasks.push({ time: Math.round(startTime), duration: Math.round(duration) })
        })
        record.observe({ entryTypes: ['longtask'] })
        let last
        const sample = () => {
          const s = window.expedition?.s
          const mark = (name) => (startup[name] ??= Math.round(performance.now()))
          if (s) mark('app')
          if (s?.selection) mark('roster')
          if (s?.primed) mark('primed')
          if (s?.selecting && !document.querySelector('#lobby').hidden) mark('menu')
          if (s?.phase === 'deployment') mark('staged')
          if (s?.phase === 'active') mark('observation')
          if (s?.w && !document.querySelector('#flight').hidden) mark('scene')
          if (s?.phase === 'active' && last)
            startup.maxFrame = Math.max(startup.maxFrame ?? 0, Math.round(performance.now() - last))
          last = performance.now()
          requestAnimationFrame(sample)
        }
        sample()
      })
      page.on('websocket', (socket) =>
        socket.on('framereceived', (e) => {
          const row = JSON.parse(e.payload)
          messages.push({ type: row.type, tick: row.world?.tick, seconds: row.seconds, last: row.last })
        })
      )
      await page.goto(url(0))
      await page.locator('#lobby').waitFor({ timeout: 37000 })
      const unlocked = await page.evaluate(() => window.expedition.s.seconds)
      await page.evaluate(() => {
        window.startup.deploy = Math.round(performance.now())
      })
      await page.locator('[data-cmd=deploy]').click()
      if (out && !j) {
        await page.waitForFunction(() => window.expedition?.s.phase === 'deployment')
        await page.waitForTimeout(345)
        await capture(page, 'deployed')
      }
      await page.waitForFunction(() => window.expedition?.s.w?.tick >= 90, null, { timeout: 39000 })
      const stats = await page.evaluate(() => {
        const rows = performance.getEntriesByType('resource').filter((e) => e.transferSize)
        const files = rows.map((e) => [new URL(e.name).pathname, Math.round(e.responseEnd), e.transferSize])
        return {
          times: window.startup,
          tasks: window.tasks,
          files,
          networkKiB: Math.round(files.reduce((s, q) => s + q[2], 0) / 1024),
        }
      })
      const failed = messages.filter((e) => e.last)
      const summary = {
        ...stats.times,
        unlocked,
        kib: stats.networkKiB,
        down,
        latency,
        packets: messages.filter((e) => e.type === 'observation').length,
        failed,
      }
      console.log(summary)
      if (out) {
        await writeFile(
          path.join(out, 'startup-' + j + '.json'),
          JSON.stringify({ summary, stats, messages }, null, 2)
        )
        if (!j) await capture(page, 'joined')
      }
      assert(summary.unlocked > 0)
      assert(summary.packets > 20)
      assert(summary.scene > 0)
    }
  )
