// An independent escort policy, written against the wire protocol.
// Run with Node 24. No imported dependencies or shared files.
const socket = new WebSocket(process.env.COWORLD_PLAYER_WS_URL)
const send = (message) => socket.send(JSON.stringify(message))
let selected = false

function decide({ world: w, slot }) {
  const me = w.team[slot]
  if (!me.hp) return {}
  const distance = ([x, z]) => Math.hypot(x - me.pos[0], z - me.pos[1])
  const direction = ([x, z]) => {
    const length = Math.max(1, distance([x, z]))
    return [(x - me.pos[0]) / length, (z - me.pos[1]) / length]
  }
  const action = {}
  if (me.offer) {
    const pick = me.offer.findIndex((item) => !me.gear.includes(item))
    action.choose = me.gear.length < 3 && pick >= 0 ? pick : 2
  }
  const free = !me.busy && !me.stagger && !me.travel
  if (free && me.kits && me.hp < me.max_hp * 0.45 && !me.cd[6]) {
    return { ...action, op: 'repair' }
  }

  // Follow the lowest numbered surviving teammate. Stay ahead of the storm.
  const escort = w.team.find((p, i) => i !== slot && p.hp)
  const flee = w.storm.closing && distance(w.storm.center) > w.storm.radius * 0.65
  const destination = flee || !escort ? w.storm.center : escort.pos
  if (distance(destination) > 6) {
    action.move = direction(destination)
    action.sprint = me.energy > 55
  }
  if (flee || !free) return action

  // Prefer the nearest clear shot. Reserve enough energy for an evasion.
  const reach = (foe) => (foe.contact ? distance(foe.contact[slot]) : distance(foe.pos) - foe.radius)
  const target = w.enemies.filter((e) => e.clear[slot] && !e.change).sort((a, b) => reach(a) - reach(b))[0]
  if (!target) return action
  const range = reach(target)
  const [x, z] = direction(target.contact?.[slot] ?? target.pos)
  if (
    !me.cd[4] &&
    me.energy >= me.cost[4] &&
    w.hazards.some((h) => h.impact <= w.tick + 7 && h.end > w.tick && distance(h.a) <= h.radius + 1)
  ) {
    return { ...action, op: 'dodge', move: [-z, x] }
  }
  if (range < 8) action.move = [-x, -z]
  if (range > 21) action.move = [x, z]
  const options = [
    ['ultimate', 3, 32],
    ['skill', 2, 16],
    ['secondary', 1, 28],
    ['primary', 0, 23],
  ]
  for (const [op, index, reach] of options) {
    if (!me.cd[index] && range <= reach && me.energy >= me.cost[index] + me.cost[4]) {
      return { ...action, op, target: target.id }
    }
  }
  return action
}

socket.onmessage = ({ data }) => {
  const m = JSON.parse(data)
  if (m.type === 'selection' && !selected) {
    selected = true
    send({ class: 3, ready: true }) // Artillerist
  } else if (m.type === 'observation') {
    send({ tick: m.world.tick, action: decide(m) })
  } else if (m.type === 'final') {
    console.log('Shared score', m.results.scores[0])
    socket.close()
  }
}
socket.onerror = () => {
  console.error('Player connection failed')
  process.exitCode = 1
}
