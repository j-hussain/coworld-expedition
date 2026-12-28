import * as T from 'three'
import { n, two, colors, scrub, affinities, icon, conductive } from './marks.js'
import { dial, guarded } from '../vanes.js'
import { crossing } from './rail.js'
import { distance, edgeRange } from '../camera.js'
import { floorAt, deckEntry } from '../ground.js'
import { clamp } from '../form.js'

// Reuse DOM labels and positions. A sorted list keeps close, locked and disabled
// targets visible when several distant nameplates project to one screen position.
export class Labels {
  constructor(holder, stage) {
    this.stage = stage
    this.el = holder
    this.subject = new T.Vector3()
    this.rings = colors.map((tone, i) => {
      const node = document.createElement('div')
      node.className = 'track-ring'
      node.style.color = tone
      node.innerHTML = `<svg viewBox="-30 -30 60 60" fill="none" stroke="currentColor">
      <circle r="20" stroke-width="1.78" stroke-dasharray="23.4 8.02" stroke-dashoffset="11.7"/>
      <path fill="currentColor" d="M-4 -22L0 -29 4 -22 0 -23Z"/></svg>`
      node.hidden = true
      holder.append(node)
      return node
    })
    this.delta = new T.Vector3()
    this.previous = new Map()
    this.hits = []
    this.signature = ''
    this.list = []
    this.reserved = []
    // Let the browser report actual font and control sizes asynchronously.
    // No forced layout on every frame, including at 32x playback.
    this.size = new ResizeObserver((entries) => {
      for (let e of entries) {
        if (e.target.classList.contains('tag')) {
          const box = e.borderBoxSize[0]
          if (box?.inlineSize) e.target.box = [box.inlineSize, box.blockSize]
        } else this.layoutChanged = true
      }
    })
    this.panels = [
      'crew',
      'tools',
      'mission',
      'encounter',
      'danger',
      'radar',
      'objective',
      'orders',
      'directive',
      'loads',
      'plating',
      'midline',
      'offer',
      'brief',
      'prompt',
      'transport',
    ]
      .map((name) => document.getElementById(name))
      .filter(Boolean)
    for (const el of this.panels) this.size.observe(el)
    this.layoutChanged = true
    window.addEventListener('resize', () => {
      this.layoutChanged = true
    })
  }
  reserve() {
    this.reserved = []
    for (let el of this.panels) {
      const r = el.getBoundingClientRect()
      if (r.width > 0 && r.height > 0)
        this.reserved.push([r.left - 5, r.top - 4, r.right + 5, r.bottom + 4])
    }
    this.layoutChanged = false
  }
  collect(s, now) {
    const w = s.w,
      p = w.team[s.vantage],
      target = s.lock
    let tags = (this.list = [])
    const add = (key, item, offset, html, rank = 2, cls = '') =>
      tags.push({ key, item, offset, html, rank, cls })
    for (let i = 0; i < 3; i++) {
      if (i === s.vantage && this.stage.rig.mode !== 'overview') continue
      const friend = w.team[i],
        bed = !friend.hp,
        d = distance(friend.pos, p.pos)
      if (d > 90 && !bed) continue
      const link = s.repair?.seat === i ? s.repair : null
      const text = bed
        ? 'Disabled'
        : link
          ? link.reason || 'E · ' + friend.hp + '/' + friend.max_hp
          : n.classes[friend.class]
      const txt =
        `<span style="color:${bed ? '#ff9d82' : colors[i]}">◆ ${two(i + 1)} <b>${scrub(text)}</b></span>` +
        (d > 15 ? ` ${Math.round(d)} m` : '')
      add('p' + i, this.stage.players[i].root, 3.22, txt, bed ? 0 : link ? 1 : 3, 'friendly')
    }
    const nearest = [...w.enemies].sort(
      (a, b) => edgeRange(p.pos, a, s.vantage) - edgeRange(p.pos, b, s.vantage)
    )[0]
    for (let e of w.enemies) {
      const q = this.stage.foes.get(e.id)
      if (!q) continue
      const lock = target === e.id
      const d = Math.max(0, edgeRange(p.pos, e, s.vantage))
      const major = e.kind >= 20 && e.kind < 38
      if (d > (e.tow ? 69 : 46) && !e.charge && !lock) continue
      if (major && !lock) continue
      const cover = e.clear?.[s.vantage] === false
      const status =
        e.break_left > 0
          ? 'Stagger'
          : e.charge
            ? e.pattern?.replaceAll('_', ' ')
            : cover
              ? 'Obstructed'
              : guarded(e, p)
                ? 'Armour · Flank'
                : e.vulnerable
                  ? 'Exposed'
                  : e.mark
                    ? 'Marked'
                    : ''
      const tag =
        lock ||
        nearest?.id === e.id ||
        (e.charge && d < 32) ||
        e.kind >= 12 ||
        (e.hit && w.tick - e.hit < 55)
      const line =
        !e.grid || e.break_left
          ? ''
          : e.kind >= 47
            ? ' · Shield ' + e.grid[0] * 16 + '%'
            : e.aggro
              ? ' · Relay ' + (e.grid[1] / 30).toFixed(1) + 's'
              : ' · Powered'
      const name = scrub(n.enemies[e.kind]) + line
      const dialMarkup = e.vanes && tag && (e.aggro || d < 22 || lock) ? dial(e, p) : ''
      const open = tag ? e.state.findIndex((_, i) => conductive(s, e, i)) : -1
      const html = major
        ? `${icon('lock')} ${Math.ceil(d)} m`
        : `${dialMarkup}${lock ? icon('lock') : ''}<span class="health-name">${open < 0 ? '' : `<i class="open-charge" style="--tone:${affinities[open]}"></i>`}${tag ? name : '◆'}${lock ? ' · ' + Math.round(d) + ' m' : ''}</span>
        <span class="life"><b style="width:${(e.hp / e.max_hp) * 100}%"></b></span>
        ${tag ? `<span class="stability"><b style="width:${(e.stability / e.max_stability) * 100}%"></b></span>` : ''}
        ${status && tag ? `<span class="statement" style="color:${e.break_left || e.vulnerable ? '#ffe3a7' : e.mark ? '#99efed' : '#ffa792'}">${scrub(status)}</span>` : ''}`
      const lift = major ? q.pivot : Math.min(q.tall + 0.37, e.radius * 2.16 + 2.6)
      const priority =
        lock || (dialMarkup && d < 18)
          ? 0
          : nearest?.id === e.id || e.charge || dialMarkup
            ? 1
            : tag
              ? 2
              : 4
      add(
        'e' + e.id,
        e.contact?.[s.vantage] ?? q.root,
        e.hull ? 2.02 : lift,
        html,
        priority,
        'foe' + (tag ? '' : ' far') + (lock ? ' target' : '') + (dialMarkup ? ' armored' : '')
      )
    }
    if (w.stage.startsWith('day') && !s.settings.clean) {
      for (let site of s.info.sites) {
        if (!['rail', 'station', 'cache'].includes(site.kind) || w.cleared.includes(site.id)) continue
        const d = distance(site.pos, p.pos)
        if (d > 39) continue
        const ramp = d < 28 && deckEntry(p, site.pos)
        if (ramp && s.info.site_heights[site.id] > p.height + 4) {
          const txt = `${icon(site.kind)}<span>Bridge entrance · ${Math.round(distance(p.pos, ramp))} m</span>`
          add('site' + site.id, ramp, 2.1, txt, 3, 'site')
          continue
        }
        if (d < 4.98 || p.travel) continue
        if (site.to && d < 32) {
          const c = crossing(s.info, w, site)
          const label = c.alert ? '<b class="risk">' + c.alert + '</b>' : scrub(c.title)
          const str = `${icon('rail')}<span>${label} · ${Math.round(d)} m</span>`
          add('site' + site.id, site.pos, 3.22, str, 4, 'site')
          continue
        }
        const txt = `${icon(site.kind)}<span>${site.stock === 11 ? scrub(n.gear[11]) + ' × 1 · ' : d < 21 ? scrub(site.stock != null ? n.gear[site.stock] : n.sites[site.kind]) + ' · ' : ''}${Math.round(d)} m</span>`
        add('site' + site.id, site.pos, 4.02, txt, 4, 'site')
      }
    }
    if (s.beacon && w.stage !== 'final') {
      const waypoint = s.beacon
      add(
        'mark',
        waypoint,
        6.1,
        icon('signal') + Math.round(distance(p.pos, waypoint)) + ' m',
        2,
        'site waypoint'
      )
    }
    if (Math.abs(this.oldTick - w.tick) > 12 || this.oldTick > w.tick) this.hits = []
    if (s.settings.figures && this.oldTick !== w.tick && s.speed <= 3) {
      let index = 0
      for (let e of w.events) {
        const returnDrive = e.kind === 'evade' && e.refund != null
        if (!returnDrive && e.kind !== 'hit' && e.kind !== 'heal' && e.kind !== 'damage') continue
        if (e.agent !== s.vantage && e.kind !== 'hit') continue
        let pos = [e.x, e.y]
        if (distance(pos, p.pos) > 44) continue
        const base = e.kind === 'hit' ? Math.min(this.stage.foes.get(e.id)?.pivot ?? 1.67, 5) : 1.4
        const dx = ((e.tick * 47) % 7) / 3.5 - 1
        const html = returnDrive
          ? `<b style="color:#ffe796">+${e.refund} energy</b>`
          : `<b style="color:${e.guarded ? '#ffce84' : e.glancing ? '#bbcfda' : e.kind === 'heal' ? '#98ffcf' : e.kind === 'damage' ? '#ff9d6e' : e.punish ? '#ffe156' : colors[e.agent]}">${e.kind === 'heal' ? '+' : e.kind === 'damage' ? '−' : e.guarded ? '▥ ' : ''}${e.amount}</b>`
        this.hits.push({
          key: 'h' + e.tick + '-' + index++,
          pos: [e.x + dx, e.y],
          start: e.tick,
          base,
          html,
        })
      }
    }
    this.oldTick = w.tick
    this.hits = this.hits.filter((hit) => w.tick - hit.start < 19).slice(-14)
    for (let hit of this.hits) {
      add(hit.key, hit.pos, hit.base, hit.html, 5, 'figure')
      tags.at(-1).start = hit.start
    }
    tags.sort((a, b) => a.rank - b.rank)
    const keep = new Map()
    for (let tag of tags) {
      let node = this.previous.get(tag.key)
      if (!node) {
        node = document.createElement('div')
        this.el.append(node)
        this.size.observe(node)
      }
      if (node.markup !== tag.html) {
        node.innerHTML = tag.html
        node.markup = tag.html
      }
      node.className = 'tag ' + tag.cls
      tag.node = node
      this.previous.delete(tag.key)
      keep.set(tag.key, node)
    }
    for (let node of this.previous.values()) {
      this.size.unobserve(node)
      node.remove()
    }
    this.previous = keep
  }
  // In overhead view a plate or gantry can occlude a small chassis.
  // Retain its footprint and facing without cutting holes through every
  // machine between the camera and each of the three partners.
  track(s) {
    const { rig, camera, viewWidth, viewHeight, players } = this.stage
    const show = rig.mode === 'overview' && !s.uiHidden
    for (let i = 0; i < 3; i++) {
      const node = this.rings[i]
      if (!show) {
        node.hidden = true
        continue
      }
      const q = players[i],
        pilot = s.w.team[i]
      const center = this.subject.copy(q.root.position)
      center.y += 0.8
      const dist = center.distanceTo(camera.position)
      center.project(camera)
      node.hidden =
        center.z <= -1 || center.z >= 1 || Math.abs(center.x) > 0.97 || Math.abs(center.y) > 0.95
      if (node.hidden) continue
      const x = (center.x + 1) * viewWidth * 0.5,
        y = (1 - center.y) * viewHeight * 0.5
      const scale = clamp((viewHeight * 0.071) / dist, 0.62, 2.2)
      node.style.color = pilot.hp ? colors[i] : '#ff947c'
      node.style.opacity = i === s.vantage ? '1' : '.85'
      node.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%) scale(${scale},${scale * 0.87}) rotate(${Math.PI + rig.yaw - q.angle}rad)`
    }
  }
  draw(s) {
    this.track(s)
    const { camera, viewWidth, viewHeight } = this.stage,
      w = s.w
    let key = [w.tick, s.vantage, s.lock, s.beacon?.join(), this.stage.rig.mode, s.settings.figures].join(
      '/'
    )
    if (this.signature !== key) {
      this.signature = key
      this.collect(s)
    }
    if (this.layoutChanged) this.reserve()
    const area = this.reserved.slice()
    const v = this.subject
    for (let tag of this.list) {
      const { item, offset, node } = tag
      const time = tag.start != null ? clamp((s.tick - tag.start) / 19) : 0
      if (Array.isArray(item)) v.set(item[0], w.stage === 'final' ? 0 : floorAt(...item), item[1])
      else v.copy(item.position)
      v.y += offset + time * 2.03
      v.project(camera)
      let x = (v.x * 0.5 + 0.5) * viewWidth,
        y = (0.5 - v.y * 0.5) * viewHeight
      // Clamp the plate on a tall near target at the viewport's edge.
      // Its weapon may be fully visible even when its aerials extend above us.
      const near = tag.cls.startsWith('foe') && tag.rank < 2 && v.y < 2.15
      if (near) {
        // A mast can project far above the machine and to the side of
        // its actual carriage. Keep the plate over the visible hull.
        if (v.y > 0.98 && !Array.isArray(item)) {
          const at = v.copy(item.position)
          at.y += Math.min(3.3, 0.41 * offset)
          at.project(camera)
          x = (at.x * 0.5 + 0.5) * viewWidth
          y = Math.min(viewHeight * 0.166, (0.5 - at.y * 0.5) * viewHeight - 6)
        }
        y = Math.max(y, 74)
      }
      let hidden =
        !node.box || v.z >= 1 || v.z <= -1 || Math.abs(v.x) > 1.05 || (!near && v.y > 0.915) || v.y < -0.915
      if (!hidden) {
        const [width, height] = node.box
        let left = x - width * 0.5,
          right = left + width
        if (left < 3 || right > viewWidth - 3) hidden = true
        // Other markers yield to the pilot's target and disabled partners.
        // A high-priority plate can move down under the stage/boss header.
        const ceiling =
          tag.rank < 2 && near
            ? Math.max(tag.rank === 0 ? 110 : 76, viewHeight * (tag.rank === 0 ? 0.166 : 0.112))
            : tag.rank === 0
              ? 110
              : tag.rank === 1
                ? 76
                : 20
        const top = Math.max(height + 5, y - ceiling),
          bottom = Math.min(y + ceiling, viewHeight - 4)
        const overlaps = (_, a, b, z) => y >= a && y - height <= z
        const span = area.filter(([a, , b]) => right + 4 > a && left - 4 < b)
        const wanted = y
        let tries = 0
        while (tries++ < span.length + 1) {
          const rect = span.find((box) => overlaps(...box))
          if (!rect) break
          y = rect[1] - 2
        }
        if (y < top) {
          y = wanted
          tries = 0
          while (tries++ < span.length + 1) {
            const rect = span.find((box) => overlaps(...box))
            if (!rect) break
            y = rect[3] + height + 2
          }
        }
        if (y < top || y > bottom || Math.abs(y - wanted) > ceiling) {
          hidden = true
          // A close machine can sit behind a side panel on a rising road.
          // Try either edge of the obstruction before dropping its gauge.
          if (near) {
            const around = span
              .flatMap(([a, , b]) => [a - width / 2 - 6, b + width / 2 + 6])
              .sort((a, b) => Math.abs(a - x) - Math.abs(b - x))
            for (const cx of around) {
              if (
                Math.abs(cx - x) > Math.min(width * 1.07, viewWidth * 0.13) ||
                cx - width / 2 < 3 ||
                cx + width / 2 > viewWidth - 3
              )
                continue
              const edges = area.filter(([a, , b]) => cx + width / 2 + 4 > a && cx - width / 2 - 4 < b)
              y = Math.max(wanted, top)
              let n = 0
              while (n++ <= edges.length) {
                const rect = edges.find((box) => overlaps(...box))
                if (!rect) break
                y = rect[3] + height + 2
              }
              if (y > bottom) continue
              x = cx
              left = x - width / 2
              right = left + width
              hidden = false
              break
            }
          }
        }
        if (!hidden && tag.start == null) area.push([left, y - height, right, y])
      }
      // An off-screen label still needs layout. Otherwise the observer
      // cannot learn its actual width before it crosses the screen edge.
      if (node.masked !== hidden) {
        node.style.visibility = hidden ? 'hidden' : ''
        node.masked = hidden
      }
      if (!hidden) {
        if (time) node.style.opacity = clamp((1 - time) * 3).toFixed(2)
        // A state, range or status can lengthen a line in the same frame.
        // Clamp the live box through that one observer notification.
        const left = `${Math.round(x)}px - 50%`,
          top = `${Math.round(y)}px - 100%`
        node.style.transform = `translate3d(clamp(3px,${left},${viewWidth - 3}px - 100%),clamp(3px,${top},${viewHeight - 3}px - 100%),0)`
      }
    }
  }
}
