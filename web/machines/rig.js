// One unlit vertex colour stream per rigid articulation. Hinges are driven
// only from observed combat state, so they can also be posed after a seek.
import { treads } from '../treads.js'
import {
  Form,
  group,
  zero,
  plus,
  minus,
  unit,
  blend,
  clamp,
  smooth,
  tint,
  cos,
  sin,
  PI,
  TAU,
  STONE,
  BRASS,
  FIRE,
  GLOW,
  BLADE,
} from '../form.js'
import { iron, bronze, black, gold } from './metals.js'

export const casing = 0x43516a,
  slate = 0x434c66,
  char = 0x171926,
  steel = 0xa7b8c2,
  pale = 0xefe2ca,
  gilt = 0xe5a44e,
  oxide = 0x844222
export const heat = 0xff7422,
  charge = 0x70e5ff,
  force = 0xffb233
export const salts = [heat, charge, force]
export function radial(b, n, fn, start = 0) {
  for (let j = 0; j < n; j++) b.at(zero, start + (j * TAU) / n, () => fn(j))
}
export function lantern(b, p, r, h, c, trim = bronze) {
  b.lathe(
    p,
    [
      [0, -h * 0.5],
      [r * 0.77, -h * 0.5],
      [r, -h * 0.4],
      [r * 0.9, h * 0.39],
      [r * 0.71, h * 0.5],
      [0, h * 0.5],
    ],
    [iron, trim, c, trim, iron],
    [BRASS, BRASS, FIRE, BRASS, BRASS],
    10
  )
  b.at(p, 0, () =>
    radial(b, 5, () => b.beam([0, -h * 0.42, r], [0, h * 0.43, r * 0.9], r * 0.19, r * 0.26, trim, BRASS))
  )
}
export function pin(b, p, r, c, axis = 'z') {
  b.disk(p, r, 0.48 * r, c, BRASS, 6, axis, 0)
}
// A sliding piston with head, sleeve, ferrule and exposed ram.
export function piston(b, a, d, r, c = bronze, high = false) {
  let k = blend(a, d, 0.51)
  b.pipe([a, k, d], [r * 0.73, r * 0.73, r * 0.62], steel, BLADE, 8)
  b.pipe(
    [a, blend(a, d, 0.14), blend(a, d, 0.17), k, blend(a, d, 0.57), blend(a, d, 0.61)],
    [r * 0.8, r * 1.12, r, r, r * 1.11, r * 0.83],
    c,
    BRASS,
    high ? 12 : 7
  )
  for (let f of high ? [0.05, 0.24, 0.58, 0.86, 0.91] : [0.12, 0.54]) {
    b.pipe(
      [blend(a, d, f), blend(a, d, f + 0.041)],
      r * (f < 0.59 ? 1.15 : 0.77),
      f < 0.57 ? iron : gilt,
      BRASS,
      7
    )
  }
}
export function louver(b, p, r, h, c, lit, n = 7, axis = 'z') {
  b.at(
    p,
    0,
    () => {
      b.block(zero, [r, h, 0.17 * r], iron, BRASS, 0.042 * r)
      b.block([0, 0, r * 0.09], [r * 0.86, h * 0.81, r * 0.037], lit ?? black, lit ? FIRE : STONE)
      for (let j = 0; j < n; j++)
        b.block(
          [((j - (n - 1) * 0.5) * r * 0.76) / n, 0, 0.14 * r],
          [(r * 0.55) / n, h * 0.89, 0.114 * r],
          c,
          BRASS,
          r * 0.011
        )
    },
    1,
    axis === 'y' ? -PI / 2 : 0
  )
}
export function lens(b, p, r, c, lit = heat, detail = 0) {
  const n = detail ? 22 : 12
  const bands = [0, 0.2, 0.31, 0.47, 0.72, 0.86, 0.89, 1]
  let profile = bands.map((v, i) => [v * r, [0.24, 0.21, 0.139, 0.189, 0.073, 0.16, 0.18, 0.1][i] * r])
  b.lathe(
    p,
    profile,
    [lit, lit, black, c, iron, gold, bronze],
    [GLOW, FIRE, BRASS, BRASS, BRASS, BRASS, BRASS],
    n,
    'z'
  )
  b.ring(p, r, 0.106 * r, 0.19 * r, c, BRASS, n, 'z')
  if (detail) {
    for (let j = 0; j < 10; j++) {
      let a = (j * PI) / 5
      pin(b, plus(p, [sin(a) * r * 0.81, cos(a) * r * 0.81, r * 0.137]), r * 0.046, iron)
    }
    b.ring(plus(p, [0, 0, 0.156 * r]), r * 0.59, 0.034 * r, 0.066 * r, gilt, BRASS, n, 'z')
  }
}
export function barrel(b, r, w, c, lit, detail = 0) {
  b.lathe(
    zero,
    [
      [r, 0],
      [r, 0.21 * w],
      [r * 0.7, 0.32 * w],
      [r * 0.61, 0.69 * w],
      [r * 0.74, 0.71 * w],
      [r * 0.74, 0.89 * w],
      [r * 0.92, 0.91 * w],
      [r * 0.91, w],
      [r * 0.58, w],
      [r * 0.53, 0.87 * w],
      [0, 0.87 * w],
    ],
    [iron, bronze, c, bronze, c, bronze, iron, gilt, black, lit],
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 3],
    detail ? 18 : 10,
    'z'
  )
  for (let s of [-1, 1]) {
    b.block([s * r * 0.68, 0, 0.49 * w], [0.18 * r, 0.24 * r, 0.35 * w], gilt, BRASS)
    b.block([s * r * 0.76, 0, 0.47 * w], [0.08 * r, 0.08 * r, 0.34 * w], lit, GLOW)
  }
  if (detail) {
    for (let j = 0; j < 4; j++)
      b.disk(
        [0, 0, w * (0.14 + j * 0.15)],
        r * (j === 0 ? 1.08 : 0.89),
        0.036 * w,
        j === 0 ? gilt : iron,
        BRASS,
        14,
        'z',
        0
      )
    b.ring([0, 0, 0.996 * w], r * 0.73, 0.05 * r, 0.024 * w, lit, FIRE, 16, 'z')
  }
}
export function band(b, p, r, w, c, lit, axis = 'y', n = 12) {
  b.disk(p, r, w, c, BRASS, n, axis)
  const shift = (t) => plus(p, axis === 'y' ? [0, t * w, 0] : axis === 'x' ? [t * w, 0, 0] : [0, 0, t * w])
  for (let m of [-1, 1]) b.disk(shift(0.34 * m), r * 1.054, w * 0.105, bronze, BRASS, n, axis, 0)
  b.ring(p, r * 1.01, 0.17 * r, w * 0.112, lit, GLOW, n, axis)
}
export function track(q, b, p, r, length, w, c, extra = false, parent = q.body) {
  // Cast linked tread around twin sprockets. Axis along X.
  let d = (length - 2 * r) * 0.5
  b.at(p, 0, () => {
    b.block(zero, [w * 0.83, r * 1.54, length - r * 1.32], iron, BRASS, 0.091 * r)
    for (let sign of [-1, 1]) {
      const z = d * sign
      b.disk([0, 0, z], r, w * 0.97, black, BRASS, 14, 'x', 0)
      for (let side of [-1, 1]) {
        b.disk([side * 0.49 * w, 0, z], r * 0.76, w * 0.049, c, BRASS, 10, 'x', 0)
        b.disk([side * 0.53 * w, 0, z], r * 0.45, w * 0.086, bronze, BRASS, 10, 'x', 0)
        if (extra) b.disk([side * 0.59 * w, 0, z], r * 0.26, w * 0.093, iron, BRASS, 8, 'x', 0)
      }
    }
    if (extra) {
      b.block([0, r * 1.04, 0], [w * 1.06, 0.36 * r, length * 0.82], c, BRASS, 0.097 * r, 0.93)
      for (let j of [-1, 1])
        louver(b, [0, r * 1.27, d * 0.59 * j], w * 0.77, length * 0.19, iron, undefined, 6, 'y')
    }
  })
  const radius = r * 0.945,
    span = length - 2 * r
  const count = Math.ceil((span * 2 + TAU * radius) / (r * 0.42))
  const spacing = (span * 2 + TAU * radius) / count
  const belt = q.piece(
    p,
    (shoe) => {
      for (let j = 0; j < count; j++) {
        shoe.block(zero, [w, r * 0.143, spacing * 0.98], j % 3 ? iron : 0x373034, BRASS)
        shoe.block([0, r * 0.077, 0], [w * 0.89, r * 0.069, spacing * 0.32], j % 6 ? c : steel, BRASS)
      }
    },
    (g, a) => {
      if (parent.visible) g.userData.roll(a.travel - p[0] * a.steering)
    },
    parent
  )
  treads(belt, count, radius, span, 0.62 * Math.hypot(length, w))
}
export function cutter(b, r, w, c, lit, axis = 'y', n = 12) {
  b.disk(zero, r * 0.76, w, iron, BRASS, n, axis)
  b.at(
    zero,
    0,
    () => {
      b.disk([0, w * 0.55, 0], 0.61 * r, w * 0.54, c, BRASS, n)
      b.ring([0, w * 0.84, 0], 0.43 * r, 0.036 * r, w * 0.16, lit, GLOW, n * 2)
      b.disk([0, w * 0.84, 0], 0.29 * r, 0.18 * w, black, BRASS, 9)
      b.disk([0, w * 0.96, 0], 0.173 * r, 0.39 * w, bronze, BRASS, 7)
      b.disk([0, w * 1.16, 0], 0.086 * r, 0.12 * w, lit, FIRE, 8)
      radial(b, 6, () => {
        b.block([0, w * 0.89, r * 0.34], [0.09 * r, 0.17 * w, 0.135 * r], gilt, BRASS, 0.022 * r)
        b.block([0, w * 0.79, r * 0.56], [0.141 * r, 0.31 * w, 0.133 * r], char, BRASS, 0.023 * r)
      })
      radial(b, n, () => {
        b.beam([-0.15 * r, 0, 0.58 * r], [0.19 * r, 0, r], 0.24 * r, 0.94 * w, c, BRASS, 0.13)
        b.beam(
          [0.18 * r, 0.49 * w, 0.99 * r],
          [-0.057 * r, 0.49 * w, 0.69 * r],
          0.041 * r,
          w * 0.32,
          0xc5b199,
          BLADE,
          0.49
        )
      })
    },
    1,
    axis === 'z' ? PI / 2 : 0
  )
}
export function anchorChain(b, a, d, size, sag = 0, c = iron, detail = false) {
  const inner = minus(d, a),
    n = Math.max(2, Math.ceil(Math.hypot(...inner) / (1.43 * size)))
  for (let j = 0; j < n; j++) {
    let u = (j + 0.5) / n,
      p = blend(a, d, u)
    p[1] -= 4 * sag * u * (1 - u)
    const tangent = unit(plus(inner, [0, -4 * sag * (1 - 2 * u), 0]))
    const angle = -Math.atan2(tangent[0], tangent[1])
    const pitch = Math.atan2(tangent[2], Math.hypot(tangent[0], tangent[1]))
    b.at(
      p,
      0,
      () =>
        b.at(zero, j % 2 ? 0.87 : -0.7, () => {
          const w = 0.52 * size,
            h = 0.94 * size,
            z = 0
          const outline = [
            [-w, h * 0.49, z],
            [-0.68 * w, h, z],
            [0.68 * w, h, z],
            [w, 0.49 * h, z],
            [w, -0.49 * h, z],
            [0.68 * w, -h, z],
            [-0.68 * w, -h, z],
            [-w, -0.49 * h, z],
            [-w, 0.49 * h, z],
            [-0.68 * w, h, z],
          ]
          b.pipe(outline, 0.204 * size, j % 3 === 0 ? tint(c, 1.29) : c, BRASS, detail ? 7 : 4)
        }),
      1,
      pitch,
      angle
    )
  }
}
export function arcPlate(b, a0, a1, r, w, h, c, n = 5, mat = BRASS) {
  b.lathe(
    zero,
    [
      [r - w, -0.5 * h],
      [r - w * 0.19, -0.5 * h],
      [r, -h * 0.37],
      [r, h * 0.33],
      [r - w * 0.19, h * 0.5],
      [r - w, h * 0.5],
      [r - w, -h * 0.5],
    ],
    [tint(c, 0.79), c, c, tint(c, 1.19), c, tint(c, 0.54)],
    mat,
    n,
    'y',
    a0,
    a1
  )
}
export function axle(b, r, lit, c = bronze, n = 12, axis = 'z') {
  b.disk(zero, r, 0.78 * r, iron, BRASS, n, axis)
  for (let s of [-1, 1]) {
    let p = axis === 'x' ? [s * 0.39 * r, 0, 0] : [0, 0, s * 0.39 * r]
    b.disk(p, 0.87 * r, 0.21 * r, c, BRASS, n, axis)
    b.ring(p, 0.61 * r, 0.13 * r, 0.27 * r, gilt, BRASS, n, axis)
    b.disk(p, 0.27 * r, 0.29 * r, lit, GLOW, n, axis)
  }
}

// Use a reference angle at the instant of rupture. The orbit remains
// continuous while the mechanism moves from its dock to its free path.
export function hingeAngle(a, theta, speed, progress) {
  if (progress <= 0) return 0
  if (progress >= 1) return theta
  const start = theta - (speed * a.change * (a.transitionFrames || 77)) / 30
  return progress * (theta - Math.round(start / TAU) * TAU)
}

export class Rig {
  constructor(id, material, color = heat) {
    this.id = id
    this.material = material
    this.light = color
    this.root = group(null)
    this.body = group(this.root)
    this.actions = []
    this.outlets = []
    this.travel = 0
    this.steering = 0
    this.tall = 3
    this.pivot = 2
    this.float = 0
    this.settle = 1
  }
  // All static sub-assemblies on one hinge can be batched together.
  piece(p, build, animate, parent = this.body, depth = true) {
    let g = group(parent, p),
      b = new Form()
    build?.(b, g)
    if (b.p.length) b.build(g, this.material, depth)
    if (animate) this.actions.push((state) => animate(g, state))
    return g
  }
  // One discharge may come from several different physical emitters. The
  // observation still owns the actual swept attack on the ground.
  outlet(parent, p = zero, patterns = null) {
    const emitter = group(parent, p)
    this.outlets.push({ emitter, patterns })
    return emitter
  }
  update(e, w, tick, t, arrival = 1, speed = 0, rolled = e.rolled ?? 0) {
    let time = t + (e.id ?? 1) * 0.1371
    const hz = 30
    const transitionFrames = e.kind >= 20 && e.kind < 38 ? 77 : 32
    const change =
      e.phase === 2
        ? 1 - clamp((e.change + Math.min(e.change > 0 ? w.tick - tick : 0, 0)) / transitionFrames)
        : 0
    const released = !!e.pattern && !e.charge
    // The signalled release tick is also present on the recovery frames.
    // Never depend on having rendered a previous windup frame.
    const [begin, start] = e.timing ?? [w.tick, w.tick + e.charge]
    const duration = Math.max(1, start - begin)
    const charge = e.charge > 0 ? Math.max(0, start - tick) : 0
    const anticipation = charge > 0 ? 1 - clamp(charge / duration) : 0
    // Commit to the last few frames before contact. A lunge reaches the
    // announced point on the impact tick, then recovers under load.
    const pull = smooth(0, 0.76, anticipation) * smooth(0, Math.min(5, duration * 0.23), charge)
    const kick = released ? 1 - smooth(0, 12, tick - start) : charge > 0 ? smooth(4, 0, charge) : 0
    const stun = smooth(0, 16, e.break_left)
    const rush = e.pattern === 'rush'
    const trailing =
      e.pattern === 'sweep' &&
      w.hazards.find(
        (v) => v.source === e.id && v.pattern === 'sweep' && v.shape === 'fan' && v.impact === start + 14
      )
    const carrier = e.kind >= 38 && e.kind <= 40 ? w.enemies?.find((v) => v.kind === 33) : null
    const state = {
      haul: e.kind === 36 ? w.hazards.find((h) => h.haul && h.source === e.id) : null,
      operations: e.kind >= 47 ? w.hazards.filter((h) => h.source === e.id || h.feed === e.id) : null,
      lifting: e.kind === 51 ? clamp(1 - (e.change - Math.max(0, tick - w.tick)) / 18) : 1,
      yaw: this.root.rotation.y,
      links: e.grid?.[0] ?? 0,
      orbit: e.orbit,
      terminals: e.relays,
      base: e.pos,
      fraction: tick - w.tick,
      carrier,
      frame: tick,
      rolled,
      elapsed: tick - begin,
      blowdown:
        e.kind === 35
          ? w.hazards.find((h) => h.source === e.id && h.pattern === 'blowdown' && h.shape === 'fan')
          : null,
      vent: e.vent,
      hull: e.hull,
      salvo: e.kind === 35 ? w.hazards.filter((h) => h.source === e.id && h.pattern === 'broadside') : null,
      tow: e.tow ? clamp((tick - e.tow[0]) / (e.tow[1] - e.tow[0])) : 0,
      t: time,
      dt: tick / hz,
      pattern: e.pattern,
      transitionFrames,
      travel: this.travel,
      steering: this.steering,
      // A sustained power-up and a short hard recoil are separate signals.
      power: released ? 1 - smooth(0, 10, tick - start) : smooth(0.08, 0.96, anticipation),
      progress: e.pattern ? clamp((tick - begin) / duration) : 0,
      rear: trailing ? Math.atan2(-trailing.b[0], -trailing.b[1]) - this.root.rotation.y : 0,
      aim: e.aim ? Math.atan2(e.aim[0], e.aim[1]) - this.root.rotation.y : 0,
      wind: pull,
      fire: kick,
      anticipation,
      until: e.pattern ? start - tick : Infinity,
      action: released ? clamp((tick - start) / 20) : 0,
      move: speed,
      stun,
      phase: smooth(0.08, 0.9, change),
      change,
      birth: arrival,
      rush,
      expanded: e.phase === 2,
      hurt: e.hit && tick >= e.hit ? 1 - smooth(0, 6, tick - e.hit) : 0,
      breakOpen: smooth(0, 10, e.vulnerable),
      flash: Math.pow(anticipation, 3),
      attack: !!e.charge || (released && tick - start < 14),
    }
    this.body.position.y =
      this.float * (0.65 + 0.32 * sin(time * 2.1)) - 0.09 * this.tall * stun * this.settle
    this.body.rotation.z = stun * 0.069 * this.settle + sin(time * 42) * 0.037 * state.hurt
    this.body.rotation.x = stun * 0.15 * this.settle + 0.037 * kick - 0.027 * state.wind
    for (let animate of this.actions) animate(state)
    return state
  }
}
