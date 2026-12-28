import assert from 'node:assert/strict'

// Operate an attached human seat exclusively through ordinary input events.
export async function checkLook(p, shot, messages) {
  const yaw = () => p.evaluate(() => window.expedition.stage.rig.yaw)
  const to = (ms) => p.waitForTimeout(ms)
  const before = await yaw()
  const frame = p.locator('#frame')
  await p.keyboard.down('ArrowRight')
  await to(354)
  await p.keyboard.up('ArrowRight')
  assert(before - (await yaw()) > 0.36)
  await p.keyboard.press('k')
  await to(609)
  const angle = await p.evaluate(() => {
    const t = new DOMMatrix(getComputedStyle(document.getElementById('heading')).transform)
    return Math.atan2(t.b, t.a)
  })
  assert(Math.abs(angle) < 0.04, 'marker not centered after K ' + angle)
  await p.mouse.move(760, 369)
  const aligned = await yaw()
  await p.mouse.down({ button: 'right' })
  await p.mouse.move(660, 361, { steps: 12 })
  await p.mouse.up({ button: 'right' })
  assert(Math.abs(aligned + 0.57 - (await yaw())) < 0.02)
  await p.keyboard.press('p')
  await p.waitForFunction(
    () =>
      document.pointerLockElement === document.getElementById('frame') ||
      document.querySelector('#notice').textContent.includes('unavailable'),
    null,
    { timeout: 2000 }
  )
  if (!(await p.evaluate(() => !!document.pointerLockElement))) {
    console.log('Mouse capture denied in this browser. Arrow controls and right-drag available.')
    return
  }
  const snapshot = await yaw()
  await p.mouse.move(822, 349, { steps: 9 })
  await to(221)
  assert(Math.abs((await yaw()) - snapshot) > 0.07, 'locked mouse turn')
  await shot('mouse-look')
  await p.keyboard.down('v')
  await p.waitForFunction(() => window.expedition.s.aimPoint()?.length === 2)
  await p.mouse.click(808, 347, { button: 'right' })
  await p.keyboard.up('v')
  await to(458)
  assert(messages.some((m) => m.action?.op === 'secondary' && m.action?.aim?.length === 2))
  await p.keyboard.press('h')
  await p.locator('.guide .sheet').waitFor({ timeout: 1700 })
  await p.waitForFunction(() => !document.pointerLockElement, null, { timeout: 1500 })
  await p.keyboard.press('Escape')
  await p.waitForFunction(() => !window.expedition.s.open, null, { timeout: 1000 })
  await frame.focus()
  await p.waitForFunction(() => !window.expedition.s.w.team[0].busy)
  console.log(
    'Arrow and mouse turning, facing target, pointer lock, aimed secondary and menu release passed'
  )
}
