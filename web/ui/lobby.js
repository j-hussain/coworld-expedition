import { specification, weakness, sec } from '../loadout.js'
import {
  n,
  id,
  icon,
  sigil,
  markup,
  scrub,
  bindings,
  keycap,
  two,
  classMark,
  colors,
  affinities,
} from './marks.js'

const bossKey = (i) => String.fromCharCode(65 + i)
export class Lobby {
  constructor(s) {
    this.s = s
    this.el = id('lobby')
    this.el.innerHTML = `
    <div class="underlay"></div>
    <header class="mast">
     <div class="brand">${icon('brand')}<span>${scrub(n.title)}</span></div>
     <div class="chapter cap"></div>
    </header>
    <div class="choices">
      <div class="tabs"></div>
      <nav class="roster-menu" aria-label="Roster"></nav>
    </div>
    <div class="spin-hint cap">${icon('turn')}Drag to rotate</div>
    <aside class="specifics"></aside>
    <div class="muster"></div>
    <div class="deploy"><div></div><button class="primary" data-cmd="deploy"></button></div>`
    for (const k of ['tabs', 'roster-menu', 'muster', 'specifics', 'deploy', 'chapter'])
      this[k] = this.el.querySelector('.' + k)
  }
  choose(i) {
    const s = this.s
    if (s.kind === 'global' || s.ready || s.launching) return
    const boss = s.selectTab === 'boss'
    if (boss && s.bossLocked) return
    if (boss) {
      s.boss = i
      s.bossSpin = 0
    } else {
      s.classes[s.menuSeat] = i
      s.spin = 0
    }
    s.select(false)
  }
  update() {
    let s = this.s
    const boss = s.selectTab === 'boss',
      locked = s.bossLocked,
      enabled = !s.ready && !s.launching && s.kind !== 'global'
    const view = boss ? s.boss : s.classId
    const names = boss ? n.enemies.slice(32, 38) : n.classes
    const key = [
      s.kind,
      s.profile,
      s.selectTab,
      s.ready,
      s.boss,
      s.classes.join(''),
      s.menuSeat,
      s.seconds,
      locked,
      s.selection?.roster.map((p) => +p.ready * 2 + +p.connected).join(''),
      s.names.join(),
      s.launching,
    ].join('/')
    if (key === this.key) return
    this.key = key
    this.el.className = boss ? 'boss-view' : 'class-view'
    markup(
      this.chapter,
      s.kind === 'archive'
        ? 'Replay archive'
        : s.kind === 'local'
          ? `<button class="textlink" data-cmd="mode">${s.profileName} <span>⌄</span></button><i></i><button class="textlink" data-cmd="library">Replays</button>`
          : `${s.profileName} <i></i> ${s.kind === 'global' ? 'Spectator' : 'Seat ' + two(s.slot + 1)}`
    )
    markup(
      this.tabs,
      `<button data-cmd="class" aria-selected="${!boss}">Construct</button>
    <button data-cmd="boss" aria-selected="${boss}">Final encounter</button>`
    )
    markup(
      this['roster-menu'],
      names
        .map(
          (
            name,
            i
          ) => `<button class="option" aria-label="${scrub(name)}" data-cmd="select" data-view="${boss ? 'boss' : 'class'}" data-val="${i}" aria-pressed="${i === view}" ${enabled && (!boss || !locked) ? '' : 'disabled'}>
      <span class="index">${boss ? bossKey(i) : two(i + 1)}</span>
      ${icon(boss ? 'boss' + i : classMark(i))}
      <span>${scrub(name)}</span>
      <b></b></button>`
        )
        .join('')
    )
    const core = weakness(s.boss)
    const details = (i) => {
      const a = specification(s, { class: view, gear: [] }, i)
      return scrub(
        n.abilityNotes[view][i] +
          ' ' +
          a.reach +
          ' m · ' +
          a.cost +
          ' energy · ' +
          sec(a.total) +
          ' commitment'
      )
    }
    markup(
      this.specifics,
      boss
        ? `<div class="eyebrow cap">${locked ? 'Encounter fixed' : s.kind === 'player' ? 'Crew vote' : 'Final encounter'} · ${bossKey(s.boss)}</div>
     <h1>${scrub(names[view])}</h1>
     <p>${scrub(n.bossNotes[s.boss])}</p>
     <div class="detail">
       <span class="cap">Destination</span>
       <strong>${scrub(n.bossPlaces[s.boss])}</strong>
     </div>
     <div class="detail">
       <span class="cap">Weakness</span>
       <strong style="color:${affinities[core]}">${scrub(n.affinities[core])} pressure</strong>
     </div>
     ${this.link(false, s)}`
        : `<div class="eyebrow cap">${scrub(n.classesShort[view])}</div>
     <h1>${scrub(names[view])}</h1>
     <p>${scrub(n.descriptions[view])}</p>
     <div class="loadout">${n.abilities[view]
       .map(
         (name, i) => `<button data-cmd="manual" data-val="kit" title="${details(i)}">
      ${icon(sigil(view, i))}<span>${scrub(name)}</span>${keycap(bindings[i])}</button>`
       )
       .join('')}</div>
      ${this.link(true, s)}`
    )
    markup(
      this.muster,
      s.classes
        .map((c, i) => {
          const member = s.selection?.roster[i]
          const status = !member
            ? ''
            : !member.connected
              ? 'Searching'
              : member.ready
                ? 'Ready'
                : 'Selecting'
          const me = s.menuSeat === i
          return `<button class="member" aria-label="${two(i + 1)} · ${scrub(s.names[i])} · ${scrub(n.classes[c])} ${status}" data-cmd="inspect" data-val="${i}" aria-pressed="${me}" style="--seat:${colors[i]}" ${!['local', 'archive', 'global'].includes(s.kind) ? 'disabled' : ''}>
       <span class="badge">${icon(classMark(c))}</span>
       <span><span class="cap">${two(i + 1)} · ${scrub(s.names[i])}</span><strong>${scrub(n.classes[c])}</strong>
       ${status ? `<small>${status}</small>` : ''}</span></button>`
        })
        .join('')
    )
    const text =
      s.kind === 'archive'
        ? 'Open recording'
        : s.kind === 'global'
          ? 'Awaiting crew'
          : s.ready
            ? 'Ready for launch'
            : s.launching
              ? 'Connecting…'
              : 'Deploy'
    const sub =
      s.kind === 'local'
        ? `<button class="textlink cap" data-cmd="mode">Crew &amp; pacing</button>`
        : s.kind === 'archive'
          ? ''
          : `<span class="cap">Departure in ${two(s.seconds)}s</span>`
    // Preserve the button between pointer-down and release across countdown updates.
    markup(this.deploy.firstElementChild, sub)
    const launch = this.deploy.lastElementChild
    launch.disabled = s.kind === 'global' || s.ready || !!s.launching
    markup(launch, `<b>${text}</b>${icon(s.ready ? 'ok' : 'next')}`)
  }
  link(boss, s) {
    return `<button class="quicklink" data-cmd="${boss ? 'boss' : 'class'}">
   ${icon(boss ? 'boss' + s.boss : classMark(s.classId))}
   <span><small class="cap">${boss ? 'Final encounter' : 'Construct · ' + two(s.menuSeat + 1)}</small>
     ${scrub(boss ? n.enemies[32 + s.boss] : n.classes[s.classId])}</span>
   ${icon('next')}</button>`
  }
}
