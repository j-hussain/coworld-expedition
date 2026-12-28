// Hover on a surveyed power station and a linked camp before and after
// the first clear. Real pointer positions catch letterboxing regressions.
import { strict as assert } from 'node:assert'
import { mkdir } from 'node:fs/promises'
import { withViewer } from '../tools/inspect.mjs'

const [file, out] = process.argv.slice(2)
if (out) await mkdir(out, { recursive: true })
await withViewer(file, { width: 1600, height: 900 }, async ({ p, info, move }) => {
  await move({ at: info.end })
  const events = await p.evaluate(() => window.expedition.s.rec.journal().events)
  await move({ at: 0 })
  const sites = await p.evaluate(() => window.expedition.s.info.sites)
  const first = events.find(
    (e) => e.kind === 'clear' && (sites[e.site].grid != null || sites[e.site].installation >= 47)
  )
  assert(first, 'need a power link cleared')
  const station = sites[sites[first.site].grid ?? first.site]
  const camps = sites.filter((s) => s.grid === station.id)
  const check = first.site === station.id ? camps[0] : station
  const atlas = p.locator('#atlas')
  async function over(site, name) {
    const box = await atlas.boundingBox()
    const [x, y] = site.pos
    await p.mouse.move(box.x + box.width * (0.5 + x / 960), box.y + box.height * (0.5 + y / 960))
    await p.waitForTimeout(121)
    if (out) await p.screenshot({ path: out + '/' + name + '.jpg', quality: 94 })
    const dims = await p.evaluate(() => {
      const el = document.querySelector('.sheet'),
        target = document.getElementById('hover-site')
      return [el.clientHeight, el.scrollHeight, target.getBoundingClientRect().top, target.innerText]
    })
    if (dims[1] - dims[0] > 2) console.warn(name, 'scroll', dims[1] - dims[0])
    console.log(name, dims.slice(0, 3), dims[3].replace(/\s+/g, ' '))
    return dims[3]
  }
  await p.keyboard.press('m')
  await atlas.waitFor({ state: 'visible' })
  assert.match(await over(station, 'shield'), /Shield 32%/)
  assert.match(await over(camps[0], 'powered'), /from/)
  const stock = sites.find((s) => s.stock != null)
  assert.match(await over(stock, 'cache'), /stocked/)
  const focus = p.locator('[data-core="' + station.affinity + '"]')
  await focus.click()
  assert.equal(await focus.getAttribute('aria-pressed'), 'true')
  assert.match(await over(station, 'select'), /core/i)
  await focus.click()
  assert.equal(await focus.getAttribute('aria-pressed'), 'false')
  for (const [width, height] of [
    [1280, 720],
    [1024, 768],
    [960, 540],
    [1600, 900],
  ]) {
    await p.setViewportSize({ width, height })
    await p.waitForTimeout(179)
    assert.match(await over(station, 'shield-' + width), /Shield 32%/)
  }
  await p.keyboard.press('Escape')
  await move({ at: first.tick + 6 })
  await p.keyboard.press('m')
  await atlas.waitFor({ state: 'visible' })
  assert.match(await over(check, 'cut'), /Shield 16%|Supply cut/)
})
