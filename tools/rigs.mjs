// QA only, for checking meshes outside the game. Never used for play or replay.
// node tools/rigs.mjs [first=0] [count=20] [phase=1] [charge=0]
// Or pass JSON arrays of [id,phase,charge,time,yaw,pitch,scale,arrival,dark,transition,pattern].
import { createServer } from 'vite'
import path from 'node:path'
import { chromium } from 'playwright'
import fs from 'node:fs'
const small = !process.env.FULL,
  width = small ? 398 : 1280,
  height = small ? 376 : 800
const directory = process.env.OUT || '.work/models'
fs.mkdirSync(directory, { recursive: true })
const server = await createServer({
  configFile: false,
  server: { hmr: false, port: 0, host: '127.0.0.1' },
  logLevel: 'error',
})
await server.listen()
let browser
try {
  browser = await chromium.launch({ channel: 'chrome', args: ['--disable-background-timer-throttling'] })
  let p = await browser.newPage({ viewport: { width, height } })
  p.on('pageerror', (err) => console.log('ERR', err))
  p.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 2500))
  })
  await p.goto(server.resolvedUrls.local[0] + 'tools/inspection/')
  await p.waitForFunction(() => window.ready)
  let views = process.argv[2]?.startsWith('[')
    ? JSON.parse(process.argv[2])
    : Array.from({ length: parseInt(process.argv[3] || 20) }, (_, j) => [
        j + Number(process.argv[2] || 0),
        Number(process.argv[4] || 1),
        Number(process.argv[5] || 0),
      ])
  let data = []
  for (const [i, v] of views.entries()) {
    let result = await p.evaluate((opts) => window.fly(...opts), v)
    console.log(
      v[0],
      result.calls,
      result.triangles,
      result.tall,
      ...result.min.concat(result.max).map((n) => Number(n.toFixed(2)))
    )
    let buf = await p.screenshot({ path: path.join(directory, 'rig' + i + '.jpg'), quality: 95 })
    data.push([v, 'data:image/jpeg;base64,' + buf.toString('base64')])
  }
  if (small) {
    let grid = await p.evaluate(async (data) => {
      const n = Math.min(4, data.length),
        w = innerWidth,
        h = innerHeight
      let c = document.createElement('canvas')
      c.width = n * w
      c.height = Math.ceil(data.length / n) * h
      let ctx = c.getContext('2d')
      for (let [i, [v, src]] of data.entries()) {
        let pic = new Image()
        pic.src = src
        await pic.decode()
        const x = (i % n) * w,
          y = Math.floor(i / n) * h
        ctx.drawImage(pic, x, y)
        ctx.fillStyle = '#fff'
        ctx.font = 'bold 24px monospace'
        ctx.fillText(v.slice(0, 2).join(' · '), x + 9, y + 28)
      }
      return c.toDataURL('image/jpeg', 0.94)
    }, data)
    fs.writeFileSync(path.join(directory, 'sheet.jpg'), Buffer.from(grid.split(',')[1], 'base64'))
  }
} finally {
  await browser?.close()
  await server.close()
}
