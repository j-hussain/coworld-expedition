// End of run regression. Includes links from a shutdown to the final
// live decision of its pilot and from the scorecard back to each stage.
import { withViewer } from '../tools/inspect.mjs'
import { strict as assert } from 'node:assert'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
const [file, out, height = '900'] = process.argv.slice(2)
if (out) await mkdir(out, { recursive: true })
const options = { width: Math.round((+height * 16) / 9), height: +height, root: process.env.CLIENT }
await withViewer(file, options, async ({ p, info, move }) => {
  const end = async () => {
    await move({ at: info.end })
    await p.locator('.debrief').waitFor({ state: 'visible' })
  }
  await end()
  const caption = await p.locator('.debrief > .cap').first().innerText()
  const r = info.results
  assert(!caption.includes('100% CLEARED'))
  if (r.stage.startsWith('day')) assert(/patrols/i.test(caption))
  else if (r.outcome !== 'victory') assert(/integrity left/i.test(caption))
  if (out) await p.screenshot({ path: path.join(out, 'report.jpg'), quality: 96 })
  for (const m of info.markers) {
    const button = p.locator('.stages button[data-val="' + m.at + '"]')
    await button.click()
    const head = await p.evaluate(() => window.expedition.s.playhead)
    assert(head >= m.at && head <= m.at + 60)
    await end()
  }
  const seen = new Set()
  for (let i = 0; i < 3; i++) {
    const e = r.timeline.findLast((x) => x.kind === 'down' && x.agent === i)
    if (!e) continue
    await p.locator('.diagnose[data-val="' + i + '"]').click()
    await p.locator('#trace-tick').waitFor()
    const frame = await p.evaluate(() => {
      const { s } = window.expedition
      return [s.inspecting, s.slot, s.paused, s.w.tick, s.w.team[s.slot].hp]
    })
    assert.deepEqual(frame.slice(0, 4), [true, i, true, Math.floor((e.tick - 1) / 3) * 3])
    assert(frame[4] > 0)
    seen.add(i)
    if (out) await p.screenshot({ path: path.join(out, 'shutdown' + i + '.jpg'), quality: 96 })
    await p.keyboard.press('n')
    await end()
  }
  console.log(r.outcome, caption, seen.size, 'last decisions', info.markers.length, 'stages')
})
