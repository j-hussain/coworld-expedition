// The outer works are physical geometry, viewed from both the field and the
// rail trajectories. Each elevation is built in the same coordinates as the
// navigable survey. Cut rubble and cables break the long horizontal lines.
import { plummet } from './plummet.js'
import { transit } from './transit.js'
import { POUR } from './converters.js'
import { frameWest, yard, hazeFromWorks } from './yard.js'
import { rampart } from './quays.js'
import { terminus, outfall, terraces } from './waterfront.js'
import { basin } from './basin.js'
import { ranges } from './relief.js'
import { Form, TAU, PI, tint, random, group, STONE, BRASS, CLOTH, zero, around } from './form.js'
import {
  viaduct,
  arch,
  hub,
  gear,
  cable,
  boiler,
  iron,
  bronze,
  black,
  gold,
  cream,
  boulder,
} from './architecture.js'

const stone = 0x584f51,
  gunmetal = 0x40383d,
  foothill = 0x49475a,
  snow = 0x6c707a
const pair = [-1, 1]
function pier(b, p, sx, h, sz, color = stone) {
  b.at(p, 0, () => {
    b.block([0, h * 0.41, 0], [sx, h * 0.87, sz], color, STONE, 0.59, 0.74)
    b.block([0, h * 0.87, 0], [sx * 0.71, h * 0.17, sz * 0.69], tint(color, 0.83), STONE, 0.44, 0.88)
    b.block([0, h * 0.826, 0], [sx * 0.82, 2, sz * 0.81], bronze, BRASS)
    for (let sign of pair) {
      b.beam(
        [sign * sx * 0.48, 0, sz * 0.39],
        [sign * sx * 0.23, h, sz * 0.28],
        sx * 0.28,
        sz * 0.33,
        tint(color, 1.2),
        STONE,
        0.56
      )
      b.beam(
        [sign * sx * 0.44, 0, -sz * 0.38],
        [sign * sx * 0.24, h * 0.91, -sz * 0.26],
        sx * 0.21,
        sz * 0.34,
        color,
        STONE,
        0.64
      )
    }
  })
}

// Avalanche fans below the measuring arc. The western spur rises from
// a bed of inclined slate, split by the old access gorge. The bedding
// dips inward from either side of the gap beneath the plumb bob.
function snowShelf(b, rng) {
  for (const [x, z, w, h, rise] of [
    [-237, -18, 83, 44, -0.16],
    [-154, -43, 76, 93, 0.49],
    [-92, -15, 58, 62, -0.35],
    [-72, 21, 44, 27, -0.51],
    [137, -42, 72, 55, 0.29],
    [206, -29, 61, 104, 0.63],
    [247, 17, 47, 47, 0.55],
  ]) {
    const strike = 0.26 * rng() - 0.13
    b.at([x, 0, z], strike, () => {
      const footprint = [
        [-0.96, -0.52],
        [-0.51, -0.91],
        [0.32, -0.99],
        [1, -0.49],
        [0.78, 0.54],
        [0.28, 0.92],
        [-0.51, 0.67],
        [-0.91, 0.39],
      ]
      const sections = [
        [-87, 1.28],
        [-24, 1.16],
        [h * 0.34, 0.93],
        [h * 0.4, 0.97],
        [h - 8, 0.82],
        [h - 2, 0.71],
        [h, 0.67],
      ]
      const outcrop = sections.map(([y, k]) =>
        footprint.map(([u, v]) => {
          const a = u * w * k
          return [a + y * 0.126, y + a * rise - v * 7 + 1.67 * rng(), v * 34 * k - y * 0.093]
        })
      )
      b.join(outcrop, [foothill, stone, foothill, 0x635d69, 0x726e73, snow], 16)
      b.cap(outcrop.at(-1), snow, 16)
    })
  }
  plummet(b)
}

// Harvesting sluice. A curved dam falls away at either end, opening
// the northern pass. The two bronze gates have jammed at different heights.
function reservoir(b, rng) {
  const lime = 0x967e5c,
    brick = 0x705042,
    stonework = 0x78604b,
    copper = 0x92532e
  const step = 46
  for (let j = -5; j <= 5; j++) {
    if (!j) continue
    const x = j * step,
      y = 94 - 1.74 * j * j,
      top = y + 55
    b.at([x, -55, -0.00126 * x * x], 0.00252 * x, () => {
      b.block(
        [0, top * 0.455, -6],
        [step * 1.086, top * 0.93, 64],
        tint(stonework, 0.91 + 0.15 * rng()),
        STONE,
        1.3,
        0.88
      )
      b.block([0, top * 0.925, -4], [step * 1.05, top * 0.128, 42], lime, STONE, 1.58)
      b.block([0, top - 1, -4], [step * 1.06, 4, 46], cream, STONE)
      b.beam([0, 0, 64], [0, top - 7, 11], 18, 25, stonework, STONE, 0.46)
      b.beam([0, 8, 73], [0, top - 12, 23], 7.2, 11, brick, STONE, 0.46)
      for (const s of pair) {
        b.block([s * 16.1, top * 0.646, 22], [7.4, top * 0.479, 4.3], gunmetal, STONE)
        b.block([s * 16.1, top * 0.63, 25], [2.8, top * 0.51, 5.3], copper, BRASS)
      }
      if (Math.abs(j) === 3) {
        b.block([0, top + 6, 0], [27, 29, 33], lime, STONE, 0.8, 0.64)
        b.block([0, top + 21, 0], [24, 2, 31], bronze, BRASS)
      }
    })
  }
  for (const s of pair) {
    const x = s * 34,
      top = s < 0 ? 158 : 134
    b.plate(
      [
        [-23, -56],
        [23, -56],
        [17, 97],
        [11, top - 11],
        [-11, top - 11],
        [-17, 97],
      ].map(([u, v]) => [x + u, v]),
      20,
      38,
      lime,
      STONE,
      0.04
    )
    b.block([x, top - 13, 19], [31, 9, 48], stonework, STONE, 1.3)
    b.block([x, top - 8, 19], [32, 3, 49], copper, BRASS)
    b.block([x, top - 4, 19], [27, 6, 43], cream, STONE, 1.7, 0.68)
    b.block([x, 61, 39], [8.2, top - 33, 5], brick, STONE)
    b.block([x, 65, 42], [2.3, top - 44, 3], gold, BRASS)
    hub(b, [x, 104, 42], 13, bronze, 'z', 0xffc266, 16)
    b.beam([x, -48, 89], [x, 76, 20], 21, 29, stonework, STONE, 0.64)
    b.beam([x, -31, 91], [x, 56, 41], 5, 15, cream, STONE, 0.66)
    const gate = s < 0 ? 39 : 23
    b.block([s * 10.7, (gate + 95) * 0.5, 4], [20.7, 95 - gate, 6], bronze, BRASS)
    for (let j = 0; j < 4; j++) {
      const u = 3 + j * 4.8
      b.block([s * u, (gate + 95) * 0.5, 7], [1.9, 95 - gate, 3.9], iron, BRASS)
      const stream = gate + 6 * rng()
      b.join(
        [
          [stream, 4],
          [gate - 2, 11],
          [gate - 7, 13],
          [0, 16],
          [-56, 22],
        ].map(([y, z]) => [
          [s * u - 2.3, y, z],
          [s * u + 2.3, y, z],
        ]),
        0x60a6a9,
        18,
        false
      )
    }
    viaduct(b, [s * 43, 35, 77], [s * 228, 35, 77], 4, 104, stonework, 0, s < 0 ? [2] : [])
  }
  b.at([0, 42, 1], 0, () => arch(b, 48, 60, 23, lime))
  b.block([0, 104, 9], [74, 4, 29], copper, BRASS)
  b.beam([-36, 150, 19], [-36, 181, 19], 1.36, 1.36, bronze, BRASS)
  b.quad([-36, 180, 19], [-6, 176, 19], [-9, 167, 19], [-36, 170, 19], 0xa84022, CLOTH)
}

// A seized wind pump. Two sails have shed their fabric. The rims and
// empty spars follow the same inclined axle as the lower reduction gear.
function mills(b) {
  const copper = 0xa77141,
    bone = 0xc3ab7e,
    clay = 0x876548
  b.at([31, 0, -14], -0.22, () => {
    for (const s of pair) {
      b.beam([s * 85, -54, -15], [s * 13, 113, 0], 31, 39, clay, STONE, 0.57)
      b.beam([s * 83, -42, 11], [s * 12, 122, 17], 10, 8, bone, STONE, 0.62)
      b.beam([s * 85, -51, -81], [s * 12, 119, -4], 19, 31, stone, STONE, 0.77)
    }
    b.block([0, 54, -7], [66, 13, 31], clay, STONE, 1.3)
    b.block([0, 114, -6], [48, 27, 59], stone, STONE, 3, 0.71)
    b.disk([0, 114, -12], 17, 106, bronze, BRASS, 20, 'z')
    gear(b, [0, 63, -27], 41, 8, iron, 'z', 24, 0)
    b.at(
      [0, 114, 37],
      0,
      () => {
        b.ring(zero, 68, 3.2, 2.9, copper, BRASS, 44, 'z')
        b.ring(zero, 31, 4.6, 5.2, clay, STONE, 32, 'z')
        for (let i = 0; i < 9; i++)
          b.at(
            zero,
            0,
            () => {
              const end = i === 2 ? 68 : 105
              b.beam([0, 6, 0], [0, end, -0.91], 4.9, 4.7, bronze, BRASS, 0.66)
              if (i === 6 || i === 2) return
              const torn = i === 3
              const trim = torn
                ? [
                    [25, 82],
                    [17, 85],
                    [11, 80],
                    [6, 85],
                    [1, 77],
                  ]
                : [
                    [29, 94],
                    [22, 102],
                    [1, 105],
                  ]
              b.plate([[1, 31], [14, 40], ...trim], -0.93, 1.7, tint(bone, i % 3 === 0 ? 0.84 : 1), STONE)
              b.beam([10, 39, 0.15], [torn ? 17 : 20, torn ? 82 : 101, 0.15], 1.31, 1.5, copper, BRASS)
              b.beam([8, 69, 1], [15, 49, 1], 1, 1.4, copper, BRASS)
              b.beam([1, 50, 1], [17, 50, 1], 1.47, 1.3, bronze, BRASS)
              if (!torn) b.beam([1, 105, 0], [23, 102, 0], 1.64, 1.3, bronze, BRASS)
              b.beam([13, 39, 0], [28, 95, 0], 1.8, 1.6, copper, BRASS)
              if (!torn)
                b.quad([1, 91, 0.12], [27, 87, 0.12], [29, 94, 0.12], [1, 99, 0.12], 0xac4e29, CLOTH)
              b.beam([1, 69, 1], [21, 69, 1], 1.6, 2, bronze, BRASS)
            },
            1,
            0,
            0.27 + (i * TAU) / 9
          )
        b.disk([0, 0, 6], 17, 13, iron, BRASS, 16, 'z')
        b.ring([0, 0, 12], 15, 2.68, 4, copper, BRASS, 20, 'z')
        hub(b, [0, 0, 14], 12, bronze, 'z', 0xffb457)
      },
      1,
      -0.08
    )
  })
  viaduct(b, [-246, 38, 34], [237, 38, 34], 9, 109, boulder[1], 0, [1, 2, 4, 7])
}
// Travelling ladle. Hanger lines meet at both ends of the sheaves. The
// upper spar narrows with the load and its truss stops over the trolley.
function hoist(b) {
  const rust = 0x864533
  for (const s of pair) {
    b.beam([0, -44, s * 27], [0, 189, s * 9], 17, 12, gunmetal, BRASS, 0.61)
    b.beam([47, -43, s * 19], [0, 135, s * 9], 12, 14, stone, STONE, 0.78)
    b.beam([-37, 143, s * 12], [137, 152, s * 8], 9, 9, iron, BRASS, 0.63)
    b.beam([-8, 157, s * 10], [120, 161, s * 8], 5, 5, rust, BRASS, 0.68)
    cable(b, [0, 187, s * 7], [120, 160, s * 8], 4, 1.29, iron, 10)
    cable(b, [0, 187, s * 7], [-53, 142, s * 11], 2, 1.18, bronze, 7)
    for (let j = 0; j < 9; j++) {
      const x = -10 + 14 * j
      const y = 144 + 0.053 * x,
        top = 157 + 0.03 * x
      b.beam([x, y, s * 10], [x + 7, top, s * 10], 1.82, 2, bronze, BRASS, 0.84)
      b.beam([x + 7, top, s * 10], [x + 14, y + 1, s * 10], 1.82, 2, iron, BRASS, 0.92)
    }
    b.beam([106, 149, s * 12], [106, 90, s * 12], 1.41, 1.62, iron, BRASS)
    hub(b, [106, 149, s * 14], 7, bronze, 'z', 0xffa854, 10)
  }
  b.block([-41, 128, 0], [37, 42, 32], gunmetal, BRASS, 1.43, 0.88)
  b.block([-41, 131, 0], [39, 6, 34], rust, BRASS)
  b.block([0, 186, 0], [14, 12, 31], bronze, BRASS, 0.89)
  b.block([106, 149, 0], [21, 9, 28], iron, BRASS)
  b.block([106, 90, 0], [12, 6, 31], bronze, BRASS)
  b.lathe(
    [106, 86, 0],
    [
      [0.1, -23],
      [11, -18],
      [17, 0],
      [18, 4],
      [14, 4],
      [11, -12],
    ],
    [iron, gunmetal, rust, bronze, black],
    BRASS,
    12
  )
  b.disk([106, 86, 0], 14, 1, 0xff8026, 14, 12)
  b.ring([106, 80, 0], 16, 3, 2, bronze, BRASS, 12)
}

// The boom turns over the suspended furnace. Its rear tie stays on the
// same side as the tall chimney, with the opposite truss left exposed.
const flues = [
  [-226, 76, 20],
  [-178, 169, 29],
  [-136, 127, 19],
  [136, 73, 17],
]
function castHouse(b, rng) {
  frameWest(b)
  for (const [x, top, r] of flues)
    b.at([x, -49, -57], x * 0.019, () => boiler(b, r, top + 49, stone, true, 0))
  b.at([146, 0, -24], -0.36, hoist)
  for (const s of pair) pier(b, [s * 67, -57, 0], 33, 186, 36, gunmetal)
  cable(b, [-67, 111, 9], [-178, 145, -57], 23, 1.24, iron)
  cable(b, [67, 118, -8], [146, 185, -24], 34, 1.36, iron)
  // Gantry with a suspended furnace jacket.
  b.block([0, 104, 0], [243, 11, 31], gunmetal, BRASS, 0.6)
  b.block([0, 110, 0], [249, 2, 38], bronze, BRASS)
  for (let i = -7; i <= 7; i++) b.beam([i * 16 - 8, 99, 15], [i * 16 + 8, 109, 15], 1.5, 1, bronze, BRASS)
  for (let s of pair) {
    for (let i of pair) cable(b, [s * 37, 98, i * 11], [s * 23, 60, i * 12], 0.1, 1.42, bronze)
    b.block([s * 31, 70, 1], [13, 18, 23], iron, BRASS, 1.3)
    hub(b, [s * 31, 75, 15], 7, iron, 'z', 0xff8932)
  }
  b.lathe(
    [0, 44, 0],
    [
      [5, -17],
      [21, -2],
      [23, 21],
      [27, 22],
      [27, 30],
      [17, 30],
      [11, 8],
    ],
    [bronze, iron, black, bronze, iron, 0xff6521],
    [1, 1, 1, 1, 1, 14],
    14
  )
  for (let j = 0; j < 12; j++) {
    let v = around((TAU * j) / 12, 20.7, 56)
    b.beam(v, around((TAU * j) / 12, 8, 25), 2.44, 3, bronze, BRASS)
  }
  for (let i = 0; i < 8; i++) {
    const x = -3.7 + rng() * 7.4
    b.beam(
      [x, 32, 1],
      [-5 + x, -60, 2],
      1 + rng() * 1.2,
      1.3,
      i % 3 === 0 ? 0xffd267 : 0xff6219,
      POUR,
      0.52
    )
  }
  viaduct(b, [-261, 57, -103], [-36, 57, -103], 4, 127, 0x463339, 0, [1])
}
// Independent silhouettes. Their positions are fixed with the map,
// including a breach in the dam aligned with the HEV-128B high road.
export function skyline(parent, mat, emitters, relief = mat) {
  const rng = random(3317522906),
    g = group(parent)
  ranges(g, relief)
  basin(g, relief)
  // Submit the distant features after foreground solids to reject covered
  // fragments before shading the mountain materials.
  for (const m of g.children) m.renderOrder = 48
  const place = (x, z, yaw, fn) => {
    const b = new Form()
    b.at([x, 0, z], yaw, () => fn(b, rng))
    b.build(g, mat, false).renderOrder = 47
  }
  place(-262, -651, 0.06, transit)
  place(-587, -219, PI * 0.5, snowShelf)
  place(246, -598, 0.06, reservoir)
  place(676, -233, -PI * 0.5, mills)
  place(-625, 274, PI * 0.5, castHouse)
  place(-249, 591, PI, yard)
  hazeFromWorks(emitters)
  place(649, 246, -PI * 0.5, terminus)
  place(259, 593, PI, terraces)
  place(569, 569, -0.75 * PI, outfall)
  place(0, 0, 0, rampart)
  for (const [x, top, r] of flues) emitters.push({ p: [-682, top, 274 - x], scale: 1.43 * r, count: 8 })
}
