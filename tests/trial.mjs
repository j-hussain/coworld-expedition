import { withViewer } from '../tools/inspect.mjs'
import { openEpisode } from '../tools/episode-reader.mjs'
import { strict as assert } from 'node:assert'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

const [file, out, height = '900'] = process.argv.slice(2)
const ep = await openEpisode(file, { commands: true })
const initial = ep.seek(50)
const trial = (tick, seat, action, steps = 20) => ep.trial({ tick, seat, steps, action })
assert.throws(() => trial(0, 5, {}))
assert.throws(() => trial(1, 0, {}))
assert.throws(() => trial(0, 0, { evade: 1 }))
assert.throws(() => trial(0, 0, []))
assert.throws(() => trial(0, 0, {}, 61))
assert.throws(() => trial(0, 0, {}, 0))
assert.throws(() => trial(ep.length * 3, 0, {}))
assert.throws(() => ep.trial({ tick: 0, seat: 0, steps: 1, action: { op: 'idle' }, unexpected: 1 }))
assert.equal(trial(0, 0, { move: [1.4, 2] }).rejected, 'out_of_bounds')
const point = Math.max(0, ep.actions.findIndex((v, i) => i > 0 && v.some((x) => x.op !== 'idle')) - 1)
let skipped
for (const frame of [0, 1, point, 99, 100, 101, Math.floor(ep.length / 2), ep.length - 1].filter(
  (f) => f < ep.length
)) {
  for (let i = 0; i < 3; i++) {
    const test = trial(frame * 3, i, ep.actions[frame][i])
    assert.deepEqual(test.recorded, test.trial)
    assert(test.trial.team.every((t) => !t.idles && t.first_invalid === null))
    assert.equal(test.clipped, frame + 20 > ep.length)
    const changed = trial(frame * 3, i, { op: 'dodge' })
    if (!changed.rejected) {
      assert.deepEqual(changed.recorded, test.recorded)
      if (changed.trial.team[i].idles) skipped = changed.trial.team[i].first_invalid
    }
  }
}
assert.deepEqual(ep.seek(50), initial)
const event = ep.results.timeline.findLast((x) => x.kind === 'down')
const tick = event ? Math.floor((event.tick - 1) / 3) * 3 : 3 * point
const seat = event?.agent ?? 0
if (process.env.CHECK_WAVE) {
  assert.equal(tick, 50631)
  assert.equal(seat, 2)
  assert(skipped)
  const jump = (t) => trial(t, seat, { op: 'jump', move: ep.actions[t / 3][seat].move })
  assert.equal(trial(tick, seat, { op: 'dodge' }).rejected, 'energy')
  assert.equal(jump(tick).trial.outcome, 'wipe')
  const before = jump(tick - 3)
  assert.equal(before.clipped, true)
  assert.equal(before.recorded.end, 50632)
  assert.equal(before.recorded.team[2].hp, 0)
  assert.equal(before.trial.end, 50634)
  assert.equal(before.trial.team[2].hp, 5)
  assert.equal(before.trial.outcome, null)
}
console.log('verified', ep.results.checksum, 'end', ep.results.ticks, 'sample later idle', skipped)
if (!out) process.exit(0)
await mkdir(out, { recursive: true })
const options = { width: Math.round((+height * 16) / 9), height: +height, root: process.env.CLIENT }
await withViewer(file, options, async ({ p, info, move }) => {
  p.setDefaultTimeout(5000)
  if (event) {
    await move({ at: info.end })
    await p.locator('.diagnose[data-val="' + seat + '"]').click()
  } else {
    await move({ at: tick })
    await p.keyboard.press('n')
    await p.locator('#trace-seats button[data-val="' + seat + '"]').click()
  }
  const tab = p.locator('[data-cmd=analyzeTab][data-val=trial]')
  await tab.click()
  const screen = (name) => p.screenshot({ path: path.join(out, name + '.jpg'), quality: 96 })
  const text = () => p.locator('#trace-log').innerText()
  if (process.env.CHECK_WAVE) assert.match(await text(), /Trial · wipe 50632/)
  await screen('first')
  await p.locator('[data-cmd=testOp][data-val=dodge]').click()
  if (process.env.CHECK_WAVE) assert.match(await text(), /Unavailable here · energy/)
  await p.locator('[data-cmd=testOp][data-val=jump]').click()
  await p.locator('[data-cmd=traceNext][data-val="-1"]').click()
  if (process.env.CHECK_WAVE) {
    assert.match(await text(), /Trial · active 50634/)
    assert.match(await text(), /Recording ends/)
  }
  await screen('earlier')
  for (const d of ['left', 'right', 'reverse', 'brake', 'same'])
    await p.locator('[data-cmd=testDir][data-val=' + d + ']').click()
  for (const op of ['idle', 'primary', 'secondary', 'skill', 'ultimate', 'repair', 'dodge', 'jump'])
    await p.locator('[data-cmd=testOp][data-val=' + op + ']').click()
  for (const steps of [10, 40, 60, 20]) {
    await p.locator('[data-cmd=testWindow][data-val="' + steps + '"]').click()
    assert.match(await text(), new RegExp('up to ' + steps / 10 + ' s'))
  }
  const result = await p.evaluate(() => {
    const { s } = window.expedition
    const el = document.querySelector('#trace-log')
    return [s.w.tick, s.paused, s.slot, el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight]
  })
  assert.deepEqual(result.slice(0, 4), [Math.max(0, tick - 3), true, seat, 0])
  console.log('inspector', result)
  await move({ at: info.end })
  assert.equal(await p.evaluate(() => window.expedition.s.w.result), ep.results.outcome)
})
