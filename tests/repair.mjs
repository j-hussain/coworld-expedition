// Exercise a live repair after releasing the trigger. Two idle WebSocket
// pilots keep their own seats while the Ranger draws fire from a patrol.
import assert from 'node:assert/strict'
import { withSession } from './host.mjs'

await withSession(
  { configuration: { seed: 41, classes: [2, 0, 5] } },
  async ({ browser, url, capture }) => {
    const others = [1, 2].map((i) => {
      const uri = new URL(url(i))
      uri.protocol = 'ws:'
      uri.pathname = '/player'
      const sock = new WebSocket(uri)
      let ready = false
      sock.onmessage = ({ data }) => {
        if (sock.readyState !== WebSocket.OPEN) return
        const m = JSON.parse(data)
        if (m.type === 'selection' && !ready) {
          ready = true
          sock.send(JSON.stringify({ class: m.classes[i], ready: true }))
        }
        if (m.type === 'observation') sock.send(JSON.stringify({ tick: m.world.tick, action: {} }))
      }
      return sock
    })
    try {
      const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
      p.setDefaultTimeout(6500)
      const sends = [],
        errors = []
      p.on('websocket', (s) =>
        s.on('framesent', (e) => {
          const m = JSON.parse(e.payload)
          if (m.action?.op) sends.push([m.action.op, m.tick + (m.lead || 0) * 3])
        })
      )
      p.on('pageerror', (e) => errors.push(e.message))
      const k = p.keyboard
      await p.goto(url(0))
      await p.locator('#lobby').waitFor()
      await p.locator('[data-cmd=deploy]').click()
      await p.waitForFunction(
        () => window.expedition.s.phase === 'active' && window.expedition.s.w?.team[0].hp
      )
      await k.press('c')
      await p.getByText('C · Full integrity', { exact: true }).waitFor()
      await capture(p, 'full')
      assert(!sends.length)
      await k.down('w')
      await p.waitForFunction(() => {
        const p = window.expedition.s.w.team[0]
        return p.hp < p.max_hp || p.pos[1] < -101
      })
      await k.up('w')
      await p.waitForFunction(() => {
        const p = window.expedition.s.w.team[0]
        return p.hp < p.max_hp
      })
      await k.down('Shift')
      await k.down('s')
      await p.waitForFunction(() => window.expedition.s.w.team[0].pos[1] > -63)
      await k.up('s')
      await k.up('Shift')
      await p.waitForFunction(() => {
        const p = window.expedition.s.w.team[0]
        return p.energy >= 30 && !p.travel && !p.busy && p.hp > 0
      })
      const initial = await p.evaluate(() => window.expedition.s.w.team[0])
      await k.down('j')
      await p.waitForFunction(() => {
        const p = window.expedition.s.w.team[0]
        return p.cast?.op === 'primary' && p.busy <= 17
      })
      await k.up('j')
      await k.press('c')
      await p.getByText('C · Repair queued', { exact: true }).waitFor()
      await capture(p, 'queued')
      await p.waitForFunction(() => window.expedition.s.w.team[0].cast?.op === 'repair')
      await capture(p, 'repair')
      await p.waitForFunction(() => window.expedition.s.w.team[0].kits === 1)
      const after = await p.evaluate(() => window.expedition.s.w.team[0])
      assert(after.hp > initial.hp)
      await p.waitForFunction(() => !window.expedition.s.w.team[0].busy)
      await k.press('c')
      await p.getByText('C · Cooling down', { exact: true }).waitFor()
      await capture(p, 'cooldown')
      assert.deepEqual(
        sends.map(([a]) => a),
        ['primary', 'repair']
      )
      assert.equal(sends[1][1] - sends[0][1], 21)
      assert.deepEqual(errors, [])
      console.log(
        'Ranger',
        sends,
        initial.hp,
        'to',
        after.hp,
        'integrity. Exactly one kit, first legal decision after 20 ticks.'
      )
    } finally {
      for (const s of others) s.close()
    }
  }
)
