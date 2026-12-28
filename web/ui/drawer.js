import { n, id, scrub, markup, tool, icon, two, duration } from './marks.js'
import { grades, scales } from '../quality.js'
import { library } from '../launcher.js'
import { mapPage } from './chart.js'
import { pack, readings } from './equipment.js'
import { guide } from './manual.js'

const choice = (key, name, candidates, value) =>
  `<label class="setting"><span>${name}</span><select data-setting="${key}">${candidates.map(([v, label]) => `<option value="${v}" ${v === value ? 'selected' : ''}>${scrub(label)}</option>`).join('')}</select></label>`
const toggle = (key, label, on) =>
  `<label class="setting"><span>${label}</span><input type="checkbox" data-setting="${key}" ${on ? 'checked' : ''}></label>`
const gradeNames = grades.map((g) => g.label)
const options = (s) => {
  const v = s.settings
  return `<div class="cap">Client · Local settings</div><h2>Display &amp; sound</h2>
   ${choice(
     'grade',
     'Detail',
     gradeNames.map((k, i) => [i, k]),
     v.grade
   )}
   ${choice('scale', 'Internal resolution', scales, v.scale)}
   <p id="raster" class="hint"></p>
   ${toggle('reflect', 'Reflections at high detail', v.reflect)}
   ${toggle('cutaway', 'Overhead view · reveal crew under bosses', v.cutaway)}
   ${toggle('shake', 'Impact shake', v.shake)}
   ${toggle('figures', 'Damage numbers', v.figures)}
   ${toggle('hints', 'Control hints', v.hints)}
   <label class="setting"><span>Mouse sensitivity</span><input data-setting="sensitivity" type="range" min=".25" max="2" step=".05" value="${v.sensitivity}"></label>
   ${toggle('profile', 'Frame statistics', v.profile)}
   ${toggle('sound', 'Environmental and mechanical sounds', v.sound)}
   <label class="setting"><span>Volume</span><input data-setting="volume" type="range" min="0" max="1" step=".01" value="${v.volume}"></label>
   <div class="footer"><button class="textlink cap" data-cmd="reset">Defaults</button>
   <button class="secondary" data-cmd="close">Return</button></div>`
}
function modes(s) {
  const profiles = [
    ['local', 'Full · 25–35 min'],
    ['compact', 'Compact · 12–15 min'],
  ]
  return `<div class="cap">Local play</div>
   <h2>Crew &amp; pacing</h2>
   <p>Choose a class for each seat. A local game starts the Rust server and one independent Python pilot for each unoccupied seat.</p>
   ${choice('pace', 'Expedition', profiles, s.profile)}
   ${choice(
     'seats',
     'Human seats',
     [
       [0, 'Watch three pilots'],
       [1, 'Seat 01 · You'],
       [2, 'Seats 01 and 02'],
       [3, 'All three'],
     ],
     s.humans
   )}
   ${s.classes
     .map((c, i) =>
       choice(
         'class' + i,
         'Seat ' + two(i + 1),
         n.classes.map((k, v) => [v, k]),
         c
       )
     )
     .join('')}
   ${choice(
     'partner',
     'Pilot strategy',
     [
       ['crew', 'Coordinated'],
       ['solo', 'Independent'],
       ['reactive', 'Reactive'],
     ],
     s.style
   )}
   <label class="setting"><span>World seed</span><input type="number" min="0" max="4294967295" id="seed" value="${s.seed ?? ''}" placeholder="Random"></label>
   <div class="hint">Extra human seat links appear in the local terminal. Each seat has its own credential. Keep links private.</div>
   <div class="footer"><button data-cmd="library" class="textlink cap">Replay archive</button>
    <button class="primary" data-cmd="close">Done ${icon('ok')}</button></div>`
}
function archive(rows, shelf) {
  const header = `<div class="cap">Local archive</div><h2>Expedition replays</h2>
   <div class="shelf-commands">
     <button class="secondary" data-cmd="openfile">Open file</button>
     <span>Or drag a recording into the window.</span>
     ${document.body.hasAttribute('data-gallery') ? '<a href="/gallery/" rel="noopener" target="_blank">Field recordings ↗</a>' : ''}
   </div>`
  if (!rows) return header + '<p>Reading recordings…</p>'
  if (rows instanceof Error)
    return header + '<p>Could not read the local archive. Check that the launcher is still running.</p>'
  if (!rows.length)
    return (
      header +
      '<p>Finish an expedition here to save the whole run, including its crew decisions. Wins and losses both count.</p>'
    )
  const plays = rows.filter((row) => !row.sample)
  const samples = rows.filter((row) => row.sample)
  const examples = samples.length > 0 && (shelf === 'samples' || !plays.length)
  const tabs =
    plays.length && samples.length
      ? `<nav class="manual-nav" aria-label="Replay source">
    <button data-cmd="shelf" data-val="plays" aria-pressed="${!examples}">Your runs · ${plays.length}</button>
    <button data-cmd="shelf" data-val="samples" aria-pressed="${examples}">Examples · ${samples.length}</button>
  </nav>`
      : ''
  return (
    header +
    tabs +
    `<p>${examples ? 'Watch a recorded expedition from departure or skip to its last encounter.' : 'Choose a run to watch.'} Press N in the viewer to inspect individual decisions.</p>
   <div class="recordings">` +
    (examples ? samples : plays)
      .map((row) => {
        const { key, outcome, classes, boss, profile, seed, stage } = row
        const jump = { night1: 'Night I', night2: 'Night II', final: 'Final' }[stage]
        const time =
          row.sample ||
          [key.slice(0, 4), key.slice(4, 6), key.slice(6, 8)].join(' / ') +
            ' · ' +
            key.slice(9, 11) +
            ':' +
            key.slice(11, 13)
        const status =
          outcome === 'victory' ? 'Victory' : outcome === 'wipe' ? 'Team offline' : 'Time expired'
        return `<div class="record ${outcome === 'victory' ? 'won' : ''}">
     <button data-cmd="record" data-val="${key}">
       ${icon('boss' + boss)}
       <span>
         <small>${scrub(time)} · ${duration(row.ticks)} · ${scrub(profile)} · Seed ${seed}</small>
         <strong>${scrub(n.enemies[32 + boss])}</strong>
         <span>${classes.map((c) => scrub(n.classes[c])).join(' · ')}</span>
       </span>
       <span class="record-state">
         <b>${status}</b>
         <span>${scrub(n.stages[stage])}</span>
         <small>${row.score.toFixed(4)}</small>
       </span>
     </button>
     <div class="record-links">
     ${row.sample && jump ? `<button data-cmd="chapter" data-val="${key}" title="Jump to the encounter">${jump} ›</button>` : ''}
     <a href="${row.sample ? '/samples/' + key : '/runs/' + key + '/replay'}" title="Download recording" download="${key}.replay">
       <span aria-hidden="true">↓</span> ${Math.ceil(row.bytes / 1024)} KB
     </a>
     </div>
   </div>`
      })
      .join('') +
    '</div>'
  )
}
export class Drawer {
  constructor(s, stage, review, input) {
    this.s = s
    this.stage = stage
    this.input = input
    this.review = review
    this.el = id('drawer')
  }
  read(tab, role = null) {
    this.s.manualTab = tab
    this.s.manualRole = role
    if (this.s.open !== 'guide') this.show('guide')
    else {
      this.sync(true)
      this.el.firstElementChild.scrollTop = 0
    }
  }
  show(key) {
    const s = this.s
    if (['map', 'pack', 'timeline'].includes(key) && !s.w) return
    if (['mode', 'library'].includes(key) && s.kind !== 'local') return
    this.input.clear()
    const was = s.open
    s.open = key === was ? '' : key
    if (was === 'guide') {
      s.manualTab = null
      s.manualRole = null
    }
    if (s.open === 'library') {
      this.records = null
      library()
        .catch((e) => e)
        .then((rows) => {
          this.records = rows
          if (s.open === 'library') this.sync(true)
        })
    }
    if (!was && s.open && s.rec) {
      this.restore = s.paused
      s.paused = true
    }
    if (was && !s.open && s.rec) s.paused = this.restore
    this.sync(true)
  }
  sync(force = false) {
    const s = this.s
    const key = s.open
    const dirty = key !== this.visible
    this.visible = key
    this.el.hidden = !key
    if (!key || (!force && !dirty && key !== 'pack' && key !== 'timeline')) return
    if (key === 'pack') {
      const revision = [s.w.tick, s.socketChoice, s.slot, s.phase].join('/')
      if (!dirty && !force && revision === this.revision) return
      this.revision = revision
    }
    const view =
      key === 'timeline'
        ? this.review.history()
        : key === 'map'
          ? mapPage(s)
          : key === 'guide'
            ? guide(s)
            : key === 'mode'
              ? modes(s)
              : key === 'library'
                ? archive(this.records, this.shelf)
                : key === 'options'
                  ? options(s)
                  : pack(s)
    const live = s.canPilot
    const old = this.el.firstElementChild?.scrollTop || 0
    this.el.className = key
    markup(
      this.el,
      `<div class="sheet" role="dialog" aria-modal="true" aria-label="${key}">${view}
       <div class="sheet-close">${tool('close', 'Close (Esc)', 'exit')}</div>
       ${live ? '<div class="live-note cap">Live · time continues</div>' : ''}
      </div>`
    )
    if (key === 'pack') readings(this.el, s)
    if (!dirty) this.el.firstElementChild.scrollTop = old
    this.resize()
  }
  resize() {
    const canvas = this.stage.renderer.domElement
    if (id('raster')) labelRaster(canvas, this.stage.limited)
  }
}
function labelRaster(canvas, limited) {
  id('raster').textContent =
    canvas.width +
    ' × ' +
    canvas.height +
    ' px rendered · Viewport ' +
    innerWidth +
    ' × ' +
    innerHeight +
    (limited ? ' · Limited by the display buffer budget' : '')
}
