// Arrange uncropped 16:9 browser captures into a labelled review sheet.
import { chromium } from 'playwright'
import path from 'node:path'
import { readFile } from 'node:fs/promises'
const [out, ...files] = process.argv.slice(2)
if (!files.length) throw Error('Need output path and at least one capture')
const n = Number(process.env.COLUMNS || 3)
const sorted = files.sort((a, b) =>
  path.basename(a).localeCompare(path.basename(b), 'en', { numeric: true })
)
const slides = await Promise.all(
  sorted.map(async (file) => ({
    name: path.parse(file).name,
    data: (await readFile(file)).toString('base64'),
  }))
)
const browser = await chromium.launch({ channel: process.env.CHROME || 'chrome' })
try {
  const p = await browser.newPage({
    viewport: { width: n * 448, height: Math.ceil(files.length / n) * 252 },
  })
  await p.setContent(
    '<style>*{margin:0;color:white}body{display:grid;grid-template-columns:repeat(' +
      n +
      ',448px);background:#17141e}div{position:relative;font:14px monospace}span{background:#111c;position:absolute;bottom:1px;left:1px;padding:4px}img{display:block}</style>'
  )
  await p.evaluate(async (slides) => {
    for (const { name, data } of slides) {
      const d = document.createElement('div'),
        im = new Image(448, 252),
        s = document.createElement('span')
      im.src = 'data:image/jpeg;base64,' + data
      s.textContent = name
      d.append(im, s)
      document.body.appendChild(d)
      await im.decode()
    }
  }, slides)
  await p.screenshot({ path: out, quality: 94 })
} finally {
  await browser.close()
}
