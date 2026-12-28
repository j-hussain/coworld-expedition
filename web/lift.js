// Each closing storm starts a pressure lift under that region's paving.
// This assembly has no knowledge of the selected machine.
import { Form, TAU, PI, sin, group, around, plus, zero, smooth, BRASS, GLOW, WET, FIRE } from './form.js'
import { bronze, gold, iron, black, cable } from './monuments.js'

export function relativeTick(w, tick) {
  if (w.stage.startsWith('night')) return tick - w.since
  if (w.stage.startsWith('day')) return tick - w.limit
  return -Infinity
}

export const suspended = (kind) => kind === 27 || kind === 31

export function deployment(kind, age, height) {
  if (age >= 43) return 0
  if (suspended(kind)) {
    // The hoist slows as the brakes engage, then the suspension takes the load.
    return 10.47 * (1 - smooth(-3, 28, age)) + 0.36 * smooth(28, 33, age) * (1 - smooth(33, 42, age))
  }
  const remaining = 1 - smooth(-8, 32, age)
  const bounce = 0.21 * smooth(21, 30, age) * (1 - smooth(30, 41, age))
  return -remaining * height * 0.624 + bounce
}

// High capacity lowering head. Attach to existing tall supports, keeping
// the middle of the clearing open for the other regional machines.
export function gantry(g, mat, id, anchors) {
  if (id < 2) return null
  const b = new Form(),
    y = 36.77
  const top = anchors.filter((a) => a.h >= 36)
  for (const { a, h, p } of top) {
    for (const side of [-1, 1]) {
      const normal = around(a + PI / 2, side * 1.08)
      cable(
        b,
        plus(p, plus(normal, [0, h * 0.93, 0])),
        plus(around(a, 7.14, y + 1.66), normal),
        1.16,
        0.211,
        iron,
        16
      )
    }
  }
  const stone = id === 2 ? 0x5c3931 : 0x7a7261
  b.at([0, y, 0], 0, () => {
    b.ring(zero, 7.39, 1.29, 1.59, stone, BRASS, 40)
    for (const side of [-1, 1]) b.ring([0, 0.794 * side, 0], 7.57, 1.61, 0.27, bronze, BRASS, 40)
    for (let i = 0; i < 8; i++)
      b.at(zero, (TAU * i) / 8, () => {
        b.block([0, 1.01, 6.69], [2.74, 2.98, 1.69], iron, BRASS, 0.21, 0.89)
        b.block([0, 0.11, 7.34], [1.18, 1.01, 0.83], bronze, BRASS, 0.11)
        b.block([0, -0.94, 6.69], [1.67, 0.14, 0.49], 0xffac41, GLOW)
        b.beam([0, 0.29, 2.38], [0, 0.61, 6.71], 1.03, 1.16, iron, BRASS, 0.84)
      })
    b.disk([0, 1.11, 0], 3.49, 2.74, iron, BRASS, 18)
    b.disk([0, 0.12, 0], 2.93, 2.22, bronze, BRASS, 18)
    b.disk([0, -0.99, 0], 2.29, 0.11, black, BRASS, 18)
    b.ring([0, -0.979, 0], 2.439, 0.12, 0.26, 0xffa723, GLOW, 36)
  })
  b.build(g, mat)
  const tether = group(g, [0, y - 1, 0]),
    lines = new Form(),
    coupler = group(g),
    head = new Form()
  for (let j = 0; j < 4; j++) {
    const a = (j * PI) / 2
    lines.pipe([around(a, 1.39), around(a, 1.39, -1)], 0.137, black, BRASS, 7)
    lines.pipe([around(a, 1.17), around(a, 1.17, -1)], 0.049, bronze, BRASS, 6)
    head.at(zero, a, () => head.block([0, 0.51, 1.39], [0.49, 1.41, 0.61], iron, BRASS, 0.087))
  }
  head.disk(zero, 1.887, 1.27, bronze, BRASS, 16)
  head.ring(zero, 1.94, 0.21, 0.27, 0xffb642, FIRE, 24)
  head.disk([0, -0.71, 0], 1.68, 0.32, iron, BRASS, 12)
  head.build(coupler, mat)
  lines.build(tether, mat)
  return (age, w) => {
    const e = age >= 0 && age <= 57 ? w.enemies.find((e) => suspended(e.kind)) : null
    const retract = smooth(27, 56, age)
    const parked = y - 2.49
    const height = e ? (e.kind === 31 ? 23.997 : 20.61) : parked
    const anchor = height + (e ? deployment(e.kind, age, 0) : 0)
    const drop = parked + (anchor - parked) * (1 - retract)
    const dx = e ? (e.pos[0] - w.storm.center[0]) * (1 - retract) : 0
    const dz = e ? (e.pos[1] - w.storm.center[1]) * (1 - retract) : 0
    coupler.position.set(dx, drop, dz)
    // Shear four straight cables to the moving carriage. The steel keeps
    // its original cross-section even as the spool pays out.
    tether.matrixAutoUpdate = false
    tether.matrix.set(1, -dx, 0, 0, 0, y - 1 - drop, 0, y - 1, 0, -dz, 1, 0, 0, 0, 0, 1)
    tether.matrixWorldNeedsUpdate = true
  }
}

export function liftAssembly(g, mat, id) {
  const frame = new Form(),
    lamps = new Form(),
    plates = []
  const casing = [0x605966, 0x9f6741, 0x56372e, 0x6b686a][id]
  const metal = [0xffc16c, 0xffbb4b, 0xff691d, 0xffbd6a][id]
  const base = [0, 0.055, 0]
  frame.disk(base, 8.17, 0.056, 0x150f11, BRASS, 60, 'y', 0)
  frame.ring([0, 0.076, 0], 8.63, 0.46, 0.027, bronze, BRASS, 80)
  frame.ring([0, 0.084, 0], 9.375, 0.36, 0.021, iron, BRASS, 80)
  for (let j = 0; j < 40; j++) {
    const phi = (TAU * j) / 40
    frame.at(zero, phi, () => {
      frame.block([0, 0.082, 8.86], [0.86, 0.042, 0.47], j % 4 ? casing : gold, BRASS)
      frame.block([0, 0.106, 8.86], [0.71, 0.01, 0.19], black, BRASS)
      frame.block([0, 0.082, 9.49], [0.09, 0.011, 0.27], gold, BRASS)
      if (j % 4 === 0) frame.block([0, 0.082, 9.74], [0.23, 0.018, 0.53], bronze, BRASS)
    })
    lamps.at(zero, phi, () => {
      lamps.block([0, 0.121, 8.86], [0.68, 0.013, 0.14], metal, GLOW)
      if (j % 4 === 0) lamps.block([0, 0.125, 9.74], [0.09, 0.015, 0.32], metal, FIRE)
    })
  }
  frame.build(g, mat, false)
  const lamp = group(g)
  lamps.build(lamp, mat, false)
  // One bevelled hatch with two runners for each of the ten guide sockets.
  for (let j = 0; j < 10; j++) {
    const phi = (TAU * j) / 10,
      arc = PI / 10 - 0.003
    const hatch = group(g)
    hatch.rotation.y = phi
    const plate = group(hatch),
      b = new Form()
    const layer = [0, 0.085, 0]
    b.ring(layer, 8.06, 8.02, 0.021, casing, WET, 6, 'y', -arc, arc)
    b.ring(
      [0, 0.093, 0],
      4.89,
      3.48,
      0.014,
      j % 2 ? iron : 0x4e4745,
      BRASS,
      6,
      'y',
      -arc + 0.013,
      arc - 0.013
    )
    for (let r of [1.18, 1.37, 4.87, 5.27, 7.6, 7.91]) {
      b.ring([0, 0.097, 0], r, 0.1, 0.021, r > 5 ? bronze : gold, BRASS, 6, 'y', -arc, arc)
    }
    for (let sign of [-1, 1]) {
      b.at(zero, sign * (arc - 0.056), () => {
        b.block([0, 0.105, 5.55], [0.138, 0.012, 3.93], black, BRASS)
        b.block([0, 0.112, 5.92], [0.056, 0.01, 2.71], bronze, BRASS)
      })
    }
    b.block([0, 0.1, 5.43], [0.64, 0.019, 2.88], iron, BRASS)
    for (let k = 0; k < 6; k++) b.block([0, 0.115, 5.59 + k * 0.29], [0.39, 0.016, 0.065], bronze, BRASS)
    b.disk([0, 0.119, 4.62], 0.19, 0.009, gold, BRASS, 8, 'y', 0)
    b.build(plate, mat, false)
    plates.push(plate)
  }
  return (delta, w) => {
    const waiting = delta >= 0 && w?.enemies.some((e) => suspended(e.kind))
    const open =
      (waiting ? 1 - smooth(0, 30, delta) : 1) * smooth(-39, 1, delta) * (1 - smooth(36, 91, delta))
    lamp.visible = delta >= -125 && delta < 67 && (delta > -55 || (Math.floor(delta * 0.21) & 1) === 0)
    for (let i = 0; i < plates.length; i++) {
      const plate = plates[i]
      plate.position.z = 6.42 * open
      plate.position.y = -smooth(0.11, 0.85, open) * 0.18
      plate.visible = open < 0.87
    }
  }
}

// Release air through the segmented seals. The mist and amber latch
// indicators are distinct from red damage telegraphs.
export function vent(fx, w, tick) {
  const dt = relativeTick(w, tick)
  if (dt < -126 || dt > 62) return
  const p = w.storm.center
  if (Math.hypot(p[0] - fx.eye[0], p[1] - fx.eye[2]) > 116) return
  const jets = smooth(-42, -9, dt) * (1 - smooth(2, 51, dt))
  const light = smooth(-121, -35, dt) * (1 - smooth(11, 60, dt))
  const flare = 0xffac46
  for (let k = 0; k < 10; k++) {
    const a = (TAU * k) / 10
    const seat = fx.along(p, 8.86, a, 0.21)
    fx.point(seat, 2.31, flare, light * (0.51 + 0.38 * sin(k * 2.41 + tick * 0.21)))
    if (jets <= 0) continue
    const height = jets * (2.7 + 0.51 * sin(dt * 0.41 + k * 5))
    const exit = plus(seat, around(a, 0.39, height))
    fx.beam(seat, exit, 0.39, 0xebe3d3, jets * 0.61, 0, fx.soft)
    for (let j = 0; j < 9; j++) {
      const u = (tick * 0.047 + j * 0.31 + k * 0.713) % 1
      const q = plus(seat, around(a + sin(k + j * 9.3) * 0.63, u * u * 1.39, height * u))
      fx.point(q, 0.6 + 1.94 * u, j % 4 ? 0xd5bea6 : 0xf5ebdb, jets * (1 - u) * 0.28)
    }
  }
  if (dt >= 0 && dt < 26) {
    const u = dt / 26
    for (let j = 0; j < 48; j++) {
      const angle = 2.391 * j
      const pt = fx.along(p, 5 + (2.99 + (j % 9)) * u, angle, 0.31 + u * (1 - u) * (1.91 + (j % 12)))
      fx.point(pt, 0.16 + 0.04 * (j % 7), flare, (1 - u) * 0.92)
    }
  }
}
