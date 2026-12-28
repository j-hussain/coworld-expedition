// The eight road dams and the distribution plate at the junction.
// U runs along the road. V follows the spillway. The retaining faces
// are draped over the same elevation field the server samples.
import { Form, PI, TAU, zero, plus, around, random, tint, STONE, BRASS, WET, GLOW } from './form.js'
import { map, pavement, region } from './ground.js'
import {
  bronze,
  iron,
  black,
  gold,
  cream,
  boulder,
  accent,
  standard,
  hub,
  gear,
  cable,
  pennant,
} from './architecture.js'
const sides = [-1, 1]
const point = (axis, u, v) => (axis ? [v, -u] : [u, v])
const bearing = (axis) => (axis ? PI / 2 : 0)
const cutStone = [0x716f74, 0x91725c, 0x664843, 0x847164]

function buttress(b, r, h, id, rng) {
  const rock = cutStone[id],
    bright = tint(rock, 1.24),
    color = accent[id]
  const full = h >= 10
  b.block([0, 0.47, 0], [2.01 * r, 1.59, 1.94 * r], boulder[id], STONE, 0.42, 0.85)
  b.block([0, 1.26, 0], [1.73 * r, 0.24, 1.77 * r], bronze, BRASS, 0.28)
  b.block([0, h * 0.55, 0], [1.51 * r, h * 0.91, 1.47 * r], rock, STONE, 0.31, 0.678)
  for (let side of sides) {
    b.beam(
      [side * 0.7, 1.22, 0.984],
      [side * 0.501, h * 0.89, 0.782],
      0.247,
      0.274,
      tint(rock, 0.67),
      STONE,
      0.84
    )
    b.beam([side * 0.688, 1.271, 1.143], [side * 0.5, h * 0.89, 0.855], 0.076, 0.093, bronze, BRASS, 0.84)
    b.beam([side * 1.209, 1.08, -0.693], [side * 0.76, h * 0.75, -0.412], 0.36, 0.68, bright, STONE, 0.64)
  }
  const tall = Math.min(3.451, h * 0.39)
  b.block([0, 1.77 + tall * 0.44, 1.035], [0.588, tall + 0.79, 0.214], iron, BRASS, 0.1)
  b.block([0, 1.88 + tall * 0.34, 1.16], [0.115, tall, 0.073], color, GLOW)
  for (let y of [1.74, 2, tall + 1.43])
    if (y < h - 0.3) b.block([0, y, 1.18], [0.583, 0.053, 0.119], gold, BRASS, 0.027)
  b.ring([0, 1.696 + tall, 1.204], 0.377, 0.059, 0.132, bronze, BRASS, 12, 'z')
  // A separate rear relief marks the road when approached from inland.
  const port = Math.min(4.85, h * 0.672)
  b.block([0, port * 0.56, -1.072], [0.546, port * 0.81, 0.225], iron, BRASS, 0.066)
  for (const k of [-0.15, 0.15])
    b.block([k, port * 0.68, -1.183], [0.046, port * 0.429, 0.076], bronze, BRASS)
  for (const k of [-0.75, 0.75])
    b.beam([k, 0.98, -1.121], [k * 0.849, h * 0.684, -0.963], 0.157, 0.181, tint(rock, 0.617), STONE, 0.744)
  b.block([0, port * 0.641, -1.186], [0.139, port * 0.368, 0.057], color, GLOW)
  if (full) {
    for (const side of sides) {
      b.beam([side * 1.003, 0.9, 0.633], [side * 0.857, 0.62 * h, 0.633], 0.224, 0.341, bronze, BRASS, 0.69)
      b.beam(
        [side * 1.003, 0.92, -0.633],
        [side * 0.87, 0.64 * h, -0.59],
        0.272,
        0.271,
        tint(rock, 0.83),
        STONE,
        0.83
      )
    }
    b.at([0, port * 1.019, -1.171], PI, () => hub(b, zero, 0.631, bronze, 'z', color, 12))
    for (let y of [h * 0.517, h * 0.817, h * 0.946]) {
      b.block([0, y, 0], [2.23, 0.249, 2.264], bright, STONE, 0.213, 0.94)
      b.block([0, y - 0.146, 0], [2.057, 0.093, 2.086], bronze, BRASS, 0.196)
    }
    for (let side of sides) {
      b.block([side * 0.577, h - 0.04, 0], [0.451, 1.813, 0.927], tint(rock, 1.13), STONE, 0.11, 0.831)
      b.block([side * 0.578, h + 0.55, 0.49], [0.231, 0.063, 0.051], color, GLOW)
    }
    b.block([0, h + 0.249, 0], [0.522, 0.69, 0.596], bronze, BRASS, 0.11)
    b.block([0, h + 0.39, 0], [0.41, 0.383, 0.639], color, GLOW)
    for (let z of [-1, 1])
      b.at([0, h * 0.69, 1.06 * z], z > 0 ? 0 : PI, () => {
        b.block([0, 0, 0], [1.491, 2.76, 0.348], iron, BRASS, 0.131)
        hub(b, [0, 0.296, 0.287], 0.711, bronze, 'z', color, 16)
        b.block([0, -0.831, 0.211], [0.102, 0.84, 0.093], color, GLOW)
      })
    for (let x of sides)
      b.at([1.21 * x, 0.588, 0.435], x * PI * 0.5, () => hub(b, zero, 0.396, bronze, 'z', color, 10))
  } else {
    for (let k = 0; k < 5; k++) {
      const w = rng() * 0.381 + 0.21
      b.block(
        [(k - 2) * 0.281, h - 0.24, rng() - 0.551],
        [w, 0.214 + rng() * 0.83, w],
        tint(rock, 0.81 + rng() * 0.333),
        STONE,
        0.061
      )
    }
    b.at([0, h + 0.07, 0], 0.224, () => b.disk(zero, 0.197, 0.88, bronze, BRASS, 10, 'x'), 1, 0, -0.72)
  }
}

function crosshead(b, h, id, rng) {
  const rock = cutStone[id],
    trim = accent[id]
  const y = h * 0.71
  // A trussed bar carries the drive. The lowest suspended load stays
  // above a field chassis, including the full height of a jump.
  b.block([0, y, 0], [14.74, 1.44, 1.869], rock, STONE, 0.112)
  b.block([0, y + 0.76, 0], [15.678, 0.37, 2.184], tint(rock, 1.18), STONE, 0.136)
  b.block([0, y - 0.732, 0], [13.82, 0.148, 1.471], bronze, BRASS)
  for (let s of sides) {
    b.beam([s * 5.816, y - 2.9, 0], [s * 3.064, y - 0.31, 0], 0.73, 1.27, rock, STONE, 0.77)
    b.beam([s * 5.979, y - 2.37, 0.638], [s * 3.39, y - 0.43, 0.628], 0.13, 0.17, bronze, BRASS)
    b.block([s * 3.367, y, 0.928], [4.143, 0.592, 0.144], iron, BRASS)
    b.block([s * 3.41, y, 1.003], [3.384, 0.106, 0.069], trim, GLOW)
    b.block([s * 4.78, y - 0.74, 0], [1.109, 0.412, 1.88], tint(rock, 0.773), STONE, 0.06)
    b.block([s * 3.21, y, -0.954], [4.027, 0.583, 0.138], iron, BRASS)
    b.block([s * 3.22, y, -1.052], [3.674, 0.127, 0.088], trim, GLOW)
    b.beam([s * 5.979, y - 2.37, -0.638], [s * 3.39, y - 0.43, -0.628], 0.13, 0.17, bronze, BRASS)
    // Pennants hang from the inside of the bracing, free of the masonry.
    if (id !== 2)
      for (const z of sides)
        pennant(b, [s * 4.967, y - 1.436, 1.184 * z], 1.28, 4.867, standard[id], rng, z > 0 ? 0 : PI)
  }
  if (id === 0) {
    // Pair of range circles above the western survey road.
    b.at([0, y + 1.175, 0], 0, () => {
      for (let j = 0; j < 3; j++)
        b.at(
          zero,
          0.42 * j,
          () => {
            b.ring(zero, 2.76 - j * 0.499, 0.156, 0.263, j === 2 ? gold : bronze, BRASS, 36, 'z')
          },
          1,
          j * 0.226
        )
      b.disk(zero, 0.327, 3.474, iron, BRASS, 14, 'z')
      for (let s of sides)
        b.at([0, 0, s * 1.796], s > 0 ? 0 : PI, () => hub(b, zero, 0.739, bronze, 'z', trim, 16))
    })
    for (let s of sides) cable(b, [s * 6.546, h + 0.15, -0.637], [s * 1.291, y + 3.417, 0], 1.31, 0.051)
  } else if (id === 1) {
    gear(b, [0, y + 0.87, 0.69], 2.247, 0.687, bronze, 'z', 18)
    b.at([0, y + 0.87, -1.023], PI, () => hub(b, zero, 0.983, bronze, 'z', trim, 14))
    for (let s of sides) {
      b.beam([s * 4.58, y + 0.931, 0], [s * 1.819, y + 2.847, 0], 0.364, 0.839, iron, BRASS)
      cable(b, [s * 6.6, h, -0.41], [0, y, 0], 1.11, 0.07)
    }
  } else if (id === 2) {
    for (let j = 0; j < 2; j++) {
      const height = y + 1.38 + j * 0.919
      b.disk([0, height, 0], 0.431, 13.17, iron, BRASS, 12, 'x')
      for (let x of [-5, -2, 2, 5]) {
        b.disk([x, height, 0], 0.492, 0.349, bronze, BRASS, 12, 'x')
        b.disk([x, height, 0], 0.499, 0.089, trim, GLOW, 12, 'x')
      }
    }
    for (let s of sides)
      b.at([0, y, 0.979 * s], s > 0 ? 0 : PI, () => hub(b, zero, 0.958, bronze, 'z', trim, 16))
  } else {
    b.block([0, y + 0.57, 0], [3.739, 2.61, 2.031], rock, STONE, 0.208, 0.737)
    for (let s of sides) {
      b.beam([0, y + 4.671, 0], [s * 4.94, y + 0.77, 0], 0.379, 0.82, tint(rock, 1.31), STONE, 0.71)
      b.block([s * 1.247, y + 2.183, 0], [0.471, 3.328, 1.347], rock, STONE, 0.113, 0.68)
      b.beam([s * 1.841, y - 0.824, 0.86], [s * 2.97, y + 0.796, 0.86], 0.177, 0.303, bronze, BRASS, 0.69)
    }
    for (let s of sides)
      b.at([0, y + 0.413, 1.164 * s], s > 0 ? 0 : PI, () => hub(b, zero, 1.129, bronze, 'z', trim, 20))
  }
}

function deckPlate(b, axis, along, rng) {
  // Slabs sit on the surveyed causeway. The road is the bed of the gate.
  b.block([0, -0.328, 0], [45, 0.697, 13.18], 0x322f31, WET, 0.194)
  for (const s of sides) {
    const id = region(...point(axis, s * 18, along))
    for (let i = 0; i < 6; i++) {
      const u = s * (i + 0.5) * 3.75
      for (let k = -1; k <= 1; k++) {
        const d = 1.74,
          v = k * 3.57,
          w = 1.839,
          c = tint(cutStone[id], 0.76 + rng() * 0.22)
        const p = (x, z) => [u + x, 0.059 + Math.min(0.016, 0.004 * (x + w)), v + z]
        const e = i % 2 === 0 ? 0.072 : 0.17
        b.cap(
          [
            p(-w, -d + e),
            p(-w, d - e),
            p(-w + e, d),
            p(w - e, d),
            p(w, d - e),
            p(w, -d + e),
            p(w - e, -d),
            p(-w + e, -d),
          ],
          c,
          WET
        )
      }
      for (const m of sides) {
        b.block(
          [u, 0.021, m * 5.94],
          [3.701, 0.204, 1.092],
          tint(cutStone[id], 0.96 + rng() * 0.16),
          STONE,
          0.061
        )
        b.block([u, 0.106, m * 5.33], [3.51, 0.041, 0.121], bronze, BRASS)
        if (i % 2 === 0) {
          b.block([u, 0.128, m * 5.95], [2.147, 0.122, 0.36], iron, BRASS)
          b.block([u, 0.191, m * 5.95], [1.561, 0.034, 0.079], accent[id], GLOW)
        }
        b.beam(
          [u - 0.972 * s, 0.078, m * 3.966],
          [u + 0.343 * s, 0.078, m * 4.82],
          0.016,
          0.127,
          bronze,
          BRASS
        )
      }
    }
    for (const m of sides) {
      b.block([s * 10.86, 0.079, m * 3.584], [21.63, 0.037, 0.091], bronze, BRASS)
      for (let j = 0; j < 3; j++) {
        const u = s * (3.46 + j * 0.54)
        b.beam(
          [u + s * 0.438, 0.078, 0],
          [u, 0.078, m * 1.106],
          0.023,
          0.142,
          j === 1 ? cream : bronze,
          BRASS
        )
      }
    }
  }
  // Four drainage bays on each face. Follow the variable grades along V.
  const height = (u, v) => pavement(...point(axis, u, along + v))
  for (const m of sides) {
    for (let i = -2; i < 2; i++) {
      const u = i * 5.58
      const p = (t, v, off = 0.057) => [u + t, height(u + t, m * v) + off, m * v]
      for (const [a, d] of [
        [6.47, 7],
        [7, 11.69],
      ])
        b.quad(p(0.08, a), p(0.08, d), p(5.5, d), p(5.5, a), black, WET)
      for (let j = 0; j < 11; j++) {
        const t = 0.247 + j * 0.502
        b.beam(p(t, 6.684, 0.13), p(t, 11.73, 0.113), 0.177, 0.174, j % 5 ? iron : bronze, BRASS)
      }
      for (let v of [6.676, 7.41, 9.821]) {
        b.beam(p(0.03, v, 0.16), p(5.55, v, 0.16), 0.21, 0.143, v > 8 ? iron : bronze, BRASS)
      }
      b.beam(
        p(-0.08, 6.776, 0.122),
        p(-0.08, 12.19, 0.047),
        0.49,
        0.42,
        tint(cutStone[2], 1.34),
        STONE,
        0.82
      )
    }
    for (const s of sides) {
      const xyz = (x, v) => [s * x, height(s * x, m * v) - 0.094, m * v]
      for (let u of [12.33, 13.118]) {
        b.pipe([xyz(u, 6.2), xyz(u, 7.146), xyz(u, 10), xyz(u, 12.36)], 0.309, iron, BRASS, 9)
        for (let v of [7.57, 10.48]) b.beam(xyz(u - 0.48, v), xyz(u + 0.48, v), 0.54, 0.411, bronze, BRASS)
      }
    }
  }
}

function junction(b) {
  const c = 0x766251
  b.block([0, -0.184, 0], [12.38, 0.413, 12.38], 0x34343c, WET, 0.151)
  b.disk([0, -0.107, 0], 5.995, 0.371, c, WET, 48)
  for (const r of [1.34, 3.82, 5.62]) b.ring([0, 0.09, 0], r, 0.174, 0.067, bronze, BRASS, 40)
  b.disk([0, 0.071, 0], 1.13, 0.109, iron, BRASS, 18)
  for (let j = 0; j < 12; j++)
    b.at(zero, (j * TAU) / 12, () => {
      const a = TAU / 12
      b.quad(
        around(0.022, 1.43, 0.087),
        around(0.394, 1.43, 0.087),
        around(a + 0.029, 3.47, 0.087),
        around(0.136, 3.47, 0.087),
        j % 2 ? 0x686569 : 0x585456,
        WET
      )
      b.block([0, 0.127, 4.684], [0.176, 0.033, 0.64], j % 3 ? bronze : 0xfdb95e, j % 3 ? BRASS : GLOW)
    })
  for (let k = 0; k < 4; k++)
    b.at(zero, k * PI * 0.5, () => {
      for (let i = -4; i <= 4; i++) {
        const x = i * 1.274
        b.beam([x, 0.012, 6.22], [x, -3.872, 12.018], 0.224, 0.184, i % 4 ? iron : bronze, BRASS)
      }
    })
}

function embankment(b, axis, start, rng) {
  // The old waterline is armoured in long courses. Fractured slabs on
  // either side still frame the shallows where crossings cost momentum.
  for (const s of sides) {
    const at = (u, v, h = 0.046) => [s * u, pavement(...point(axis, s * u, v)) + h, v]
    for (let v = start; v < start + 120; v += 4) {
      if (Math.abs(v + 2) < 23 || map.bridges.some((z) => Math.abs(v + 2 - z) < 13)) continue
      const id = region(...point(axis, s * 17, v)),
        c = cutStone[id]
      for (let k = 0; k < 3; k++) {
        const u = 14 + k * 2,
          p = (t, d) => at(u + t, v + d)
        const color = tint(c, 0.71 + rng() * 0.31)
        if (k !== 0 && rng() < 0.134) continue
        const e = 0.043 + rng() * 0.053,
          l = 2 - e
        if (rng() < 0.21) {
          b.quad(p(e, 0.933), p(e, 4 - e), p(l, 4 - e), p(l, e), color, WET)
          b.tri(p(e, 0.933), p(l, e), p(1.022, e), color, WET)
        } else b.quad(p(e, e), p(e, 4 - e), p(l, 4 - e), p(l, e), color, WET)
      }
      if (Math.abs(v) % 12 === 0) {
        b.beam(at(13.61, v), at(20.012, v), 0.357, 0.377, tint(c, 1.063), STONE, 0.647)
        b.beam(at(13.983, v, 0.218), at(19.74, v, 0.199), 0.109, 0.103, bronze, BRASS)
        b.block(at(20.385, v, -0.031), [0.83, 0.254, 0.963], boulder[id], STONE, 0.064)
      }
      if (rng() > 0.316) {
        // Narrow weep channel below a half-buried service rail.
        b.beam(at(20.98, v + 0.041, 0.008), at(20.98, v + 3.96, 0.008), 0.131, 0.211, iron, BRASS)
        b.beam(at(21.68, v + 0.04, 0.016), at(21.68, v + 3.96, 0.016), 0.121, 0.109, bronze, BRASS)
      }
      if (rng() < 0.322) continue
      const base = [0x69554a, 0x8a6832, 0x4c3027, 0x6a5b3e][id],
        tip = [0xafa575, 0xe3b34d, 0xad6243, 0xb39650][id]
      const center = rng() * 3
      for (let j = 0; j < 9; j++) {
        const a = rng() * TAU,
          p = at(14.43 + rng() * 0.93, v + center + rng() * 1.024, -0.138)
        b.frond(
          p,
          plus(p, around(a, rng() * 0.59, 0.33 + rng() * 0.831)),
          around(a + PI / 2, 0.187 + rng() * 0.231),
          base,
          tint(tip, 0.729 + rng() * 0.382),
          j % 3 ? 2 : 0
        )
      }
    }
  }
}

export function locks(parent, mat) {
  const objects = [],
    rng = random(15115)
  const add = (b, x, z, cutoff, id, shade = true, from = 0) => {
    const mesh = b.build(parent, mat, shade)
    mesh.name = id
    if (shade) mesh.layers.enable(2)
    objects.push({ mesh, x, z, cutoff, from })
  }
  for (const axis of [0, 1]) {
    for (const along of map.bridges) {
      if (!along) continue
      const [cx, cz] = point(axis, 0, along),
        b = new Form(),
        far = new Form()
      b.at([cx, 0, cz], bearing(axis), () => {
        deckPlate(b, axis, along, rng)
        for (const s of sides) {
          let lintel = Infinity
          const id = region(...point(axis, s * 18, along))
          for (const side of sides) {
            const [x, z] = point(axis, s * 18, along + side * 6.6)
            const [, , , r, h] = map.landmarks.find(
              ([kind, a, d]) => kind === 'abutment' && Math.abs(x - a) < 0.01 && Math.abs(z - d) < 0.01
            )
            b.at([s * 18, 0, side * 6.6], (-s * PI) / 2, () => buttress(b, r, h, id, rng))
            far.block([x, h * 0.507, z], [1.64 * r, h * 1.034, 1.64 * r], cutStone[id], STONE, 0, 0.72)
            far.block([x, h * 0.121, z], [1.99 * r, 1.387, 1.99 * r], boulder[id], STONE)
            lintel = Math.min(lintel, h)
          }
          if (lintel >= 10) {
            b.at([s * 18, 0, 0], (-s * PI) / 2, () => crosshead(b, lintel, id, rng))
            const [x, z] = point(axis, s * 18, along)
            far.at([x, lintel * 0.71, z], bearing(axis) + PI / 2, () => {
              far.block(zero, [15.483, 1.76, 2.012], cutStone[id], STONE)
              far.block(zero, [11.47, 0.141, 2.218], accent[id], GLOW)
              for (const m of sides)
                far.beam([m * 5.846, -2.8, 0], [m * 3.051, -0.16, 0], 0.68, 1.118, cutStone[id])
              if (id < 2) far.ring([0, 1.081, 0], 2.634, 0.282, 0.488, bronze, BRASS, 12, 'z')
              else if (id === 2) far.block([0, 1.614, 0], [13.15, 1.624, 1.041], iron, BRASS)
              else
                for (const m of sides)
                  far.beam([0, 4.671, 0], [m * 4.941, 0.773, 0], 0.61, 0.793, cutStone[id])
            })
          }
        }
      })
      add(b, cx, cz, 133, `lock-${cx}-${cz}`)
      far.at([cx, 0, cz], bearing(axis), () => far.block([0, -0.327, 0], [44, 0.732, 12.8], 0x544a45, WET))
      add(far, cx, cz, 377, 'far-lock', false, 133)
    }
    for (let v = -480; v < 480; v += 120) {
      const b = new Form()
      b.at(zero, bearing(axis), () => embankment(b, axis, v, rng))
      add(b, ...point(axis, 0, v + 60), 204, 'race', false)
    }
  }
  const b = new Form()
  junction(b)
  add(b, 0, 0, 240, 'junction')
  return (x, z) => {
    for (const obj of objects) {
      const d = (x - obj.x) ** 2 + (z - obj.z) ** 2
      obj.mesh.visible = d < obj.cutoff ** 2 && d >= obj.from ** 2
    }
  }
}
