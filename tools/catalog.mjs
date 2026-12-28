// Photograph selectable models in the actual browser launcher.
// node tools/catalog.mjs scratch/catalog [class|boss] [0,1,2,3,4,5] [height]
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

const [dir, category = 'class', ids = '0,1,2,3,4,5', size = '900'] = process.argv.slice(2)
const url = new URL(process.env.LAUNCHER || 'http://127.0.0.1:8077/')
if (!dir || !['class', 'boss'].includes(category))
  throw Error('Supply an output directory and either class or boss')
url.searchParams.set('measure', '1')
await mkdir(dir, { recursive: true })
const height = +size,
  width = Math.round((height * 16) / 9)
const browser = await chromium.launch({ channel: process.env.CHROME || 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width, height } })
  await page.addInitScript(() =>
    localStorage.setItem('expedition.v1', JSON.stringify({ grade: 2, scale: 1, reflect: true }))
  )
  let error = null
  page.on('pageerror', (e) => {
    console.error(e)
    error = e
  })
  page.on('console', (e) => {
    if (e.type() === 'error' && !e.text().includes('404')) {
      console.error(e.text())
      error = Error('Browser failed to render the workshop')
    }
  })
  await page.goto(String(url))
  await page.locator('#lobby').waitFor()
  let boss = category === 'boss'
  if (boss || process.env.ARENA) await page.locator('[data-cmd=boss]').first().click()
  if (process.env.ARENA) {
    await page.locator('.option[data-val="' + Number(process.env.ARENA) + '"]').click()
    if (!boss) await page.locator('[data-cmd=class]').first().click()
  }
  const thumbs = []
  for (const id of ids.split(',').map(Number)) {
    await page.locator('.option[data-val="' + id + '"]').click()
    await page.waitForTimeout(750)
    if (error) throw error
    const angles = (process.env.SPIN || '0').split(',').map(Number)
    for (const [i, angle] of angles.entries()) {
      await page.evaluate(
        ([boss, v]) => {
          window.expedition.s[boss ? 'bossSpin' : 'spin'] = v
        },
        [boss, angle]
      )
      await page.waitForTimeout(120)
      const name = category + '-' + id + (i ? '-' + i : '')
      const image = await page.screenshot({ path: path.join(dir, name + '.jpg'), quality: 96 })
      thumbs.push(image.toString('base64'))
      const n = await page.evaluate(() => {
        const { stage } = window.expedition
        let tris = 0,
          draws = 0
        stage.previewPlayer.root.traverse((o) => {
          if (o.geometry) {
            tris += (o.geometry.index ?? o.geometry.attributes.position).count / 3
            draws++
          }
        })
        return [Math.round(tris), draws]
      })
      console.log(name, ...n)
    }
  }
  const n = Math.min(thumbs.length, Number(process.env.COLUMNS) || 3)
  const sheet = await browser.newPage({
    viewport: { width: n * 432, height: Math.ceil(thumbs.length / n) * 416 },
  })
  await sheet.setContent(
    '<style>*{margin:0}body{display:grid;grid-template-columns:repeat(' +
      n +
      ',432px);background:#111}div{position:relative;overflow:hidden;height:416px}img{height:638px;position:absolute;left:50%;top:50%;transform:translate(-54%, -55%)}</style>' +
      thumbs.map((data) => '<div><img src="data:image/jpeg;base64,' + data + '"></div>').join('')
  )
  await sheet.screenshot({ path: path.join(dir, 'sheet.jpg'), quality: 94 })
  if (error) throw error
} finally {
  await browser.close()
}
