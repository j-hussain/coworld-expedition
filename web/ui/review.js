import { n, icon, tool, markup, scrub, label, fill, two, duration, colors, id, order } from './marks.js'
import { clamp, smooth } from '../form.js'
export const speeds = [0.25, 0.5, 1, 2, 4, 8, 16, 32]
const cameras = { track: 'Follow', director: 'Director', overview: 'Overhead' }
const labels = {
  phase: 'Phase II',
  storm: 'Storm closes',
  down: 'Disabled',
  revive: 'Revived',
  recall: 'Recalled',
  reboot: 'Rebooted',
  boss: 'Engaged',
}
const fmt = (val) => Number(val).toLocaleString('en-GB')
const percent = (v, end) => ((v / end) * 100).toFixed(4) + '%'
export function resultLine(r) {
  const title = n.enemies[r.boss + 32]
  if (r.outcome === 'victory') return title + ' · All systems quiet'
  const stage = n.stages[r.stage]
  if (r.stage.startsWith('day')) {
    const [patrols, camps, heavies] = r.encounters
    return stage + ' · Patrols ' + patrols + ' · Camps ' + camps + ' · Heavy sites ' + heavies
  }
  if (r.stage === 'prepare') return title + ' · ' + stage
  const id = r.timeline.findLast((e) => e.kind === 'boss' && e.stage === r.stage)?.enemy
  const left = 100 * (1 - r.progress)
  const remaining = left < 0.1 ? '<0.1' : left < 10 ? left.toFixed(1) : Math.round(left)
  return stage + ' · ' + (n.enemies[id] ?? title) + ' · ' + remaining + '% integrity left'
}

export class Review {
  constructor(s, stage) {
    this.s = s
    this.stage = stage
    this.transport = id('transport')
    this.reviews = id('reviews')
    // Keep the pointer target stable throughout a scrub. A mouse parked
    // over the rail may be idle, but the user is still reading a chapter.
    this.frame = id('stage')
    this.lastInteraction = performance.now()
    const wake = () => {
      if (s.watching) this.lastInteraction = performance.now()
    }
    for (const name of ['pointermove', 'pointerdown', 'keydown', 'focusin'])
      window.addEventListener(name, wake, { passive: true })
  }
  visibility() {
    const s = this.s
    const idle =
      s.watching &&
      !s.paused &&
      !s.inspecting &&
      !s.open &&
      !s.uiHidden &&
      s.phase !== 'end' &&
      performance.now() - this.lastInteraction > 2800
    if (this.idle !== idle) {
      this.idle = idle
      this.frame.toggleAttribute('data-idle', idle)
    }
  }
  build() {
    const s = this.s
    const replay = s.kind === 'replay'
    this.transport.innerHTML = `<div class="transport-line" role="group" aria-label="${replay ? 'Replay controls' : 'Spectator controls'}">
       <div class="left">
         ${replay ? tool('pause', 'Pause or resume (Space)', 'pause') + tool('rewind', 'Jump back five seconds', 'back') + `<button id="speed" data-cmd="rate" aria-label="Playback speed">1×</button>` : '<span class="live cap">●  Live</span>'}
         <time id="duration"></time>
       </div>
       ${
         replay
           ? `<div class="seeker">
         <div class="track"><i></i></div>
         <div id="chapter-ticks"></div>
         <input type="range" id="seek" min="0" max="${s.end}" step="1" value="0" aria-label="Replay position">
         <div id="chapter-names"></div>
         <div id="thumb-preview" hidden></div>
       </div>`
           : `<span class="cap">Spectator · ${scrub(s.profileName)}</span>`
       }
       <div class="right">
         <button data-cmd="camera" id="camera" title="Change camera (V)"></button>
         ${replay ? `<button class="analysis-toggle" data-cmd="analysis" aria-label="Analysis · Inspect decisions (N)" title="Inspect decisions (N)">${icon('trace')}<span>Analysis</span></button>` : ''}
         ${tool('timeline', 'Expedition record', 'signal')}
         ${tool('hud', 'Cinematic view (U) · Press U or Escape to return', 'cinematic')}
       </div>
     </div>`
    this.rec = s.rec
    this.lastInteraction = performance.now()
    if (!replay) return
    const bar = id('seek')
    const events = s.results.timeline.filter((e) =>
      ['down', 'revive', 'recall', 'reboot', 'phase', 'storm'].includes(e.kind)
    )
    id('chapter-ticks').innerHTML =
      events
        .map((e) => {
          let when = this.eventTick(e.tick)
          return `<b class="${e.kind}" style="left:${percent(when, s.end)}"></b>`
        })
        .join('') + s.markers.map((o) => `<em style="left:${percent(o.at, s.end)}"></em>`).join('')
    let last = -9999
    id('chapter-names').innerHTML = s.markers
      .map((o) => {
        if (
          o.stage === 'prepare' ||
          (o.stage !== 'final' &&
            o.stage !== 'day1' &&
            (o.at < last + 0.106 * s.end || this.s.intro - o.at < 0.152 * s.end))
        )
          return ''
        last = o.at
        return `<button data-cmd="goto" data-val="${o.at}" style="left:${percent(o.at, s.end)}">${o.stage === 'final' ? 'Final' : scrub(n.stages[o.stage])}</button>`
      })
      .join('')
    let restore = false,
      where = null
    bar.onpointerdown = () => {
      restore = s.paused
      s.paused = true
    }
    bar.oninput = () => {
      where = Number(bar.value)
    }
    bar.onpointerup = () => {
      if (where != null) s.jump(where, restore)
      else s.paused = restore
      where = null
      bar.blur()
    }
    bar.onpointercancel = () => {
      s.paused = restore
      where = null
    }
    bar.onchange = () => {
      if (where != null) {
        s.jump(where, s.paused)
        where = null
      }
      bar.blur()
    }
    bar.onpointermove = (e) => {
      const rect = bar.getBoundingClientRect()
      const x = clamp((e.clientX - rect.left) / rect.width)
      const when = x * s.end
      const mark = s.markers.findLast((m) => m.at <= when)
      const el = id('thumb-preview')
      el.hidden = false
      el.style.left = clamp(x * 100, 6, 94) + '%'
      el.textContent = duration(when) + ' · ' + (n.stages[mark?.stage] || 'Start')
    }
    bar.onpointerleave = () => {
      id('thumb-preview').hidden = true
    }
    this.scrub = () => {
      if (where != null) {
        s.jump(where, true)
        where = null
      }
    }
  }
  eventTick(tick) {
    return tick >= this.s.intro ? tick + this.s.delay : tick
  }
  history() {
    const s = this.s
    const replay = s.kind === 'replay'
    const history = replay ? s.results.timeline : s.history || []
    return `<div class="history">
     <span class="cap">${s.profileName} · ${replay ? 'Replay' : 'Live record'}</span>
     <h2>Expedition log</h2>
     ${replay ? `<label class="loop"><input type="checkbox" id="loop" ${s.loop ? 'checked' : ''}> Loop after the summary</label>` : ''}
     <div class="events">${
       history
         .map((e) => {
           let name =
             e.kind === 'stage'
               ? n.stages[e.stage]
               : e.kind === 'level'
                 ? 'Crew level ' + e.level
                 : labels[e.kind] || e.kind
           if (e.agent != null) name += ' · ' + s.names[e.agent]
           if (e.to != null) name += ' → ' + s.names[e.to]
           if (e.enemy != null) name += ' · ' + n.enemies[e.enemy]
           const t =
             replay && e.kind === 'stage'
               ? Math.ceil(e.tick / 3) * 3
               : replay
                 ? this.eventTick(e.tick)
                 : e.tick
           return `<button data-cmd="goto" class="event ${e.kind}" data-val="${Math.max(0, t - (e.kind === 'stage' ? 0 : 45))}" ${!replay ? 'disabled' : ''}><time>${duration(t)}</time><span>${scrub(name)}</span>${replay ? icon('play') : ''}</button>`
         })
         .join('') || 'Awaiting events'
     }</div>
   </div>`
  }
  update() {
    const s = this.s,
      replay = s.kind === 'replay'
    this.visibility()
    this.transport.hidden = !s.watching
    this.reviews.hidden = s.phase !== 'end' || this.stage.finishing
    const cinema = id('cinema')
    cinema.hidden = s.phase !== 'arrival'
    if (!cinema.hidden) {
      markup(
        cinema,
        `<div class="cap">${scrub(n.bossPlaces[s.boss])}</div><h1>${scrub(n.enemies[s.boss + 32])}</h1>`
      )
      const a = s.arrival
      // Finish the title before the dolly reaches the launch marks.
      // The overhead approach to the dock reveals the crew later.
      const exit = s.boss === 3 ? 0.68 : 0.54
      cinema.style.setProperty(
        '--opening',
        (smooth(0.043, 0.167, a) * (1 - smooth(exit, exit + 0.144, a))).toFixed(3)
      )
    }
    if (s.phase === 'end' && this.last !== s.results) {
      this.last = s.results
      this.report(s.results)
    }
    if (!s.watching) return
    if (this.rec !== s.rec || !id('camera')) this.build()
    const view = cameras[this.stage.rig.mode]
    markup(id('camera'), `${icon('eye')}<span>${view}</span>`)
    label(id('duration'), replay ? duration(s.playhead) + ' / ' + duration(s.end) : duration(s.tick))
    if (replay) {
      const state = s.phase === 'end' ? 'back' : s.paused ? 'play' : 'pause'
      markup(this.transport.querySelector('[data-cmd=pause]'), icon(state))
      label(id('speed'), s.speed + '×')
      this.scrub()
      id('seek').value = s.playhead
      fill(this.transport.querySelector('.track i'), s.playhead / s.end)
    }
  }
  report(r) {
    const s = this.s
    const won = r.outcome === 'victory'
    let reason = won ? 'Expedition complete' : r.outcome === 'wipe' ? 'Crew disabled' : 'Storm collapse'
    const table = [
      ['damage', 'Damage'],
      ['taken', 'Taken'],
      ['repairs', 'Repairs'],
      ['prevented', 'Blocked'],
      ['revives', 'Rescues'],
      ['punish', 'In stagger'],
      ['gifts', 'Transfers'],
    ]
    const lastDown = (i) => r.timeline.findLast((e) => e.kind === 'down' && e.agent === i)
    const diagnosis = (i) =>
      s.rec && lastDown(i)
        ? `<button class="diagnose" data-cmd="diagnose" data-val="${i}" title="Inspect the last decision before shutdown">${icon('trace')} ${duration(lastDown(i).tick)} · Last down</button>`
        : ''
    const badges = order
      .map((stage, i) => {
        const t = r.periods[i]
        const content = `<b>${stage === 'prepare' ? 'Recovery' : stage === 'final' ? 'Final' : scrub(n.stages[stage])}</b><span>${t ? duration(t) : '—'}</span>`
        const start = s.rec && s.markers.find((m) => m.stage === stage)
        return start
          ? `<button class="visited" data-cmd="goto" data-val="${start.at}" title="Replay this stage">${content}</button>`
          : `<div class="${t ? 'visited' : ''}">${content}</div>`
      })
      .join('')
    const review = `<div class="debrief">
     <div class="cap">${scrub(resultLine(r))}</div>
     <h1>${reason}</h1>
     <div class="count">
       <div><span>Team score</span><strong>${r.scores[0].toFixed(4)}</strong></div>
       <div><span>Game time</span><strong>${duration(r.ticks)}</strong></div>
       <div><span>Level</span><strong>${r.level}</strong></div>
       <div><span>Sites cleared</span><strong>${r.cleared.length}</strong></div>
       <div><span>Bosses</span><strong>${r.defeated.length} / 3</strong></div>
     </div>
     <div class="table-wrap"><table>
       <thead><tr><th>Seat · Policy</th>${table.map(([key, col]) => `<th>${col}</th>`).join('')}</tr></thead>
       <tbody>${r.players
         .map(
           (p, i) => `<tr><td style="color:${colors[i]}"><b>${two(i + 1)} · ${scrub(s.names[i])}</b>
           <span>${scrub(n.classes[r.classes[i]])}</span>${diagnosis(i)}</td>${table.map(([key]) => `<td>${fmt(p.stats[key] + (key === 'gifts' ? p.stats.swaps || 0 : key === 'revives' ? p.stats.recalls || 0 : 0))}</td>`).join('')}</tr>`
         )
         .join('')}</tbody>
     </table></div>
     <div class="stages">${badges}</div>
     <div class="cap review-foot"><span>${scrub(s.profile)} · Seed ${r.seed}</span>
     ${s.kind === 'replay' ? `<button data-cmd="hold" class="textlink">${s.loop ? 'Hold summary' : 'Loop off'}</button><button class="secondary" data-cmd="analysis">Decisions</button><button class="secondary" data-cmd="timeline">Event log</button><button class="primary" data-cmd="restart">Replay ${icon('back')}</button>` : ''}
     ${s.localReplay ? `<button class="secondary" data-cmd="record" data-val="${s.localReplay}">Watch replay ${icon('back')}</button>` : ''}
     ${s.returnHome ? `<button class="primary" data-cmd="home">New run ${icon('next')}</button>` : ''}</div>
   </div>`
    this.reviews.classList.toggle('failed', !won)
    markup(this.reviews, review)
  }
}
