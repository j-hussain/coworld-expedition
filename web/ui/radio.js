import { n, icon, two, colors, affinities, scrub, keycap, label, markup } from './marks.js'
import { distance } from '../camera.js'

// A pin lives in the display, never in the input buffer. Listening to a
// partner's announcements must not rebroadcast them or cause movement.
export function destination(s, pos) {
  const site = s.info.sites.find((site) => distance(site.pos, pos) < 2.75)
  if (site) return site
  if (distance(pos, s.w.storm.center) < 3) return { kind: 'night', pos: s.w.storm.center }
  return { kind: 'position', pos }
}

export function siteTitle(site) {
  if (site.installation != null) return n.enemies[site.installation]
  if (site.kind === 'night') return 'Night site'
  if (site.kind === 'crew') return 'Pilot ' + two(site.seat + 1)
  return n.sites[site.kind] ?? 'Waypoint'
}

const messages = {
  help: 'Help requested',
  supply: 'Kit available',
  regroup: 'Regroup',
  route: 'Route',
  burst: 'Focus fire',
  danger: 'Danger',
}
const urgent = ['help', 'regroup', 'route', 'supply', 'danger', 'burst']
const quietDay = (w) => w.stage.startsWith('day') && !w.storm.closing
const cleared = (s, site) => site.id != null && s.w.cleared.includes(site.id)

export function calls(s) {
  const { w } = s
  const groups = []
  w.team.forEach(({ signal, hp }, seat) => {
    if (seat === s.slot || !signal || signal[1] <= w.tick) return
    const [{ kind, pos }, expires] = signal
    const site = kind === 'route' && quietDay(w) ? destination(s, pos) : null
    if (site && cleared(s, site)) return
    // Only collapse genuine agreement. Nearby calls for assistance
    // must stay separate even when both pilots are disabled together.
    const peer = site && groups.find((q) => q.kind === kind && distance(q.pos, pos) < 3)
    if (peer) {
      peer.seats.push(seat)
      peer.expires = Math.max(expires, peer.expires)
      return
    }
    groups.push({ kind, pos, site, expires, seats: [seat], down: !hp })
  })
  return groups.sort((a, b) => urgent.indexOf(a.kind) - urgent.indexOf(b.kind))
}

// A local route suggestion never spends a station or sends a ping.
// The storm always retains priority on the compass once it closes.
export function recoveryStation(s, seat) {
  const { w } = s,
    p = w.team[s.slot],
    q = w.team[seat]
  if (!p.hp || !q || q.hp || q.travel || !quietDay(w)) return
  return s.info.sites
    .filter(
      (site) =>
        site.kind === 'station' &&
        !cleared(s, site) &&
        !w.team.some((a) => ['use', 'recall'].includes(a.cast?.op) && a.cast.target === site.id)
    )
    .sort((a, b) => distance(a.pos, p.pos) - distance(b.pos, p.pos))[0]
}

export class Radio {
  constructor(s) {
    this.s = s
    this.seat = null
    this.pin = null
    this.held = null
    this.calls = []
  }
  set(pin = null) {
    this.seat = null
    this.held = null
    this.pin = pin
    this.s.mark = pin?.pos ?? null
  }
  rescue(seat) {
    const { s } = this
    if (!s.canPilot || s.disabled) return
    const site = recoveryStation(s, seat)
    if (!site) {
      s.notify?.(
        s.w.storm.closing
          ? 'Storm closing · Recall at an unused station'
          : 'Need a disabled pilot and an unused station'
      )
      return
    }
    this.set({ ...site, rescue: seat })
    s.notify?.('Repair station marked · Press ' + (seat + 4) + ' again there to recall ' + s.names[seat])
  }
  listen(seat) {
    const { s } = this
    if (!s.canPilot || s.disabled) return
    if (this.seat != null && (seat == null || this.seat === seat)) {
      this.set()
      s.notify?.('Route tracking off')
      return
    }
    if (seat == null) {
      const peers = [0, 1, 2].filter((i) => i !== s.slot)
      const dist = (i) => distance(s.w.team[s.slot].pos, s.w.team[i].pos)
      seat =
        calls(s).find((q) => q.kind !== 'danger' && q.kind !== 'burst')?.seats[0] ??
        peers.sort((a, b) => dist(a) - dist(b))[0]
    }
    if (seat === s.slot || !Number.isInteger(seat) || !s.w.team[seat]) return
    this.set()
    this.seat = seat
    this.update()
    s.notify?.('Tracking ' + s.names[seat] + ' · N to stop')
  }
  update() {
    const { s, seat } = this,
      { w } = s
    this.calls = calls(s)
    if (
      this.pin?.rescue != null &&
      (w.team[this.pin.rescue].hp || cleared(s, this.pin) || !quietDay(w) || s.disabled)
    ) {
      this.set()
    }
    if (seat == null) return
    const q = w.team[seat],
      day = quietDay(w)
    if (this.stage !== w.stage || !day || !q.hp) this.held = null
    this.stage = w.stage
    if (day && q.hp && q.signal) {
      const [{ pos, kind }, until] = q.signal
      if (kind === 'route' || kind === 'regroup')
        this.held = { site: destination(s, pos), until: until + 300 }
      else if (kind === 'help' || kind === 'supply') this.held = null
    }
    if (this.held) {
      const { site, until } = this.held
      if (w.tick >= until || cleared(s, site) || distance(q.pos, site.pos) < 3) this.held = null
    }
    this.pin = s.disabled ? null : (this.held?.site ?? { kind: 'crew', pos: q.pos, seat })
    s.mark = this.pin?.pos ?? null
  }
}

function transmission(s, call, seat, shortcut) {
  const { kind, site, seats, down } = call
  const chosen = seats.includes(seat)
  const at = chosen ? seat : seats[0]
  const actionable = s.canPilot && !s.disabled && kind !== 'danger' && kind !== 'burst'
  const task = down ? 'Pilot down' : site ? siteTitle(site) : (messages[kind] ?? kind)
  const resource = site && ['field', 'camp'].includes(site.kind) ? site.affinity : null
  const tone =
    resource != null
      ? affinities[resource]
      : down || kind === 'danger'
        ? 'var(--danger)'
        : chosen
          ? 'var(--light)'
          : colors[at]
  const meta =
    site && resource != null
      ? n.gear[resource]
      : site?.stock != null
        ? n.gear[site.stock]
        : site && site.kind !== 'position'
          ? 'Route'
          : null
  const glyph =
    site && site.kind !== 'position' ? site.kind : kind === 'supply' || down ? 'repair' : 'signal'
  const key = shortcut && actionable ? keycap('N') : ''
  const head = seats.map((i) => `<strong style="color:${colors[i]}">${two(i + 1)}</strong>`).join('')
  const hint = chosen ? 'Stop tracking' : `Track pilot ${two(at + 1)}`
  const content = `${icon(glyph)}<div><div class="call-from">${head}${meta ? `<small>${scrub(meta)}</small>` : ''}</div>
   <div class="call-what"><b>${scrub(task)}</b><span class="call-distance"></span></div></div>${key}<i></i>`
  return `<button class="transmission" data-val="${at}" style="--tint:${tone}"
  ${actionable ? `title="${hint}" aria-pressed="${chosen}" data-cmd="track"` : 'disabled'}>${content}</button>`
}

export function radioPanel(el, radio, p) {
  const { s, seat, calls } = radio
  const primary =
    seat == null
      ? calls.find((q) => q.kind !== 'danger' && q.kind !== 'burst')
      : calls.find((q) => q.seats.includes(seat))
  const present = calls.map((q) => transmission(s, q, seat, q === primary))
  const inView = seat != null && !s.disabled && !primary
  if (inView)
    present.push(`<button class="tracking" data-cmd="track" title="Stop tracking">
   ${keycap('N')} Tracking  <b style="color:${colors[seat]}">${two(seat + 1)}</b></button>`)
  if (p.trade)
    present.push(
      `<button class="respond" data-cmd="pack">${keycap('I')} Seat ${two(p.trade.from + 1)} offers ${scrub(n.gear[p.trade.item])}</button>`
    )
  // Distances change at 10 Hz. Keep buttons mounted through a pointer gesture.
  markup(el, present.join(''))
  calls.forEach(({ pos, expires }, i) => {
    const button = el.children[i]
    label(button.querySelector('.call-distance'), Math.round(distance(pos, p.pos)) + ' m')
    button.lastElementChild.style.transform =
      'scaleX(' + Math.max(0, Math.min(1, (expires - s.w.tick) / 150)) + ')'
  })
}

export function nearestHelper(w, p) {
  const donors = w.team
    .map((q, seat) => ({ kind: 'crew', seat, pos: q.pos, q }))
    .filter(({ q }) => q.hp && !q.travel && q.kits)
  return donors.sort((a, b) => distance(a.pos, p.pos) - distance(b.pos, p.pos))[0]
}

// Short, contextual lines leave space for threats and offers. All sites,
// weaknesses and other pilots' loadouts come from the normal observation.
export function fieldHint(s, radio, nearby) {
  const { w } = s,
    p = w.team[s.slot]
  if (
    !s.canPilot ||
    !s.settings.hints ||
    s.disabled ||
    p.offer ||
    !quietDay(w) ||
    nearby ||
    p.travel ||
    ['revive', 'recall', 'use'].includes(p.cast?.op)
  )
    return ''
  const time = (w.tick - w.since) / 30
  const target = s.info.weakness,
    ready = w.team.filter((q) => q.gear.includes(target)).length
  const first = w.stage === 'day1'
  const seat = radio.seat
  const disabled = (q) =>
    !q.hp &&
    !q.travel &&
    !w.team.some((a) => ['revive', 'recall'].includes(a.cast?.op) && w.team[a.cast.ally] === q)
  const down = w.team.findIndex((q) => disabled(q) && distance(p.pos, q.pos) < 44)
  let header, note
  const site = radio.pin ?? radio.calls.find((q) => q.site)?.site
  const core = `<b style="color:${affinities[target]}">${scrub(n.gear[target])}</b>`
  if (down >= 0 && p.kits) {
    header = 'Pilot ' + two(down + 1) + ' down'
    note = keycap('F') + ' Restart within 4.8 m. Costs one kit.'
  } else if (w.team.some(disabled)) {
    const j = w.team.findIndex(disabled)
    const station = recoveryStation(s, j)
    header = 'Pilot ' + two(j + 1) + ' down'
    const beside =
      station &&
      distance(p.pos, station.pos) < 5 &&
      Math.abs(p.height - (s.info.site_heights?.[station.id] ?? p.height)) < 4
    note = beside
      ? 'Recall spends this station. No kit or module lost.'
      : station
        ? keycap(4 + j) +
          (site?.rescue === j ? ' Recall them at the marked station.' : ' Mark a station to recall them.')
        : p.kits
          ? keycap('F') + ' Restart within 4.8 m. Costs one kit.'
          : 'Send a call for help. No stations left.'
  } else if (p.hp < p.max_hp * 0.42) {
    header = 'Integrity low'
    note = p.kits
      ? keycap('C') + ' Repair when clear of danger.'
      : keycap('M') + ' Find a repair station or ask a partner for a kit.'
  } else if (first && time < 16) {
    header = 'Before nightfall'
    note = 'Clear patrols to level up together. Work camps yield cores.'
  } else if (first && time < 39 && seat == null && radio.calls.some((q) => q.site)) {
    header = 'Crew signals'
    note = keycap('N') + ' Track a partner’s route or ' + keycap('M') + ' mark your own.'
  } else if (time < 54 && ready < 3) {
    header = 'Final weakness · ' + ready + '/3'
    note = keycap('M') + ' Look for ' + core + ' at a work camp.'
  } else if (site?.kind === 'field' && s.info.sites.some((q) => q.grid === site.id && !cleared(s, q))) {
    header = 'Grid active'
    note = 'Linked camps shield this machine. Clear them first or break its stability.'
  } else if (site?.kind === 'camp' && !cleared(s, site)) {
    header = scrub(n.gear[site.affinity])
    note = 'One core goes to the nearest pilot who needs it. Stay within 62 m.'
  } else if (site?.kind === 'station' && !cleared(s, site)) {
    header = 'Repair station'
    note = 'Gather within 18 m. One use restores 135 integrity and up to two kits each.'
  } else if (site?.kind === 'cache' && !cleared(s, site)) {
    header = 'Supply cache'
    note = 'Wait for your partners. Nearby pilots each get a choice.'
  } else if (!first && time < 60) {
    header = 'Last day'
    note = 'Check the team’s equipment and pass spare kits before the storm.'
  } else return ''
  return `<b class="cap">${header}</b><span>${note}</span>`
}
