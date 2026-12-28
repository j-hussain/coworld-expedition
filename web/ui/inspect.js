// Observing an input is deliberately separate from playing it. All of
// these values come from the already-verified Rust decision journal.
import {
  n,
  id,
  icon,
  tool,
  buttons,
  colors,
  label,
  markup,
  kitCount,
  two,
  duration,
  scrub,
} from './marks.js'
import { OrderTrial } from './trial.js'
import { clamp } from '../form.js'

const short = (t) => duration(t) + '.' + Math.floor((t % 30) / 3)
const num = (x) => Number(x.toFixed(2))
const place = (p) => p.map((v) => num(v)).join(', ')
const actionTitle = {
  dodge: 'Evade',
  jump: 'Jump',
  repair: 'Repair',
  revive: 'Restart',
  recall: 'Recall from station',
  supply: 'Pass kit',
  use: 'Use installation',
}
const tabs = {
  recent: 'Recent',
  risk: 'Pressure',
  gear: 'Gear',
  team: 'Team',
  input: 'JSON',
  trial: 'Try order',
}
const series = [
  ['hp', 'Integrity', '#84e3d5'],
  ['energy', 'Energy', '#f1c47c'],
  ['stability', 'Stability', '#90b7fa'],
]
function target(book, id) {
  const kind = book.enemies[id]
  return (n.enemies[kind] || 'Machine') + ' #' + id
}
function affects(e, slot) {
  return (
    e.agent === slot ||
    e.partner === slot ||
    e.sources?.includes(slot) ||
    e.to === slot ||
    e.from === slot ||
    e.crew?.[slot] ||
    [
      'clear',
      'phase',
      'dispatch',
      'dock',
      'recover',
      'overload',
      'snag',
      'shunt',
      'echo',
      'sever',
      'short',
      'shear',
      'spool',
      'overrun',
      'unwind',
      'reel',
      'detach',
    ].includes(e.kind)
  )
}
function description(e, book) {
  const other = (i) => 'seat ' + two(i + 1)
  const contact = e.pattern ? e.pattern.replaceAll('_', ' ') + ' · ' : ''
  switch (e.kind) {
    case 'damage':
      return '−' + e.amount + ' ' + contact + (e.storm ? 'storm' : target(book, e.source))
    case 'strike':
      return (
        n.affinities[e.affinity] +
        (e.tap ? ' · spent one field pulse' : ' release') +
        (e.contact == null ? ' · clear at release' : ' · ' + target(book, e.contact))
      )
    case 'hit':
      return (
        (e.guarded ? 'Armour hit ' : e.glancing ? 'Glancing hit ' : e.punish ? 'Punish ' : 'Hit ') +
        target(book, e.id) +
        ' · ' +
        e.amount
      )
    case 'induction':
      return (
        (e.consumed ? 'Drew ' : 'Copied ') +
        e.sources.flatMap((i, k) => (i == null ? [] : [n.affinities[k] + ' ' + two(i + 1)])).join(' + ')
      )
    case 'couple':
      return (
        other(e.agent) + ' + ' + other(e.partner) + ' · −' + e.force + ' stability · ' + target(book, e.id)
      )
    case 'stagger':
      return 'Broke stability'
    case 'evade':
      return (
        'Evaded ' +
        contact +
        e.amount +
        (e.refund == null ? '' : ' · +' + e.refund + ' energy · lunge ready')
      )
    case 'airborne':
      return 'Jumped ' + contact + e.shape
    case 'absorb':
      return 'Shield blocked ' + e.amount + ' for ' + other(e.to)
    case 'down':
      return 'Disabled by ' + contact + (e.storm ? 'storm' : target(book, e.source))
    case 'block':
      return (
        (e.intercept ? 'Intercepted ' : 'Blocked ') +
        contact +
        e.amount +
        (e.intercept ? ' for ' + other(e.to) : '')
      )
    case 'heal':
      return '+' + e.amount + ' repaired' + (e.agent !== e.from ? ' by ' + other(e.from) : '')
    case 'salvage':
      return 'Recovered a kit at site ' + e.site
    case 'refill':
      return 'Station ' + e.site + (e.amount ? ' · +' + kitCount(e.amount) : ' · Kits full')
    case 'supply':
      return other(e.agent) + ' passed a kit to ' + other(e.to)
    case 'missed_supply':
      return 'Kit retained by ' + other(e.agent)
    case 'revive':
      return 'Restarted ' + other(e.to)
    case 'recall':
      return 'Recalled ' + other(e.to) + ' at station ' + e.site
    case 'missed_recall':
      return 'Missed recall for ' + other(e.to) + ' at station ' + e.site
    case 'reboot':
      return (
        'Automatic reboot · ' +
        e.remaining +
        ' left' +
        (e.kit ? ' · −1 kit' : '') +
        (e.lost != null ? ' · Lost ' + n.gear[e.lost] : '')
      )
    case 'shield':
      return '+' + e.amount + ' shielding to ' + other(e.to)
    case 'dispatch':
      return n.enemies[e.enemy] + ' en route'
    case 'dock':
      return n.enemies[e.enemy] + ' docked · ' + e.docked * 9 + 's shielding'
    case 'recover':
      return n.enemies[e.enemy] + ' intercepted' + (e.kit != null ? ' · kit to ' + other(e.kit) : '')
    case 'clear':
      return 'Cleared site ' + e.site
    case 'level':
      return 'Crew level ' + e.level
    case 'sever':
      return 'Clamp broken · Vault exposed'
    case 'tether':
      return 'Caught by clamp'
    case 'reel':
      return 'Vault cable released'
    case 'short':
      return 'Lens cancelled · −' + e.force + ' stability'
    case 'shear':
      return 'Cable cut · ' + target(book, e.id) + ' offline'
    case 'spool':
      return 'Return spool rising · ' + e.hp + ' integrity'
    case 'unwind':
      return 'Oldest spool disconnected'
    case 'overrun':
      return 'Vault crushed a winding · plates open'
    case 'detach':
      return 'Clamp disengaged'
    case 'echo':
      return 'Return pulse from ' + other(e.agent)
    case 'overload':
      return 'No rebound · Core exposed'
    case 'snag':
      return 'Drive jammed · −' + e.force + ' stability'
    case 'taut':
      return 'Chain locked · Endpoints venting'
    case 'shunt':
      return 'Grounded relay · ' + other(e.agent) + ' · +' + e.amount + ' energy · core exposed'
    case 'grounded':
      return (
        'Shared overload · ' +
        e.crew
          .map((on, i) => (on ? two(i + 1) : ''))
          .filter(Boolean)
          .join(' + ')
      )
    case 'phase':
      return n.enemies[e.enemy] + ' · Phase II'
    case 'boss':
      return 'Engaged ' + n.enemies[e.enemy]
    case 'stage':
      return n.stages[e.stage]
    case 'launch':
      return 'Rail ' + e.amount + ' launched'
    case 'offer':
      return 'Offered ' + e.items.map((i) => n.gear[i]).join(' or ')
    case 'equip':
      return 'Fitted ' + n.gear[e.amount]
    case 'pass':
      return 'Passed on equipment'
    case 'module':
      return n.gear[e.item] + ' activated'
    case 'exchange':
      return 'Gave ' + n.gear[e.item] + ' for ' + n.gear[e.received]
    case 'propose':
      return 'Offered ' + n.gear[e.item] + ' to ' + other(e.to)
    case 'transfer':
      return 'Gave ' + n.gear[e.item] + ' to ' + other(e.to)
    case 'signal':
      return 'Signal · ' + e.signal.kind
    case 'fallback':
      return e.reason.replaceAll('_', ' ') + ' · ' + e.count + ' idle order' + (e.count > 1 ? 's' : '')
    default:
      return e.kind
  }
}
function command(a, slot, book, cls, tick) {
  const fault = book.fallbacks?.[slot].find((x) => x.tick <= tick && tick < x.tick + 3 * x.count)
  if (fault) return ['Server fallback', fault.reason.replaceAll('_', ' ')]
  if (!a) return ['End of recording', 'No further decisions']
  const key = buttons.indexOf(a.op)
  const active = a.move.some((v) => v !== 0)
  let name = actionTitle[a.op] ?? (key >= 0 ? n.abilities[cls][key] : null)
  const extra = []
  if (a.target != null) extra.push(target(book, a.target))
  if (a.ally != null) extra.push('Seat ' + two(a.ally + 1))
  if (a.aim) extra.push('Aim ' + place(a.aim))
  if (a.choose != null) extra.push(a.choose === 2 ? 'Pass' : a.choose ? 'Choice B' : 'Choice A')
  if (a.give != null) extra.push('Give socket ' + (a.give + 1))
  if (a.ping) extra.push('Signal ' + a.ping.kind)
  if (!name) name = active ? (a.sprint ? 'Sprint' : 'Move') : extra.length ? 'Interact' : 'Idle'
  if (active)
    extra.push(
      (name === 'Move' || name === 'Sprint' ? 'Direction ' : a.sprint ? 'Sprint ' : 'Move ') + place(a.move)
    )
  return [name, extra.join(' · ') || 'No movement']
}
function relevant(book, mode, slot) {
  if (mode === 'recent' || mode === 'input' || mode === 'trial') return []
  let list = book.events.filter((e) => {
    if (mode === 'team')
      return [
        'couple',
        'induction',
        'dispatch',
        'dock',
        'recover',
        'echo',
        'overload',
        'tether',
        'sever',
        'short',
        'shear',
        'spool',
        'overrun',
        'unwind',
        'detach',
        'reel',
        'taut',
        'snag',
        'shunt',
        'grounded',
        'supply',
        'missed_supply',
        'revive',
        'recall',
        'missed_recall',
        'transfer',
        'exchange',
        'reboot',
        'down',
        'propose',
        'block',
      ].includes(e.kind)
    if (!affects(e, slot)) return false
    if (mode === 'risk')
      return [
        'damage',
        'down',
        'block',
        'stagger',
        'evade',
        'airborne',
        'phase',
        'revive',
        'recall',
        'missed_recall',
        'reboot',
      ].includes(e.kind)
    return [
      'equip',
      'exchange',
      'transfer',
      'propose',
      'module',
      'clear',
      'recall',
      'reboot',
      'launch',
    ].includes(e.kind)
  })
  if (mode === 'risk' && book.fallbacks) {
    list.push(...book.fallbacks[slot].map((o) => ({ ...o, kind: 'fallback', agent: slot })))
    list.sort((a, b) => a.tick - b.tick)
  }
  return list
}

export class Inspector {
  constructor(s, stage) {
    this.s = s
    this.stage = stage
    this.trial = new OrderTrial()
    this.el = id('inspector')
    this.mode = 'recent'
  }
  toggle() {
    const { s, el } = this
    s.inspecting = !s.inspecting
    id('stage').toggleAttribute('data-inspect', s.inspecting)
    el.hidden = !s.inspecting
    if (!s.inspecting) return
    s.paused = true
    this.data = null
    this.book = s.rec.journal()
    this.mode = 'recent'
    this.signature = null
    this.filter = null
    el.innerHTML = `<div class="scope-top"><span class="cap">${icon('trace')} Decision trace</span>
        ${s.localSource ? '<a id="trace-link" target="_blank" rel="noopener noreferrer" title="Copy link address or open this decision on this computer">Local link ↗</a>' : ''}
        ${tool('analysis', 'Close inspector (N)', 'exit')}</div>
      <div id="trace-seats"></div>
      <div class="scope-time">
        <button data-cmd="traceNext" data-val="-1" aria-label="Previous decision (comma)">${icon('prev')}</button>
        <div><strong id="trace-tick"></strong><span id="trace-second"></span></div>
        <button data-cmd="traceNext" data-val="1" aria-label="Next decision (period)">${icon('next')}</button>
      </div>
      <div id="trace-values"></div>
      <div id="trace-chart" role="group" aria-label="Resources over twelve simulated seconds. Select a point to seek.">
        <canvas width="820" height="190"></canvas>
        <div><span></span><span>Simulated time</span><span></span></div>
      </div>
      <div id="trace-order"></div>
      <div class="trace-tabs">${Object.entries(tabs)
        .map(([k, v]) => `<button data-cmd="analyzeTab" data-val="${k}">${v}</button>`)
        .join('')}</div>
      <div id="trace-log"></div>
      <div id="trace-network"></div>`
    this.chart = id('trace-chart').querySelector('canvas')
    this.ctx = this.chart.getContext('2d')
    this.chart.onclick = (e) => {
      const rect = this.chart.getBoundingClientRect()
      const pos = clamp((e.clientX - rect.left) / rect.width)
      this.seek(Math.round(this.first + pos * (this.last - this.first)) * 3)
    }
    el.scrollTop = 0
    this.update()
  }
  tab(mode) {
    if (!Object.hasOwn(tabs, mode)) return
    if (mode === 'trial') this.s.paused = true
    this.mode = mode
    this.update()
    id('trace-log').scrollTop = 0
  }
  experiment(cmd, value) {
    if (!this.s.inspecting || this.mode !== 'trial') return
    this.trial.set(cmd, value)
    this.signature = null
    this.update()
  }
  seek(tick) {
    const s = this.s
    if (!s.rec || !Number.isFinite(tick)) return
    // The row describes a resolved command at a simulation boundary.
    const at = clamp(Math.ceil(tick / 3) * 3, 0, s.results.ticks)
    s.jump(at + (at >= s.intro ? s.delay : 0), true)
    if (s.inspecting) this.update()
  }
  step(offset) {
    this.seek((this.s.lastFrame + offset) * 3)
  }
  draw(index) {
    const { s, ctx: c, data } = this
    const w = this.chart.width,
      h = this.chart.height
    const cols = Math.min(s.rec.length, 120)
    const first = (this.first = clamp(index - 93, 0, s.rec.length - cols))
    const last = (this.last = first + cols)
    const px = (f) => ((f - first) * w) / cols
    c.clearRect(0, 0, w, h)
    c.strokeStyle = '#d3e3e629'
    c.lineWidth = 2
    c.beginPath()
    for (let i = first; i <= last; i++)
      if (i % 10 === 0) {
        c.moveTo(px(i), 0)
        c.lineTo(px(i), h)
      }
    for (const y of [0.25, 0.5, 0.75]) {
      c.moveTo(0, y * h)
      c.lineTo(w, y * h)
    }
    c.stroke()
    for (const e of data.events)
      if (e.agent === s.slot && (e.kind === 'damage' || e.kind === 'down')) {
        const x = px(e.tick / 3)
        c.fillStyle = e.kind === 'down' ? '#fc80525b' : '#f16f422c'
        c.fillRect(x - 3, 0, 6, h)
      }
    for (let j = 2; j >= 0; j--) {
      const [field, , col] = series[j]
      c.strokeStyle = col
      c.lineJoin = 'round'
      c.lineWidth = j === 0 ? 4 : 3
      c.setLineDash(j === 2 ? [11, 5] : [])
      c.beginPath()
      for (let i = first; i <= last; i++) {
        const p = data.states[i - data.start].team[s.slot]
        const y = 8 + (h - 16) * (1 - p[field] / (j === 0 ? p.max_hp : 100))
        c.lineTo(px(i), y)
      }
      c.stroke()
      if (j === 0) {
        c.lineTo(w, h)
        c.lineTo(0, h)
        c.closePath()
        c.fillStyle = '#72cebf16'
        c.fill()
      }
    }
    // The reserve follows the equipped gear at each decision.
    c.setLineDash([2, 6])
    c.strokeStyle = '#ffd28eb3'
    c.lineWidth = 2
    c.beginPath()
    for (let i = first; i <= last; i++) {
      const p = data.states[i - data.start].team[s.slot]
      c.lineTo(px(i), 8 + (h - 16) * (1 - p.evade_cost / 100))
    }
    c.stroke()
    c.setLineDash([])
    c.fillStyle = '#06090c58'
    c.fillRect(px(index), 0, w - px(index), h)
    c.fillStyle = '#ffefd6'
    c.fillRect(px(index) - 1.5, 0, 3, h)
    const ticks = this.chart.nextElementSibling
    label(ticks.firstElementChild, short(3 * first))
    label(ticks.lastElementChild, short(Math.min(3 * last, s.results.ticks)))
  }
  list(index, a, w) {
    const s = this.s,
      slot = s.slot
    const log = id('trace-log')
    if (this.mode === 'trial') {
      markup(log, this.trial.draw(s, a, w))
      return
    }
    if (this.mode === 'input') {
      markup(log, `<pre>${scrub(JSON.stringify(a ?? null, null, 2))}</pre>`)
      return
    }
    const current = this.mode === 'recent'
    let items = this.events
    if (current) {
      items = this.data.events.filter((e) => e.tick <= w.tick && affects(e, slot))
    }
    const cut = items.findLastIndex((e) => e.tick <= w.tick)
    const active = items[cut]
    const show = current
      ? items.slice(-9).reverse()
      : items.slice(Math.max(0, Math.min(items.length - 11, cut - 3)), Math.max(11, cut + 8))
    const upcoming =
      this.mode === 'team'
        ? 'team events'
        : this.mode === 'risk'
          ? 'pressure events'
          : 'equipment decisions'
    markup(
      log,
      show
        .map((e) => {
          const txt = description(e, this.book)
          const severity = ['damage', 'down', 'missed_recall', 'fallback'].includes(e.kind)
            ? 'loss'
            : [
                  'couple',
                  'induction',
                  'supply',
                  'heal',
                  'revive',
                  'recall',
                  'snag',
                  'shunt',
                  'grounded',
                  'overload',
                  'sever',
                  'short',
                  'shear',
                  'overrun',
                  'evade',
                  'block',
                  'absorb',
                  'airborne',
                ].includes(e.kind)
              ? 'restore'
              : ''
          const tag =
            e.agent != null ? `<b style="color:${colors[e.agent]}">${two(e.agent + 1)}</b>` : '<b>·</b>'
          return `<button class="${severity} ${e === active ? 'current' : ''} ${e.tick > w.tick ? 'future' : ''}" data-cmd="traceTo" data-val="${e.tick}" title="Tick ${e.tick} · ${scrub(txt)}">
        <time>${short(e.tick)}</time>${tag}<span>${scrub(txt)}</span></button>`
        })
        .join('') ||
        `<div class="trace-empty">${current ? 'No recent events for this seat' : 'No ' + upcoming}</div>`
    )
  }
  update() {
    const { s, book } = this
    const index = s.lastFrame
    const w = s.w,
      slot = s.slot
    if (s.localSource) {
      const link = id('trace-link')
      const href =
        s.localSource +
        '&tick=' +
        w.tick +
        '&seat=' +
        slot +
        '&view=' +
        this.stage.rig.mode +
        this.stage.rig.bookmark() +
        '&trace=' +
        this.mode +
        (this.mode === 'trial' ? this.trial.bookmark() : '')
      if (link.getAttribute('href') !== href) link.setAttribute('href', href)
    }
    const key = [index, slot, this.mode, s.phase, s.paused].join('-')
    if (this.signature === key) return
    this.signature = key
    // Cache overlap on both sides of the playhead so the chart can be
    // scrubbed without rescanning the entire recording on each frame.
    const left = Math.max(0, Math.min(index - 93, s.rec.length - 120))
    const right = Math.min(s.rec.length, left + 120)
    if (!this.data || left < this.data.start || right >= this.data.states.length + this.data.start) {
      this.data = s.rec.decisions(clamp(left - 60, 0, Math.max(0, s.rec.length - 300)), 300)
    }
    const frame = index - this.data.start
    const p = this.data.states[frame].team[slot]
    const a = this.data.actions[frame]?.[slot]
    const filter = this.mode + slot
    if (this.filter !== filter) {
      this.filter = filter
      this.el.toggleAttribute('data-trial', this.mode === 'trial')
      this.events = relevant(book, this.mode, slot)
      this.el
        .querySelectorAll('.trace-tabs button')
        .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.val === this.mode)))
      markup(
        id('trace-seats'),
        s.names
          .map(
            (name, i) =>
              `<button data-cmd="view" data-val="${i}" aria-pressed="${i === slot}" style="--seat:${colors[i]}" title="${scrub(name)}"><span>${two(i + 1)}</span><strong dir="auto">${scrub(name)}</strong><small>${scrub(n.classes[s.classes[i]])}</small></button>`
          )
          .join('')
      )
      const net = s.results.network?.[slot]
      const fallbacks = book.fallbacks?.[slot].reduce((sum, f) => sum + f.count, 0)
      label(
        id('trace-network'),
        net && Number.isInteger(net.actions) && Number.isInteger(net.late)
          ? num(net.actions) +
              ' accepted · ' +
              (fallbacks ?? s.rec.length - net.actions) +
              ' idle fallbacks · ' +
              num(net.late || 0) +
              ' late packets'
          : 'No transport counters'
      )
    }
    label(id('trace-tick'), 'Tick ' + w.tick)
    label(
      id('trace-second'),
      short(w.tick) + ' · ' + (s.phase === 'arrival' ? 'Arrival paused' : n.stages[w.stage])
    )
    markup(
      id('trace-values'),
      series
        .map(
          ([field, name, color]) =>
            `<span style="color:${color}">${name}<b>${p[field]}${field === 'hp' ? '<small> / ' + p.max_hp + '</small>' : field === 'energy' ? '<small style="color:' + (p.energy < p.evade_cost ? '#ff997b' : 'inherit') + '"> · ' + p.evade_cost + ' evade</small>' : ''}</b></span>`
        )
        .join('')
    )
    this.draw(index)
    const [name, detail] = command(a, slot, book, s.classes[slot], w.tick)
    const state = p.hp
      ? p.stagger
        ? 'Staggered'
        : p.protection
          ? 'Protected'
          : p.guard
            ? 'Guarding'
            : p.busy
              ? 'Committed'
              : 'Ready'
      : 'Disabled'
    const exp = p.stagger || p.protection || p.guard || p.busy
    markup(
      id('trace-order'),
      `<div class="cap">Resolved order<span>${state}${exp ? ' · ' + (exp / 30).toFixed(2) + ' s' : ''}</span></div>
       <h3>${scrub(name)}</h3><div class="trace-detail">${scrub(detail)}</div>
       <div class="trace-pos">${(p.pos[0] / 100).toFixed(1)}, ${(p.pos[1] / 100).toFixed(1)} m · ${kitCount(p.kits)} · ${p.shield} shield</div>`
    )
    this.list(index, a, w)
  }
}
