import { fold } from './fittings.js'
// Siege battery. Six independently timed hydraulic carriages support a
// suspended oval chassis. Bolted ceramic skirts can be ejected to expose
// the flywheels, beam chamber and a much smaller inner ram.
import {
  zero,
  around,
  plus,
  cos,
  sin,
  PI,
  TAU,
  clamp,
  smooth,
  tint,
  GLOW,
  BRASS,
  ENAMEL,
  BLADE,
  FIRE,
} from '../form.js'
import { iron, bronze, black, gold } from './metals.js'
import {
  steel,
  char,
  casing,
  gilt,
  heat,
  radial,
  piston,
  louver,
  pin,
  lens,
  barrel,
  cutter,
  axle,
} from './rig.js'
const plume = 0xe4993b,
  red = 0xb52439,
  white = 0xffefd5,
  dark = 0x191927,
  blue = 0x3c5578
const sides = [-1, 1]
const buff = 0xdcb594

function skirt(b, i) {
  let w = 3.58
  const shape = [
    [-w, 0.46],
    [-w * 0.83, 1.09],
    [w * 0.26, 1.39],
    [w * 0.83, 0.92],
    [w, 0.16],
    [w * 0.91, -0.96],
    [0.18 * w, -1.19],
    [-0.85 * w, -0.87],
  ]
  const layer = (s, z, d, col, mat) =>
    b.plate(
      shape.map(([x, y]) => [x * s, y * s]),
      z,
      d,
      col,
      mat,
      0.092
    )
  layer(1, 0, 1, dark, BRASS)
  layer(0.96, 0.47, 0.46, gilt, BRASS)
  const color = i % 4 === 0 || i % 3 === 0 ? white : red
  layer(0.92, 0.74, 0.63, color, ENAMEL)
  for (let s of sides) {
    for (let j = 0; j < 3; j++) pin(b, [s * 2.12, j * 0.49 - 0.54, 1.04], 0.087, iron)
    b.block([s * 2.47, -0.29, 0.98], [0.14, 0.86, 0.21], bronze, BRASS, 0.036)
  }
  b.at(
    [0.89, 0, 1.05],
    0,
    () => b.block(zero, [0.42, 1.96, 0.03], i % 3 === 0 ? red : dark, ENAMEL),
    1,
    0,
    -0.21
  )
  b.at([1.26, 0, 1.05], 0, () => b.block(zero, [0.11, 1.96, 0.03], white, ENAMEL), 1, 0, -0.21)
  if (i % 2) louver(b, [-0.79, -0.12, 1.01], 1.49, 0.78, bronze, undefined, 7)
  else b.block([-0.64, -0.41, 1.09], [1.86, 0.12, 0.027], red, ENAMEL)
  b.at(
    [0, 1.16, -1.61],
    0,
    () => {
      b.block(zero, [5.47, 0.81, 3.96], i % 3 ? white : red, ENAMEL, 0.19, 0.89)
      b.block([0.71, 0.44, 0.01], [1.14, 0.112, 3.52], i % 3 ? red : dark, BRASS, 0.031)
      b.block([-1.61, 0.41, 0.49], [1.11, 0.14, 1.47], dark, BRASS, 0.032)
      for (let j = 0; j < 5; j++) b.block([-1.62, 0.51, j * 0.23 + 0.09], [0.95, 0.11, 0.14], bronze, BRASS)
    },
    1,
    0.49
  )
  b.at(
    [0, -1.12, -1.39],
    0,
    () => b.block(zero, [5.49, 0.73, 3.34], i % 2 ? red : white, ENAMEL, 0.15, 0.89),
    1,
    -0.53
  )
}
// A sliding compression strut takes up the distance between the anchored
// carriage and each individually steered shoe. Use the axle-to-axle
// vector for both cylinder and exposed rod, with no stretching of the pad.
function cylinder(q, upper, lower, width, side) {
  const joint = q.piece(
    zero,
    (b) => {
      b.block([0, 0, 1.73], [width * 1.31, width * 0.81, 3.44], dark, BRASS, 0.17, 0.91)
      b.block([0, -0.35, 1.56], [width * 1.11, 0.47, 3.03], iron, BRASS, 0.13, 0.92)
      for (let s of sides) {
        const x = s * width * 0.57
        b.pipe(
          [
            [x, 0, 0.18],
            [x, 0, 0.39],
            [x, 0, 2.24],
            [x, 0, 2.39],
            [x, 0, 2.67],
          ],
          [0.29, 0.39, 0.39, 0.43, 0.38],
          tint(bronze, 1.11),
          BRASS,
          8
        )
        b.pipe(
          [
            [x, 0, 2.56],
            [x, 0, 4.77],
          ],
          [0.267, 0.237],
          steel,
          BLADE,
          8
        )
        for (let z of [0.83, 1.91, 2.36]) b.disk([x, 0, z], 0.44, 0.143, dark, BRASS, 8, 'z', 0)
        b.beam([x, 0.34, 0.76], [x, 0.41, 2.03], 0.14, 0.13, white, ENAMEL)
        b.block([s * width * 0.59, 0.14, 0.17], [0.36, 0.67, 0.94], dark, BRASS, 0.06)
      }
      b.block([0, 0.43, 0.89], [width * 0.94, 0.23, 1.71], side ? red : white, ENAMEL, 0.063, 0.91)
      b.block([0, 0.41, 2.33], [width * 0.96, 0.31, 1.07], blue, BRASS, 0.069)
      for (let j of sides) b.block([j * width * 0.26, 0.61, 2.33], [0.127, 0.094, 0.871], gilt, BRASS)
    },
    null,
    q.root
  )
  q.actions.push(() => {
    const d = lower.position.clone().sub(upper.position)
    const length = d.length()
    joint.position.copy(upper.position)
    joint.rotation.set(-Math.asin(clamp(d.y / length, -1, 1)), Math.atan2(d.x, d.z), 0, 'YXZ')
    joint.scale.z = length / 4.41
  })
}
function shoe(b, outer, n) {
  const width = outer ? 5.46 : 4.83
  const depth = outer ? 3.91 : 4.34
  b.block([0, -1.29, 0], [width, 0.46, depth], dark, BRASS, 0.12, 0.96)
  b.block([0, -1.07, 0], [width * 0.94, 0.24, depth * 0.91], bronze, BRASS, 0.079)
  for (let j = 0; j < 7; j++) {
    const x = (j - 3) * width * 0.132
    b.block([x, -1.29, 0.5 * depth], [width * 0.11, 0.23, 0.19], iron, BRASS, 0.064)
  }
  for (let side of sides) {
    // Replaceable ceramic tiles. A diagonal oxide-red warning stripe runs
    // through the join and over the sheared front edge.
    b.at([side * 0.211 * width, -0.51, 0.18], 0, () => {
      b.block(
        zero,
        [width * 0.455, 1.36, depth * 0.87],
        side === -1 && outer ? red : white,
        ENAMEL,
        0.164,
        0.731
      )
      b.at(
        [-0.17, 0.061, depth * 0.38],
        0,
        () => {
          b.block(zero, [0.48, 1.37, 0.084], side === -1 && outer ? white : red, ENAMEL)
          b.block([0.42, 0, 0], [0.13, 1.39, 0.094], bronze, BRASS)
        },
        1,
        -0.347,
        -0.096
      )
    })
    b.block([side * 0.37 * width, -0.71, 0], [0.469, 0.79, depth * 0.84], iron, BRASS, 0.16)
    b.disk([side * 1.36, 0.13, 0], 0.69, 0.47, iron, BRASS, 12, 'x')
    b.disk([side * 1.59, 0.13, 0], 0.43, 0.16, gilt, BRASS, 9, 'x')
    b.disk([side * 1.711, 0.13, 0], 0.28, 0.096, blue, BRASS, 7, 'x')
  }
  b.at([0, 0.13, 0], 0, () => axle(b, 1.07, plume, bronze, 12, 'x'))
}
function outrigger(q, n, theta, r) {
  const outer = n === 1 || n === 4
  const width = outer ? 1.11 : 1.61
  const reach = outer ? 7.41 : 3.34
  const mount = q.piece(
    zero,
    (b) => {
      b.block([0, 0.27, -0.81], [2.61, 1.91, 2.89], dark, BRASS, 0.21, 0.81)
      axle(b, 1.36, plume, bronze, 12, 'x')
      for (let j of sides) b.disk([j * 1.21, 0.16, 0], 0.94, 0.48, blue, BRASS, 14, 'x', 0.11)
    },
    (p, a) => {
      p.position.set(
        ...around(theta, r - 1.29 - 2.24 * a.phase, 4.87 + 0.57 * a.wind + 0.51 * a.phase - 0.54 * a.stun)
      )
      p.rotation.y = theta
    },
    q.root
  )
  const yoke = q.piece(
    zero,
    (b) => {
      axle(b, 1.21, plume, iron, 12, 'x')
      for (let j of sides) {
        b.disk([j * width * 0.96, 0, 0], 0.81, 0.49, bronze, BRASS, 11, 'x')
        b.disk([j * width * 1.19, 0, 0], 0.46, 0.37, blue, BRASS, 11, 'x')
      }
    },
    (p, a) => {
      const press = (a.pattern === 'hammer' || a.pattern === 'crush') && (n === 0 || n === 5)
      const tip = press ? 1.4 * a.wind - 0.51 * a.fire : 0
      p.position.set(
        ...around(theta, r + 0.97 - 1.67 * a.phase, 4.46 + 0.27 * a.wind + tip - 0.37 * a.stun)
      )
      p.rotation.y = theta
    },
    q.root
  )
  // Split the turning impulse across a steering rack and a braked shoe.
  // On a lunge the shoe slides with the chassis and digs in under recovery.
  const pad = q.piece(
    zero,
    (b) => shoe(b, outer, n),
    (p, a) => {
      const slam = (a.pattern === 'hammer' || a.pattern === 'crush') && (n === 0 || n === 5)
      const moved = slam ? 2.71 * a.wind : 0
      const l = reach + r + (outer ? 1 : 0.57) - a.phase * (outer ? 4.33 : 2.19)
      const swivel = 0.129 * sin(n + 0.61 * a.t) * a.move
      const sweep = theta + swivel
      const { x, z } = q.root.position
      const dir = sweep + q.root.rotation.y
      const forward = x * sin(dir) + z * cos(dir)
      const stop = Math.sqrt(Math.max(0, forward * forward + 49.41 ** 2 - x * x - z * z)) - forward
      const extension = Math.min(l + 0.34 * a.wind + 0.17 * a.fire, stop)
      p.position.set(...around(sweep, extension, 1.51 + moved))
      p.rotation.y = theta + swivel * 1.89
      p.rotation.x = -moved * 0.12
    },
    q.root
  )
  q.shoes.push(pad)
  cylinder(q, mount, yoke, width * 0.97, true)
  cylinder(q, yoke, pad, width, false)
}

// A two-layer blast shield protects each launcher from debris. The
// strakes point back down the launch rails, then hinge out as the skirts
// separate, exposing the radiators that drive the phase-two cutters.
function deflector(b, s) {
  b.at(
    zero,
    0,
    () => {
      fold(
        b,
        [
          [-0.93, -0.67, 0.41, 0.41],
          [-0.11, -1.53, 0.87, 0.77],
          [0.56, -2.17, 1.21, 0.93],
          [1.74, -2.11, 1.51, 0.04],
          [3.4, -1.91, 1.36, -1.57],
          [4.47, -0.87, 1.01, -3.18],
          [4.66, 0.42, 0.76, -4.04],
        ],
        red,
        white
      )
      fold(
        b,
        [
          [-0.82, -0.12, 0.44, 0.06],
          [0.07, 0.27, 1.36, 0.77],
          [0.47, 0.71, 1.81, 0.83],
          [1.73, 1.39, 1.91, -0.47],
          [3.24, 1.41, 1.57, -2.86],
        ],
        white,
        red
      )
      b.disk(zero, 0.86, 2.83, iron, BRASS, 10, 'x')
      b.disk([1.44, 0, 0], 0.61, 0.31, gold, BRASS, 8, 'x')
      for (let j = 0; j < 4; j++) {
        b.beam(
          [-1.94 + j * 0.66, 0.32, 0.29],
          [-1.56 + j * 0.63, 2.93 - j * 0.27, -1.43 + j * 0.21],
          0.29,
          0.47,
          blue,
          BRASS,
          0.7
        )
        b.beam(
          [-1.94 + j * 0.66, 0.32, 0.01],
          [-1.56 + j * 0.63, 2.93 - j * 0.27, -1.58 + j * 0.21],
          0.109,
          0.14,
          heat,
          FIRE,
          0.59
        )
      }
      b.beam([0.87, -0.19, 0.04], [0.39, 3.41, -1.74], 0.52, 0.54, dark, BRASS, 0.69)
    },
    [s, 1, 1]
  )
}
function gunPort(b) {
  const outline = [
    [-4.87, 0.19],
    [-3.83, 1.91],
    [-1.87, 2.39],
    [2.44, 2.29],
    [3.94, 1.77],
    [4.89, 0.14],
    [3.61, -1.91],
    [2.07, -2.24],
    [-2.33, -2.21],
    [-3.76, -1.68],
  ]
  const row = (s, z) => outline.map(([x, y]) => [s * x, s * y, z])
  const edges = [
    row(0.97, -1.71),
    row(1.06, -0.63),
    row(1.03, 0.49),
    row(0.954, 0.78),
    row(0.787, 0.89),
    row(0.729, 0.76),
    row(0.719, 0.45),
    row(0.656, 0.46),
    row(0.62, 0.19),
    row(0.61, -0.81),
  ]
  b.join(
    edges,
    [iron, buff, white, red, bronze, dark, gilt, blue, char],
    [BRASS, ENAMEL, ENAMEL, ENAMEL, BRASS, BRASS, BRASS, BRASS, BRASS]
  )
  b.cap(edges.at(-1), black, BRASS)
  const door = [row(0.659, -0.31), row(0.616, 0.051), row(0.591, 0.113)]
  b.join(door, [dark, blue], BRASS)
  b.cap(door.at(-1), 0x16151a, BRASS)
  for (let j of sides) {
    b.block([0, j * 0.93, 0.17], [3.89, 0.29, 0.19], dark, BRASS, 0.077)
    b.block([0, j * 0.73, 0.17], [3.29, 0.06, 0.12], tint(blue, 0.61), BRASS)
    for (let k of sides) b.block([j * 1.91, 0.71 * k, 0.21], [0.26, 0.49, 0.21], iron, BRASS, 0.037)
  }
  for (let i = 0; i < 3; i++)
    b.block([-1.11 + i * 0.17, -0.89, 0.281], [0.054, 0.074, 0.09], 0xff9a44, FIRE)
  for (let s of sides) {
    b.beam([s * 2.71, 1.93, 0.81], [s * 3.91, 0.11, 0.83], 0.81, 0.39, white, ENAMEL)
    b.beam([s * 2.16, -1.81, 0.86], [s * 3.46, -0.79, 0.83], 1.07, 0.41, white, ENAMEL)
    b.block([s * 1.69, -1.79, 0.87], [1.24, 0.41, 0.26], white, ENAMEL)
    b.block([s * 2.17, 0.09, -0.62], [0.73, 2.34, 0.71], tint(iron, 0.61), BRASS, 0.11, 0.87)
    b.block([s * 0.36, 1.51, 0.74], [0.57, 0.27, 0.42], bronze, BRASS)
    b.block([s * 2.31, 1.34, 0.59], [0.276, 0.54, 0.41], gold, BRASS)
    for (let j = 0; j < 3; j++) pin(b, [s * (0.47 + j * 0.49), 1.79, 0.889], 0.071, bronze)
    b.block([s * 1.21, -1.29, 0.41], [1.54, 0.27, 0.49], iron, BRASS)
  }
  b.block([0, -1.87, 0.49], [2.76, 1.19, 1.11], white, ENAMEL, 0.11, 0.81)
  b.block([0, -1.94, 1.03], [1.06, 1.07, 0.36], red, ENAMEL, 0.071, 0.91)
  for (let side of sides)
    b.at([side * 5.41, -0.19, -0.91], side * 0.39, () => {
      b.block(zero, [3.67, 2.49, 1.76], white, ENAMEL, 0.16, 0.81)
      b.block([0, 0.071, 0.93], [1.73, 2.04, 0.17], buff, ENAMEL, 0.061)
      b.block([side * 1.21, 0.09, 0.74], [0.14, 2.04, 0.37], dark, BRASS, 0.027)
      for (let k of sides) pin(b, [-side * 0.71, 0.76 * k, 1.044], 0.084, iron)
    })
}

function missiles(b) {
  b.block(zero, [4.04, 3.84, 5.14], dark, BRASS, 0.32, 0.93)
  b.block([0, 0.06, 0], [4.39, 3.45, 4.49], red, ENAMEL, 0.31, 0.91)
  b.block([0, 1.81, 0], [3.98, 0.43, 4.97], white, ENAMEL, 0.13)
  for (let s of sides) {
    b.block([s * 1.61, 0.09, 1.81], [0.33, 3.77, 1.31], gilt, BRASS, 0.091)
    for (let v of sides) {
      const p = [s * 0.81, v * 0.79, 2.61]
      b.ring(p, 1.01, 0.23, 1.27, white, ENAMEL, 6, 'z')
      b.disk(plus(p, [0, 0, -0.35]), 0.84, 0.59, black, BRASS, 6, 'z', 0)
      b.ring(plus(p, [0, 0, 0.14]), 0.76, 0.11, 0.84, iron, BRASS, 8, 'z')
      b.disk(plus(p, [0, 0, 0.14]), 0.33, 0.091, heat, FIRE, 8, 'z')
    }
  }
  louver(b, [0, 0.28, -2.59], 3.39, 2.16, steel, heat, 7)
}
function rotary(b, c) {
  b.disk([0, 0, -0.71], 2.18, 4.53, dark, BRASS, 18, 'z')
  for (let z of [-2.91, -0.71, 1.41]) b.ring([0, 0, z], 2.46, 0.51, 0.67, gilt, BRASS, 21, 'z')
  for (let j = 0; j < 9; j++)
    b.at(
      zero,
      0,
      () => {
        b.block([0, 2.11, -0.51], [1.21, 0.69, 3.33], j % 3 === 0 ? white : red, ENAMEL, 0.139)
      },
      1,
      0,
      (j * TAU) / 9
    )
  for (let j = 0; j < 7; j++) {
    const a = (j * TAU) / 7
    b.at([sin(a) * 1.38, cos(a) * 1.38, 0.91], 0, () => barrel(b, 0.47, 3.79, blue, c))
  }
  lens(b, [0, 0, 1.57], 0.81, bronze, c)
}
export function siege(q, c) {
  q.shoes = []
  q.tall = 14.89
  q.pivot = 6.46
  q.settle = 0.43
  for (let [n, v] of [0.761, 1.57, 2.41, 3.89, 4.71, 5.522].entries())
    outrigger(q, n, v, n % 3 === 1 ? 10.66 : 8.27)
  const hull = q.piece(
    [0, 7, 0],
    (b) => {
      b.at(
        zero,
        0,
        () => {
          b.lathe(
            zero,
            [
              [0, -3.25],
              [4.41, -3.25],
              [6.33, -2.48],
              [7.61, -0.81],
              [7.61, 0.94],
              [5.76, 2.67],
              [3.47, 2.96],
              [0, 2.96],
            ],
            [dark, iron, bronze, black, iron, bronze, dark],
            BRASS,
            20
          )
          for (let y of [-1.51, -0.71, 0.73, 1.37]) {
            b.ring(
              [0, y, 0],
              Math.abs(y) > 1 ? 7.39 : 7.81,
              0.61,
              0.23,
              Math.abs(y) > 1 ? bronze : c,
              Math.abs(y) > 1 ? BRASS : FIRE,
              32
            )
          }
          radial(b, 18, (i) => {
            b.block([0, 0.11, 7.48], [0.71, 2.82, 0.81], casing, BRASS, 0.11)
            b.block([0, 0, 7.97], [0.21, 1.83, 0.16], c, GLOW)
            b.at([0, 1.09, 6.27], 0, () => louver(b, [0, 0, 0.31], 1.56, 1.37, bronze, c, 5))
          })
        },
        [1.466, 1.09, 1.03]
      )
      b.at(
        [0, 0, 7.43],
        0,
        () => {
          b.disk(zero, 2.51, 0.79, black, BRASS, 8, 'z')
          b.ring(zero, 2.87, 0.87, 0.93, iron, BRASS, 8, 'z')
          for (let s of sides) b.block([s * 2.01, 0, 0.41], [0.69, 1.71, 0.23], blue, BRASS, 0.043)
        },
        [1.29, 0.74, 1]
      )
      for (let s of sides) {
        b.beam([s * 6.71, -2.31, -2.13], [s * 8.84, 2.51, 1.81], 1.64, 1.53, iron, BRASS)
        b.at([s * 8.61, 1.89, 0.16], 0, () => axle(b, 1.27, c, blue, 16, 'x'))
        for (let x of sides) {
          const a = [s * 6.46 + x * 0.31, -1.39, -2.61],
            z = [s * 8.33 + x * 0.41, 2.43, 1.39]
          piston(b, a, z, 0.36, bronze, true)
          b.pipe(
            [
              [s * 4.19, -1.61, x * 4.23],
              [s * 4.39, -2.44, x * 4.71],
              [s * 5.81, -2.97, x * 4.31],
              [s * 6.41, -2.61, x * 3.91],
              [s * 6.71, -1.91, x * 3.84],
            ],
            0.186,
            dark,
            BRASS,
            7
          )
        }
        b.block([s * 5.64, 1.91, -0.79], [3.67, 2.57, 3.86], dark, BRASS, 0.47, 0.87)
        b.at([s * 5.67, 3.14, -0.67], 0, () => axle(b, 1.71, c, gilt, 16, 'x'))
        b.at([s * 4.93, 1.74, 3.27], s * 0.37, () => louver(b, zero, 3.89, 0.94, gilt, c, 9))
        for (let k = 0; k < 3; k++)
          b.at([s * (3.91 + k * 1.1), 1.48, -4.35], 0, () => barrel(b, 0.61, 3.72, iron, c), 1, -2.72)
      }
      b.block([0, 2.39, -1.72], [5.37, 2.11, 5.03], casing, BRASS, 0.58, 0.71)
      louver(b, [0, 3.46, -1.68], 3.51, 2.67, bronze, c, 9, 'y')
    },
    (p, a) => {
      p.position.y =
        6.34 +
        0.14 * sin(a.t * 1.76) +
        0.38 * a.wind -
        0.56 * a.fire -
        1.09 * a.stun +
        0.79 * a.phase -
        0.54 * sin(PI * smooth(0.01, 0.37, a.change)) +
        3.14 * (1 - smooth(0.08, 0.59, a.birth))
      p.rotation.x = -0.11 * a.wind + 0.06 * a.fire + 0.03 * sin(a.t)
      p.rotation.z = 0.016 * sin(a.t * 1.41) + 0.043 * a.move * cos(a.dt * 4.41)
    }
  )
  q.panels = []
  for (let j = 1; j <= 11; j++) {
    const phi = (j * PI) / 6
    const section = q.piece(
      [0, 0, 0],
      (b) => skirt(b, j),
      (p, a) => {
        // Release in banks, with the physical plate arriving at its own
        // contact tick. A short rebound precedes the final burst of debris.
        const clock = a.change * a.transitionFrames
        const release = 8 + 4 * (j % 4),
          contact = 55 + 3 * (j % 4)
        const t = clamp((clock - release) / (contact - release))
        const after = clamp((clock - contact) / 11)
        p.visible = after < 1
        const dist = 8.16 + t * (8.47 + (j % 3)) + after * 1.37
        const up = 0.16 + 19.1 * t * (1 - t) - 6.74 * t * t + sin(PI * after) * 0.76
        p.position.set(sin(phi) * dist * 1.411, up, cos(phi) * dist)
        p.rotation.set(0.21 - t * 3.4 - after * 0.35, phi + t * 1.79, t * 2.34, 'YXZ')
        p.scale.setScalar(1 - smooth(0.14, 1, after))
      },
      hull
    )
    q.panels.push(section)
  }
  const openPort = (a) =>
    a.pattern === 'bore' ? smooth(0.01, 0.36, a.progress) * smooth(27, 9, -a.until) : 0
  q.door = q.piece(
    zero,
    (b) => b.at([0, 0, 8.71], 0, () => gunPort(b)),
    (p, a) => {
      const k = smooth(0.086, 0.79, a.change)
      p.visible = k < 0.971
      const drop = Math.max(k, openPort(a))
      p.position.z = 2.17 * k + 1.43 * (drop - k)
      p.position.y = -3.31 * drop
      p.rotation.x = 0.894 * drop
    },
    hull
  )
  q.launch = []
  for (let s of sides) {
    const turret = q.piece(
      [s * 7.24, 3.39, 0.58],
      (b) => (s < 0 ? missiles(b) : rotary(b, c)),
      (p, a) => {
        const high =
          a.pattern === 'salvo' || a.pattern === 'barrage' || (a.pattern === 'bore' && a.expanded)
        p.rotation.x =
          -0.026 - (s < 0 && high ? 0.69 : 0.09) * a.wind + 0.13 * a.fire - 0.54 * (1 - a.birth)
        p.rotation.y = s * (0.19 + 0.13 * cos(a.t)) * (1 - a.wind)
        p.rotation.z = s < 0 ? -0.14 + a.phase * 0.74 : a.t * 0.71 + a.wind * 3.26
        p.position.set(
          s * (9.24 + 0.51 * a.phase),
          3.24 + 0.66 * a.wind - 2.51 * a.phase,
          0.13 + 1.31 * a.wind - 1.12 * a.fire
        )
      },
      hull
    )
    q.launch.push(turret)
    q.piece(
      [s * 7.14, 2.94, -1.76],
      (b) => deflector(b, s),
      (p, a) => {
        const deploy = smooth(s < 0 ? 0.13 : 0.22, 0.76, a.change)
        const lock = sin(PI * smooth(0.67, 0.91, a.change))
        p.rotation.set(
          -0.46 + 0.23 * deploy + 0.17 * a.fire,
          -s * 0.21,
          -s * (0.85 + 0.13 * a.wind - 0.69 * deploy - 0.093 * lock),
          'YXZ'
        )
      },
      hull
    )
    q.piece(
      [s * 4.62, 0, 0],
      (b) => {
        b.beam([0, 0, -2.71], [s * 3.21, 1.61, 1.13], 1.21, 1.27, gilt, BRASS)
        b.at([s * 2.93, 1.41, 1.49], s * 0.29, () => cutter(b, 3.26, 0.67, gilt, c, 'z', 17))
      },
      (p, a) => {
        p.rotation.z = -s * a.t * 1.78
        p.position.x = s * (5.01 + 2.16 * a.wind)
        p.position.z = 3.06 + 2.11 * a.fire
        p.position.y = -1.93 + 0.78 * a.wind
        p.scale.setScalar(0.42 + 0.58 * a.phase)
      },
      hull
    )
  }
  q.bore = q.piece(
    [0, 0, 7.51],
    (b) => {
      barrel(b, 1.09, 6.13, gilt, c, true)
      for (let j = 0; j < 3; j++)
        b.at(
          zero,
          0,
          () => {
            b.beam([0, 1.24, 0.19], [0, 1.16, 3.14], 1.29, 0.61, red, ENAMEL, 0.59)
            b.beam([0, 1.21, 3.04], [0, 1.04, 5.74], 0.79, 0.49, white, ENAMEL, 0.39)
            b.beam([0, 1.57, 0.91], [0, 1.43, 2.46], 0.13, 0.18, c, FIRE)
          },
          1,
          0,
          (TAU * j) / 3
        )
    },
    (p, a) => {
      const opening = openPort(a)
      const extension = Math.max(a.phase, opening)
      const recoil = a.pattern === 'bore' ? a.fire * 2.9 : a.fire * extension * 1.17
      p.position.z = 1.36 + 6.39 * extension + extension * a.wind * 1.47 - recoil
      p.rotation.x = 0.17 * opening
      p.rotation.z = a.t * 1.21 + a.wind * opening * 3.1
    },
    hull
  )
}
