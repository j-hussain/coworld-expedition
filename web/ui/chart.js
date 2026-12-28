import { chainPath } from '../warnings.js'
import { connections, liveLine } from '../grid.js'
import { Routes, routeControls } from './routes.js'
import { map, region, ground, paths, deck, deckEntry } from '../ground.js'
import { clamp, random, TAU } from '../form.js'
import { distance } from '../camera.js'
import { crossing } from './rail.js'
import { Radio, siteTitle } from './radio.js'
import { n, colors, affinities, regions, icon, id, markup, scrub } from './marks.js'

const tints = {
  station: '#95f1cc',
  cache: '#ffe7ad',
  camp: '#ff946a',
  field: '#ff7654',
  rail: '#b1ddff',
  patrol: '#fed3a2',
}
let landscape
const circle = (c, x, y, r) => {
  c.beginPath()
  c.arc(x, y, Math.max(0, r), 0, TAU)
}
function drawLines(c, points, color, width = 1) {
  c.lineWidth = width
  c.strokeStyle = color
  c.beginPath()
  for (let [x, z] of points) c.lineTo(x, z)
  c.stroke()
}
export function bake() {
  if (landscape) return landscape
  const canvas = (landscape = document.createElement('canvas'))
  canvas.width = canvas.height = 960
  const c = canvas.getContext('2d')
  const image = c.createImageData(960, 960),
    d = image.data,
    rng = random(7218)
  const ink = [
    [59, 72, 83],
    [90, 73, 46],
    [81, 53, 46],
    [53, 74, 72],
  ]
  let i = 0
  for (let z = -480; z < 480; z++)
    for (let x = -480; x < 480; x++) {
      const a = ground(x, z)
      const base = ink[region(x, z)]
      const dx = ground(x - 2, z) - ground(x + 2, z),
        dz = ground(x, z - 2) - ground(x, z + 2)
      let h = clamp((dz * 0.16 + dx * 0.12) * 0.6, -0.51, 0.45) + rng() * 0.105
      h += 0.2 * clamp(a / 60)
      const contour = (a + 0.21) % 5.1
      if (contour >= 0 && contour < 0.12 + Math.abs(dx + dz) * 0.12) h += 0.227
      const water = a < 0.16
      d[i++] = water ? 20 + 10 * h : base[0] * (0.9 + h)
      d[i++] = water ? 35 + 22 * h : base[1] * (0.9 + h)
      d[i++] = water ? 45 + 30 * h : base[2] * (0.9 + h)
      d[i++] = 255
    }
  c.putImageData(image, 0, 0)
  c.translate(480, 480)
  for (let i = -400; i <= 400; i += 100) {
    drawLines(
      c,
      [
        [-480, i],
        [480, i],
      ],
      '#eadca51c'
    )
    drawLines(
      c,
      [
        [i, -480],
        [i, 480],
      ],
      '#eadca51c'
    )
  }
  c.lineCap = 'round'
  for (let line of paths) {
    drawLines(c, line, '#1117196e', 5)
    drawLines(c, line, '#dec69b82', 1.6)
  }
  for (let pair of map.rails) {
    c.setLineDash([6, 6])
    drawLines(c, pair, '#93d5f599', 1.9)
    c.setLineDash([])
  }
  for (let [kind, x, z, r] of map.landmarks) {
    circle(c, x, z, r)
    c.fillStyle = '#0e13186e'
    c.fill()
    c.strokeStyle = '#e9ca9257'
    c.lineWidth = 1.22
    c.stroke()
    if (r < 8) continue
    c.save()
    c.translate(x, z)
    c.rotate((x * 7 + z * 0.3) % 6)
    c.scale(r, r)
    c.strokeStyle = '#dacce03f'
    c.lineWidth = 0.047
    if (['array', 'lens', 'dish'].includes(kind)) {
      for (let t of [0.23, 0.63, 0.77]) {
        circle(c, 0, 0, t)
        c.stroke()
      }
      for (let i = 0; i < 4; i++) {
        c.rotate(TAU / 4)
        c.strokeRect(-0.055, 0.597, 0.11, 0.327)
      }
    } else if (['kiln', 'pump', 'mill', 'pit'].includes(kind)) {
      circle(c, 0, 0, 0.46)
      c.stroke()
      for (let i = 0; i < 12; i++) {
        c.rotate(TAU / 12)
        c.strokeRect(-0.085, 0.54, 0.17, 0.27)
      }
    } else if (!['scar', 'marker'].includes(kind)) {
      c.strokeRect(-0.57, -0.57, 1.14, 1.14)
      c.strokeRect(-0.36, -0.36, 0.72, 0.72)
    } else {
      c.beginPath()
      for (let i = 0; i <= 7; i++) c.lineTo(0.8 * Math.sin((i * TAU) / 7), 0.73 * Math.cos((i * TAU) / 7))
      c.stroke()
    }
    c.restore()
  }
  for (let a of map.bridges)
    for (let j = 0; j < 2; j++) {
      if (!a) continue
      c.save()
      c.rotate(TAU * 0.25 * j)
      c.translate(0, a)
      c.fillStyle = '#92836a'
      c.fillRect(-23, -4, 46, 8)
      c.fillStyle = '#1b2025'
      c.fillRect(-22, -2, 44, 4)
      c.strokeStyle = '#dac699af'
      c.lineWidth = 1.52
      for (let x of [-18, 18]) c.strokeRect(x - 1.8, -7, 3.6, 14)
      c.restore()
    }
  for (let [x, z, u, v] of map.causeways) {
    drawLines(
      c,
      [
        [x, z],
        [u, v],
      ],
      '#201918',
      12
    )
    drawLines(
      c,
      [
        [x, z],
        [u, v],
      ],
      '#f8ddaaa8',
      8
    )
  }
  return canvas
}

function cables(c, info, w, at, hover, full) {
  c.save()
  const focus = hover?.id
  for (let site of info.sites) {
    if (site.grid == null) continue
    const other = info.sites[site.grid]
    if (!liveLine(w, site, other)) continue
    const a = at(site.pos),
      b = at(other.pos)
    const active = full && (focus === site.id || focus === site.grid)
    const color = active ? '#ffe1fa' : full ? '#e9b5e6b9' : '#f1bde797'
    c.lineCap = 'round'
    const mid = [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5]
    drawLines(c, [a, b], '#31283681', active ? 7 : 4)
    drawLines(c, [a, b], color, active ? 3.1 : 1.8)
    c.save()
    c.translate(...mid)
    c.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]))
    c.fillStyle = '#453040'
    const r = active ? 8 : 5.5
    c.beginPath()
    c.moveTo(-r, 0)
    c.lineTo(0, -r * 0.73)
    c.lineTo(r, 0)
    c.lineTo(0, r * 0.73)
    c.closePath()
    c.fill()
    c.stroke()
    c.restore()
  }
  c.restore()
}
function service(info, w, site) {
  if (!w.stage.startsWith('day') || w.cleared.includes(site.id)) return ''
  if (site.to) {
    const c = crossing(info, w, site)
    return `<div class="line-detail">${scrub(c.title)} · ${c.distance} m · ${c.seconds} s</div>
      <div>Landing at ${site.to.map(Math.round).join(' / ')} m</div>
      ${c.alert ? '<div class="risk">' + c.alert + '</div>' : ''}`
  }
  const group = connections(info, site)
  if (!group.length) return ''
  const count = group.filter((other) => liveLine(w, site, other)).length
  let text
  if (site.grid != null)
    text = count
      ? ['Paired jets', 'Shared overload', 'Pull and slam'][site.affinity] +
        ' from ' +
        scrub(n.enemies[group[0].installation])
      : 'Supply cut · relay offline'
  else
    text = count
      ? 'Shield ' + count * 16 + '% · ' + count + (count > 1 ? ' camps online' : ' camp online')
      : 'Unshielded · supply cut'
  return '<div class="grid-detail">' + text + '</div>'
}
function machine(c, site, x, y, r, full) {
  const kind = site.kind
  c.save()
  c.translate(x, y)
  c.lineJoin = 'round'
  c.fillStyle = '#0e161cec'
  c.strokeStyle = tints[kind]
  c.lineWidth = r * 0.168
  const line = (points) => drawLines(c, points, tints[kind], r * 0.161)
  c.scale(r, r)
  r = 1
  c.lineWidth = 0.17
  if (kind === 'camp' || kind === 'field') {
    c.beginPath()
    if (kind === 'field')
      for (let i = 0; i < 6; i++) c.lineTo(Math.sin((TAU * i) / 6), Math.cos((TAU * i) / 6))
    else {
      c.lineTo(0, -1)
      c.lineTo(0.91, 0.73)
      c.lineTo(-0.91, 0.73)
    }
    c.closePath()
    c.fill()
    c.stroke()
    c.fillStyle = affinities[site.affinity]
    circle(c, 0, kind === 'camp' ? 0.1 : 0, 0.35)
    c.fill()
    if (site.installation >= 47) {
      circle(c, 0, 0, 0.676)
      c.strokeStyle = '#f6ceee'
      c.lineWidth = 0.109
      c.stroke()
    }
  } else if (kind === 'patrol') {
    c.fillStyle = '#eac7a3'
    c.beginPath()
    c.moveTo(-0.76, -0.51)
    c.lineTo(0, 0.72)
    c.lineTo(0.76, -0.51)
    c.closePath()
    c.fill()
  } else if (kind === 'station') {
    circle(c, 0, 0, 0.92)
    c.fill()
    c.stroke()
    line([
      [0, -0.54],
      [0, 0.54],
    ])
    line([
      [-0.54, 0],
      [0.54, 0],
    ])
  } else if (kind === 'rail') {
    c.rotate(Math.atan2(site.to[1] - site.pos[1], site.to[0] - site.pos[0]))
    line([
      [-0.71, -0.6],
      [0.2, 0],
      [-0.71, 0.6],
    ])
    line([
      [0.04, -0.6],
      [0.95, 0],
      [0.04, 0.6],
    ])
  } else {
    c.rotate(0.7854)
    c.fillRect(-0.66, -0.66, 1.32, 1.32)
    c.strokeRect(-0.66, -0.66, 1.32, 1.32)
    c.fillStyle =
      site.stock === 11 ? '#dbb3ff' : site.stock != null ? tints.cache : affinities[site.affinity]
    c.fillRect(-0.29, -0.29, 0.58, 0.58)
  }
  c.restore()
}
// Keep regional lettering clear of the surveyed sites. A cache or
// patrol can move a few metres between expeditions.
function captions(c, sites) {
  const style = '600 26px "Cormorant Garamond"'
  c.font = style
  const result = []
  for (let i = 0; i < 4; i++) {
    const text = regions[i].split('').join(' ')
    const half = c.measureText(text).width * 0.5 + 17
    const centre = i % 2 ? 732 : 228
    let best = null
    for (const depth of [37, 69, 97, 123]) {
      const y = i < 2 ? depth : 960 - depth
      for (let off = -144; off <= 144; off += 8) {
        const x = centre + off
        if (x - half < 8 || x + half > 952) continue
        let cost = Math.abs(off) + 3.26 * depth
        for (const s of sites) {
          const dx = Math.max(0, Math.abs(s.pos[0] + 480 - x) - half)
          const dy = Math.abs(s.pos[1] + 480 - y)
          const separation = dx * dx + dy * dy
          if (separation < 1369) cost += (1369 - separation) * (s.kind === 'patrol' ? 0.47 : 2)
        }
        if (!best || cost < best.cost) best = { x, y, cost, text, style }
      }
    }
    result.push(best)
  }
  return result
}
function lettering(c, text, x, y, style, size = 12) {
  c.font = style || `500 ${size}px "IBM Plex Mono"`
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.lineWidth = 4.6
  c.lineJoin = 'round'
  c.strokeStyle = '#0a1016df'
  c.strokeText(text, x, y)
  c.fillText(text, x, y)
}

export class Chart {
  constructor(s, rig, cmd) {
    this.s = s
    this.rig = rig
    this.cmd = cmd
    this.paper = bake
    this.markSite = (c, site, x, y) => machine(c, site, x, y, 10, true)
    this.hover = null
    this.radio = new Radio(s)
    this.highlight = null
    this.tick = -2
  }
  atlas() {
    const el = id('atlas')
    if (!el || el === this.canvas) return
    this.canvas = el
    this.hover = null
    this.tick = -2
    this.routes = this.s.rec ? new Routes(this.s, this, this.cmd) : null
    const keys = document.querySelectorAll('[data-core]')
    const reflect = () =>
      keys.forEach((q) =>
        q.setAttribute('aria-pressed', Number(q.dataset.core) === this.highlight ? 'true' : 'false')
      )
    reflect()
    for (const q of keys)
      q.onclick = () => {
        const n = Number(q.dataset.core)
        this.highlight = n === this.highlight ? null : n
        reflect()
        this.tick = -2
      }
    el.onpointermove = (e) => {
      this.hover = this.routes?.active ? this.routes.find(e) : this.pick(e)
      this.tick = -2
    }
    el.onpointerleave = () => {
      this.hover = null
      this.tick = -2
    }
    el.onclick = (e) => {
      if (this.routes?.active) {
        this.routes.click(e)
        return
      }
      if (this.s.w.stage === 'final') return
      const marker = this.pick(e)
      this.radio.set(marker)
      this.s.point?.('route', marker.pos)
      this.tick = -2
    }
    el.oncontextmenu = (e) => {
      e.preventDefault()
      this.clear()
    }
  }
  get pin() {
    return this.radio.pin
  }
  clear() {
    this.radio.set()
    this.tick = -2
  }
  listen(seat) {
    this.radio.listen(seat)
    this.tick = -2
  }
  pick(event) {
    const s = this.s,
      w = s.w
    const r = this.canvas.getBoundingClientRect()
    const u = (event.clientX - r.left) / r.width,
      v = (event.clientY - r.top) / r.height
    const pos = [Math.round((u - 0.5) * 960), Math.round((v - 0.5) * 960)]
    let marker = { pos, kind: 'position' }
    let d = 22
    for (let site of [...s.info.sites, { pos: w.storm.center, kind: 'night' }]) {
      const m = distance(pos, site.pos)
      if (m < d) {
        marker = site
        d = m
      }
    }
    return marker
  }
  refresh() {
    const s = this.s,
      w = s.w
    const full = s.open === 'map'
    if (full) this.atlas()
    if (
      this.tick === w.tick &&
      this.mode === full &&
      this.slot === s.vantage &&
      Math.abs(this.angle - this.rig.yaw) < 0.018
    )
      return
    this.tick = w.tick
    this.mode = full
    this.slot = s.vantage
    this.angle = this.rig.yaw
    if (full && this.canvas) {
      if (this.routes?.active) {
        this.routes.draw(this.canvas)
        return
      }
      this.draw(this.canvas, true)
      const site = this.hover || this.pin || { pos: w.storm.center, kind: 'night' }
      const p = w.team[s.vantage].pos
      let name =
        n.sites[site.kind] || { position: regions[region(...site.pos)], night: 'Storm centre' }[site.kind]
      if (site.installation != null || site.kind === 'crew') name = siteTitle(site)
      if (w.stage === 'final') name = n.bossPlaces[s.boss]
      const reward = site.installation != null ? '1 ' + n.gear[site.affinity] : n.affinities[site.affinity]
      const affinity =
        site.affinity == null || ['station', 'rail', 'cache'].includes(site.kind)
          ? ''
          : `<span style="color:${affinities[site.affinity]}">${scrub(reward)} · </span>`
      const label = `<small class="cap">${w.stage === 'final' ? 'Final encounter' : site.pos.map(Math.round).join('  /  ') + ' m'}</small><h3>${scrub(name)}</h3><div>${w.stage === 'final' ? scrub(n.enemies[s.boss + 32]) : affinity + Math.round(distance(p, site.pos)) + ' m away' + (w.cleared.includes(site.id) ? ' · Cleared' : '')}</div>`
      const module = site.salvage ?? site.stock
      const salvage =
        module != null && w.stage !== 'final' && !w.cleared.includes(site.id)
          ? `<div class="field-reward"><strong>${scrub(n.gear[module])}</strong> · ${site.stock === 11 ? 'one · closest pilot' : site.stock != null ? 'stocked' : 'closest pilot'}</div><div>${scrub(n.gearNotes[module])}</div>`
          : ''
      const deckInfo =
        w.stage !== 'final' && Number.isFinite(deck(...site.pos))
          ? '<div class="field-reward">Upper deck · Approach from either end of the bridge.</div>'
          : ''
      markup(id('hover-site'), label + service(s.info, w, site) + salvage + deckInfo)
    } else this.draw(id('mini'), false)
  }
  draw(canvas, full) {
    if (!canvas) return
    const s = this.s,
      w = s.w,
      c = canvas.getContext('2d')
    const size = full ? 960 : 256,
      h = size / 2
    if (canvas.width !== size) canvas.width = canvas.height = size
    const final = w.stage === 'final'
    const p = w.team[s.vantage].pos
    const sc = final ? size / 120 : full ? 1 : size / 270
    const centre = final || full ? [0, 0] : p
    const at = (pos) => [h + (pos[0] - centre[0]) * sc, h + (pos[1] - centre[1]) * sc]
    c.save()
    c.fillStyle = '#0c171f'
    c.fillRect(0, 0, size, size)
    if (!full) {
      circle(c, h, h, h)
      c.clip()
    }
    if (final) {
      circle(c, h, h, 52 * sc)
      c.fillStyle = '#303638'
      c.fill()
      c.lineWidth = 1.5
      c.strokeStyle = '#debe81'
      c.stroke()
      for (let i = 1; i <= 4; i++) {
        circle(c, h, h, 10 * sc * i)
        c.strokeStyle = '#debe813d'
        c.stroke()
      }
    } else {
      c.drawImage(landscape ?? bake(), ...at([-480, -480]), 960 * sc, 960 * sc)
      if (full) {
        if (this.captionSites !== s.info.sites) {
          this.captions = captions(c, s.info.sites)
          this.captionSites = s.info.sites
        }
        c.fillStyle = '#e9d5a9e3'
        for (let { text, x, y, style } of this.captions) lettering(c, text, x, y, style)
      }
      let [x, z] = at(w.storm.center)
      if (w.storm.closing) {
        c.beginPath()
        c.rect(0, 0, size, size)
        c.moveTo(x + w.storm.radius * sc, z)
        c.arc(x, z, w.storm.radius * sc, 0, TAU)
        c.fillStyle = '#6d273dd3'
        c.fill('evenodd')
        circle(c, x, z, w.storm.radius * sc)
        c.strokeStyle = '#ffb092'
        c.lineWidth = 2.7
        c.stroke()
      }
      circle(c, x, z, 45 * sc)
      c.fillStyle = '#ffcb6319'
      c.fill()
      c.strokeStyle = '#ffe5b2b5'
      c.lineWidth = 1.5
      c.stroke()
      circle(c, x, z, 10)
      c.stroke()
      circle(c, x, z, 4)
      c.fillStyle = '#ffe7b4'
      c.fill()
      if (w.stage.startsWith('day')) cables(c, s.info, w, at, this.hover || this.pin, full)
      for (let site of s.info.sites) {
        const [u, v] = at(site.pos)
        if (u < 0 || v < 0 || u > size || v > size) continue
        const cleared = w.cleared.includes(site.id)
        if (!full && cleared) continue
        c.globalAlpha = cleared ? 0.32 : w.stage.startsWith('night') ? 0.29 : 1
        const r = site.kind === 'patrol' ? 7 : site.kind === 'field' ? 15 : 12.4
        if (full && this.highlight != null && w.stage.startsWith('day')) {
          if (!cleared && site.installation != null && site.affinity === this.highlight) {
            c.save()
            circle(c, u, v, r + 8.35)
            c.lineWidth = 2.16
            c.strokeStyle = affinities[this.highlight]
            c.stroke()
            c.fillStyle = affinities[this.highlight] + '29'
            c.fill()
            c.restore()
          } else c.globalAlpha *= 0.57
        }
        machine(c, site, u, v, full ? r : r * 0.89, full)
        c.globalAlpha = 1
      }
      const launch = this.hover?.to ? this.hover : this.pin?.to ? this.pin : null
      if (launch) {
        const a = at(launch.pos),
          b = at(launch.to)
        drawLines(c, [a, b], '#9cecf5', 2.75)
        circle(c, ...b, full ? 14 : 10)
        c.strokeStyle = '#b4fffa'
        c.lineWidth = 2.5
        c.stroke()
      }
      if (this.pin && this.pin.pos) {
        const ramp = deckEntry(w.team[s.vantage], this.pin.pos)
        drawLines(c, (ramp ? [p, ramp, this.pin.pos] : [p, this.pin.pos]).map(at), '#fff2b09e', 1.8)
        if (ramp) {
          circle(c, ...at(ramp), 6)
          c.fillStyle = '#fff2b0'
          c.fill()
        }
        circle(c, ...at(this.pin.pos), 17)
        c.strokeStyle = '#fff3c4'
        c.lineWidth = 3
        c.stroke()
      }
      if (full && this.hover) {
        circle(c, ...at(this.hover.pos), 20)
        c.strokeStyle = '#f8eabd'
        c.lineWidth = 1.5
        c.stroke()
      }
    }
    for (const h of w.hazards) {
      if (h.haul) {
        const centre = w.enemies.find((e) => e.id === h.source)?.pos
        if (centre) {
          const linked = w.tick < h.haul[2],
            jam = chainPath(h, centre) <= h.inner
          const c1 = linked ? (jam ? '#82ffcf' : '#ffdb87') : '#ff6745'
          drawLines(c, [at(h.a), at(h.b)], c1, 3.4)
          if (linked) {
            c.save()
            circle(c, ...at(centre), Math.max(h.inner * sc, 6))
            c.strokeStyle = c1
            c.lineWidth = 2.27
            c.stroke()
            c.restore()
          }
        }
      }
      if (h.pattern !== 'backfeed' || h.impact <= w.tick) continue
      const start = at(h.a),
        r = Math.max(8, sc * h.inner)
      drawLines(c, [start, at(h.screen?.[1] ?? h.b)], w.tick < h.guide[1] ? '#ff87ea' : '#ff7748', 2.25)
      circle(c, ...start, r)
      c.fillStyle = '#177ea4bb'
      c.strokeStyle = '#aaf3ff'
      c.lineWidth = 2.6
      c.fill()
      c.stroke()
      if (full) {
        c.fillStyle = '#aefbff'
        lettering(c, 'Intercept', start[0], start[1] - r - 12, null, 15)
      }
    }
    for (let e of w.enemies) {
      let [x, z] = at(e.pos)
      if (e.tow) {
        c.save()
        const hue = e.kind === 44 ? '#ffbd79' : '#92e9ff'
        drawLines(c, [[x, z], at(w.storm.center)], hue, 1.42)
        const r = full ? 11 : 8
        drawLines(
          c,
          [
            [x, z - r],
            [x + r, z],
            [x, z + r],
            [x - r, z],
            [x, z - r],
          ],
          hue,
          2
        )
        c.restore()
      }
      if (e.hull) {
        c.beginPath()
        for (const point of e.hull) c.lineTo(...at(point))
        c.closePath()
        c.fillStyle = '#53251fea'
        c.fill()
        c.strokeStyle = '#ff896b'
        c.lineWidth = 1.33
        c.stroke()
      }
      if (e.vent) {
        const [u, v] = at(e.vent[0])
        circle(c, u, v, Math.max(4, e.vent[1] * sc))
        c.fillStyle = '#66fff966'
        c.fill()
        c.strokeStyle = '#a2f9ff'
        c.lineWidth = 1.54
        c.stroke()
      }
      circle(c, x, z, e.hull ? 3.6 : Math.max(full ? 4 : 3.9, e.radius * sc))
      c.fillStyle = e.aggro ? '#ff795f' : '#e5a18d'
      c.fill()
      c.strokeStyle = '#2c130e'
      c.lineWidth = 1.16
      c.stroke()
    }
    for (let i = 0; i < 3; i++) {
      const ping = w.team[i].signal
      if (!ping) continue
      const [x, y] = at(ping[0].pos)
      circle(c, x, y, 11 + (10 * ((ping[1] - w.tick) % 30)) / 30)
      c.strokeStyle = colors[i]
      c.lineWidth = 2
      c.stroke()
      if (full) {
        c.fillStyle = colors[i]
        lettering(c, ping[0].kind, x, y - 20, null, 15)
      }
    }
    const [px, py] = at(p)
    c.beginPath()
    c.moveTo(px, py)
    const dir = -this.rig.yaw - TAU * 0.25
    c.arc(px, py, full ? 42 : 75, dir - 0.55, dir + 0.55)
    c.fillStyle = '#fae0aa31'
    c.fill()
    for (let j = 1; j <= 3; j++) {
      const i = (j + s.vantage) % 3,
        member = w.team[i]
      let [x, z] = at(member.pos)
      if (!full && Math.hypot(x - h, z - h) > h - 16) {
        const a = Math.atan2(z - h, x - h)
        x = h + (h - 13) * Math.cos(a)
        z = h + (h - 13) * Math.sin(a)
      }
      const dx = x + (i - 1) * (full ? 17 : 13),
        dy = z + (i === s.vantage ? 14 : -13)
      c.fillStyle = member.hp ? colors[i] : '#ec6354'
      circle(c, x, z, full ? 6 : 5)
      c.fill()
      c.strokeStyle = '#0b1116'
      c.lineWidth = 1.82
      c.stroke()
      lettering(c, member.hp ? String(i + 1) : '×', dx, dy, null, full ? 19 : 16)
    }
    c.restore()
  }
}

export const mapPage = (
  s
) => `<div class="chart-wrap"><canvas id="atlas" width="960" height="960" aria-label="Map, north up"></canvas></div>
 <div class="map-key">
   <div class="cap">Survey · North up</div>
   <h2>Field map</h2>
   ${routeControls(s)}
   <div id="hover-site"></div>
   <div id="map-help">
   <div class="legend">${Object.entries(tints)
     .map(
       ([kind, color]) =>
         `<div style="color:${color}">${icon(kind)}<span>${scrub(n.sites[kind])}</span></div>`
     )
     .join('')}</div>
   <div class="swatches">${n.affinities.map((name, i) => `<button data-core="${i}" title="Highlight camps and machines offering this core" style="color:${affinities[i]}">● ${scrub(name)}</button>`).join('')}</div>
   <div class="hint focus-core">Final weakness · <b style="color:${affinities[s.info.weakness]}">${scrub(n.affinities[s.info.weakness])}</b></div>
   <p>Select an affinity to locate cores. Pink links power camps and shield machines. Gold marks the night site.</p>
   <div class="hint">Blue dashes join rails. Click to mark a route.${s.canPilot ? ' Press N in the field to track a partner.' : ''}</div>
   <button class="textlink cap" data-cmd="unpin">Clear waypoint</button>
   </div>
   <div id="trace-help" hidden>
     <div class="cap">Recorded routes</div>
     <div class="route-legend">${s.names.map((name, i) => `<div style="color:${colors[i]}"><b>${i + 1}</b><span dir="auto">${scrub(name)}</span></div>`).join('')}</div>
     <p>Choose a point on a path to pause at that decision. Isolate a seat to inspect overlapping routes.</p>
     <div class="hint">Lines brighten with time. Red crosses mark shutdowns. Long dashes show rapid transit. Sampling once a second.</div>
   </div>
 </div>`
