// Twelve switchable armour sectors. Bodies can turn independently below
// the shutter ring. Positive bearings go from east towards south.
import { batch } from './ordnance.js'
import { PI, BRASS, BLADE, GLOW, ENAMEL, smooth } from './form.js'
import { iron, black, bronze, gold } from './architecture.js'

function bearing(e, p) {
  return Math.round((Math.atan2(p.pos[1] - e.pos[1], p.pos[0] - e.pos[0]) * 6) / PI)
}
export function guarded(e, p) {
  return !!(e.vanes & (1 << ((12 + bearing(e, p)) % 12)))
}

// Pilot-relative, looking in from the notch at the bottom. A pilot on
// the south side sees the eastern shutter on the right. Whole sectors
// keep the notch locked to what a shot from this bearing would strike.
export function dial(e, p, port = -1) {
  if (!e.vanes) return ''
  const here = bearing(e, p)
  let sectors = ''
  for (let i = 0; i < 12; i++) {
    const sector = (12 + i + here) % 12
    const covered = e.vanes & (1 << sector)
    if (port === sector) {
      sectors +=
        '<path transform="rotate(' + i * 30 + ')" d="M-2.66 10.7h5.32" stroke="#7cfff5" stroke-width="6"/>'
      continue
    }
    sectors +=
      '<path transform="rotate(' +
      i * 30 +
      ')" d="M-2.42 10.7h4.84" stroke="' +
      (covered ? '#ffba53' : '#9dd8e4') +
      '" stroke-width="' +
      (covered ? '4.1' : '1.28') +
      '"/>'
  }
  return (
    '<svg class="sectors" viewBox="-17 -16 34 34" aria-label="Armour bearings"><circle r="14.6" fill="#0d151cda"/>' +
    sectors +
    '<circle r="2.9" fill="#ffeec8"/><path d="M0 7l4 10h-8z" stroke="#2b2530" fill="#fff"/></svg>'
  )
}

function lamella(b) {
  // Hull-side torsion arm, recessed sockets and a chamfered steel door.
  b.beam([0, 0.175, 0.43], [0, 0.31, 1.012], 0.178, 0.127, iron, BRASS)
  b.disk([0, 0.41, 0.962], 0.157, 0.32, bronze, BRASS, 9, 'x')
  const panel = [
    [-0.243, 0.111],
    [-0.141, 0.04],
    [0.143, 0.04],
    [0.243, 0.111],
    [0.24, 0.51],
    [0.163, 0.61],
    [-0.163, 0.61],
    [-0.24, 0.51],
  ]
  b.plate(panel, 0.956, 0.134, black, BRASS, 0.11)
  b.plate(
    panel.map(([x, y]) => [x * 0.982, y + 0.026]),
    1.025,
    0.074,
    bronze,
    BRASS,
    0.109
  )
  b.plate(
    panel.map(([x, y]) => [x * 0.921, y * 0.91 + 0.057]),
    1.059,
    0.084,
    0x476175,
    ENAMEL,
    0.135
  )
  b.block([0, 0.31, 1.113], [0.46, 0.087, 0.024], black, BRASS, 0.1)
  b.block([0, 0.32, 1.129], [0.434, 0.028, 0.018], 0xffac49, GLOW)
  for (const sign of [-1, 1]) {
    b.beam([0.225 * sign, 0.46, 1.102], [0.132 * sign, 0.596, 1.103], 0.041, 0.052, gold, BLADE)
    b.block([0.174 * sign, 0.172, 1.105], [0.074, 0.19, 0.062], bronze, BRASS, 0.083, 0.83)
    b.disk([0.176 * sign, 0.175, 1.142], 0.025, 0.026, iron, BRASS, 7, 'z')
  }
  b.block([0, 0.618, 1.027], [0.318, 0.046, 0.153], iron, BRASS, 0.12)
  b.block([0, 0.625, 1.131], [0.297, 0.032, 0.069], 0xffb956, GLOW)
  b.disk([0, 0.423, 1.114], 0.082, 0.06, gold, BRASS, 6, 'z')
  b.disk([0, 0.423, 1.149], 0.052, 0.053, black, BRASS, 6, 'z')
  b.disk([0, 0.423, 1.177], 0.028, 0.03, 0xffbf65, GLOW, 6, 'z')
}

export function shutterRing(root, armature, prepare) {
  const rack = batch({ root, armature }, 12 * 12, lamella)
  rack.mesh.name = 'escort shutters'
  prepare?.(rack.mesh)
  const masks = new Map()
  return function update(w, tick, foes, cut) {
    rack.start()
    if (cut || !w.stage.startsWith('day')) masks.clear()
    for (const e of w.enemies) {
      if (!e.vanes || e.kind === 34) {
        masks.delete(e.id)
        continue
      }
      const p = foes.get(e.id)?.root.position
      if (!p) continue
      let row = masks.get(e.id)
      if (!row) {
        row = new Float32Array(12).fill(-100)
        masks.set(e.id, row)
      }
      for (let n = 0; n < 12; n++) {
        if (!(e.vanes & (1 << n))) {
          row[n] = -1
          continue
        }
        // Snap upwards out of the rail as power reaches this sector.
        if (row[n] === -1) row[n] = tick
        const rise = 0.56 + 0.44 * smooth(0, 4.5, tick - row[n])
        rack.put(p.x, p.y + 0.17, p.z, PI / 2 - (n * PI) / 6, [e.radius, e.radius * rise, e.radius])
      }
    }
    rack.end()
  }
}
