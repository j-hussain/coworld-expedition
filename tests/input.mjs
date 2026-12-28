// Instrument the browser's own render path. This does not inject game actions.
// The normal keyboard handlers, socket and authority remain in the loop.
import { writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
export async function measureInput(page, out, count = 20) {
  await page.evaluate(() => {
    const { s, stage } = window.expedition
    const actor = stage.players[s.slot]
    const send = s.send.bind(s),
      pose = actor.pose.bind(actor)
    const delta = () => performance.now() - probe.start
    const probe = (window.inputProbe = { start: 0, points: [] })
    s.send = function (packet) {
      const action = packet.action
      if (probe.held && probe.sent == null && action && (probe.op ? action.op === probe.op : action.move)) {
        probe.sent = delta()
        probe.tick = packet.tick
      }
      send(packet)
    }
    actor.pose = function (...args) {
      const before = probe.rendered
      const pos = actor.root.position
      if (
        probe.held &&
        probe.cue == null &&
        !probe.op &&
        Math.hypot(...(args[1]?.spring || [0, 0])) > 0.05
      ) {
        probe.cue = delta()
        probe.spring = true
      }
      if (probe.held && before == null) {
        if (
          probe.op ? args[1]?.cast?.op === probe.op : Math.hypot(pos.x - probe.x, pos.z - probe.z) > 0.034
        ) {
          probe.rendered = delta()
          probe.cue ??= probe.rendered
        }
      }
      return pose(...args)
    }
    addEventListener(
      'keydown',
      (ev) => {
        if (ev.repeat || !['KeyA', 'KeyD', 'KeyJ', 'Space'].includes(ev.code)) return
        const pos = actor.root.position
        Object.assign(probe, {
          start: performance.now(),
          x: pos.x,
          z: pos.z,
          held: true,
          sent: null,
          rendered: null,
          tick: null,
          cue: null,
          spring: false,
          op: ev.code === 'KeyJ' ? 'primary' : ev.code === 'Space' ? 'dodge' : null,
        })
      },
      true
    )
  })
  const raw = []
  async function press(key, i) {
    await page.waitForFunction(
      () => {
        const { s } = window.expedition,
          p = s.w.team[s.slot]
        return !p.busy && p.hp > 0 && !p.cd[4] && p.energy > 30
      },
      null,
      { timeout: 8000 }
    )
    // Co-prime timing sweeps different offsets within the 100 ms decision.
    await page.waitForTimeout(347 + ((i * 73) % 101))
    const tap = !['Space', 'j'].includes(key) && i % 4 >= 2
    if (tap) await page.keyboard.press(key)
    else await page.keyboard.down(key)
    try {
      await page.waitForFunction(
        () => window.inputProbe.rendered != null && window.inputProbe.sent != null,
        null,
        { timeout: 2000 }
      )
    } catch (error) {
      console.log(
        i,
        key,
        await page.evaluate(() => {
          const { s, stage, controls } = window.expedition,
            p = s.w.team[s.slot]
          return {
            probe: window.inputProbe,
            latest: s.w.tick,
            pos: p.pos,
            hp: p.hp,
            travel: p.travel,
            cast: p.cast,
            open: s.open,
            error: s.error,
            keys: [...controls.keys],
            pose: stage.players[s.slot].root.position.toArray(),
            phase: s.phase,
          }
        })
      )
      throw error
    }
    const sample = await page.evaluate(() => {
      const p = window.inputProbe
      p.held = false
      return {
        op: p.op || 'motion',
        tick: p.tick,
        send: p.sent,
        pose: p.rendered,
        cue: p.cue,
        spring: p.spring,
      }
    })
    if (!tap) await page.keyboard.up(key)
    raw.push({ ...sample, tap })
    // A preview can be visible before the next server packet. Probe again
    // only after that command has been acknowledged and recovered.
    await page.waitForFunction((tick) => window.expedition.s.w.tick > tick, sample.tick, { timeout: 2000 })
  }
  for (let i = 0; i < count; i++) await press(i % 2 ? 'd' : 'a', i)
  for (let i = 0; i < 6; i++) await press(i % 2 ? 'Space' : 'j', i + count)
  const groups = {}
  for (const kind of ['motion', 'primary', 'dodge']) {
    const rows = raw.filter((r) => r.op === kind)
    const summarize = (key) => {
      const a = rows.map((r) => r[key]).sort((a, b) => a - b)
      const pct = (p) => +a[Math.floor(p * (a.length - 1))].toFixed(1)
      return { min: pct(0), p50: pct(0.5), p95: pct(0.95), max: pct(1) }
    }
    groups[kind] = { n: rows.length, send: summarize('send'), pose: summarize('pose') }
    if (kind === 'motion')
      Object.assign(groups[kind], { cue: summarize('cue'), taps: rows.filter((q) => q.tap).length })
  }
  if (out) await writeFile(out + '/latency.json', JSON.stringify({ groups, raw }, null, 2))
  assert.equal(groups.motion.n, count)
  console.log(JSON.stringify(groups))
}
