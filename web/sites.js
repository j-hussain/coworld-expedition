import {
  Form,
  group,
  zero,
  PI,
  TAU,
  around,
  random,
  plus,
  BRASS,
  GLOW,
  STONE,
  FIRE,
  GLASS,
} from './form.js'
import { position, region, floorAt } from './ground.js'
import { iron, bronze, black, boulder, pennant, standard } from './monuments.js'

import { station, cradle, cache, magazine, present } from './service.js'
import { rail, induction } from './induction.js'
import { connections, relay } from './grid.js'

export const tones = [0xff6226, 0x49daff, 0xe8ac61]
function canister(b, r, h, c) {
  b.lathe(
    zero,
    [
      [0.94 * r, 0],
      [r, h * 0.09],
      [r, h * 0.28],
      [0.8 * r, h * 0.4],
      [0.75 * r, h * 0.84],
      [0.6 * r, h],
      [0, h],
    ],
    [iron, bronze, black, c, bronze, black],
    [BRASS, BRASS, BRASS, GLASS, BRASS, BRASS],
    10
  )
  for (let j = 0; j < 6; j++)
    b.at(zero, (j * TAU) / 6, () => {
      b.block([0, 0.63 * h, 0.78 * r], [0.13 * r, 0.49 * h, 0.19 * r], bronze, BRASS)
      b.block([0.13 * r, 0.63 * h, 0.76 * r], [0.091 * r, 0.28 * h, 0.07 * r], c, GLOW)
    })
}
function camp(base, mobile, color, rng, site, r) {
  let [x, z] = site.pos
  // Exposed pressure lines and service lamps mark a camp's attunement.
  for (let j = 0; j < 6; j++) {
    let a = (j * TAU) / 6 + site.id * 0.71
    const p = around(a, 14.4 + rng() * 1.4)
    p[1] = floorAt(x + p[0], z + p[2]) - floorAt(x, z)
    base.at(p, a + PI, () => {
      const h = 2.29 + rng() * 2.61
      base.block([0, 0.14, 0], [1.53, 0.51, 1.22], boulder[r], STONE, 0.17)
      base.beam([0, 0, 0], [0, h, 0.31], 0.41, 0.4, iron, BRASS, 0.47)
      if (j % 2) {
        base.at([0, 0.29, 0], 0, () => canister(base, 0.53, 1.15, color))
      } else {
        pennant(base, [0.74, h - 0.16, 0.37], 1.7, h * 0.73, standard[r], rng)
        base.ring([0, h - 0.21, 0.39], 0.61, 0.11, 0.16, bronze, BRASS, 14, 'z')
      }
      mobile.block([0, h - 0.075, 0.31], [0.23, 0.51, 0.24], color, GLOW)
    })
  }
  for (let j = 0; j < 24; j++) {
    let a = (j * TAU) / 24,
      arc = ((j + 0.85) * TAU) / 24
    function point(v, d) {
      let p = around(v, d)
      p[1] = floorAt(x + p[0], z + p[2]) - floorAt(x, z) + 0.065
      return p
    }
    let u = point(a, 13.6),
      v = point(arc, 13.6)
    base.beam(u, v, 0.27, 0.26, bronze, BRASS)
    mobile.beam(plus(u, [0, 0.135, 0]), plus(v, [0, 0.135, 0]), 0.07, 0.08, color, GLOW)
  }
  mobile.disk([0, 0.024, 0], 1.82, 0.064, iron, BRASS, 15)
  mobile.ring([0, 0.156, 0], 1.33, 0.18, 0.089, color, GLOW, 24)
}
function field(base, mobile, color, rng, site, r) {
  for (let i = 0; i < 4; i++) {
    const a = (i * TAU) / 4 + site.id
    const p = around(a, 15.5)
    p[1] = floorAt(site.pos[0] + p[0], site.pos[1] + p[2]) - floorAt(...site.pos)
    base.at(p, a + PI, () => {
      base.block([0, 1, 0], [1.16, 3.38, 1.11], boulder[r], STONE, 0.06, 0.58)
      base.ring([0, 3, 0], 0.72, 0.145, 0.23, bronze, BRASS, 10, 'z')
      mobile.ring([0, 3, 0], 0.491, 0.074, 0.138, color, GLOW, 10, 'z')
    })
  }
}
// A pair of bowed bronze conductors straddle a suspended transformer.
// Its moving lamps switch off with the remote camp, even out of view.
function substation(b, root, mat, s, t, i, color) {
  const { foot, yaw } = relay(s, i),
    [x, y, z] = foot
  const p = [x - root.position.x, y - root.position.y, z - root.position.z]
  const lamp = new Form()
  b.at(p, yaw, () => {
    b.lathe(
      zero,
      [
        [1.17, -0.71],
        [0.97, 0.13],
        [0.79, 0.51],
        [0.64, 2.04],
        [0.39, 4.13],
        [0.39, 5.41],
        [0, 5.53],
      ],
      [iron, bronze, black, bronze, iron, bronze],
      BRASS,
      8
    )
    b.ring([0, 2.11, 0], 0.811, 0.31, 0.37, bronze, BRASS, 8)
    for (let d of [-1, 1]) {
      b.pipe(
        [
          [d * 0.42, 1.94, 0],
          [d * 0.81, 3.14, 0],
          [d * 1.19, 5.91, 0],
          [d * 1.11, 6.84, 0],
          [d * 0.61, 7.83, 0],
        ],
        [0.24, 0.22, 0.16, 0.11, 0.061],
        bronze,
        BRASS,
        6
      )
      b.beam([d * 0.97, 4.86, 0], [d * 0.18, 4.23, 0], 0.23, 0.137, iron, BRASS)
    }
    b.ring([0, 6.42, 0], 0.971, 0.183, 0.351, bronze, BRASS, 14, 'z')
    for (let h of [3.87, 4.39, 4.82]) b.disk([0, h, 0], 0.719, 0.19, iron, BRASS, 8)
    b.disk([0, 6.42, 0], 0.371, 0.51, black, BRASS, 9, 'z')
  })
  lamp.at(p, yaw, () => {
    lamp.ring([0, 6.42, 0], 0.821, 0.128, 0.43, color, GLOW, 17, 'z')
    lamp.disk([0, 6.42, 0], 0.31, 0.59, color, FIRE, 9, 'z')
    for (let h of [4.12, 4.601, 5.01]) lamp.disk([0, h, 0], 0.56, 0.119, color, GLOW, 8)
  })
  return { line: lamp.build(root, mat, false), remote: t.id }
}
export function sites(parent, mat, info) {
  const g = group(parent)
  const nodes = []
  for (let s of info.sites) {
    const r = region(...s.pos),
      root = group(g, position(s.pos))
    if (s.kind === 'patrol') {
      g.remove(root)
      continue
    }
    const b = new Form(),
      lit = new Form(),
      rng = random(s.id + 175)
    const color =
      s.kind === 'station'
        ? 0x70eed7
        : s.kind === 'rail'
          ? 0x71dfff
          : s.stock === 11
            ? 0xd1a3ff
            : s.stock != null
              ? 0xffc475
              : tones[s.affinity]
    const make = { cache, station, rail, camp, field }[s.kind]
    if (s.to) root.rotation.y = Math.atan2(s.to[0] - s.pos[0], s.to[1] - s.pos[1])
    make(b, lit, color, rng, s, r)
    const links = connections(info, s).map((t, i) => substation(b, root, mat, s, t, i, color))
    b.build(root, mat)
    const live = lit.build(root, mat, false)
    const sweep = s.kind === 'rail' ? induction(root, mat, color) : null
    const service = s.kind === 'station' ? cradle(root, mat, color, r) : null
    const mover = s.kind === 'cache' ? magazine(root, mat, color, r) : null
    nodes.push({ root, live, links, sweep, service, mover, id: s.id, kind: s.kind, pos: s.pos })
  }
  return (x, z, w, t, actors) => {
    const day = w.stage.startsWith('day')
    const subTick = Math.min(3, Math.max(t * 30 - w.tick, 0))
    for (let { root, live, links, sweep, service, mover, id, pos } of nodes) {
      root.visible = (root.position.x - x) ** 2 + (root.position.z - z) ** 2 < 191 ** 2
      if (!root.visible) continue
      live.visible = day && !w.cleared.includes(id)
      for (let { line, remote } of links) line.visible = live.visible && !w.cleared.includes(remote)
      if (service) {
        const cast = w.team.find(
          (p) => ['use', 'recall'].includes(p.cast?.op) && p.cast.target === id
        )?.cast
        service(live.visible, cast, t, subTick)
      }
      if (sweep) {
        const u = (t * 0.813 + id * 0.13) % 1
        sweep.visible = live.visible
        sweep.position.z = -3.04 + 6.08 * u
        sweep.scale.setScalar(Math.min(1, u * 7, (1 - u) * 7))
      }
      if (mover) present(mover, live.visible, pos, w.team, t, id, subTick, actors)
    }
  }
}
