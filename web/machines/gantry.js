import { zero, cos, sin, PI, smooth, mix, BRASS, BLADE, GLOW, FIRE } from '../form.js'
import { iron, bronze, black } from './metals.js'
import { cable } from '../architecture.js'
import { steel, radial, lantern, piston, band, louver, pin, track, axle, anchorChain } from './rig.js'
import { glaze, alloy, sides } from '../constructs/workshop.js'
import { vapour } from '../weather.js'
import { spline } from '../constructs/workshop.js'

const ironwork = 0x212939,
  clinker = 0x753227,
  oxide = 0xc94023,
  ceramic = 0xecb07e,
  amber = 0xffac33,
  blaze = 0xff5718,
  allot = 0x718599
function pouring(a) {
  return a.pattern === 'pour'
    ? smooth(27, 8, a.until) * smooth(a.expanded ? -49 : -31, a.expanded ? -38 : -20, a.until)
    : 0
}
function beamLoad(b, p, w, h) {
  b.at(p, 0, () => {
    b.block(zero, [w, h * 0.57, h * 0.71], ironwork, alloy, 0.147)
    for (let d of sides) {
      b.block([0, h * d * 0.352, 0], [w * 1.04, h * 0.24, h], allot, alloy, 0.069)
      b.beam(
        [-w * 0.47, h * d * 0.362, 0.49 * h],
        [w * 0.47, h * d * 0.362, 0.49 * h],
        0.116,
        0.116,
        amber,
        alloy
      )
    }
    for (let j = 0; j <= 11; j++) {
      const x = w * (j / 11 - 0.5)
      b.block([x, 0, 0], [0.17, h * 0.81, h * 0.89], clinker, alloy)
      b.block([x, 0, 0.47 * h], [0.15, h * 0.171, 0.127], amber, glaze)
    }
  })
}

function furnace(b, c, h) {
  b.lathe(
    zero,
    [
      [1.23, 0],
      [1.38, h * 0.343],
      [0.986, h * 0.629],
      [0.94, h * 0.89],
      [1.08, h - 0.78],
      [1.23, h - 0.47],
      [1.13, h],
      [0.831, h],
      [0.74, h - 0.93],
      [0, h - 0.98],
    ],
    [iron, clinker, ironwork, clinker, oxide, iron, allot, iron, blaze],
    alloy,
    13
  )
  for (let i = 0; i < 5; i++) {
    const t = 0.31 + i * 0.154
    b.ring(
      [0, h * t, 0],
      t < 0.46 ? 1.43 : t < 0.61 ? 1.23 : 1.04,
      0.21,
      0.201,
      i === 2 ? amber : allot,
      alloy,
      12
    )
  }
  b.ring([0, h - 0.53, 0], 1.26, 0.13, 0.14, blaze, GLOW, 14)
  for (let j = 0; j < 4; j++)
    b.at(zero, (j * PI) / 2, () => {
      b.block([0, h * 0.691, 1.04], [0.46, 1.97, 0.086], iron, BRASS)
      b.block([0, h * 0.691, 1.101], [0.191, 1.64, 0.042], c, FIRE)
    })
}
function hoist(q, c) {
  // The skip traverses the gantry in the same direction as the pour.
  const dolly = q.piece(
    [0, 14.88, 2.69],
    (b) => {
      beamLoad(b, zero, 4.72, 1.67)
      for (let s of sides) {
        b.at([1.49 * s, 0.21, 0.47], 0, () => axle(b, 0.67, c, ironwork))
        b.block([s * 2.23, -0.48, 0], [0.79, 1.97, 1.58], oxide, alloy, 0.193)
        b.block([s * 2.23, -0.94, 0.73], [0.43, 0.56, 0.16], amber, glaze, 0.046)
      }
      b.block([0, -0.98, 0.13], [3.17, 0.81, 1.77], ironwork, alloy, 0.11)
      louver(b, [0, -1.01, 1.02], 2.61, 0.72, oxide, blaze, 7)
    },
    (p, a) => {
      const shots = a.operations.filter(
        (h) => h.pattern === 'pour' && (h.shape === 'disk' || h.shape === 'pool')
      )
      let slide = 0.68 * sin(a.t * 0.94)
      if (shots.length && a.pattern === 'pour') {
        const last = shots.at(-1),
          lateral = cos(a.yaw) * (last.a[0] - a.base[0]) - sin(a.yaw) * (last.a[1] - a.base[1])
        const hand = Math.sign(lateral) || 1
        const v = smooth(21, a.expanded ? -33 : -16, a.until) * 2 - 1
        slide = mix(
          slide,
          hand * 2.59 * v,
          smooth(34, 17, a.until) * smooth(a.expanded ? -54 : -36, a.expanded ? -37 : -19, a.until)
        )
      }
      p.position.x = slide
      p.position.y = 14.88 + 0.11 * sin(a.t * 1.71)
      p.rotation.z = -0.061 * sin(a.t * 1.97) * (1 - a.power) + 0.021 * slide
    }
  )
  const suspension = (a) => 5.26 + 1.69 * a.phase - 1.74 * a.wind + 1.26 * pouring(a) + 0.46 * a.stun
  for (let s of sides) {
    q.piece(
      [s * 2.32, -0.811, 0],
      (b) => {
        b.disk([0, -2.44, 0], 0.19, 5.29, duskIron, alloy, 7)
        anchorChain(b, [0.11 * s, 0, 0], [0.11 * s, -5.22, 0], 0.187, 0, allot)
        b.pipe(
          [
            [0, 0.11, -0.56],
            [0, -1.6, -0.56],
            [0, -3.83, -0.43],
            [0, -4.98, 0],
          ],
          0.089,
          black,
          BRASS,
          5
        )
      },
      (p, a) => (p.scale.y = (suspension(a) - 0.66) / 5.22),
      dolly
    )
  }
  const cradle = q.piece(
    [0, -5.26, 0],
    (b) => {
      for (let s of sides) {
        b.block([s * 2.39, 0.42, -0.109], [0.76, 2.34, 1.09], ironwork, alloy, 0.131)
        b.at([s * 2.52, 0, 0], 0, () => axle(b, 1.17, c, oxide, 13, 'x'))
      }
      b.disk(zero, 0.49, 5.27, black, alloy, 12, 'x')
    },
    (p, a) => (p.position.y = -suspension(a)),
    dolly
  )
  const vat = q.piece(
    zero,
    (b) => {
      b.lathe(
        zero,
        [
          [0, -2.88],
          [1.06, -2.71],
          [1.68, -1.96],
          [1.94, 0.13],
          [2.06, 1.13],
          [2.31, 1.42],
          [2.27, 1.89],
          [1.91, 1.94],
          [1.76, 1.21],
          [0, 1.19],
        ],
        [black, clinker, ironwork, oxide, allot, iron, ceramic, clinker, blaze],
        [BRASS, alloy, alloy, alloy, glaze, alloy, alloy, BRASS, FIRE],
        18
      )
      b.disk([0, 1.25, 0], 1.73, 0.073, 0xff9b29, FIRE, 24, 'y', 0)
      for (let h of [-1.46, 0.52, 1.63]) {
        b.ring([0, h, 0], 2.17 + h * 0.155, 0.34, 0.31, h > 1 ? iron : h < 0 ? oxide : allot, alloy, 15)
        b.ring([0, h - 0.243, 0], 2.08 + h * 0.156, 0.29, 0.16, h > 1 ? blaze : c, FIRE, 16)
      }
      radial(b, 10, (j) => {
        b.beam([0, -1.91, 1.73], [0, 0.36, 2.11], 0.59, 0.23, j % 2 ? clinker : oxide, alloy, 0.81)
        b.block([0, -0.461, 2.071], [0.17, 1.28, 0.122], j % 2 ? amber : allot, glaze)
        pin(b, [0, -1.33, 1.937], 0.14, bronze)
      })
      b.block([0, 1.32, 2.18], [1.71, 0.54, 1.93], clinker, alloy, 0.07)
      b.block([0, 1.641, 2.18], [1.18, 0.126, 1.93], blaze, FIRE)
      for (let s of sides)
        b.beam([s * 0.76, 1.61, 1.29], [s * 0.62, 1.69, 3.16], 0.38, 0.53, ceramic, glaze, 0.81)
    },
    (p, a) => {
      const spill = pouring(a)
      p.rotation.x =
        0.086 * sin(a.t * 1.51) -
        0.41 * a.wind +
        0.56 * a.fire +
        spill * (1.42 - 0.42 * a.fire) +
        a.stun * 0.54
      p.rotation.z = -0.11 * sin(a.t * 1.94) * spill
    },
    cradle
  )
  q.spout = q.outlet(vat, [0, 1.69, 3.12], ['pour', 'scorch', 'furnace', 'chains'])
}
const duskIron = 0x382e2e

// Two mobile furnaces sharing a railway. The port stack is old enough
// that it has a separate chimney and a patched bypass on its outer side.
export function gantry(q, c) {
  q.tall = 20.71
  q.pivot = 7.31
  q.settle = 0.23
  const stacks = []
  q.piece(zero, (b) => {
    b.block([0, 2.34, -0.31], [7.56, 2.23, 7.14], ironwork, alloy, 0.63, 0.89)
    b.block([0, 3.07, -0.36], [9.54, 0.77, 6.71], clinker, alloy, 0.29)
    b.at([0, 2.41, -3.89], PI, () => louver(b, zero, 4.91, 1.29, ironwork, c, 11))
    beamLoad(b, [0, 2.89, 3.09], 9.76, 1.52)
    for (let s of sides) {
      const x = 4.37 * s,
        h = s > 0 ? 11.71 : 16.41
      track(q, b, [x, 1.58, 0], 1.54, 10.13, 2.83, allot, true)
      b.block([x, 3.719, 0], [3.18, 0.71, 7.69], oxide, alloy, 0.151, 0.93)
      b.disk([x, 4.14, -2.41], 1.49, 0.81, black, alloy, 12)
      b.at([x, 4.31, -2.41], 0, () => furnace(b, c, h))
      stacks.push({ p: [x, 4.31 + h, -2.41], count: 9, dye: 0x271f26, scale: 1.06 })
      const path = spline(
        [
          [x, 4.69, -3],
          [s * 5.63, 5.38, -3.93],
          [s * 6.06, 6.32, -3.86],
          [s * 6.33, 9.11, -3.47],
          [x, 10.21, -2.51],
        ],
        4
      )
      b.pipe(path, 0.331, clinker, alloy, 9)
      for (let k of [1, 4, 9, 13])
        b.pipe(path.slice(k, k + 3), [0.361, 0.437, 0.363], k > 6 ? oxide : amber, alloy, 9)
      // Braced shear frame, suspension deck and the rail bearings.
      b.at([x, 3.86, 1.436], 0, () => {
        b.beam([s * 0.09, 0, -0.15], [1.44 * s, 11.82, 0.48], 0.96, 1.62, ironwork, alloy, 0.83)
        b.beam([s * 0.16, 0, -2.29], [s * 1.39, 11.82, -1.02], 0.57, 0.76, oxide, alloy, 0.71)
        for (let i = 0; i < 5; i++) {
          const p = (u) => [s * (i + u) * 0.28, 2.34 * (i + u), (-1) ** (i + u) * 0.83 - 0.67]
          b.beam(p(0), p(1), 0.48, 0.66, allot, alloy)
        }
        b.block([s * 0.21, 2.37, 0.66], [1.43, 3.39, 1.07], oxide, alloy, 0.17, 0.91)
        b.block([s * 0.22, 2.51, 1.18], [0.667, 2.41, 0.19], ironwork, alloy, 0.052)
        for (let j = 0; j < 4; j++) {
          b.beam(
            [s * 0.22 - 0.28, 0.41 * j + 1.84, 1.31],
            [s * 0.22 + 0.28, 0.41 * j + 2.03, 1.31],
            0.19,
            0.13,
            amber,
            glaze
          )
        }
        piston(b, [s * 0.31, 3.61, 1.14], [s * 1.49, 10.41, 1.41], 0.29, bronze)
        b.block([1.39 * s, 11.19, 0.41], [2.01, 1.78, 3.23], oxide, alloy, 0.193)
        b.at([1.39 * s, 10.96, 2.09], 0, () => axle(b, 0.91, c, allot))
        b.beam([s * 1.42, 10.71, -0.86], [0, 4.41, -3.69], 0.56, 0.76, iron, alloy)
      })
      cable(b, [x, h + 3.1, -2.48], [s * 6.06, 15.4, 2.89], 0.57, 0.113, black)
      cable(b, [s * 5.79, 14.96, 1.17], [s * 4.73, 8.17, -3.76], 1.57, 0.17, black)
      b.disk([x, 4.06, 3.61], 0.846, 1.19, ironwork, alloy, 10)
      b.ring([x, 4.51, 3.61], 0.914, 0.24, 0.26, c, GLOW, 12)
    }
    beamLoad(b, [0, 15.67, 1.21], 12.53, 1.29)
    b.block([0, 16.46, 2.39], [13.6, 0.27, 3.64], oxide, alloy, 0.047)
    for (const z of [0.69, 3.99]) {
      b.beam([-6.54, 17.44, z], [6.54, 17.44, z], 0.126, 0.119, amber, alloy)
      for (let i = -4; i <= 4; i++) b.block([i * 1.58, 16.92, z], [0.129, 1.17, 0.134], allot, alloy)
    }
    b.at([-4.64, 16.61, 2.73], 0, () => {
      b.block([0, 1.01, 0], [2.83, 1.96, 2.46], clinker, alloy, 0.27, 0.87)
      louver(b, [0, 1.16, 1.16], 2.43, 0.94, iron, blaze, 6)
      b.block([0, 2.01, 0], [2.79, 0.29, 2.53], amber, alloy, 0.051)
      b.disk([-0.77, 2.81, -0.31], 0.081, 1.77, bronze, alloy, 6)
      lantern(b, [-0.77, 3.46, -0.31], 0.274, 0.66, c)
    })
    b.block([0, 5.14, -2.41], [7.93, 2.03, 3.62], oxide, alloy, 0.48, 0.83)
    b.at([0, 5.34, -4.13], PI, () => louver(b, zero, 5.29, 1.17, ironwork, blaze, 12))
    for (let i = -1; i <= 1; i++)
      b.pipe(
        [
          [i * 1.53, 5.96, -2.71],
          [i * 1.24, 6.41, -2.71],
          [i * 1.24, 8.93, -1.93],
          [i * 1.24, 9.34, -1.64],
          [i * 1.24, 9.41, -0.77],
        ],
        [0.49, 0.46, 0.46, 0.41, 0.29],
        i ? ironwork : allot,
        alloy,
        10
      )
  })
  if (q.material?.uniforms?.clockTime)
    vapour(q.body, { u: q.material.uniforms }, stacks, 0.61, [0.64, -0.54])
  for (const s of sides) {
    const ram = q.piece(
      [s * 4.48, 4.06, 3.54],
      (b) => {
        band(b, zero, 0.74, 1.73, clinker, c)
        b.disk([0, 1.47, 0], 0.44, 3.12, steel, BLADE, 12)
        b.at([0, 2.79, 0], 0, () => axle(b, 1.14, c, amber, 14, 'x'))
        b.block([0, 2.79, 0.86], [1.39, 1.37, 1.11], oxide, alloy, 0.161, 0.91)
        b.block([0, 2.79, 1.81], [1.69, 1.73, 1.41], ironwork, alloy, 0.173, 0.87)
        louver(b, [0, 2.79, 2.53], 1.31, 1.14, allot, blaze, 4)
      },
      (p, a) => {
        const drive = ['arc', 'wake', 'hammer', 'drill'].includes(a.pattern)
        p.rotation.x = -0.243 + 0.263 * a.phase + (drive ? 0.71 * a.wind + 1.86 * a.fire : 0)
        p.rotation.z = -s * (0.041 + 0.619 * a.phase + 0.141 * a.wind)
      }
    )
    q.outlet(ram, [0, 2.79, 2.81], ['arc', 'wake', 'hammer', 'drill'])
  }
  hoist(q, c)
}
