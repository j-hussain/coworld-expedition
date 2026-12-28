import {
  icon,
  colors,
  affinities,
  n,
  scrub,
  keycap,
  kitCount,
  two,
  channel,
  classMark,
  label,
} from './marks.js'
import { moduleIcon, alloy } from './modules.js'
import { nextLevel } from '../loadout.js'
import { kitReason, transfer, proximity } from '../transfer.js'
import { distance } from '../camera.js'
import { offers } from './hud.js'

function row(s, slot, index) {
  const w = s.w,
    p = w.team[slot],
    item = p.gear[index]
  const own = s.slot === slot
  if (item == null) return `<div class="empty-socket">${two(index + 1)} · Open</div>`
  const tune = p.gear.find((k) => k < 3) === item
  const select = own && s.canPilot && s.socketChoice != null
  const picked = select && s.socketChoice === index
  const details = `${moduleIcon(item)}<span><strong>${scrub(n.gear[item])}</strong>
      ${item < 3 ? `<em>${tune ? 'Primary' : 'Guard'}</em>` : ''}
      ${picked ? '<em>Replace</em>' : ''}
      <small>${scrub(n.gearNotes[item])}</small></span>`
  const itemInfo = select
    ? `<button data-cmd="replace" data-val="${index}" class="device" aria-pressed="${picked}" title="Select this socket for replacement">${details}</button>`
    : `<div class="device">${details}</div>`
  const buttons =
    s.canPilot && own
      ? w.team
          .map((q, j) => {
            if (j === slot) return ''
            const { mode, blocked, trade } = transfer(w, slot, j, index)
            const target = scrub(s.names[j])
            const action = trade ? 'For ' + scrub(n.gear[trade.item]) : mode + ' to ' + target
            return `<button class="pass-item" style="--recipient:${colors[j]}" data-cmd="give" data-val="${index * 3 + j}" title="${blocked || action}" ${blocked ? 'disabled' : ''}>${blocked === 'Installed' || blocked === 'Pending' ? blocked : mode} ${two(j + 1)}</button>`
          })
          .join('')
      : ''
  return `<div class="device-row" style="--alloy:${alloy(item)}">${itemInfo}${buttons}</div>`
}
function toolkit(s) {
  const { team } = s.w,
    p = team[s.slot]
  const buttons = s.canPilot
    ? team
        .map((q, j) => {
          if (j === s.slot) return ''
          const reason = kitReason(p, q)
          return `<button class="pass-item" style="--recipient:${colors[j]}" data-cmd="supply" data-val="${j}" ${reason ? 'disabled' : ''} title="${reason || 'Give one kit to ' + scrub(s.names[j])}">${reason === 'Full' ? 'Full' : 'Give'} ${two(j + 1)}</button>`
        })
        .join('')
    : ''
  return `<div class="device-row toolkit"><div class="device">${icon('repair')}
    <span><strong>Repair kits</strong><em>${p.kits} of 4</em>
       <small>Stay within 9 m for 0.4 s to pass one kit.</small></span></div>${buttons}</div>`
}
function rack(s, i) {
  const w = s.w,
    p = w.team[i],
    q = w.team[s.slot]
  const own = i === s.slot,
    issue = own ? '' : proximity(q, p)
  const tone = channel(s.info, p, 0),
    boost = p.gear.includes(tone)
  const match = tone === s.info.weakness
  const channelName = scrub(n.affinities[tone])
  const power = match ? (boost ? 30 : 12) : 0
  const fire = `<span class="frequency" style="--tune:${affinities[tone]}" title="Primary and signature affinity">${channelName}${power ? ' +' + power + '%' : ''}</span>`
  const title = `<div class="manifest-head">
      ${icon(classMark(p.class))}
      <div><strong>${two(i + 1)} &nbsp;${scrub(s.names[i])}</strong>
      <span>${scrub(n.classes[p.class])} · ${kitCount(p.kits)}</span></div>
      <div>${fire}
      ${own ? `<span data-crew-hp="${i}"></span>` : `<span class="${issue ? '' : 'near'}"><b data-crew-range="${i}"></b> · ${issue || 'In reach'}</span>`}</div>
    </div>`
  let pending = ''
  if (p.trade) {
    const { from, item } = p.trade
    pending = `<div class="pending">
      ${two(from + 1)} offers ${scrub(n.gear[item])} · <b data-trade-left="${i}"></b>${own && s.canPilot ? ' · Choose a module to swap' : ''}
    </div>`
  }
  const devices = [0, 1, 2].map((k) => row(s, i, k)).join('')
  return `<div class="rack ${own ? 'main-rack' : 'partner-rack'}" style="--member:${colors[i]}">
    ${title}${pending}${own ? toolkit(s) : ''}<div class="devices">${devices}</div>
    ${own ? '<div class="rack-time" data-transfer-time></div>' : ''}</div>`
}
export function pack(s) {
  const p = s.w.team[s.slot]
  const next = nextLevel(s.w.level),
    need = s.info.weakness
  const hint = s.canPilot
    ? 'Within 9 m you can give a module or offer an 8 s exchange to a full rack.'
    : 'Select another seat in the field to examine its rack.'
  return `<div class="inventory-title">
    <div><div class="cap">Shared level ${two(s.w.level)} · ${s.w.xp} XP ${next ? ' / ' + next : ''}</div>
    <h2>Crew equipment</h2></div>
    <div class="goal" style="--tune:${affinities[need]}">
      ${icon('boss' + s.boss)}
      <span><small>${scrub(n.enemies[32 + s.boss])}</small><strong>${scrub(n.affinities[need])} weakness</strong></span>
    </div>
  </div>
  <div class="inventory-body">
    <div><div class="cap rack-type">${s.watching ? 'Observed' : 'Your'} rack</div>
       ${rack(s, s.slot)}
       ${p.offer ? `<div class="gear-offer">${offers(p, !s.canPilot, s.socketChoice)}</div>` : ''}
       <p class="inventory-hint">${hint}</p>
    </div>
    <div><div class="cap rack-type">Partners</div>
       ${s.w.team.map((q, j) => (j === s.slot ? '' : rack(s, j))).join('')}
    </div>
  </div>
  <div class="kit-legend">
    <p>The first core tunes primary and signature attacks. E and Q keep their original affinity. All installed cores reduce matching damage by 22%. Matching a weakness adds 12% power, or 30% with that core.</p>
    <button class="secondary" data-cmd="close">Return ${keycap('I')}</button>
  </div>`
}
// Keep numeric readings independent of the buttons. A changing distance
// or clock must not replace the control between pointer down and release.
export function readings(el, s) {
  const w = s.w,
    p = w.team[s.slot]
  for (const node of el.querySelectorAll('[data-crew-range]')) {
    const q = w.team[+node.dataset.crewRange]
    label(node, Math.ceil(distance(p.pos, q.pos)) + ' m')
  }
  for (const node of el.querySelectorAll('[data-crew-hp]')) {
    const q = w.team[+node.dataset.crewHp]
    label(node, q.hp + ' / ' + q.max_hp)
  }
  for (const node of el.querySelectorAll('[data-trade-left]')) {
    const q = w.team[+node.dataset.tradeLeft]
    if (q.trade) label(node, Math.ceil((q.trade.until - w.tick) / s.info.hz) + ' s')
  }
  label(
    el.querySelector('[data-transfer-time]'),
    p.gift_cd ? 'Transfer ready in ' + (p.gift_cd / s.info.hz).toFixed(1) + ' s' : ''
  )
}
