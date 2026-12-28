// Warnings use the same rounded team telemetry a policy receives. They do
// not predict the next decision, impact mitigation or the chosen target.
import { crossing } from './refraction.js'
const distance = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1])
export function guarded(h, team, seat) {
  if (!h.screen || h.screen[0] === seat) return false
  const [shield, cross] = h.screen,
    p = team[seat]
  if (!p.hp || Math.abs(team[shield].height - p.height) > 4) return false
  const dx = h.b[0] - h.a[0],
    dz = h.b[1] - h.a[1]
  const length = Math.hypot(dx, dz) || 1
  const x = p.pos[0] - cross[0],
    z = p.pos[1] - cross[1]
  if (dx * x + dz * z < 0.8 * length) return false
  const k = Math.min(1, ((p.pos[0] - h.a[0]) * dx + (p.pos[1] - h.a[1]) * dz) / (length * length))
  return Math.hypot(p.pos[0] - h.a[0] - k * dx, p.pos[1] - h.a[1] - k * dz) <= h.radius
}
export function chainPath(h, point) {
  const x = h.b[0] - h.a[0],
    z = h.b[1] - h.a[1]
  const u = Math.max(
    0,
    Math.min(1, ((point[0] - h.a[0]) * x + (point[1] - h.a[1]) * z) / Math.max(0.0001, x * x + z * z))
  )
  return distance(point, [h.a[0] + x * u, h.a[1] + z * u])
}
export function receiver(h, team) {
  let who = -1,
    r = h.inner
  for (const [i, p] of team.entries()) {
    if (!p.hp || p.invuln || p.stagger || p.lift + p.drop >= 0.68 || p.travel) continue
    const d = distance(p.pos, h.a)
    if (d < r || (d === r && who < 0)) {
      who = i
      r = d
    }
  }
  return who
}
export function circuit(h, team) {
  return team.flatMap((p, i) =>
    p.hp && p.lift + p.drop < 0.68 && !p.invuln && !p.travel && distance(p.pos, h.a) <= h.radius ? [i] : []
  )
}
// Public advice follows the part that is moving. Delay the second
// instruction until the first motion has resolved to avoid contradictory cues.
export function changeCue(e) {
  if (!e?.change) return ''
  const age = 77 - e.change
  switch (e.kind) {
    case 20:
      return 'Mirrors opening · cross sweep'
    case 21:
      return age < 44 ? 'Iris closing · find the gap' : 'Iris reversing · leave the ring'
    case 22:
      return 'Three mirrors · staggered fire'
    case 23:
      return 'Cutters up · follow the first row'
    case 24:
      return 'Pumps reversing · inward wave'
    case 25:
      return age < 46 ? 'Rotor turning · find calm air' : 'Reverse gust · switch sides'
    case 26:
      return age < 52 ? 'Twin dies · draw them away' : 'Second die · low impact follows'
    case 27:
      return age < 56 ? 'Twin chains · move behind' : 'Capstan closing · clear the hub'
    case 28:
      return age < 51 ? 'Vents flaring · cross the gaps' : 'Outer ring burning · move in'
    case 29:
      return age < 56 ? 'Barriers rising · move inside' : 'Clear the middle lane'
    case 30:
      return 'Wheels released · cross the rails'
    case 31:
      return age < 46 ? 'First relay · pair in blue' : 'Switch relays · pair again'
    case 32:
      return age < 48 ? 'Armour ejecting · avoid the plates' : 'Chassis venting · low wave'
    case 33:
      return 'Live links · stagger a satellite'
    case 34:
      return age < 47 ? 'Shell opening · clear the outer ring' : 'Core discharging · low wave'
    case 35:
      return age < 46 ? 'Losing lift · clear the keel' : 'Crash landing · low wave'
    case 36:
      return age < 47 ? 'Magnetic draw · brace or evade' : 'Furnace exposed · move out'
    case 37:
      return age < 55 ? 'Supports falling · find a gap' : 'Vault releasing · low wave'
    default:
      return 'Reconfiguring'
  }
}
// Resolve overlapping ground warnings in *contact* order. These are
// conditional arrival times at the current position, independent of a
// queued dodge or the pilot's future movement. Sweeps, moving annuli,
// guided weapons and shared warnings have their own presentation.
function inPath(h, p) {
  const d = distance(p, h.a)
  switch (h.shape) {
    case 'line':
      return chainPath(h, p) <= h.radius
    case 'disk':
    case 'low':
      return d <= h.radius
    case 'fan':
      return d <= h.radius && (p[0] - h.a[0]) * h.b[0] + (p[1] - h.a[1]) * h.b[1] >= h.inner * d
    case 'ring':
      return d >= h.inner && d <= h.radius
    default:
      return false
  }
}
function entry(h, p) {
  if (!['rush', 'crossing'].includes(h.pattern) || h.shape !== 'line') return h
  // A charging chassis occupies the swept segment between two physics
  // frames, so round the first intersection up to the next whole tick.
  const x = h.b[0] - h.a[0],
    z = h.b[1] - h.a[1],
    r = Math.hypot(x, z)
  if (r < 0.01) return h
  const u = p[0] - h.a[0],
    v = p[1] - h.a[1]
  const lead = (u * x + v * z) / r,
    lateral = (u * z - v * x) / r
  const delta = Math.max(0, lead - Math.sqrt(Math.max(0, h.radius ** 2 - lateral ** 2)))
  return { ...h, impact: h.impact + Math.ceil(((h.end - h.impact) * delta) / r - 1e-5) }
}
const seconds = (ticks) => (Math.ceil(ticks / 3) / 10).toFixed(1) + 's'
// The chassis windup can finish between two actual releases. Count to
// the upcoming release on this windup. Contact at the current position
// (including a moving wave or a rush) is a separate, local calculation.
export function attackCue(e, w) {
  if (!e.pattern) return ''
  const name = e.pattern.replaceAll('_', ' ')
  let release = null
  for (const h of w.hazards) {
    if (h.source !== e.id || h.pattern !== e.pattern || h.start !== e.timing?.[0] || h.impact <= w.tick)
      continue
    if (!release || h.impact < release.impact) release = h
  }
  if (!release) return e.charge ? name : ''
  const label = release.pattern === 'tractor' ? (release.pull > 0 ? 'Tractor pull' : 'Tractor burst') : name
  return label + ' · ' + seconds(release.impact - w.tick)
}
const liftReady = (p) => !(p.busy || p.stagger || p.cd?.[5] || p.energy < p.cost?.[5])
const labels = { low: 'Low wave', fan: 'Sweep', line: 'Lane', disk: 'Burst', ring: 'Ring' }
export function arriving(w, slot) {
  const p = w.team[slot]
  if (!p.hp || p.travel) return null
  let first, second
  for (const source of w.hazards) {
    const h = entry(source, p.pos)
    if (
      h.impact <= w.tick ||
      h.impact > w.tick + 47 ||
      h.sweep ||
      h.front ||
      h.haul ||
      h.pattern === 'tension' ||
      h.guide?.[1] > w.tick ||
      !inPath(h, p.pos) ||
      guarded(h, w.team, slot)
    )
      continue
    if (!first || h.impact < first.impact) {
      second = first
      first = h
    } else if (h.impact !== first.impact && (!second || h.impact < second.impact)) {
      second = h
    } else if (h.impact === first.impact && first.shape === 'low') first = h
  }
  if (!first || first.impact - w.tick > 32) return null
  const stamp = (h) =>
    (h.pattern === 'tractor' && h.pull > 0
      ? 'Pull'
      : h.pattern === 'rush'
        ? 'Rush'
        : h.pattern === 'crossing'
          ? 'Wheel'
          : h.pattern === 'blowdown' && h.shape === 'fan'
            ? 'Steam'
            : labels[h.shape]) +
    ' ' +
    seconds(h.impact - w.tick)
  if (second) return stamp(first) + '  ›  ' + stamp(second)
  if (first.shape === 'low') {
    const lead = first.impact - w.tick
    return lead > 17 ? stamp(first) : lead >= 5 && liftReady(p) ? 'Low wave · jump now' : stamp(first)
  }
  return null
}
export function alerts(w, slot) {
  const p = w.team[slot]
  if (!p.hp) return {}
  let pool = null,
    link = null,
    low = null,
    cover = null,
    guide = null,
    winch = null,
    broadside = null,
    front = null,
    tension = null,
    haul = null,
    lens = null
  for (const h of w.hazards) {
    const d = distance(p.pos, h.a)
    if (h.pattern === 'lens' && h.impact > w.tick) {
      const axis = Math.atan2(p.pos[1] - h.a[1], p.pos[0] - h.a[0])
      const rear = (Math.round((axis * 6) / Math.PI) + 12) % 12 === h.port
      const covered = Math.cos(axis - (h.port * Math.PI) / 6) <= -h.inner && d <= h.radius
      const seconds = ((h.impact - w.tick) / 30).toFixed(1) + 's'
      lens = {
        hot: covered,
        text:
          (rear
            ? w.tick < h.start + 9
              ? 'Blue contact opening'
              : 'Primary on the blue return'
            : covered
              ? 'Lens charging · leave the arc'
              : 'Flank to the blue return') +
          ' · ' +
          seconds,
      }
    }
    if (h.haul) {
      const [a, b, lock] = h.haul
      const centre = w.enemies.find((e) => e.id === h.source)?.pos
      const engaged = centre && chainPath(h, centre) <= h.inner
      if (w.tick < lock) {
        const secs = ((lock - w.tick) / 30).toFixed(1) + 's'
        if (a === slot || b === slot)
          haul = {
            ready: engaged,
            text: engaged ? 'Spindle caught · hold for ' + secs : 'Pull chain across hub · ' + secs,
          }
        else
          haul = {
            ready: engaged,
            text: engaged
              ? 'Spindle caught · prepare to strike'
              : 'Chain on ' +
                [a, b]
                  .filter((i) => i != null)
                  .map((i) => String(i + 1).padStart(2, '0'))
                  .join(' + '),
          }
      } else if (chainPath(h, p.pos) < h.radius + 3) {
        haul = { text: w.tick < h.impact ? 'Chain locked · evade across' : 'Hot iron · leave the line' }
      }
    }
    if (h.pattern === 'tension' && h.shape === 'line') {
      const hook = w.hazards.find(
        (v) => v.pattern === 'tension' && v.shape === 'low' && v.source === h.source
      )
      const marked = w.team.findIndex((q) => q.tether?.[0] != null && q.tether[0] === h.feed)
      if (hook && w.tick < hook.impact && distance(p.pos, hook.a) < hook.radius + 1.5) {
        tension = hook.impact - w.tick > 15 ? 'Clamp rising · leave or jump' : 'Jump the clamp'
      } else if (p.tether) {
        tension = h.impact - w.tick > 14 ? 'Caught · break the clamp' : 'Caught · time an evade'
      } else if (marked >= 0) {
        tension = 'Break the clamp · free ' + String(marked + 1).padStart(2, '0')
      } else if (h.radius > 5) tension = 'Rolling vault · clear its path'
      else if (h.feed != null) tension = 'Break the clamp or clear the roots'
    }
    if (h.front) {
      const [first, last] = crossing(h, p.pos)
      if (first <= last && w.tick <= last && (!front || first < front.date)) {
        const lead = first - w.tick
        const direction = h.front[0] < h.front[1] ? 'outbound' : 'inbound'
        const label =
          (h.pattern === 'recoil'
            ? 'Shockwave '
            : h.pattern === 'sluice'
              ? 'Sluice '
              : h.pattern === 'drawdown'
                ? 'Water '
                : h.echo
                  ? 'Rebound '
                  : 'Pulse ') + direction
        const cue =
          lead <= 0
            ? 'Crossing'
            : lead < 3 || !liftReady(p)
              ? 'Arrives in ' + seconds(lead)
              : lead <= 15
                ? 'Jump now'
                : 'Jump in ' + seconds(lead - 11)
        front = { date: first, echo: h.echo, text: label + ' · ' + cue }
      }
      continue
    }
    if (h.sweep && d < distance(h.a, h.b) + h.radius && w.tick < h.end) {
      const count = w.hazards.filter((q) => q.sweep && q.source === h.source && q.start === h.start).length
      winch = h.beam
        ? count > 1
          ? 'Crossing beams · evade or screen'
          : 'Rotating beam · pass behind'
        : count > 2
          ? 'Rotating chains · follow the gap'
          : 'Closing winches · pass behind'
    }
    if (h.pattern === 'blowdown' && w.tick < h.impact && h.shape !== 'low') {
      if (h.shape === 'fan')
        broadside = d < h.radius ? 'Steam release · clear the cone' : 'Steam vent opening'
      if (h.shape === 'disk' && !broadside && d < h.radius + 3) broadside = 'Pressure burst · move away'
    }
    if (h.pattern === 'broadside' && w.tick < h.impact) {
      if (h.feed != null) broadside = 'Break a battery to cut the blue feed'
      else if (!broadside)
        broadside = w.enemies.some((e) => e.id === h.source && e.phase === 2)
          ? 'Both flanks armed · cross the gaps'
          : 'Broadside · clear the lane'
    }
    if (h.guide && h.impact > w.tick && (!guide || guide.impact > h.impact)) {
      const [who, lock] = h.guide
      const tracking = lock > w.tick
      const own = who === slot
      const name = own ? 'you' : 'pilot ' + String(who + 1).padStart(2, '0')
      let text = tracking
        ? 'Tracking ' + name + ' · locks in ' + ((lock - w.tick) / 30).toFixed(1) + 's'
        : own
          ? h.shape === 'disk'
            ? 'Shell locked · leave the circle'
            : 'Aim fixed · clear the lane'
          : 'Aim fixed on ' + name
      let ready = false
      if (h.pattern === 'tripline') {
        const near = chainPath(h, p.pos) <= h.radius
        const melee = p.class < 2 && near
        if (tracking) text = h.feed != null ? 'Second cable on ' + name : 'Spool tracking ' + name
        else if (melee && h.impact - w.tick >= (p.class === 0 ? 1 : 5))
          text = p.class === 0 ? 'Face the spool · brace to cut' : 'Face the spool · slash to cut'
        else if (near) text = 'Cable locked · move sideways'
        else text = h.feed != null ? 'Return locked · break a spool' : 'Cable locked · stay clear'
      }
      if (h.pattern === 'backfeed') {
        const holder = receiver(h, w.team)
        const within = Math.ceil(Math.max(0, d - h.inner))
        const time = ((h.impact - w.tick) / 30).toFixed(1) + 's'
        if (holder === slot) {
          text = 'Grounding · stay in blue for ' + time
          ready = true
        } else if (holder >= 0) {
          text = 'Pilot ' + String(holder + 1).padStart(2, '0') + ' grounding · ' + time
          ready = true
        } else if (within <= (h.impact - w.tick) * 0.34 + 1) {
          text = within ? 'Intercept in blue · ' + within + ' m · ' + time : 'Land in blue · ' + time
        } else text = tracking ? 'Wreck tracking ' + name + ' · ' + time : 'Wreck locked · clear the lane'
      }
      guide = { tracking, who, impact: h.impact, text, ready }
    }
    if (h.impact > w.tick && h.screen && guarded(h, w.team, slot))
      cover = { seat: h.screen[0], pattern: h.pattern }
    if (h.shape === 'pool' && d <= h.radius && h.impact <= w.tick && h.impact + 90 >= w.tick) {
      const next = Math.ceil((w.tick - h.impact) / 18) * 18 + h.impact
      if (!pool || pool.next > next) pool = { hazard: h, next, depth: Math.ceil(h.radius - d) }
    } else if (h.shape === 'share' && h.impact > w.tick && d < 33 && (!link || h.impact < link.impact)) {
      const members = circuit(h, w.team)
      const mark = h.bound != null ? String(h.bound + 1).padStart(2, '0') : 'the ring'
      let joined = members.includes(slot)
      let text
      if (members.length >= 2 && joined) text = 'Linked · stay grounded'
      else if (members.length >= 2 && d > 18) text = 'Crew linked · stay clear'
      else if (h.bound === slot) text = 'Group in blue or evade'
      else if (d <= h.radius) text = 'Stay grounded in blue'
      else text = `Join ${mark} in blue · ${Math.ceil(d - h.radius)} m`
      link = { text, members, joined, impact: h.impact }
    } else if (
      h.shape === 'low' &&
      d <= h.radius &&
      h.impact > w.tick &&
      h.impact - w.tick <= 32 &&
      (!low || low.impact > h.impact)
    )
      low = h
  }
  const dock = w.enemies?.find((e) => e.vent)
  let vent = null
  if (dock) {
    const [valve, r, end] = dock.vent
    const aligned = distance(dock.contact[slot], valve) <= r
    const time = ((end - w.tick) / 30).toFixed(1) + 's'
    vent = aligned ? 'Vent exposed · strike for ' + time : 'Open vent · flank to blue · ' + time
  }
  return {
    pool,
    link,
    low,
    cover,
    guide,
    winch,
    broadside,
    front,
    tension,
    haul,
    lens,
    vent,
    arrivals: arriving(w, slot),
  }
}
