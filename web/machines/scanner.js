import { zero, cos, sin, PI, smooth, mix, BRASS, GLOW, GLASS, FIRE } from '../form.js'
import { iron, bronze, black, gold } from './metals.js'
import { cable } from '../architecture.js'
import { steel, gilt, radial, lantern, piston, band, louver, pin, lens, axle } from './rig.js'
import { glaze, inlay, alloy, sides } from '../constructs/workshop.js'
import { tip } from '../sweep.js'
const porcelain = 0xe4f3fe,
  lapis = 0x1c4281,
  patina = 0x429caa,
  copper = 0xe9af5c,
  glass = 27

// A double transit instrument. Its graduated vertical circle turns on a
// porcelain carriage. Two independent surveying mirrors translate along
// a common bearing when the interlock releases.
function dial(b, r, c, high) {
  const start = high ? -0.82 : -1.42,
    end = high ? 3.04 : 1.09
  b.ring(zero, r, 0.64, 0.52, lapis, glaze, 27, 'z', start, end)
  for (const d of [-0.67, 0.087]) {
    b.ring(zero, r + d, 0.116, 0.72, d < 0 ? gold : bronze, alloy, 29, 'z', start - 0.02, end + 0.02)
  }
  b.ring(zero, r - 0.58, 0.053, 0.81, c, GLOW, 29, 'z', start + 0.073, end - 0.073)
  for (let i = 0; i <= 64; i++) {
    const a = mix(start, end, i / 64)
    b.at(
      zero,
      0,
      () => {
        b.block(
          [0, r - 0.19, 0.285],
          [i % 4 ? 0.036 : 0.083, i % 4 ? 0.19 : 0.425, 0.063],
          i % 8 ? gold : porcelain,
          inlay
        )
        if (i % 16 === 0) {
          b.block([0, r - 0.266, -0.03], [0.29, 0.97, 0.88], copper, alloy, 0.037)
          pin(b, [0, r - 0.266, 0.454], 0.102, c)
          b.beam([0, r - 0.64, -0.28], [0, r * 0.29, -0.67], 0.36, 0.37, bronze, alloy, 0.59)
          b.beam([0.23, r - 0.65, -0.26], [r * 0.44, r * 0.33, -0.69], 0.109, 0.12, copper, BRASS)
        }
      },
      1,
      0,
      -a
    )
  }
  for (let a of [start, end]) {
    b.at(
      zero,
      0,
      () => {
        b.plate(
          [
            [-0.54, r - 0.53],
            [0.39, r - 1.19],
            [0.37, r + 0.42],
            [-0.28, r + 0.42],
          ],
          0,
          0.89,
          porcelain,
          glaze,
          0.11
        )
        b.block([0.085, r - 0.24, 0.51], [0.22, 1.24, 0.163], patina, glaze, 0.032)
        b.disk([0, r - 0.23, 0.57], 0.224, 0.184, bronze, alloy, 9, 'z')
        b.disk([0, r - 0.23, 0.68], 0.139, 0.101, c, FIRE, 9, 'z', 0)
      },
      1,
      0,
      -a
    )
  }
}

function reflector(q, port, c) {
  const high = port === 0,
    y = high ? 10.6 : 6.19
  const bearing = q.piece(
    [0, y, 0],
    (b) => {
      band(b, zero, 1.23, 1.72, lapis, c)
      b.block([0, 0.12, -1.38], [2.74, 2.27, 3.2], patina, glaze, 0.45, 0.9)
      b.at([0, 0, -3.12], PI, () => louver(b, zero, 2.38, 1.46, bronze, c, 9))
      b.block([0, 0.22, -2.31], [3.21, 0.481, 1.17], bronze, alloy, 0.17)
      for (let s of sides) {
        b.plate(
          [
            [s * 0.83, 0.95],
            [s * 2.92, 0.61],
            [s * 2.71, -0.59],
            [s * 0.89, -1.03],
          ],
          -0.19,
          1.64,
          porcelain,
          glaze,
          0.135
        )
        b.beam([s * 2.63, 0, -0.4], [s * 2.61, 0, 2.11], 0.78, 1, lapis, glaze, 0.81)
        b.at([s * 2.62, 0, 2.09], 0, () => axle(b, 0.886, c, bronze, 14, 'x'))
        cable(b, [s * 1.41, 0.31, -2.1], [s * 2.89, 0.31, 2.11], 1.46, 0.113, black)
        cable(b, [s * 1.41, 0.29, -1.2], [s * 2.88, 0.37, 1.89], 1.01, 0.077, copper)
      }
    },
    (p, a) => {
      const sweep = a.operations.find((h) => h.pattern === 'traverse' && h.port === port)
      const idle = (high ? 0.41 : -0.64) * sin(a.t * 0.72 + 0.37 * port)
      let aim = idle * (1 - a.power)
      if (sweep) {
        const v = tip(sweep, a.frame)
        const yaw = Math.atan2(v[0] - sweep.a[0], v[1] - sweep.a[1]) - a.yaw
        const d = yaw - idle
        aim = idle + Math.atan2(sin(d), cos(d)) * smooth(sweep.start, sweep.impact - 3, a.frame)
      }
      p.rotation.y = aim
      p.position.y = y + (high ? 1.56 : -0.31) * a.phase - 0.64 * a.stun
    }
  )
  const mirror = q.piece(
    [0, 0, 2.11],
    (b) => {
      // Concave bronze honeycomb backing and a polished central iris.
      b.lathe(
        zero,
        [
          [0, -1.26],
          [1.47, -0.79],
          [2.22, 0.12],
          [2.21, 0.61],
          [1.81, 0.77],
          [0.78, -0.21],
          [0, -0.29],
        ],
        [black, lapis, bronze, porcelain, patina, glass],
        [BRASS, glaze, alloy, glaze, glaze, GLASS],
        26,
        'z'
      )
      for (let r of [1.18, 1.61, 1.93]) {
        b.ring([0, 0, r - 0.987], r, 0.099, 0.097, r > 1.8 ? gilt : gold, alloy, 30, 'z')
      }
      for (let i = 0; i < 12; i++)
        b.at(
          zero,
          0,
          () => {
            b.beam([0, 0.79, -0.13], [0, 1.83, 0.88], 0.13, 0.16, copper, alloy)
            b.block([0, 2.07, 0.628], [0.384, 0.33, 0.37], i % 3 ? lapis : porcelain, glaze, 0.061)
            b.block([0, 2.08, 0.835], [0.119, 0.19, 0.023], c, FIRE)
            if (i % 3 === 0) b.beam([0, 1.91, 0.91], [0, 0.62, 1.53], 0.136, 0.163, bronze, alloy)
          },
          1,
          0,
          (i * PI) / 6
        )
      b.lathe(
        zero,
        [
          [0.94, -0.39],
          [0.91, 0.471],
          [0.83, 0.562],
          [0.71, 1.47],
          [0.84, 1.61],
        ],
        [gilt, black, bronze, lapis],
        alloy,
        18,
        'z'
      )
      lens(b, [0, 0, 1.62], 0.84, copper, c, 1)
      if (high) {
        // Split counterweight horns and a sliding sunshield.
        for (let s of sides) {
          b.plate(
            [
              [s * 0.37, 1.66],
              [s * 0.76, 2.53],
              [s * 1.79, 3.11],
              [s * 1.57, 1.37],
            ],
            -0.44,
            0.61,
            porcelain,
            glaze,
            0.086
          )
          b.beam([s * 1.03, 1.71, 0.02], [s * 1.53, 2.89, 0.01], 0.19, 0.22, bronze, alloy, 0.23)
        }
      }
    },
    (p, a) => {
      let h = a.operations.find((v) => v.pattern === 'traverse' && v.port === port)
      const follow = h ? smooth(h.start, h.impact - 7, a.frame) : a.power
      p.rotation.x =
        mix((high ? -0.19 : 0.04) + 0.14 * sin(a.t * 0.54), high ? 0.61 : 0.367, follow) + 0.56 * a.stun
      if (!high) p.rotation.x = mix(1.03, p.rotation.x, a.phase)
      p.position.z = 2.11 - 0.32 * a.fire
    },
    bearing
  )
  q.scans[port] = q.outlet(
    mirror,
    [0, 0, 1.839],
    high ? ['traverse', 'satellite', 'barrage', 'lance', 'tractor'] : ['traverse', 'crush', 'split', 'grid']
  )
}
export function scanner(q, c) {
  q.tall = 16.64
  q.pivot = 7.9
  q.float = 0.79
  q.settle = 0.68
  q.piece(zero, (b) => {
    b.lathe(
      zero,
      [
        [0, 0.08],
        [1.26, 0.12],
        [2.83, 1.22],
        [3.77, 1.66],
        [3.62, 2.31],
        [2.66, 3.01],
        [2.03, 3.24],
        [1.44, 4.32],
        [0.73, 4.46],
      ],
      [c, copper, lapis, bronze, porcelain, bronze, patina, black],
      [FIRE, alloy, glaze, alloy, glaze, alloy, glaze, BRASS],
      20
    )
    b.ring([0, 1.413, 0], 3.43, 0.23, 0.18, c, GLOW, 32)
    b.ring([0, 3.47, 0], 2.14, 0.112, 0.22, gold, alloy, 24)
    radial(b, 6, (i) => {
      const fin = i % 2 ? lapis : porcelain
      b.beam([0, 2.26, 3.21], [0, -0.14, 4.36], 1.18, 0.46, fin, glaze, 0.27)
      b.beam([0, 2.21, 3.62], [0, 0.57, 4.37], 0.247, 0.126, copper, alloy, 0.31)
      b.block([0, 2.11, 3.639], [1.47, 0.92, 0.6], bronze, alloy, 0.19)
      lens(b, [0, 2.11, 3.98], 0.33, patina, c)
      b.beam([0, 3.8, 1.52], [0, 2.69, 3.41], 0.86, 0.33, patina, glaze, 0.58)
    })
    b.disk([0, 6.51, 0], 0.79, 5.34, iron, BRASS, 15)
    for (const h of [4.51, 7.76, 8.23]) band(b, [0, h, 0], 1.14, 0.39, bronze, c)
    // Eccentric rear arch, measuring the vertical traverse.
    for (const s of sides) {
      b.pipe(
        [
          [s * 1.72, 2.46, -1.3],
          [s * 2.73, 4.21, -3.29],
          [s * 3.02, 8.78, -4.34],
          [s * 2.73, 11.61, -4.42],
        ],
        [0.47, 0.39, 0.31, 0.22],
        lapis,
        glaze,
        8
      )
      piston(b, [s * 2.71, 4.19, -3.44], [s * 1.06, 10.48, -4.04], 0.201, bronze)
      cable(b, [s * 1.33, 2.17, -2.84], [s * 3.14, 9.88, -4.46], 1.19, 0.117, copper)
    }
    b.at([0, 9.29, -4.42], 0, () => axle(b, 1.83, c))
  })
  for (let i = 0; i < 2; i++)
    q.piece(
      [0, 9.29, -4.76 + i * 0.91],
      (b) => {
        dial(b, i ? 5.75 : 6.86, c, !i)
        b.beam([0, 0, -0.47], [2.91, 0, -0.39], 0.434, 0.51, copper, alloy, 0.71)
        b.beam([0, 0, -0.42], [-3.11, 0, -0.41], 0.43, 0.51, bronze, alloy, 0.58)
        b.disk([0, 0, -0.57], 2.19, 0.51, lapis, glaze, 15, 'z')
        if (!i)
          b.at([0, 0, -0.814], PI, () => {
            band(b, [0, 0, 0.12], 1.47, 0.6, patina, c, 'z')
            b.ring(zero, 2.087, 0.104, 0.29, gilt, alloy, 24, 'z')
            for (let j = 0; j < 12; j++)
              b.at(
                zero,
                0,
                () => {
                  b.block([0, 1.83, 0.08], [0.219, 0.34, 0.19], j % 3 ? bronze : porcelain, glaze)
                },
                1,
                0,
                (j * PI) / 6
              )
            lens(b, [0, 0, 0.49], 1.23, bronze, c)
          })
      },
      (p, a) => {
        p.rotation.z =
          (i ? 2.95 : 0.17) + (i ? 1 : -1) * (0.44 * sin(a.t * 0.37) + 0.92 * a.wind + 0.84 * a.phase)
        p.rotation.x = 0.07 - 0.16 * a.phase
      }
    )
  q.piece(
    [0, 9, 0],
    (b) => {
      b.disk([0, 0.32, 0], 0.66, 6.74, steel, BRASS, 12)
      lantern(b, [0, 3.62, 0], 0.57, 1.92, c)
      b.disk([0, 4.88, 0], 0.064, 1.38, gilt, alloy, 7)
    },
    (p, a) => (p.position.y = 9 + 1.56 * a.phase - 0.64 * a.stun)
  )
  // The optical table isolates the survey drive from the frame's
  // recoil and from impacts while the reflector is in use.
  q.actions.push((a) => {
    if (!a.operations.some((h) => h.sweep)) return
    q.body.rotation.x = 0
    q.body.rotation.z = 0
  })
  q.scans = []
  reflector(q, 0, c)
  reflector(q, 1, c)
}
