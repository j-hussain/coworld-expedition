// Playback-only spatial index. One position per second is enough to pick
// a moment. The replay verifies and plays the intervening decisions itself.
import { colors, n, kitCount, two, duration, id, markup, scrub, order } from './marks.js'
import { TAU } from '../form.js'

export function routeControls(s) {
  if (!s.rec) return ''
  return `<label class="route-choice cap">Paths<select id="route-stage" aria-label="Trace a stage">
    <option value="">Current positions</option>
    ${s.results.periods.map((time, i) => (time && order[i] !== 'prepare' ? `<option value="${i}">${scrub(n.stages[order[i]])}</option>` : '')).join('')}
   </select></label><div class="route-seats" id="route-seats" hidden>
     ${['All', ...s.classes.map((_, i) => two(i + 1))].map((label, j) => `<button style="--seat:${colors[j - 1] || '#ecdfc5'}" type="button" data-seat="${j - 1}">${label}</button>`).join('')}
   </div>`
}
function spot(c, x, y, r, col) {
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.lineWidth = 2
  c.fillStyle = col
  c.fill()
  c.strokeStyle = '#11181c'
  c.stroke()
}
function pos(sample, i) {
  const [x, z] = sample.team[i].pos
  return [x * 0.01, z * 0.01]
}
export class Routes {
  constructor(s, chart, cmd) {
    this.s = s
    this.chart = chart
    this.cmd = cmd
    this.mode = -1
    this.seat = -1
    this.choices = id('route-stage')
    this.panel = id('route-seats')
    this.choices.onchange = () => {
      this.mode = this.choices.value === '' ? -1 : +this.choices.value
      this.choices.blur()
      this.update()
    }
    for (const b of this.panel.children)
      b.onclick = () => {
        this.seat = +b.dataset.seat
        this.update()
      }
  }
  get active() {
    return this.mode >= 0
  }
  update() {
    const { s, mode, chart } = this
    chart.hover = null
    chart.tick = -2
    this.panel.hidden = !this.active
    id('map-help').hidden = this.active
    id('trace-help').hidden = !this.active
    if (!this.active) return
    const log = s.rec.journal(),
      times = s.results.periods
    const start = (this.start = times.slice(0, mode).reduce((a, b) => a + b, 0))
    this.end = start + times[mode]
    this.track = log.samples.filter((p) => p.tick >= start && p.tick < this.end)
    // Short stages between samples still get a real selectable moment.
    if (!this.track.length) this.track = s.rec.decisions(Math.ceil(start / 3), 1).states.slice(0, 1)
    this.hazards = log.events.filter((e) => e.kind === 'down' && e.tick >= start && e.tick < this.end)
    this.sites = log.events
      .filter((e) => e.kind === 'clear' && e.tick >= start && e.tick < this.end)
      .map((e) => [s.info.sites[e.site], e.tick])
    const arena = mode === 5
    this.detail = arena || mode % 2 === 1
    const early = this.track[0]
    const state = s.rec.at(Math.min(s.rec.length, Math.ceil(early.tick / 3)))
    this.center = arena ? [0, 0] : this.detail ? state.storm.center : [0, 0]
    this.scale = arena ? 7.28 : this.detail ? 7.96 : 1
    this.modeName = n.stages[order[mode]]
    this.seats = [0, 1, 2].filter((k) => this.seat === -1 || k === this.seat)
    for (const b of this.panel.children)
      b.setAttribute('aria-pressed', String(+b.dataset.seat === this.seat))
    this.render()
  }
  at(x, z) {
    return [480 + (x - this.center[0]) * this.scale, 480 + (z - this.center[1]) * this.scale]
  }
  render() {
    const { track: tr, seats, scale } = this
    const img = (this.picture = document.createElement('canvas'))
    img.width = img.height = 960
    const c = img.getContext('2d')
    if (!this.detail) {
      c.drawImage(this.chart.paper(), 0, 0)
      c.fillStyle = '#070c124d'
      c.fillRect(0, 0, 960, 960)
      c.lineJoin = 'round'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.font = '600 26px "Cormorant Garamond"'
      for (let i = 0; i < 4; i++) {
        const x = i % 2 ? 727 : 221,
          y = i < 2 ? 43 : 918
        const name = n.regions[i].split('').join(' ')
        c.strokeStyle = '#060e17bd'
        c.lineWidth = 4
        c.strokeText(name, x, y)
        c.fillStyle = '#e6d5aa'
        c.fillText(name, x, y)
      }
      for (let [site] of this.sites)
        if (site) {
          const [x, y] = this.at(...site.pos)
          this.chart.markSite(c, site, x, y)
        }
    } else {
      c.fillStyle = '#10191e'
      c.fillRect(0, 0, 960, 960)
      const r = (this.mode === 5 ? 52 : 45) * scale
      c.beginPath()
      c.arc(480, 480, r, 0, TAU)
      c.fillStyle = '#303630'
      c.fill()
      c.strokeStyle = '#bba673'
      c.lineWidth = 3
      c.stroke()
      for (let j = 1; j <= 5; j++) {
        c.beginPath()
        c.arc(480, 480, j * scale * 10, 0, TAU)
        c.lineWidth = 1.5
        c.strokeStyle = '#e6d19251'
        c.stroke()
      }
      for (let k = 0; k < 36; k++) {
        c.save()
        c.translate(480, 480)
        c.rotate((TAU * k) / 36)
        c.fillStyle = '#d9c791c8'
        c.fillRect(-1, r + 4, 2, k % 9 ? 8 : 18)
        c.restore()
      }
      c.textAlign = 'center'
      c.font = '600 25px "Cormorant Garamond"'
      c.fillStyle = '#e3c19b'
      c.fillText(this.mode === 5 ? n.bossPlaces[this.s.boss] : this.modeName, 480, 47)
      c.font = '500 17px "IBM Plex Mono"'
      c.fillText('10 m   /   RING', 480, 926)
    }
    c.lineCap = 'round'
    c.lineJoin = 'round'
    // Distant transfers go on a dashed trace. Reboots and displacement
    // between different mission spaces never fabricate a traversed line.
    const marks = []
    this.points = []
    for (let i of seats) {
      const col = colors[i]
      for (let j = 0; j < tr.length; j++) {
        const sample = tr[j],
          p = sample.team[i]
        const [x, y] = this.at(...pos(sample, i))
        const node = { x, y, team: i, p, tick: sample.tick }
        if (x >= 0 && x <= 960 && y >= 0 && y <= 960) this.points.push(node)
        if (!p.hp) continue
        if (j === 0 || j === tr.length - 1) marks.push(node)
        if (!j || !tr[j - 1].team[i].hp) continue
        const [a, b] = this.at(...pos(tr[j - 1], i))
        let far = Math.hypot(x - a, y - b) > scale * 26
        c.setLineDash(far ? [7, 10] : [])
        c.beginPath()
        c.moveTo(a, b)
        c.lineTo(x, y)
        const k = j / tr.length
        c.globalAlpha = 0.42 + 0.53 * k
        if (!this.detail) {
          c.lineWidth = 6
          c.strokeStyle = '#060b11b6'
          c.stroke()
        }
        c.lineWidth = this.detail ? 3.33 : 3.13
        c.strokeStyle = col
        c.stroke()
      }
    }
    c.globalAlpha = 1
    c.setLineDash([])
    for (const q of marks) spot(c, q.x, q.y, 8, colors[q.team])
    for (const e of this.hazards)
      if (seats.includes(e.agent)) {
        const [x, y] = this.at(e.x, e.y)
        spot(c, x, y, 13, '#a33322')
        c.strokeStyle = '#ffebc6'
        c.lineWidth = 3
        c.beginPath()
        c.moveTo(x - 5, y - 5)
        c.lineTo(x + 5, y + 5)
        c.moveTo(x + 5, y - 5)
        c.lineTo(x - 5, y + 5)
        c.stroke()
      }
  }
  find(event) {
    const rect = this.chart.canvas.getBoundingClientRect()
    // Pointer moves can be fractional but click coordinates are integral.
    // Use the same hit position for an overlapping path on both events.
    const x = ((Math.floor(event.clientX) - rect.left) / rect.width) * 960,
      y = ((Math.floor(event.clientY) - rect.top) / rect.height) * 960
    let best = 26 * 26,
      pick = null
    for (let q of this.points) {
      const d = (q.x - x) ** 2 + (q.y - y) ** 2
      if (d <= best) {
        best = d
        pick = q
      }
    }
    return pick
  }
  click(event) {
    const q = this.chart.hover ?? this.find(event)
    if (!q) return
    this.cmd('close')
    this.cmd('view', q.team)
    this.cmd('traceTo', q.tick)
  }
  draw(canvas) {
    const c = canvas.getContext('2d'),
      q = this.chart.hover
    c.drawImage(this.picture, 0, 0)
    if (q) {
      c.beginPath()
      c.arc(q.x, q.y, 20, 0, TAU)
      c.strokeStyle = '#f7ecc7'
      c.lineWidth = 2.37
      c.stroke()
      spot(c, q.x, q.y, 8, colors[q.team])
      markup(
        id('hover-site'),
        `<small class="cap">Seat ${two(q.team + 1)} · ${duration(q.tick)} · Tick ${q.tick}</small><h3 dir="auto">${scrub(this.s.names[q.team])}</h3>
       <div>${q.p.hp} integrity · ${q.p.energy} energy · ${kitCount(q.p.kits)}</div>`
      )
    } else {
      markup(
        id('hover-site'),
        `<small class="cap">Simulated · ${duration(this.start)} – ${duration(this.end)}</small><h3>${scrub(this.modeName)}</h3>
      <div>${this.sites.length} sites cleared · ${this.hazards.length} shutdowns</div>`
      )
    }
  }
}
