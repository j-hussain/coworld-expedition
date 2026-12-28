// The two loads share a cast bogie and tow system. A ceramic pressure
// vessel carries the spares. The screen carriage carries a fan of emitters.
import { zero, sin, cos, PI, TAU, BRASS, ENAMEL, GLOW, FIRE } from '../form.js'
import { iron, bronze, gold } from './metals.js'
import { gilt, piston, radial, axle, lantern, barrel, track, lens, pin, louver } from './rig.js'
import { torus } from './parts.js'
const sides = [-1, 1]
const cab = 0x515758,
  ceramic = 0xbba579,
  crimson = 0x8d3727,
  petrol = 0x26414a

function bed(q, c, color) {
  q.settle = 0.06
  // The fairlead pays into an armoured trench in the apron.
  q.piece(
    [0, 0.302, 3.46],
    (b) => {
      for (let s of sides) {
        b.block([s * 0.26, 0, 0.5], [0.19, 0.19, 1], iron, BRASS)
        b.block([s * 0.26, 0.09, 0.5], [0.075, 0.041, 1], c, FIRE)
        b.beam([s * 0.26, 0.06, 0], [s * 0.26, 0.822, 0.003], 0.21, 0.005, bronze, BRASS)
      }
    },
    (g, a) => {
      g.scale.z = 41 * (1 - 0.76 * a.tow) - 8.92
    },
    q.root
  )
  q.piece(
    [0, 0.8, 3.16],
    (b) => {
      b.disk(zero, 0.52, 1.65, bronze, BRASS, 16, 'x')
      for (const s of sides) b.ring([s * 0.56, 0, 0], 0.572, 0.18, 0.117, iron, BRASS, 16, 'x')
      for (let j = 0; j < 7; j++)
        b.block(
          [0, 0.48 * cos((TAU * j) / 7), 0.48 * sin((TAU * j) / 7)],
          [0.926, 0.139, 0.142],
          gilt,
          BRASS
        )
    },
    (g, a) => {
      g.rotation.x = -a.travel / 0.52
    }
  )
  q.piece(zero, (b) => {
    b.block([0, 1.09, 0], [4.49, 1.12, 5.95], iron, BRASS, 0.31, 0.87)
    b.block([0, 1.78, 0], [5.21, 0.46, 5.69], color, BRASS, 0.29, 0.93)
    for (let side of sides) {
      track(q, b, [side * 2.34, 0.815, 0], 0.807, 6.41, 1.05, bronze, true)
      b.block([side * 2.26, 1.86, 0], [1.14, 0.19, 5.52], color, ENAMEL, 0.16)
      for (let j = 0; j < 4; j++) {
        b.block([side * 2.87, 1.775, (j - 1.5) * 1.22], [0.19, 0.51, 1.14], color, ENAMEL, 0.071, 0.9)
        b.block(
          [side * 2.966, 1.75, (j - 1.5) * 1.22],
          [0.035, 0.085, 0.57],
          j % 2 ? c : gold,
          j % 2 ? FIRE : BRASS
        )
      }
      for (let offset of [-1.9, 1.9]) {
        b.at([2.65 * side, 2.02, offset], side * PI * 0.5, () => louver(b, zero, 0.89, 0.51, bronze, c, 5))
      }
      b.at([0, 1.12, side * 2.72], side > 0 ? 0 : PI, () => {
        b.block([0, 0.08, 0.185], [3.92, 0.816, 0.27], cab, BRASS, 0.11)
        for (let s of sides) {
          b.block([1.18 * s, 0, 0.427], [0.78, 0.89, 0.39], bronze, BRASS, 0.126)
          lens(b, [1.18 * s, 0.03, 0.63], 0.263, color, c)
          piston(b, [0.5 * s, 0.07, 0.49], [0.21 * s, 0.03, 0.96], 0.131)
        }
        axle(b, 0.46, c, bronze, 14, 'x')
        b.ring([0, 0, 0.92], 0.36, 0.146, 0.21, bronze, BRASS, 12, 'z')
      })
    }
    b.disk([0, 2, 0], 1.946, 0.34, iron, BRASS, 24)
    b.ring([0, 2.13, 0], 1.974, 0.19, 0.07, c, GLOW, 24)
  })
}

export function tender(q, lit) {
  q.tall = 7.2
  q.pivot = 3.3
  bed(q, lit, crimson)
  const tank = q.piece(
    [0, 3.43, 0],
    (b) => {
      // The inner pump, strapped vessel and four equalising pipes.
      b.lathe(
        zero,
        [
          [0, -2.48],
          [0.83, -2.47],
          [1.2, -2.32],
          [1.49, -1.94],
          [1.51, -1.52],
          [1.51, 1.52],
          [1.49, 1.94],
          [1.2, 2.32],
          [0.83, 2.47],
          [0, 2.48],
        ],
        [iron, bronze, ceramic, crimson, ceramic, crimson, ceramic, bronze, iron],
        [BRASS, BRASS, ENAMEL, ENAMEL, ENAMEL, ENAMEL, ENAMEL, BRASS, BRASS],
        24,
        'z'
      )
      for (let j of [-1.5, -0.6, 0.6, 1.5]) {
        b.disk([0, 0, j], 1.615, 0.21, iron, BRASS, 24, 'z', 0)
        b.disk([0, 0, j], 1.639, 0.113, bronze, BRASS, 24, 'z', 0)
        for (let s of sides) b.block([s * 1.51, -0.7, j], [0.237, 1.47, 0.371], iron, BRASS, 0.046)
      }
      for (let s of sides) {
        b.at([0, 0, s * 2.43], s > 0 ? 0 : PI, () => {
          lens(b, zero, 0.91, crimson, lit, 1)
          for (let j = 0; j < 5; j++) {
            const a = j * 0.62 - 1.24
            b.block(
              [sin(a) * 1.23, cos(a) * 1.23, -0.16],
              [0.205, 0.16, 0.37],
              j % 2 ? bronze : lit,
              j % 2 ? BRASS : FIRE
            )
          }
        })
        for (let j of [0, 1]) {
          let x = (1.86 + 0.27 * j) * s
          b.pipe(
            [
              [1.29 * s, 0.13 + j * 0.29, -1.94],
              [x, 0.15 + j * 0.34, -1.74],
              [x, 0.26 + j * 0.31, -1.52],
              [x, 0.26 + j * 0.31, 1.52],
              [x, 0.15 + j * 0.34, 1.74],
              [1.29 * s, 0.13 + j * 0.29, 1.94],
            ],
            0.174,
            j ? bronze : crimson,
            BRASS,
            9
          )
          for (let z of [-1.43, 1.36]) b.disk([x, 0.26 + j * 0.31, z], 0.21, 0.13, gilt, BRASS, 10, 'z')
        }
        for (let z of [-1, 1]) lantern(b, [s * 1.99, -0.69, z], 0.28, 1.27, lit)
        b.block([s * 0.55, 1.53, 0], [0.34, 0.17, 3.17], iron, BRASS, 0.049)
      }
      b.disk([0, 1.69, 0], 1.13, 0.47, bronze, BRASS, 18)
    },
    (g, a) => {
      g.position.y = 3.43 + 0.071 * sin(a.t * 2) - 0.17 * a.fire
    }
  )
  const turret = q.piece(
    [0, 2.04, 0],
    (b) => {
      b.disk(zero, 1.36, 0.41, iron, BRASS, 20)
      b.ring([0, 0.09, 0], 1.39, 0.14, 0.11, lit, GLOW, 24)
      for (let s of sides) {
        b.beam([1.13 * s, 0, -0.56], [1.04 * s, 0.88, 0.13], 0.369, 0.54, crimson, ENAMEL, 0.84)
        b.disk([1.12 * s, 0.87, 0.04], 0.51, 0.38, bronze, BRASS, 14, 'x')
        b.disk([1.34 * s, 0.87, 0.04], 0.22, 0.09, lit, GLOW, 9, 'x')
      }
    },
    (g, a) => {
      g.rotation.y = a.aim
    },
    tank
  )
  const tube = q.piece(
    [0, 0.89, 0],
    (b) => {
      barrel(b, 0.77, 2.69, crimson, lit, 1)
      b.disk([0, 0, -0.55], 0.833, 1.15, iron, BRASS, 15, 'z')
      b.disk([0, 0, -1.1], 0.73, 0.27, ceramic, ENAMEL, 13, 'z')
      for (let s of sides) piston(b, [0.56 * s, -0.36, -0.92], [0.61 * s, -0.27, 1.69], 0.127, bronze, true)
    },
    (g, a) => {
      const aim = a.pattern === 'mortar' ? 0.97 : 0.14
      g.rotation.x = -0.28 - a.wind * aim + 0.37 * a.fire + 0.61 * a.stun
      g.position.z = 0.32 * a.wind - 0.89 * a.fire
    },
    turret
  )
  q.outlet(tube, [0, 0, 2.69])
}

export function screen(q, lit) {
  q.tall = 10.3
  q.pivot = 4.91
  bed(q, lit, petrol)
  q.piece([0, 2.12, 0], (b) => {
    b.lathe(
      zero,
      [
        [2.27, 0],
        [2.27, 0.31],
        [1.74, 0.67],
        [1.57, 1.27],
        [1.32, 1.55],
        [1.14, 1.8],
        [0, 1.8],
      ],
      [petrol, bronze, petrol, gilt, cab, iron],
      BRASS,
      12
    )
    radial(b, 12, (j) => {
      piston(b, [0, 0.35, 2.29], [0, 1.39, 1.58], 0.17, bronze)
      if (j % 2) lantern(b, [0, 0.71, 1.84], 0.229, 1.04, lit)
    })
  })
  const fork = q.piece(
    [0, 3.69, 0],
    (b) => {
      b.disk(zero, 1.45, 0.58, iron, BRASS, 18)
      b.ring([0, 0.24, 0], 1.446, 0.11, 0.125, lit, GLOW, 18)
      for (let s of sides) {
        const x = s * 1.67
        b.beam([s * 0.87, -0.16, 0], [x, 1.61, 0], 0.71, 0.822, bronze, BRASS, 0.82)
        b.disk([x, 1.55, 0], 0.73, 0.63, cab, BRASS, 15, 'z')
        b.ring([x, 1.55, 0], 0.51, 0.124, 0.8, gilt, BRASS, 14, 'z')
        b.disk([x, 1.55, 0], 0.32, 0.86, lit, GLOW, 12, 'z')
        b.pipe(
          [
            [0.71 * s, -0.17, -0.57],
            [1.58 * s, 0.82, -0.71],
            [x, 1.29, -0.6],
          ],
          0.17,
          iron,
          BRASS
        )
      }
      b.disk([0, 1.69, 0], 0.336, 3.25, gold, BRASS, 8)
    },
    (g, a) => {
      g.rotation.y = a.aim
      g.position.y = 3.69 - 0.51 * a.stun - 0.38 * a.fire
    }
  )
  const rotor = q.piece(
    [0, 2.37, 0],
    (b) => {
      torus(b, 2.08, 0.41, petrol, lit, 10, 1)
      torus(b, 1.38, 0.23, bronze, lit, 8, 0)
      for (let j = 0; j < 3; j++) {
        b.at(
          zero,
          0,
          () => {
            b.block([0, 1.07, 0], [0.34, 1.47, 0.51], gilt, BRASS, 0.083, 0.56)
            b.block([0, 1.12, 0.26], [0.087, 1.03, 0.061], lit, FIRE)
          },
          1,
          0,
          (j * TAU) / 3
        )
      }
      lens(b, [0, 0, 0.08], 0.77, bronze, lit, 1)
      b.disk([0, 0, -0.42], 0.88, 0.37, iron, BRASS, 13, 'z')
    },
    (g, a) => {
      g.rotation.z = 0.69 * a.t + 1.8 * a.wind
      g.position.z = 0.42 - 1.02 * a.fire
    },
    fork
  )
  q.outlet(rotor, [0, 0, 0.32])
  for (let s of sides)
    for (let pair of [-1, 1]) {
      const wing = q.piece(
        [s * 1.67, 1.55, pair * 0.42],
        (b) => {
          b.beam([0, 0, 0], [s * 0.73, 4.21, 0.14], 0.46, 0.73, petrol, ENAMEL, 0.53)
          b.beam([-0.19 * s, 0.63, 0.04], [s * 0.46, 4.69, 0.14], 0.172, 0.34, bronze, BRASS, 0.67)
          for (let j = 0; j < 6; j++) {
            const u = 0.79 + j * 0.53,
              x = s * (0.09 + u * 0.174)
            b.block(
              [x, u, 0.08],
              [1.02 - j * 0.066, 0.48, 0.6],
              j % 3 === 0 ? bronze : petrol,
              BRASS,
              0.121,
              0.81
            )
            b.block([x - 0.375 * s, u, 0.08], [0.14, 0.32, 0.375], lit, FIRE, 0.062)
            pin(b, [x, u, pair * 0.396], 0.112, iron)
          }
          b.at([s * 0.62, 4, 0.12], 0, () => lantern(b, zero, 0.227, 0.87, lit))
          b.disk(zero, 0.447, 0.408, bronze, BRASS, 11, 'z')
        },
        (g, a) => {
          g.rotation.z = s * (-0.268 + pair * 0.115 - 0.83 * a.wind + 0.43 * a.fire - 0.236 * a.stun)
          g.rotation.x = pair * (0.31 + 0.43 * a.power - 0.17 * a.fire)
        },
        fork
      )
      q.outlet(wing, [s * 0.62, 4, 0.12], ['grid', 'split'])
    }
}
