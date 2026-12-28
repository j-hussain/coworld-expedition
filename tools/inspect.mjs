// Static viewer harness for visual and performance regressions. Run from the project root.
import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

export const mime = {
  '.html': 'text/html; charset=utf-8',
  '.wasm': 'application/wasm',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
}
export async function withViewer(
  file,
  {
    width = 1920,
    height = 1080,
    pixelRatio = 1,
    root = 'build/client',
    grade = 2,
    scale = 1,
    profile = false,
    reflect = true,
    cutaway = true,
    flags = [],
  } = {},
  callback
) {
  const bundle = path.resolve(root),
    replay = await readFile(file)
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost')
    if (url.pathname === '/record') {
      res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': replay.length })
      res.end(replay)
      return
    }
    const filename = path.resolve(bundle, '.' + (url.pathname === '/' ? '/index.html' : url.pathname))
    if (!filename.startsWith(bundle + path.sep)) {
      res.writeHead(403)
      res.end()
      return
    }
    try {
      const buf = await readFile(filename)
      res.writeHead(200, {
        'Content-Length': buf.length,
        'Content-Type': mime[path.extname(filename)] || 'application/octet-stream',
      })
      res.end(buf)
    } catch {
      res.writeHead(404)
      res.end()
    }
  })
  await new Promise((done) => server.listen(0, '127.0.0.1', done))
  let browser
  try {
    const args = [
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--enable-precise-memory-info',
      ...flags,
    ]
    browser = await chromium.launch({
      channel: process.env.CHROME || 'chrome',
      headless: !process.env.VISIBLE,
      args,
    })
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: pixelRatio })
    const p = await context.newPage()
    const errors = []
    p.on('requestfailed', (request) =>
      console.error('Request failed', new URL(request.url()).pathname, request.failure()?.errorText)
    )
    p.on('pageerror', (e) => {
      errors.push(e)
      console.error(e)
    })
    p.on('console', (e) => {
      if (e.type() === 'error' && !e.text().includes('404')) {
        errors.push(e.text())
        console.error(e.text())
      }
    })
    await p.addInitScript((settings) => localStorage.setItem('expedition.v1', JSON.stringify(settings)), {
      grade,
      scale,
      profile,
      reflect,
      cutaway,
    })
    const start = Date.now()
    await p.goto('http://127.0.0.1:' + server.address().port + '/?measure#replay=/record')
    await p.waitForFunction(
      () =>
        window.expedition?.s.error || (window.expedition?.s.w && document.getElementById('loading')?.hidden)
    )
    const initMs = Date.now() - start
    const info = await p.evaluate(() => {
      const { stage, s } = window.expedition
      if (s.error) throw Error(s.error)
      s.loop = false
      s.paused = true
      const gl = stage.renderer.getContext(),
        ext = gl.getExtension('WEBGL_debug_renderer_info')
      return {
        gl: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'hidden',
        timer: !!stage.gpu,
        viewport: [gl.drawingBufferWidth, gl.drawingBufferHeight],
        end: s.end,
        intro: s.intro,
        markers: s.markers,
        results: s.results,
      }
    })
    const cdp = await browser.newBrowserCDPSession()
    async function memory() {
      const { processInfo } = await cdp.send('SystemInfo.getProcessInfo')
      const sizes = execFileSync('ps', ['-o', 'pid=,rss=', '-p', processInfo.map((q) => q.id).join(',')], {
        encoding: 'utf8',
      })
        .trim()
        .split('\n')
        .map((x) => x.trim().split(/\s+/).map(Number))
      const rss = {}
      for (const [id, kb] of sizes) {
        const role = processInfo.find((q) => q.id === id)?.type || 'other'
        rss[role] = (rss[role] || 0) + Math.round(kb / 1024)
      }
      return {
        rssMiB: rss,
        jsMiB: await p.evaluate(() => Math.round(performance.memory.usedJSHeapSize / 1048576)),
      }
    }
    async function move({
      at = 0,
      mode = 'track',
      seat = 0,
      yaw = null,
      pitch = 0.214,
      zoom = 10.34,
      manual = 0,
      play = false,
      speed = 1,
      lead = 0,
    }) {
      return await p.evaluate(
        async ({ at, mode, seat, yaw, pitch, zoom, manual, play, speed, lead }) => {
          const { s, stage } = window.expedition
          s.jump(Math.max(0, at - lead), lead ? true : !play)
          s.slot = seat
          s.speed = speed
          const rig = stage.rig
          rig.reset(mode)
          Object.assign(rig, { pitch, zoom, manual, yaw: yaw ?? -0.51 })
          if (manual > 0) rig.stage = s.w.stage
          if (lead) {
            // Step on animation frames to hit the exact playhead without
            // rewinding and clearing the scene's short motion history.
            while (s.playhead < at) {
              if (s.error) throw Error(s.error)
              await new Promise((done) => requestAnimationFrame(done))
              s.playhead = Math.min(at, s.playhead + 0.5 * Math.max(0.25, speed))
            }
            s.paused = !play
          }
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
          if (s.error) throw Error(s.error)
          return [
            s.w.tick,
            s.w.stage,
            s.w.team[s.slot].pos,
            s.w.enemies.map((e) => e.kind),
            s.w.hazards.length,
          ]
        },
        { at, mode, seat, yaw, pitch, zoom, manual, play, speed, lead }
      )
    }
    const result = await callback({ p, info, initMs, version: browser.version(), args, memory, move })
    if (errors.length) throw Error(errors.length + ' browser error(s)')
    return result
  } finally {
    await browser?.close()
    server.close()
  }
}

export function cuts(info) {
  const phase = (id) =>
    info.results.timeline.find(
      (e) => e.kind === 'phase' && e.enemy >= id && e.enemy < (id === 20 ? 32 : 38)
    )?.tick
  const begin = (stage) => info.markers.find((q) => q.stage === stage)?.at
  const second = phase(32) + 150
  return [
    { name: 'field', at: 100, seat: 1 },
    { name: 'crossing', at: 2310, seat: 2 },
    { name: 'storm', at: begin('night1') - 628, mode: 'director' },
    { name: 'night', at: begin('night1') + 612, seat: 1 },
    { name: 'overview', at: phase(20) + 274, mode: 'overview' },
    { name: 'return', at: begin('day2') + 1285, seat: 2 },
    { name: 'night2', at: begin('night2') + 480, mode: 'director' },
    { name: 'entry', at: info.intro, seat: 2 },
    { name: 'final', at: info.intro + 488, seat: 0 },
    { name: 'change', at: second - 32, seat: 1, mode: 'director' },
    { name: 'late', at: second + 525, seat: 2 },
    { name: 'fast', at: info.intro + 274, mode: 'director', speed: 4 },
  ].filter((q) => Number.isFinite(q.at) && q.at >= 0 && q.at < info.end)
}
