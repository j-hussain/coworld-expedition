import assert from 'node:assert/strict'
import { setTimeout as wait } from 'node:timers/promises'

// Run on a real Restorer seat with two independent runners moving away
// from spawn. Keep observing the wire as well as the interface.
export async function support(p, shot, messages) {
  const field = await p.evaluate(() => window.expedition.s.w.team[0].class)
  assert.equal(field, 5)
  const link = () =>
    p.evaluate(() => {
      const q = window.expedition.s.repair
      return {
        seat: q?.seat,
        reason: q?.reason,
        manual: q?.manual,
        action: document.querySelector('#commitment').innerText,
      }
    })
  await p.keyboard.press('Shift+2')
  await p.waitForFunction(() => window.expedition.s.repair?.manual)
  assert.equal((await link()).seat, 1)
  await p.keyboard.press('e')
  await p.waitForFunction(() => window.expedition.s.w.team[0].cast?.op === 'secondary', null, {
    timeout: 2400,
  })
  assert.deepEqual(messages.find((m) => m.action?.op === 'secondary').action, { op: 'secondary', ally: 1 })
  await shot('link-active')
  await p.waitForFunction(() => window.expedition.s.w.team[1].shield > 0, null, { timeout: 2200 })
  const cover = await p.evaluate(() => window.expedition.s.w.team[1].shield)
  assert(cover > 0)
  await p.waitForFunction(
    () => {
      const s = window.expedition.s
      return !s.w.team[0].cd[1] && s.repair?.reason === 'Out of range'
    },
    null,
    { timeout: 12000 }
  )
  const n = messages.length
  await p.keyboard.press('e')
  await wait(490)
  assert(messages.length > n + 1)
  assert(!messages.slice(n).some((m) => m.action?.op === 'secondary'))
  assert.equal((await link()).seat, 1)
  await shot('link-held')
  await p.keyboard.press('Shift+2')
  await p.waitForFunction(() => window.expedition.s.repair?.manual === false)
  const auto = await link()
  assert.notEqual(auto.seat, 1)
  await p.keyboard.press('e')
  await p.waitForFunction(() => window.expedition.s.w.team[0].cast?.op === 'secondary', null, {
    timeout: 2400,
  })
  assert.equal(messages.filter((m) => m.action?.op === 'secondary').at(-1).action.ally, auto.seat)
  await shot('link-auto')
  console.log(
    'Selected seat 2 received',
    cover,
    'shield. Out-of-range E held. Auto chose seat',
    auto.seat + 1
  )
}
