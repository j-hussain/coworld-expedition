// Browser integration exercise for the official local play CLI. A single
// seat is driven with keyboard and mouse events. Both teammate processes are
// external Coworld players. The script samples the same public observation
// that the HUD uses. This tests live input, not human skill or policy strength.
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
const processList = promisify(execFile)
import { setTimeout as wait } from 'node:timers/promises'
const [log, dir, choice = '0'] = process.argv.slice(2)
if (!log || !dir) throw Error('Pass a coworld play log file and scratch capture directory')
fs.mkdirSync(dir, { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  args: [
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
  ],
})
const height = Number(process.env.PLAY_HEIGHT || 810)
const width = Math.round((height * 16) / 9)
const metrics = !!process.env.METRICS
const tick = (t) => Math.round(t / 30)
function capture(p, name) {
  return p.screenshot({ path: path.join(dir, name + '.jpg'), quality: 93 })
}
function firstLink(data, re) {
  return data.match(re)?.[1]
}
function publicView() {
  const { s, stage } = window.expedition
  const w = s.w
  if (!w) return { status: s.phase }
  return {
    status: s.phase,
    error: s.error,
    w,
    yaw: stage.rig.yaw,
    slot: s.slot,
    info: { sites: s.info.sites, weakness: s.info.weakness, heights: s.info.site_heights },
    socket: s.socketChoice,
    lock: s.lock,
  }
}
const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1]
function facing(v, yaw) {
  const x = dot(v, [Math.cos(yaw), -Math.sin(yaw)]),
    z = dot(v, [-Math.sin(yaw), -Math.cos(yaw)])
  const limit = Math.hypot(x, z) * 0.37
  return [x < -limit ? 'a' : x > limit ? 'd' : null, z < -limit ? 's' : z > limit ? 'w' : null].filter(
    Boolean
  )
}
function threatens(h, pos, at) {
  if (h.shape === 'share') return false
  const f = (at - h.impact) / Math.max(1, h.end - h.impact)
  if (h.front) return Math.abs(d(h.a, pos) - h.front[0] - (h.front[1] - h.front[0]) * f) < h.inner + 0.81
  if (h.sweep) {
    const [u, v] = h.sweep
    const [x, z] = sub([u[0] + (v[0] - u[0]) * f, u[1] + (v[1] - u[1]) * f], h.a)
    const scale = d(u, h.a) / Math.max(0.001, Math.hypot(x, z))
    h = { ...h, b: [h.a[0] + scale * x, h.a[1] + scale * z] }
  }
  const v = sub(pos, h.a),
    length = Math.hypot(...v)
  if (h.shape === 'line') {
    const u = sub(h.b, h.a),
      k = Math.max(0, Math.min(1, dot(u, v) / Math.max(0.01, dot(u, u))))
    return d(v, [u[0] * k, u[1] * k]) < h.radius + 0.92
  }
  return (
    length < h.radius + 0.85 &&
    (h.shape !== 'ring' || length > h.inner - 0.81) &&
    (h.shape !== 'fan' || dot(v, h.b) > length * (h.inner - 0.09))
  )
}
function decide({ w, slot, yaw, info, lock, socket }) {
  const p = w.team[slot],
    pos = p.pos
  let held = [],
    press = [],
    day = w.stage.startsWith('day')
  if (!p.hp) return { held, press }
  if (p.offer) {
    const rank = (gear) =>
      gear === info.weakness ? 12 : [3, 3, 3, 6, 10, 7, 4, 5, 4, 8, 2, 7, 7, 3, 1, 6][gear]
    let i =
      p.offer[1] === p.offer[0] ||
      p.gear.includes(p.offer[1]) ||
      (!p.gear.includes(p.offer[0]) && rank(p.offer[0]) >= rank(p.offer[1]))
        ? 0
        : 1
    const worth = p.gear.map(rank)
    const evict = worth.indexOf(Math.min(...worth))
    let take = !p.gear.includes(p.offer[i]) && (p.gear.length < 3 || rank(p.offer[i]) > worth[evict])
    if (take && socket != null && socket !== evict) press.push((evict + 3 - socket) % 3 === 1 ? ']' : '[')
    press.push(take ? String(i + 1) : '3')
  }
  const allies = w.team.filter((v, i) => i !== slot)
  const attention = allies.find((v) => v.hp) || allies[0]
  const down = allies.find(
    (v) =>
      !v.hp &&
      !v.travel &&
      (day || v.revives < 2) &&
      p.kits &&
      d(pos, v.pos) < 30 &&
      Math.abs(p.height - v.height) < 4
  )
  const can = (key) => !p.cd[key] && p.energy >= p.cost[key]
  const enemies = w.enemies
    .map((e) => ({ ...e, range: e.contact ? d(pos, e.contact[slot]) : d(pos, e.pos) - e.radius }))
    .sort((a, b) => a.range - b.range)
  const near = enemies[0]
  let hit = null,
    lead = Infinity
  for (let t = 1; t <= 15 && !hit; t++) {
    hit = w.hazards.find(
      (h) => w.tick + t >= h.impact && w.tick + t <= h.end && threatens(h, pos, w.tick + t)
    )
    if (hit) lead = t
  }
  const casting = p.busy || p.stagger || p.travel
  const support = info.sites.find(
    (a) =>
      ['station', 'cache'].includes(a.kind) &&
      !w.cleared.includes(a.id) &&
      Math.abs(info.heights[a.id] - p.height) < 3.95 &&
      d(pos, a.pos) < 4.6
  )
  const storm = w.storm
  const hurry = day && storm.closing && storm.remaining / 30 < d(pos, storm.center) / 7 + 13
  const goal = hurry ? storm.center : down?.pos || attention.pos
  let move = sub(goal, pos)
  let sprint = (d(pos, goal) > 23 || hurry) && p.energy > 35
  const threatened = near && near.range < 27 && (near.aggro || !day || d(near.pos, attention.pos) < 24)
  if (near && near.range < 40) {
    if (lock == null) press.push('Tab')
    else if (
      near.id !== lock &&
      near.range < 17 &&
      (enemies.find((e) => e.id === lock)?.range ?? 99) > near.range + 6
    )
      press.push('l')
  }
  if ((down && d(pos, down.pos) < 3.8) || p.cast?.op === 'revive') {
    move = [0, 0]
    sprint = false
  }
  if (hurry && d(pos, goal) < 15) move = [0, 0]
  if (!hurry && !down) {
    if (!threatened && d(pos, goal) < 6) move = [0, 0]
    if (threatened && d(pos, goal) < 32) {
      let [x, z] = sub(pos, near.pos)
      const k = near.range < 11 ? 2 : near.range > 20 ? -2 : 0
      const turn = ((w.tick / 270) | 0) % 2 ? 1 : -1
      move = [k * x + turn * z, k * z - turn * x]
      if (near.range > 13 && near.range < 21 && !near.charge) move = [0, 0]
      sprint = false
    }
  }
  if (!casting) {
    if (hit && ['low', 'pool'].includes(hit.shape) && can(5) && lead >= 8) {
      press.push('x')
      if (hit.shape === 'pool') move = sub(pos, hit.a)
    } else if (hit && lead <= 10 && can(4) && !(p.lift > 0.68 && ['low', 'pool'].includes(hit.shape))) {
      press.push('Space')
      const a = hit
      if (a.shape === 'line') {
        const [vx, vz] = sub(a.b, a.a)
        move = [vz, -vx]
      } else move = sub(pos, a.a)
    } else if ((down && d(pos, down.pos) < 4.6) || (day && support)) press.push('f')
    else if (p.kits && p.hp < p.max_hp * 0.55 && can(6)) press.push('c')
    else if (threatened && !hurry && !down && near.range < 26 && near.change === 0) {
      if (!hit || lead > 11) {
        const reserve = near.break_left || day ? 0 : p.cost[4]
        if (can(2) && p.energy >= p.cost[2] + reserve && !near.mark && near.hp > 190) press.push('q')
        else if (can(3) && (near.kind >= 12 || near.hp > 260)) press.push('r')
        else if (can(1) && p.energy >= p.cost[1] + reserve && near.range > 13 && !near.charge)
          press.push('e')
        else if (can(0) && p.energy >= p.cost[0] + reserve) press.push('j')
      }
    }
  }
  if (Math.hypot(...move) > 0.1) held = facing(move, yaw)
  if (sprint && !press.length) held.push('Shift')
  return { held, press }
}
let errors = 0
try {
  let playerLink, globalLink
  for (let j = 0; j < 300; j++) {
    const txt = fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : ''
    playerLink = firstLink(txt, /^\s*1:\s+(http:\/\/127\.0\.0\.1:\d+\/client\/player\?[^\s]+)/m)
    globalLink = firstLink(txt, /Global client:\s+(http:\/\/127\.0\.0\.1:\d+\/client\/global)/)
    if (playerLink && globalLink) break
    await wait(170)
  }
  if (!playerLink || !globalLink) throw Error('CLI play links did not appear')
  const p = await browser.newPage({ viewport: { width, height } })
  if (metrics)
    await p.addInitScript(() =>
      localStorage.setItem(
        'expedition.v1',
        JSON.stringify({ grade: 2, scale: 1, profile: true, reflect: true })
      )
    )
  const global = await browser.newPage({ viewport: { width: 1140, height: 680 } })
  for (let page of [p, global])
    page.on('pageerror', (e) => {
      console.error('page exception', e.name)
      errors++
    })
  await Promise.all([p.goto(playerLink + '&measure'), global.goto(globalLink)])
  await p.bringToFront()
  await p.locator('#lobby').waitFor()
  await p.locator('.option[data-view=class][data-val="2"]').click()
  await p.locator('.option[data-view=class][data-val="2"][aria-pressed=true]').waitFor()
  await p.locator('[data-cmd=boss]').first().click()
  await p.locator('.option[data-view=boss][data-val="' + Number(choice) + '"]').click()
  await p.locator('.option[data-view=boss][data-val="' + Number(choice) + '"][aria-pressed=true]').waitFor()
  await wait(450)
  await capture(p, 'selection')
  await p.locator('[data-cmd=deploy]').click()
  await p.locator('#flight').waitFor({ timeout: 36000 })
  const cdp = metrics ? await browser.newBrowserCDPSession() : null
  const collect = async (group) => {
    if (!metrics) return
    const frames = await p.evaluate(() => {
      const e = window.expedition
      e.enabled = true
      return e.frames.splice(0)
    })
    const { processInfo } = await cdp.send('SystemInfo.getProcessInfo')
    const rss = {}
    const data = await processList('ps', ['-o', 'pid=,rss=', '-p', processInfo.map((q) => q.id).join(',')])
    for (const line of data.stdout.trim().split('\n')) {
      const [pid, kb] = line.trim().split(/\s+/).map(Number)
      const role = processInfo.find((q) => q.id === pid)?.type || 'other'
      rss[role] = (rss[role] || 0) + Math.round(kb / 1024)
    }
    const sample = await p.evaluate(() => {
      const gl = window.expedition.stage.renderer.getContext()
      const ext = gl.getExtension('WEBGL_debug_renderer_info')
      return {
        tick: window.expedition.s.w?.tick,
        gpu: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null,
        width: gl.drawingBufferWidth,
        height: gl.drawingBufferHeight,
        jsMiB: Math.round(performance.memory.usedJSHeapSize / 1048576),
      }
    })
    fs.appendFileSync(
      path.join(dir, 'memory.jsonl'),
      JSON.stringify({ group, version: browser.version(), rssMiB: rss, ...sample }) + '\n'
    )
    if (frames.length)
      fs.appendFileSync(path.join(dir, 'frames.jsonl'), JSON.stringify({ group, frames }) + '\n')
  }
  await capture(p, 'deploy')
  await collect('deploy')
  let ended = false,
    current = 'deploy'
  let seen = new Set(),
    keys = new Set(),
    last = -3,
    next = 1100,
    spectator = false
  const start = performance.now(),
    record = []
  while (performance.now() - start < 2420000) {
    const state = await p.evaluate(publicView)
    if (state.status === 'error') throw Error('Connection ended')
    if (state.status === 'end') {
      ended = true
      await collect(current)
      await p.locator('#reviews').waitFor({ timeout: 12000 })
      await p.waitForTimeout(650)
      await capture(p, 'summary')
      console.log(
        'end',
        state.w.result,
        state.w.tick,
        'ticks',
        Math.round(performance.now() - start) / 1000,
        's',
        errors,
        'errors'
      )
      break
    }
    if (!state.w || state.status === 'deployment' || state.w.tick === last) {
      await wait(27)
      continue
    }
    const w = state.w,
      t = w.tick
    last = t
    const { held, press } = state.status !== 'active' ? { held: [], press: [] } : decide(state)
    for (let k of keys) if (!held.includes(k)) await p.keyboard.up(k)
    for (let k of held) if (!keys.has(k)) await p.keyboard.down(k)
    keys = new Set(held)
    for (let k of press) await p.keyboard.press(k)
    const boss = w.enemies.find((e) => e.kind >= 20 && e.kind < 38)
    const group =
      w.stage +
      '-' +
      (state.status === 'arrival' ? 'intro' : (boss?.phase ?? (w.storm.closing ? 'storm' : 'explore')))
    if (!seen.has(group) || t >= next) {
      await collect(current)
      current = group
      const actor = w.team[state.slot]
      const entry = {
        group,
        tick: t,
        gameSeconds: tick(t),
        level: w.level,
        seats: w.team.map((p) => p.hp),
        gear: actor.gear,
        position: actor.pos,
        enemies: w.enemies.map((e) => e.kind),
      }
      record.push(entry)
      console.log(JSON.stringify(entry))
      fs.writeFileSync(path.join(dir, 'progress.json'), JSON.stringify(record, null, 2))
      await capture(p, group + '-' + t)
      seen.add(group)
      next = t + 1380
    }
    if (!spectator && t > 100) {
      spectator = true
      await global.keyboard.press('3')
      await global.keyboard.press('v')
      await wait(150)
      await capture(global, 'spectator')
      await global.close()
      await p.bringToFront()
    }
    await wait(32)
  }
  if (!ended) throw Error('Browser did not reach an outcome within 2420 seconds')
  if (errors) process.exitCode = 1
} catch (e) {
  console.error(String(e).replace(/token=[^\s'"]+/g, '[private]'))
  process.exitCode = 1
} finally {
  await browser.close()
}
