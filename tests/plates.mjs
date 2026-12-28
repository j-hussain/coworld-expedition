// Catch one-frame clipped markers as the camera crosses a site. Policy
// identity must also remain in the frame with the tactical overlay hidden.
import { withViewer } from '../tools/inspect.mjs'
import { strict as assert } from 'node:assert'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
const [file, out] = process.argv.slice(2)
if (out) await mkdir(out, { recursive: true })
await withViewer(file, { width: 1200, height: 700, scale: 0.85, grade: 1 }, async ({ p, move, info }) => {
  const shot = async (name) => {
    if (out) await p.screenshot({ path: path.join(out, name + '.jpg'), quality: 94 })
  }
  assert(Number.isFinite(info.intro), 'Supply a full expedition replay')
  let shown = 0
  for (const [width, height] of [
    [1200, 700],
    [850, 510],
    [390, 740],
    [1920, 1080],
  ]) {
    await p.setViewportSize({ width, height })
    const identity = async () => {
      const ids = await p.evaluate(() =>
        [...document.querySelectorAll('#crew button')].map((b, i) => {
          const name = b.querySelector('strong')
          const r = name.getBoundingClientRect()
          const visible =
            r.width > 0 &&
            r.left >= 0 &&
            r.right <= innerWidth &&
            r.top >= 0 &&
            r.bottom <= innerHeight &&
            getComputedStyle(name).visibility === 'visible'
          return [
            visible,
            b.querySelector('.seat-code').textContent,
            name.textContent === window.expedition.s.names[i],
          ]
        })
      )
      assert.deepEqual(
        ids,
        [
          [true, '01', true],
          [true, '02', true],
          [true, '03', true],
        ],
        'Crew assignment lost at ' + width
      )
    }
    await move({ mode: 'overview', at: 0, seat: 2 })
    await identity()
    const sample = await p.evaluate(async () => {
      const { s, stage } = window.expedition
      const clipped = []
      let labels = 0
      for (let i = 0; i < 102; i++) {
        if (i === 52) s.jump(s.intro + 600, true)
        if (i % 2 === 0) stage.rig.yaw = (i / 50) * 2 * Math.PI
        stage.rig.manual = 10
        await new Promise((r) => requestAnimationFrame(r))
        for (let node of document.querySelectorAll('.tag')) {
          if (getComputedStyle(node).visibility !== 'visible') continue
          const { left, top, right, bottom } = node.getBoundingClientRect()
          if (right <= left || bottom <= top) continue
          if (left < 0 || top < 0 || right > innerWidth || bottom > innerHeight)
            clipped.push([i, node.innerText, node.box, [left, top, right, bottom].map(Math.round)])
          labels++
        }
      }
      return { clipped, labels }
    })
    assert.deepEqual(sample.clipped, [])
    shown += sample.labels
    await move({ at: info.intro + 77 })
    await identity()
    await shot('intro-' + width)
    await p.keyboard.press('u')
    await move({ at: info.intro + 301 })
    await identity()
    await shot('active-' + width)
    await p.keyboard.press('u')
  }
  assert(shown > 100)
  console.log(
    'Four viewports, arrival, HUD toggle, all three recorded seats.',
    shown,
    'visible plates within bounds'
  )
})
