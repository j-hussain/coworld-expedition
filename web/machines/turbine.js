import { zero, plus, sin, PI, TAU, smooth, random, BRASS, BLADE, GLOW, FIRE } from '../form.js'
import { iron, bronze, black, gold } from './metals.js'
import { pennant, cable } from '../architecture.js'
import { gilt, radial, piston, band, louver, pin, lens, cutter, axle } from './rig.js'
import { glaze, alloy, sides } from '../constructs/workshop.js'
import { shell } from '../constructs/workshop.js'
const wheat = 0xf6bd48,
  reed = 0xaf6431,
  hay = 0xffedbc,
  vane = 0xbe4422,
  enamel = 0x226b69,
  moss = 0x357557,
  dusk = 0x28212b

// A curved stave reinforced on the leading edge. The blade angle washes
// out towards the tip. Air passes between the scoops even when stopped.
function flight(b, n, sails) {
  const wood = sails ? hay : reed
  for (let i = 0; i < n; i++)
    b.at(
      zero,
      0,
      () => {
        const blade = []
        for (let j = 0; j <= 6; j++) {
          const k = j / 6,
            y = 0.181 + k * 0.819
          const z = 0.046 + 0.084 * sin(k * PI)
          const lean = 0.043 + 0.084 * k * k
          const span = ((0.73 + 0.68 * sin(k * 1.82)) * (1 - 0.19 * k)) / n
          blade.push([
            [lean - span * 1.36, y, z + 0.082 * (1 - k * 0.51)],
            [lean + span * 1.32, y + 0.016, z - 0.062],
            1.05 - k * 0.59,
          ])
        }
        const bands = sails
          ? [
              [0, 0, wheat, alloy],
              [0.08, 0.019, 0xd7b176, BLADE],
              [0.28, 0.028, i % 3 ? vane : hay, glaze],
              [0.86, 0.012, i % 3 ? vane : reed, glaze],
              [1, 0, wheat, alloy],
              [1, -0.016, enamel, glaze],
              [0.23, -0.014, iron, alloy],
            ]
          : [
              [0, 0, wheat, alloy],
              [0.1, 0.021, wood, glaze],
              [0.89, 0.014, moss, glaze],
              [1, 0, gold, alloy],
              [0.38, -0.028, enamel, glaze],
            ]
        shell(b, blade, bands, [0, 0, 1])
        b.beam([0, 0.17, -0.03], [0.072, 0.73, -0.025], 0.041, 0.067, bronze, alloy, 0.51)
        if (sails) {
          const p = blade[5]
          b.beam(plus(p[0], [0, 0, 0.019]), plus(p[1], [0, 0, 0.019]), 0.034, 0.038, hay, glaze)
          b.block([0.026, 0.26, 0.041], [0.097, 0.22, 0.134], enamel, glaze, 0.021, 0.61)
          pin(b, [0.027, 0.241, 0.118], 0.022, gold)
        }
      },
      1,
      0,
      (i * TAU) / n
    )
}
function beating(a, delay = 0) {
  if (a.pattern !== 'winnow') return a.wind * 0.36
  return smooth(34, delay, a.until) * smooth(-15 - delay, -delay, a.until)
}
function turbineHead(q, origin, hand, c) {
  const main = hand === 0,
    depth = main ? 4.91 : 2.21
  const arm = q.piece(
    origin,
    (b) => {
      if (!main) {
        b.beam([0, -1.13, -0.25], [0, 0.39, 0.43], 0.46, 0.49, enamel, glaze, 0.64)
        b.disk([0, -1.08, -0.25], 0.31, 0.73, gilt, alloy, 12, 'x')
      }
      b.lathe(
        zero,
        [
          [0, -0.52],
          [0.37, -0.5],
          [0.78, -0.18],
          [0.928, -0.103],
          [1.041, -0.083],
          [1.08, 0.081],
          [1.061, 0.177],
        ],
        [iron, enamel, dusk, gilt, enamel, main ? reed : bronze],
        [alloy, glaze, BRASS, alloy, glaze, glaze],
        main ? 27 : 12,
        'z'
      )
      b.ring([0, 0, 0.178], 1.091, 0.061, 0.071, bronze, alloy, main ? 36 : 12, 'z')
      b.ring([0, 0, 0.156], 1.04, 0.014, 0.063, c, FIRE, main ? 36 : 14, 'z')
      for (let j = 0; j < (main ? 12 : 6); j++)
        b.at(
          zero,
          0,
          () => {
            b.beam([0, 0.35, -0.46], [0, 1.06, -0.01], 0.069, 0.074, bronze, alloy, 0.57)
            if (main) {
              b.block([0, 1.034, 0.082], [0.102, 0.134, 0.317], j % 3 ? enamel : hay, glaze, 0.018)
              b.block([0, 1.111, 0.11], [0.063, 0.026, 0.174], bronze, alloy)
              b.beam([0, 0.19, 0.324], [0, 1.031, 0.217], 0.023, 0.024, gilt, alloy, 0.86)
            }
          },
          1,
          0,
          (j * TAU) / (main ? 12 : 6)
        )
      if (main) {
        b.ring([0, 0, 0.24], 0.531, 0.022, 0.039, gilt, alloy, 32, 'z')
        for (let s of sides) {
          const end = s > 0 ? 0.59 : -0.16
          b.ring(zero, 1.129, 0.079, 0.19, hay, glaze, 8, 'z', end - 0.41, end + 0.27)
        }
        b.at([0, 0, -0.504], PI, () => louver(b, zero, 0.31, 0.31, bronze, c, 7))
      }
      lens(b, [0, 0, 0.301], 0.208, gilt, c)
    },
    (p, a) => {
      const signal = beating(a, main ? 0 : 16)
      if (main) {
        p.rotation.x = -0.21 + 0.087 * sin(0.93 * a.t) + 0.54 * signal - 0.19 * a.fire + 0.53 * a.stun
        p.position.y = origin[1] - 0.71 * signal + 0.66 * a.phase
      } else {
        const s = smooth(0.024, 0.89, a.change)
        p.position.x = origin[0] + 2.24 * s * hand
        p.position.y = origin[1] + s * 2.39
        p.rotation.y = hand * (1.19 + 0.917 * s)
        p.rotation.x = -0.39 + 0.71 * signal - 0.22 * a.wind
      }
    }
  )
  arm.scale.setScalar(depth)
  q.piece(
    [0, 0, -0.044],
    (b) => {
      flight(b, main ? 13 : 9, main)
      b.disk([0, 0, 0.099], 0.26, 0.29, enamel, glaze, 18, 'z')
      b.ring([0, 0, 0.221], 0.261, 0.038, 0.029, c, FIRE, 24, 'z')
      b.disk([0, 0, 0.24], 0.21, 0.076, bronze, alloy, 9, 'z', 0)
    },
    (p, a) => {
      // Shape the acceleration as the square of a smooth pulse. It
      // completes one whole extra turn and settles without a phase jump.
      const slide = a.pattern === 'winnow' ? smooth(30, -12, a.until) * TAU : 0
      p.rotation.z = main ? a.dt * 1.31 + slide : hand * (a.dt * 2.11 + slide)
    },
    arm
  )
  if (main) q.chaff = q.outlet(arm, [0, 0, 0.39], ['winnow', 'seeds', 'orbit', 'rush'])
  else q.blowers.push(q.outlet(arm, [0, 0, 0.38], ['winnow', 'surge', 'flood', 'arc']))
}

export function turbine(q, c) {
  q.tall = 17.61
  q.pivot = 8.43
  q.settle = 0.41
  q.blowers = []
  const rng = random(813)
  q.piece(zero, (b) => {
    for (let s of sides) {
      const x = s * 3.08
      b.at([x, 2.74, -1.06], 0, () => axle(b, 2.31, c, gilt, 13, 'x'))
      // The threshing drum carries a matched pair of grain bins.
      b.at([x, 4.09, -2.38], 0, () => {
        b.lathe(
          zero,
          [
            [0.36, 0],
            [1.28, 1.51],
            [1.33, 3.69],
            [1.13, 4.71],
            [1.07, 4.93],
            [0.63, 5.41],
            [0, 5.56],
          ],
          [bronze, enamel, hay, enamel, reed, bronze],
          [alloy, glaze, glaze, glaze, glaze, BRASS],
          13
        )
        for (const h of [1.62, 3.12, 3.61, 4.78])
          b.ring([0, h, 0], h < 4 ? 1.42 : 1.26, 0.19, 0.18, bronze, alloy, 14)
        b.ring([0, 2.86, 0], 1.36, 0.157, 0.19, c, FIRE, 14)
        radial(b, 7, () => b.beam([0, 0.89, 0.97], [0, 4.62, 1.19], 0.152, 0.17, reed, glaze, 0.6))
        b.pipe(
          [
            [0, 3.33, 0],
            [s * 0.39, 4.71, -1.01],
            [0, 6.96, -1.79],
            [-s * 2.59, 8.26, -2.06],
          ],
          0.38,
          enamel,
          glaze,
          9
        )
      })
      b.pipe(
        [
          [s * 1.15, 3.86, -1.13],
          [x, 4.45, -1.22],
          [s * 4.58, 4.69, -0.09],
          [s * 4.31, 6.21, 0.56],
        ],
        [0.71, 0.56, 0.42, 0.29],
        bronze,
        alloy,
        8
      )
      cable(b, [x, 6.91, -2.86], [s * 0.71, 10.73, -3.28], 2.12, 0.114, black)
      b.beam([x, 2.71, -0.63], [x * 0.23, 11.49, -0.36], 0.627, 0.961, enamel, glaze, 0.81)
      b.beam([x, 2.66, 0.19], [x * 0.31, 10.91, -0.76], 0.39, 0.47, bronze, alloy, 0.49)
      piston(b, [x, 3.26, -0.74], [x * 0.34, 11.93, -0.74], 0.32, reed)
      // Dyed pennants flanking a comb of deep grooves.
      pennant(b, [x, 7.77, -3.93], 1.59, 3.49, vane, rng, PI)
      b.block([x, 3.79, 0.02], [2.23, 1.38, 3.16], reed, glaze, 0.18, 0.86)
      louver(b, [x, 3.83, 1.51], 1.93, 0.87, enamel, c)
    }
    b.disk([0, 2.38, -0.96], 1.78, 6.34, iron, BRASS, 10, 'x')
    b.block([0, 3.43, -0.87], [6.36, 2.17, 4.44], enamel, glaze, 0.56, 0.76)
    b.at([0, 3.64, -3.06], PI, () => louver(b, zero, 3.19, 1.51, bronze, c, 9))
    b.block([0, 4.06, 1.39], [4.57, 1.23, 2.41], hay, glaze, 0.281, 0.89)
    band(b, [0, 3.74, 2.11], 1.92, 1.44, bronze, c)
    b.disk([0, 3.1, 2.11], 1.12, 3.26, dusk, BRASS, 12)
    b.block([0, 9.27, -1.64], [2.73, 6.76, 2.27], enamel, glaze, 0.47, 0.73)
    b.at([0, 9.31, -2.73], PI, () => louver(b, zero, 2.19, 3.37, bronze, c, 8))
    b.pipe(
      [
        [0, 7.29, -1.84],
        [0.06, 10.71, -3.29],
        [0, 13.04, -4.01],
        [0, 14.36, -3.23],
        [0, 14.21, 0],
      ],
      [0.69, 0.61, 0.86, 0.81, 0.57],
      reed,
      alloy,
      11
    )
    band(b, [0, 12.31, -3.81], 1.11, 0.83, gilt, c)
  })
  for (let s of sides) {
    q.piece(
      [3.08 * s, 2.62, -1.06],
      (b) => {
        b.ring(zero, 2.68, 0.63, 2.11, enamel, glaze, 21, 'x')
        for (let j = 0; j < 20; j++)
          b.at(
            zero,
            0,
            () => {
              b.block([0, 2.63, 0], [2.03, 0.29, 0.42], j % 3 ? iron : bronze, alloy)
            },
            1,
            (j * TAU) / 20
          )
      },
      (p, a) => (p.rotation.x = (a.travel - s * 3.08 * a.steering) / 2.69)
    )
    // The telescoping support terminates on the blower's trunnion
    // throughout deployment. Its rod inherits the actual strut angle.
    q.piece(
      [s * 3.23, 4.32, -0.29],
      (b) => {
        b.beam(zero, [0, 1, 0], 0.52, 0.59, enamel, glaze, 0.81)
        for (let j of sides) b.beam([j * 0.39, 0.07, 0], [j * 0.39, 0.86, 0], 0.13, 0.19, bronze, alloy)
        b.block([0, 0.33, 0.03], [1.16, 0.54, 0.96], reed, glaze, 0.065, 0.79)
        for (let y of [0.17, 0.51]) b.block([0, y, 0.09], [1.26, 0.044, 1.01], bronze, alloy)
        b.block([0, 0.33, 0.51], [0.46, 0.21, 0.16], hay, glaze)
      },
      (p, a) => {
        const f = smooth(0.024, 0.89, a.change),
          width = 1.94 + 2.24 * f,
          rise = 2.01 + 2.39 * f
        p.rotation.z = -s * Math.atan2(width, rise)
        p.scale.y = Math.hypot(width, rise)
      }
    )
    turbineHead(q, [s * 5.17, 6.33, -0.291], s, c)
  }
  turbineHead(q, [0, 11.714, 1.08], 0, c)
  const thresh = q.piece(
    [0, 1.75, 2.11],
    (b) => {
      cutter(b, 5.48, 0.31, enamel, c, 'y', 18)
      b.ring(zero, 4.48, 0.26, 0.31, c, GLOW, 31)
    },
    (p, a) => {
      const release = a.pattern === 'winnow' ? smooth(5, -14, a.until) * smooth(-27, -17, a.until) : a.fire
      p.rotation.y = -1.49 * a.dt - 0.12 * sin(a.t) - 0.61 * release
      p.position.y = 1.66 + 0.57 * a.wind - 0.73 * release
      p.scale.setScalar(1 + 0.31 * release)
    }
  )
  q.outlet(thresh, [0, 0.57, 0], ['sweep', 'winnow'])
}
