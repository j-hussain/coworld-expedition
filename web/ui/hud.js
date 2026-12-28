import { dial } from '../vanes.js'
import {
  n,
  icon,
  sigil,
  classMark,
  markup,
  scrub,
  label,
  fill,
  bindings,
  keycap,
  kitCount,
  two,
  duration,
  colors,
  affinities,
  channel,
  conductive,
  rail,
  id,
  regions,
  buttons,
} from './marks.js'
import { clamp } from '../form.js'
import { inWinding } from '../constructs/station.js'
import { region, deckEntry } from '../ground.js'
import { distance } from '../camera.js'
import { alerts, changeCue, attackCue } from '../warnings.js'
import { crossing } from './rail.js'
import { radioPanel, fieldHint, siteTitle, nearestHelper } from './radio.js'
import { moduleIcon } from './modules.js'
import { cooldown, nextLevel } from '../loadout.js'
import { Chart } from './chart.js'
import { Labels } from './labels.js'
import { fees, usable, repairLink, stationRecall, emergency } from '../controls.js'

const meters = (v) => Math.round(v) + ' m'
const verb = (op) =>
  ({
    dodge: 'Evading',
    jump: 'Jumping',
    revive: 'Restarting',
    recall: 'Recalling',
    supply: 'Passing kit',
    repair: 'Repairing',
    use: 'Connecting',
  })[op]
function recovery(w, p) {
  const helper = w.team.find((q) => ['revive', 'recall'].includes(q.cast?.op) && w.team[q.cast.ally] === p)
  if (helper) return helper.cast.op === 'recall' ? 'Station recall in progress' : 'Restart in progress'
  if (w.stage.startsWith('day')) {
    if (p.reboots >= 2) return 'Need ally restart or station recall'
    if (661 - p.down > w.limit - w.tick) return 'Need rescue before night'
    return 'Reboot in ' + Math.ceil((661 - p.down) / 30) + 's'
  }
  if (p.revives >= 2) return w.stage === 'final' ? 'No revivals left' : 'Reboot after this fight'
  return w.team.some((q) => q.hp && q.kits) ? 'Awaiting revival' : 'No repair kits left'
}
const detail = (p) =>
  !p.hp
    ? 'Disabled'
    : p.stagger
      ? 'Staggered'
      : p.guard
        ? 'Braced'
        : p.invuln
          ? 'Protected'
          : p.shield
            ? 'Shield +' + p.shield
            : ''
const nb = (i) => i.toLocaleString('en-GB')
export function offers(p, watch = false, replace = p.replace) {
  if (!p.offer) return ''
  const full = p.gear.length === 3
  const swap = full ? 'Replace ' + scrub(n.gear[p.gear[replace ?? p.replace]]) : 'Module offer'
  const row =
    full && !watch
      ? `<button class="socket-select" data-cmd="socket" data-val="1" title="Change socket with [ and ]">${swap} ${keycap(']')}</button>`
      : `<span class="cap">${swap}</span>`
  return `<div class="offer-head">${row}<button data-cmd="choose" data-val="2" ${watch ? 'hidden' : ''}>Pass ${keycap('3')}</button></div>
 ${p.offer
   .map(
     (
       index,
       i
     ) => `<button data-cmd="choose" data-val="${i}" ${watch || p.gear.includes(index) ? 'disabled' : ''}>${keycap(i + 1)}
    ${moduleIcon(index)}<span><strong>${scrub(n.gear[index])}</strong><small>${scrub(n.gearNotes[index])}</small></span></button>`
   )
   .join('')}`
}
function kit(classId, p, s) {
  return n.abilities[classId]
    .concat(['Evade'])
    .map((name, i) => {
      const a = s.info.kits[s.slot][i],
        tone = channel(s.info, p, i)
      return `<button class="button-key" aria-label="${scrub(name)} · ${bindings[i]}" data-cmd="press" data-val="${buttons[i]}" title="${tone == null ? '' : scrub(n.affinities[tone]) + ' · '}${scrub(n.abilityNotes[classId][i] ?? 'Evade in the direction of travel.')} · ${fees(s, p, i)} energy${a.reach ? ' · ' + a.reach + ' m' : ''}" ${s.watching ? 'disabled' : ''}>
    <span class="key-art">${icon(i === 4 ? 'dodge' : sigil(classId, i))}<i></i><b></b>${tone == null ? '' : `<em style="--tone:${affinities[tone]}"></em>`}</span>
    ${keycap(bindings[i])}<small>${scrub(name)}</small>
   </button>`
    })
    .join('')
}

export class Hud {
  constructor(s, stage, input) {
    this.s = s
    this.stage = stage
    this.input = input
    const el = (this.el = id('flight'))
    el.innerHTML = `<div class="soft-top"></div><div class="soft-ground"></div>
      <div class="crew" id="crew"></div>
      <div id="labels"></div>
      <div id="mission"><div class="schedule"><span class="cap" id="act"></span><time id="clock"></time></div><div id="location"></div></div>
      <div id="danger"></div>
      <button id="radar" data-cmd="map" title="Open field map (M)"><canvas id="mini" width="256" height="256"></canvas><b>N</b><i>M</i></button>
      <button id="objective" data-cmd="bearing"><span id="heading"></span><span id="aim"></span></button>
      <div id="look-dot" hidden></div>
      <div id="encounter"><div class="boss-name"></div>${rail('boss-life')}${rail('boss-poise')}<div class="target-info"></div></div>
      <div id="loads"></div>
      <div id="orders"></div>
      <div id="directive"></div>
      <div id="plating">
        <div class="identity"></div>
        ${rail('integrity')}${rail('energy')}${rail('poise')}
        <div class="resources"></div>
      </div>
      <div id="midline">
        <div id="commitment"><span id="input-note" role="status" hidden></span><div id="cast-status"></div></div>
        <div id="buttons" role="group" aria-label="Abilities"></div>
        <div id="relay" hidden></div>
      </div>
      <div id="brief"></div>
      <div id="prompt"></div>
      <div id="offer"></div>
      <div id="touch"></div>
    `
    this.chart = new Chart(s, stage.rig, input.cmd)
    this.labels = new Labels(id('labels'), stage)
    this.stick()
  }
  stick() {
    const panel = id('touch')
    panel.innerHTML = `<div id="stick"><i></i></div>
    <button data-cmd="press" data-val="jump">Jump</button>
    <button data-cmd="lock">Lock</button>
    <button data-cmd="press" data-val="use">Use</button>`
    const stick = id('stick'),
      move = (e) => {
        let b = stick.getBoundingClientRect()
        let dx = ((e.clientX - b.left) * 2) / b.width - 1,
          dz = ((e.clientY - b.top) * 2) / b.height - 1
        let f = Math.max(1, Math.hypot(dx, dz))
        stick.children[0].style.transform = `translate(${(dx / f) * 85}%,${(dz / f) * 85}%)`
        this.input.touch = [dx / f, dz / f]
        this.input.fast = f > 1.23
        this.input.steer()
      }
    let active = null
    this.input.resetStick = () => {
      if (active != null && stick.hasPointerCapture(active)) stick.releasePointerCapture(active)
      stick.children[0].style.transform = ''
      this.input.touch = [0, 0]
      this.input.fast = false
      active = null
    }
    stick.onpointerdown = (e) => {
      if (!this.s.canPilot || (this.s.disabled && !emergency(this.s)) || this.s.open) return
      if (active != null) this.input.resetStick()
      active = e.pointerId
      stick.setPointerCapture(e.pointerId)
      move(e)
    }
    stick.onpointermove = (e) => {
      if (
        active === e.pointerId &&
        stick.hasPointerCapture(e.pointerId) &&
        (!this.s.disabled || emergency(this.s))
      )
        move(e)
    }
    stick.onlostpointercapture = (e) => {
      if (active === e.pointerId) this.input.resetStick()
    }
  }
  crew(s, w) {
    const watch = s.watching || s.disabled
    const support = w.team[s.slot].class === 5
    const value = s.names
      .map((name, i) => {
        const p = w.team[i]
        const assist = p.signal?.[1] > w.tick ? p.signal[0].kind : null
        const selected = watch ? s.vantage === i : (support ? this.input.ally : this.chart.radio.seat) === i
        const link = s.repair?.seat === i ? s.repair : null
        const action = watch
          ? 'Follow'
          : support
            ? selected
              ? 'Release repair link to'
              : 'Link repair to'
            : i === s.slot
              ? ''
              : 'Track'
        const day = w.stage.startsWith('day'),
          spent = day ? (p.reboots ?? 0) : p.revives
        const reserves =
          2 - spent + (day ? ' automatic reboot' : ' revival') + (spent === 1 ? '' : 's') + ' left'
        const state = !p.hp
          ? day && spent >= 2
            ? 'Needs rescue'
            : 'Down'
          : link
            ? link.reason || 'E · ' + p.hp + '/' + p.max_hp
            : assist && assist !== 'route'
              ? assist
              : n.classes[p.class]
        return `<button title="${action} ${scrub(name)} · ${scrub(n.classes[p.class])} · ${p.hp}/${p.max_hp}" data-cmd="${watch ? 'view' : 'ally'}" data-val="${i}" class="seat ${!p.hp ? 'offline' : ''}" style="--seat:${colors[i]}" aria-pressed="${selected}">
         <span class="seat-code${link?.reason ? ' remote' : link ? ' servicing' : ''}">${two(i + 1)}</span>
         <span class="seat-name"><span><strong dir="auto">${scrub(name)}</strong><small>${scrub(state)}</small></span>
         <span class="life"><b style="transform:scaleX(${p.hp / p.max_hp})"></b></span></span>
         ${
           w.stage !== 'prepare'
             ? `<span class="restart" title="${reserves}" aria-label="${reserves}">
           <i class="${spent >= 1 ? 'spent' : ''}"></i><i class="${spent >= 2 ? 'spent' : ''}"></i></span>`
             : ''
         }
       </button>`
      })
      .join('')
    markup(id('crew'), value)
  }
  actor(s, w, p) {
    const panel = id('plating')
    const next = nextLevel(w.level),
      past = nextLevel(w.level - 1) ?? 0
    const earned = next ? Math.floor(100 * clamp((w.xp - past) / (next - past))) : 100
    panel.classList.toggle('low', p.hp / p.max_hp < 0.27)
    markup(
      panel.querySelector('.identity'),
      `${icon(classMark(p.class))}
     <span>${scrub(n.classes[p.class])}<small style="--xp:${earned}%" title="${w.xp} shared XP${next ? ' / ' + next : ' · Maximum level'}">LV ${two(w.level)}</small></span>
     <b>${p.hp} <em>/ ${p.max_hp}</em></b>`
    )
    labelStat(panel, 'integrity', p.hp / p.max_hp)
    labelStat(panel, 'energy', p.energy / 100)
    labelStat(panel, 'poise', p.stability / 100)
    const reserve = fees(s, p, 4)
    panel.classList.toggle('spent-energy', p.energy < reserve)
    const repairCD = p.cd[6]
    const pulse = p.zone && inWinding(p, w.tick + (s.info.kits[s.slot][0].wind || 0))
    const pulses = p.zone ? Math.max(0, Math.ceil((p.zone[1] - w.tick - 1) / 30)) : 0
    const station = pulses && !p.travel ? (pulse ? 'Boost · ' : 'Field · ') + pulses : ''
    markup(
      panel.querySelector('.resources'),
      `<button title="Use repair kit · ${p.kits} remaining" data-cmd="press" data-val="repair" ${s.watching ? 'disabled' : ''}>${icon('repair')} ${repairCD ? Math.ceil(repairCD / 30) + 's' : p.kits} ${s.watching ? '' : keycap('C')}</button>
        <button data-cmd="pack" title="View or give modules">${icon('pack')} ${p.gear.length}/3 ${s.watching ? '' : keycap('I')}</button>
        <span>${station || detail(p) || (w.stage.startsWith('day') && next ? nb(w.xp) + ' XP' : '')}</span>`
    )
    const set = [s.slot, p.class, p.gear.join('.'), s.kind].join('/')
    if (set !== this.kit) {
      this.kit = set
      panel.style.setProperty('--evade-cost', reserve + '%')
      id('buttons').innerHTML = kit(p.class, p, s)
      this.icons = [...id('buttons').children]
    }
    this.icons.forEach((node, i) => {
      const cool = p.cd[i],
        desc = buttons[i]
      const rate = cooldown(s.info.kits[s.slot][i], p, i)
      const cost = fees(s, p, i)
      const locked = !!cool || p.energy < cost || !p.hp
      node.classList.toggle('tapping', i === 0 && !!pulse)
      node.classList.toggle('locked', locked)
      node.classList.toggle('uses-reserve', !locked && i < 4 && cost > 0 && p.energy - cost < reserve)
      const cast = s.presentation?.path?.[0].cast ?? p.cast
      node.classList.toggle('in-use', cast?.op === desc)
      const dial = node.firstElementChild
      label(
        dial.querySelector('b'),
        cool ? (cool > 90 ? Math.ceil(cool / 30) : (Math.ceil(cool / 3) * 0.1).toFixed(1)) : ''
      )
      dial.querySelector('i').style.height = (cool ? (100 * cool) / (rate || 1) : 0) + '%'
    })
    const c = p.cast
    const name = !p.hp
      ? recovery(w, p)
      : p.stagger
        ? 'Staggered'
        : p.travel
          ? regions[region(...p.travel[1])] + ' · ' + (p.busy / s.info.hz).toFixed(1) + ' s'
          : c
            ? verb(c.op) || n.abilities[p.class][buttons.indexOf(c.op)]
            : null
    const phase = !c
      ? ''
      : c.elapsed < c.wind
        ? 'wind'
        : c.elapsed < c.wind + c.active
          ? 'active'
          : 'recover'
    const ratio = c ? c.elapsed / c.total : p.travel ? p.travel[2] / (p.travel[2] + p.busy) : 0
    const link = s.repair
    const auto = link?.manual ? 'Link' : 'Auto'
    const coords =
      link?.seat === s.slot ? 'Self' : link ? two(link.seat + 1) + ' · ' + Math.ceil(link.range) + ' m' : ''
    const status =
      link && !p.busy
        ? `<span class="repair-guide${link.reason ? ' distant' : ''}">E · ${auto} · ${coords}</span>`
        : ''
    markup(
      id('cast-status'),
      name
        ? `<span class="${phase}">${scrub(name)}<i style="width:${Math.round(ratio * 100)}%"></i></span>`
        : status
    )
    id('buttons').hidden = s.disabled
    this.el.classList.toggle('learning', s.canPilot && s.settings.hints && w.tick < 540)
    id('relay').hidden = !s.disabled
    id('commitment').hidden = s.disabled
    id('touch').hidden = s.disabled && !emergency(s)
    id('touch').classList.toggle('emergency', !!emergency(s))
    if (s.disabled) {
      const observed = s.vantage === s.slot ? 'Your position' : s.names[s.vantage]
      markup(
        id('relay'),
        `<span class="cap">${scrub(name)}</span>
        <strong>${scrub(observed)}</strong>
        <div>${w.team
          .map(
            (
              a,
              i
            ) => `<button data-cmd="view" data-val="${i}" aria-pressed="${s.vantage === i}" style="--seat:${colors[i]}">
         ${keycap(i + 1)}${icon(classMark(a.class))}</button>`
          )
          .join('')}</div>`
      )
    }
    markup(id('offer'), offers(p, s.watching, s.socketChoice))
    id('offer').hidden = !p.offer || s.phase !== 'active' || s.disabled
  }
  target(s, w, major) {
    const el = id('encounter')
    el.hidden = !major
    if (!major) return
    const e = major
    const rear = e.kind === 34 && e.vanes ? w.hazards.find((h) => h.pattern === 'lens')?.port : null
    const wheel = rear != null ? dial(e, w.team[s.vantage], rear) : ''
    markup(
      el.children[0],
      `${wheel}<span class="cap">Phase ${e.phase === 1 ? 'I' : 'II'}</span>
     <strong>${scrub(n.enemies[e.kind])}</strong>
     <span class="number">${Math.ceil((e.hp / e.max_hp) * 100)}%</span>`
    )
    labelStat(el, 'boss-life', e.hp / e.max_hp)
    labelStat(el, 'boss-poise', e.stability / e.max_stability)
    const release = attackCue(e, w)
    const status = e.change
      ? changeCue(e)
      : e.break_left
        ? 'Stagger · ' + (Math.ceil(e.break_left / 3) / 10).toFixed(1) + 's'
        : release || (e.vulnerable ? 'Exposed' : e.mark ? 'Marked' : e.support ? 'Shielded' : '')
    markup(
      el.lastElementChild,
      `<span class="states">${e.state.map((v, i) => `<i class="${v ? 'on' : ''}${conductive(s, e, i) ? ' fresh' : ''}" style="--tone:${affinities[i]}"></i>`).join('')}</span><span class="cap ${e.break_left ? 'burst' : release || e.change ? 'hazard' : ''}">${scrub(status)}</span>`
    )
  }
  objective(s, w, p) {
    let final = w.stage === 'final',
      day = w.stage.startsWith('day')
    const name = final ? n.bossPlaces[s.boss] : regions[region(...p.pos)]
    const warning = w.storm.closing && day
    const caution = w.storm.remaining < 30 * 30
    const time = duration(w.limit - w.tick + 29)
    markup(
      id('act'),
      icon(warning ? 'storm' : day ? 'day' : final ? 'boss' + s.boss : 'night') +
        `<b>${warning ? 'Storm closing' : scrub(n.stages[w.stage])}</b>`
    )
    label(id('clock'), time)
    id('clock').className = warning || caution ? 'closing' : ''
    label(id('location'), name)
    let space = distance(p.pos, w.storm.center)
    let outside = w.storm.closing && space > w.storm.radius
    const loads = warning ? w.enemies.filter((e) => e.tow) : []
    const target = loads.find((e) => e.id === s.lock) || loads[0]
    markup(
      id('loads'),
      loads
        .map((e) => {
          const [at, end] = e.tow
          const item = e.kind === 44 ? 'Repair · Spare kit' : 'Shield · +24'
          return `<div style="--cargo:${e.kind === 44 ? '#ffcb91' : '#a0e5ff'}"><b>${scrub(n.enemies[e.kind])}</b><strong>${Math.max(0, Math.ceil((end - w.tick) / 30))}s</strong>
        <span>${item}</span><i>${meters(distance(p.pos, e.pos))}</i>
        <em style="width:${clamp((end - w.tick) / (end - at)) * 100}%"></em></div>`
        })
        .join('')
    )
    let message = outside
      ? 'Outside storm · ' + meters(space - w.storm.radius) + ' to safety'
      : w.stage === 'day2' && w.tick - w.since < 145
        ? 'Storm cleared · Routes open'
        : w.stage === 'prepare'
          ? 'Integrity restored · Share equipment'
          : warning
            ? space > 55
              ? 'Regroup at the night site'
              : target
                ? 'Intercept before docking · Salvage within 24 m'
                : w.storm.docked
                  ? 'Docked · ' + w.storm.docked * 9 + 's night shielding'
                  : 'Hold the night site'
            : ''
    id('danger').className = day || w.stage === 'prepare' ? '' : 'in-battle'
    const { link, pool, low, cover, guide, winch, broadside, front, tension, haul, lens, vent, arrivals } =
      alerts(w, s.vantage)
    const extra = []
    if (link) {
      const count = link.members.length
      extra.push(
        `<b class="link">${scrub(link.text)} <i class="nodes">${[0, 1, 2].map((i) => `<i class="${i < count ? 'lit' : ''}"></i>`).join('')}</i></b>`
      )
    }
    if (!outside) {
      if (lens && !low && !front && !link)
        extra.push(`<b class="${lens.hot ? 'warning' : 'link'}">${scrub(lens.text)}</b>`)
      if (haul) extra.push(`<b class="${haul.ready ? 'link' : 'warning'}">${scrub(haul.text)}</b>`)
      if (guide && cover == null && !link)
        extra.push(`<b class="${guide.ready ? 'link' : 'warning'}">${scrub(guide.text)}</b>`)
      if (pool) extra.push('<b class="warning">Leave pool · ' + Math.max(1, pool.depth) + ' m to edge</b>')
      else if (front && !guide) extra.push('<b class="warning">' + scrub(front.text) + '</b>')
      else if (tension && !guide && !link) extra.push('<b class="warning">' + scrub(tension) + '</b>')
      else if (arrivals && (!extra.length || low)) extra.push('<b class="warning">' + arrivals + '</b>')
      else if (winch && !link && !guide) extra.push('<b class="warning">' + winch + '</b>')
      else if (cover != null && !link)
        extra.push(
          '<b class="link">' +
            scrub(cover.pattern.replaceAll('_', ' ')) +
            ' · ' +
            two(cover.seat + 1) +
            ' covering lane</b>'
        )
    }
    if (!extra.length && !outside && broadside) extra.push('<b class="warning">' + broadside + '</b>')
    if (!extra.length && !outside && vent) extra.push('<b class="link">' + vent + '</b>')
    if (outside || (!extra.length && message))
      extra.unshift(`<b class="${outside ? 'warning' : ''}">${scrub(message)}</b>`)
    markup(id('danger'), extra.join(''))
    id('location').hidden = !day || extra.length > 0
    const nearby = w.enemies.some((e) => e.aggro && distance(p.pos, e.pos) < 35)
    const active = usable(s, w)
    let d =
      active?.ally != null
        ? 'Revive ' + scrub(s.names[active.ally])
        : active?.site
          ? scrub(n.sites[active.site.kind])
          : ''
    if (active?.site?.kind === 'station') {
      const site = active.site
      const ready = w.team.filter(
        (a) =>
          a.hp &&
          !a.travel &&
          distance(site.pos, a.pos) <= 18 &&
          Math.abs((s.info.site_heights?.[site.id] ?? p.height) - a.height) <= 8
      )
      d += ' · ' + ready.length + '/3 in range · 18 m'
    }
    if (active?.site?.to) {
      const c = crossing(s.info, w, active.site)
      d = scrub(c.title) + ' · ' + c.distance + ' m · ' + c.seconds + ' s'
      if (c.alert) d += ' <b class="risk">' + c.alert + '</b>'
    }
    let prompt = ''
    if (p.hp && !p.busy) {
      if (s.canPilot && d) prompt = `<button data-cmd="press" data-val="use">${keycap('F')} ${d}</button>`
      else if (day) {
        const above = s.info.sites.find(
          (site) =>
            ['station', 'cache', 'rail'].includes(site.kind) &&
            !w.cleared.includes(site.id) &&
            distance(site.pos, p.pos) < 13 &&
            s.info.site_heights?.[site.id] > p.height + 4 &&
            deckEntry(p, site.pos)
        )
        if (above)
          prompt = `<span>${icon(above.kind)} ${scrub(n.sites[above.kind])} on bridge · Follow entrance on map</span>`
      }
    }
    if (s.canPilot && day && p.hp && !p.busy)
      for (let j = 0; j < w.team.length; j++) {
        if (!stationRecall(s, w, j)) continue
        prompt += `<button class="recall" data-cmd="recall" data-val="${j}">${keycap(4 + j)} Recall ${two(j + 1)}<small>Spends station</small></button>`
      }
    markup(id('prompt'), prompt)
    let tip = ''
    if (!s.watching && s.settings.hints) {
      // Teach locomotion once, and targeting when the first threat arrives.
      // The full binding set remains available in the field manual.
      if (nearby) this.encountered ??= w.tick
      if (nearby && w.tick - this.encountered < 300)
        tip = s.lock
          ? `${keycap('Tab', ' Cycle')} ${keycap('L', ' Release')}`
          : `${keycap('Tab', ' Lock target')} ${keycap('V', ' Aim')} ${keycap('X', ' Jump')}`
      else if (day && !nearby && w.tick < 300)
        tip = `${keycap('WASD', ' Move')} ${keycap('Shift', ' Sprint')} ${s.mouseLook ? keycap('P', ' Release') : keycap('RMB', ' Look')}`
      else if (day && !nearby && w.tick < 540) {
        if (s.mouseLook) tip = keycap('P', ' Release mouse') + ' ' + keycap('K', ' Face marker')
        else if (this.chart.radio.seat != null)
          tip = keycap('N', ' Stop tracking') + ' ' + keycap('K', ' Face marker')
        else tip = `${keycap('M', ' Map')} ${keycap('G', ' Regroup')} ${keycap('H', ' Help')}`
      } else if (w.stage === 'prepare') tip = keycap('I', ' Equipment')
    }
    const driving =
      emergency(s) &&
      !w.team.some((q) => ['revive', 'recall'].includes(q.cast?.op) && q.cast.ally === s.slot)
    if (s.disabled) tip = (driving ? keycap('WASD', ' Emergency drive · ') : '') + '1 / 2 / 3 · Follow crew'
    markup(id('brief'), p.offer && !s.disabled ? '' : tip)
    const { radio } = this.chart
    radioPanel(id('orders'), radio, p)
    markup(id('directive'), fieldHint(s, radio, nearby))
    const visible = day && !warning && !s.disabled
    const preview =
      visible && s.canPilot && s.settings.hints ? radio.calls.find((q) => q.site && !q.down)?.site : null
    let site = visible ? (radio.pin ?? preview) : driving && !warning ? nearestHelper(w, p) : null
    let point = site?.pos
    const ramp = point && deckEntry(p, point)
    if (ramp) point = ramp
    else if (point && distance(point, p.pos) < 4) {
      if (radio.seat == null && radio.pin) this.chart.clear()
      point = null
    }
    let who = ramp
      ? 'Bridge entrance'
      : point
        ? driving
          ? 'Kit · ' + two(site.seat + 1)
          : siteTitle(site)
        : day
          ? 'Night site'
          : 'Storm centre'
    let mark = point
    if (target && space < 50) {
      who = 'Intercept'
      point = target.pos
    } else if (warning && space > 54) mark = w.storm.center
    point = point || w.storm.center
    id('objective').hidden = final || w.stage === 'prepare' || (!day && space < 34)
    const compass = id('objective')
    compass.disabled = !day || !s.canPilot || s.disabled
    compass.title = compass.disabled ? '' : 'Face this direction (K)'
    this.point = point
    s.beacon = mark && distance(p.pos, mark) > 6 && (warning || site?.kind !== 'crew') ? mark : null
    label(id('aim'), who + ' · ' + meters(distance(point, p.pos)))
    if (s.canPilot && this.receiptTick !== w.tick) {
      for (const e of w.events) {
        if (e.kind === 'spool') s.notify(n.enemies[51] + ' rising · Break it or lure the vault over it')
        if (e.kind === 'shear')
          s.notify(
            (e.agent === s.slot ? 'Cable severed' : s.names[e.agent] + ' cut the cable') +
              ' · Spool offline'
          )
        if (e.kind === 'overrun') s.notify(n.enemies[51] + ' crushed · Vault exposed')
        if (e.kind === 'short')
          s.notify(
            (e.agent === s.slot ? 'Lens disabled' : s.names[e.agent] + ' disabled the lens') +
              ' · Core exposed'
          )
        if (e.kind === 'snag') s.notify('Drive jammed · Furnace exposed')
        if (e.kind === 'shunt')
          s.notify(
            (e.agent === s.slot
              ? 'Relay grounded · +' + e.amount + ' energy'
              : s.names[e.agent] + ' grounded the relay') + ' · Core exposed'
          )
        if (e.kind === 'dock')
          s.notify(n.enemies[e.enemy] + ' docked · ' + e.docked * 9 + 's of night shielding')
        if (e.kind === 'recover') {
          const result = e.crew[s.slot]
            ? e.kit === s.slot
              ? 'Recovered · Spare kit'
              : e.enemy === 44
                ? 'Repair pulse received'
                : 'Shield pulse received'
            : 'Recovered · Out of range'
          s.notify(n.enemies[e.enemy] + ' · ' + result)
        }
        if (
          e.kind === 'equip' &&
          e.agent !== s.slot &&
          day &&
          (e.amount === s.info.weakness || e.amount >= 12) &&
          !p.offer
        ) {
          s.notify(two(e.agent + 1) + ' installed ' + n.gear[e.amount])
        }
        if (e.kind === 'recall')
          s.notify(two(e.agent + 1) + ' recalled ' + s.names[e.to] + ' · Station spent')
        if (e.kind === 'missed_recall' && e.agent === s.slot)
          s.notify('Recall missed · Check the station and pilot')
        if (e.kind === 'reboot' && e.agent === s.slot)
          s.notify(
            'Rebooted · ' +
              e.remaining +
              ' automatic left' +
              (e.lost != null ? ' · Lost ' + n.gear[e.lost] : '')
          )
        if (e.kind === 'supply' && e.agent === s.slot) s.notify('Kit to ' + s.names[e.to])
        if (e.kind === 'salvage' && e.to === s.slot) s.notify('Field recovery · +1 repair kit')
        if (e.kind === 'refill' && e.to === s.slot && e.amount) s.notify('Station · +' + kitCount(e.amount))
        if (e.kind === 'supply' && e.to === s.slot) s.notify('Kit received from ' + s.names[e.agent])
        if (e.kind === 'missed_supply' && e.agent === s.slot)
          s.notify('Kit retained. Check range and capacity.')
        if (e.kind === 'propose' && e.to === s.slot)
          s.notify(s.names[e.agent] + ' offers ' + n.gear[e.item] + ' · Open I to swap')
        if (e.kind === 'propose' && e.agent === s.slot) s.notify('Exchange offered to ' + s.names[e.to])
        if (e.kind === 'retained' && e.agent === s.slot) s.notify('No free socket. Module retained.')
        if (e.kind === 'exchange' && [e.agent, e.to].includes(s.slot)) s.notify('Exchange complete')
        if (e.kind === 'transfer' && e.agent === s.slot) s.notify(n.gear[e.item] + ' to ' + s.names[e.to])
        if (e.kind === 'transfer' && e.to === s.slot) s.notify('Received ' + n.gear[e.item])
      }
      this.receiptTick = w.tick
    }
  }
  update() {
    const { s, stage } = this,
      w = s.w,
      p = w.team[s.slot]
    // A cinematic shot still needs the recorded roster and camera controls.
    // Do not rebuild hidden gauges, tactical markers or the minimap at 30 Hz.
    if (s.watching && s.uiHidden && !s.open) {
      if (this.cinematicTick !== w.tick || this.cinematicSeat !== s.slot || this.stamp != null) {
        this.crew(s, w)
        this.cinematicTick = w.tick
        this.cinematicSeat = s.slot
        this.stamp = null
      }
      return
    }
    const major = w.enemies.find((e) => e.kind >= 20 && e.kind < 38)
    const stamp = [
      s.phase,
      w.tick,
      s.slot,
      s.vantage,
      s.lock,
      s.mark,
      s.open,
      s.mouseLook,
      this.input.ally,
      this.chart.radio.seat,
      s.settings.hints,
    ].join('/')
    if (this.stamp !== stamp) {
      this.stamp = stamp
      this.chart.radio.update()
      s.repair = s.canPilot ? repairLink(s, w, this.input.ally) : null
      id('look-dot').hidden = !s.mouseLook || s.lock != null
      this.crew(s, w)
      this.actor(s, w, p)
      this.target(s, w, major)
      this.objective(s, w, p)
    }
    const now = performance.now()
    const { queue, declined } = this.input
    const queued = queue && queue.expires >= now ? queue.op : s.link?.waiting
    const key = buttons.indexOf(queued)
    const healing = queued === 'repair'
    const pending = healing ? id('plating').querySelector('[data-val="repair"]') : this.icons[key]
    const refused = declined && declined.until > now && !queued
    const note = healing
      ? 'C · Repair queued'
      : refused
        ? (bindings[buttons.indexOf(declined.op)] ?? 'F') + ' · ' + declined.reason
        : ''
    if (this.inputNote !== note) {
      this.inputNote = note
      const line = id('input-note')
      line.hidden = !note
      line.classList.toggle('buffered', healing)
      label(line, note)
    }
    if (this.queued !== pending) {
      this.queued?.classList.remove('queued')
      this.queued = pending
      pending?.classList.add('queued')
    }
    if (this.point) {
      const a = Math.atan2(this.point[0] - p.pos[0], p.pos[1] - this.point[1]) + stage.rig.yaw
      id('heading').style.transform = 'rotate(' + a + 'rad)'
    }
    const active = s.phase === 'active' && !s.uiHidden
    if (active) this.labels.draw(s)
    if (s.open === 'map' || (active && (!s.watching || s.inspecting))) this.chart.refresh()
  }
}
function labelStat(el, cls, value) {
  fill(el.querySelector('.' + cls + ' i'), value)
}
