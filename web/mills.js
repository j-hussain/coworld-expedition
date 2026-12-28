import { Form, TAU, cos, sin, zero, tint, random, STONE, BRASS, WET, GLOW } from './form.js'
import { ground, pavement } from './ground.js'
import { surveyRuns } from './irrigation.js'
import { hanging } from './foliage.js'
import { gear, hub, black, bronze, iron, gold, cream } from './architecture.js'

const copper = 0xa87441,
  brass = 0xb57d44,
  oxide = 0x48716a,
  forge = 0x483b33
const earth = 0x68543e,
  slate = 0x554841,
  kelp = 0x5c6126,
  brick = 0x9d714e
const pair = [-1, 1]

// Find which faces of this foundation once fed the field channels.
// Fit the stone frame to the actual bank instead of stamping doors
// onto inaccessible walls on the far side.
export function outlets(x, z, r, yaw) {
  const works = []
  for (let path of surveyRuns()) {
    let a = path[0],
      b = path.at(-1)
    if (Math.hypot(b.x - x, b.z - z) < 0.01) path = path.slice().reverse()
    else if (Math.hypot(a.x - x, a.z - z) > 0.01) continue
    const p = path.find((p) => (p.x - x) ** 2 + (p.z - z) ** 2 >= r * r)
    if (!p) continue
    const angle = Math.atan2(p.x - x, p.z - z)
    const rise = pavement(x + sin(angle) * r, z + cos(angle) * r) - ground(x, z)
    works.push({ rise, angle: angle - yaw, w: p.r })
  }
  return works
}

function outfall(b, r, { rise, angle, w }, rng) {
  const a = w + 0.12,
    h = 1.12 + w * 0.53
  b.at([0, rise, 0], angle, () => {
    const face = r * 0.998
    const opening = [
      [-a, -1.59],
      [-a, h * 0.76],
      [-a * 0.57, h],
      [a * 0.57, h],
      [a, h * 0.76],
      [a, -1.59],
    ]
    b.plate(opening, face, 0.133, 0x13161a, WET)
    for (let k of pair) {
      b.block([k * (a + 0.19), 0.42, face - 0.56], [0.47, 4.61, 1.43], earth, STONE, 0.07, 0.91)
      b.beam(
        [k * (a + 0.21), h * 0.69, face + 0.08],
        [k * a * 0.58, h + 0.21, face + 0.08],
        0.36,
        0.24,
        brass,
        BRASS
      )
      b.block([k * (a + 0.17), h * 0.73, face + 0.19], [0.527, 0.31, 0.36], copper, BRASS, 0.04)
    }
    for (let j = -3; j < 4; j++) {
      const x = j * a * 0.28
      b.beam(
        [x, rng() < 0.11 ? 1.031 : -0.79, face + 0.097],
        [x, h * (Math.abs(j) === 3 ? 0.841 : 0.98), face + 0.097],
        0.101,
        0.147,
        iron,
        BRASS
      )
    }
    b.block([0, h + 0.53, face - 0.316], [2 * a + 1.19, 0.73, 1.19], brick, STONE, 0.07, 0.92)
    b.block([0, h + 0.079, face + 0.071], [a * 1.27, 0.161, 0.21], gold, BRASS)
    b.block([0, h + 0.36, face + 0.291], [0.44, 0.762, 0.266], forge, BRASS)
    b.block([0, h + 0.36, face + 0.422], [0.126, 0.41, 0.041], 0xffc95f, GLOW)
    if (rng() < 0.66) hanging(b, [a - 0.13, h + 0.82, face + 0.29], 1.81, h * 1.238, kelp, rng, 6)
  })
}

export function spillway(b, x, z, r, h, yaw) {
  const rng = random(x * 341 + z),
    deck = h * 0.0896
  const ports = outlets(x, z, r, yaw)
  const n = 12
  b.lathe(
    zero,
    [
      [r * 0.93, deck + 0.53],
      [r * 1.005, deck + 0.19],
      [r * 1.019, deck + 0.07],
      [r * 1.017, deck - 0.21],
      [r, deck - 0.441],
    ],
    [earth, brick, copper, iron],
    [STONE, WET, BRASS, BRASS],
    24
  )
  const top = h * 0.197
  b.lathe(
    zero,
    [
      [0.742 * r, top - 0.28],
      [0.807 * r, top + 0.087],
      [0.813 * r, top + 0.51],
      [0.739 * r, top + 0.52],
    ],
    [earth, slate, oxide],
    [STONE, STONE, BRASS],
    24
  )
  for (let i = 0; i < n; i++) {
    const a = (TAU * i) / n
    if (ports.some((q) => cos(q.angle - a) > 0.944)) continue
    b.at(zero, a, () => {
      b.plate(
        [
          [-0.17 * r, deck + 0.24],
          [-0.109 * r, deck - 1.33],
          [-0.062 * r, deck - 1.89],
          [0.067 * r, deck - 1.89],
          [0.118 * r, deck - 1.42],
          [0.153 * r, deck + 0.24],
        ],
        r - 0.176,
        0.434,
        earth,
        STONE,
        0.1
      )
      b.block([0, deck + 0.11, r + 0.083], [0.213 * r, 0.521, 0.24], iron, BRASS)
      for (let k of pair) {
        b.beam(
          [k * 0.086 * r, -6, r * 0.992],
          [k * 0.083 * r, deck, r * 0.989],
          r * 0.043,
          0.217,
          earth,
          STONE,
          1.13
        )
        b.beam(
          [k * 0.076 * r, -0.74, r * 1.003],
          [k * 0.061 * r, deck + 0.494, r * 1.004],
          0.137,
          0.159,
          brass,
          BRASS,
          0.83
        )
      }
      const blocked = i % 2
      if (blocked) {
        for (let k = -1; k <= 1; k++) {
          b.block([k * 0.043 * r, deck - 0.82, r + 0.097], [0.027 * r, 0.912, 0.158], black, BRASS)
          b.block(
            [k * 0.043 * r, deck - 0.712, r + 0.182],
            [0.009 * r, 0.489, 0.076],
            k ? oxide : copper,
            BRASS
          )
        }
      } else {
        b.lathe(
          [0, deck - 0.61, r + 0.14],
          [
            [0.81, -0.27],
            [0.81, 0.16],
            [0.661, 0.24],
            [0.54, 0.14],
            [0.31, 0.076],
            [0, 0.238],
          ],
          [iron, bronze, copper, black, oxide],
          BRASS,
          9,
          'z'
        )
        b.beam([0, deck - 1.68, r + 0.104], [0, deck - 1.32, r + 0.137], 0.153, 0.159, brass, BRASS)
      }
      if (rng() < 0.62) {
        hanging(
          b,
          [r * 0.103, deck + 0.21, r * 1.017],
          r * 0.17,
          1.57 + rng() * 4.24,
          i % 3 ? kelp : 0x994821,
          rng,
          4
        )
      }
    })
  }
  for (let port of ports) outfall(b, r, port, rng)
}

// Slatted intake shrouds define the pressure-driven pumps. A vaned
// impeller is legible even when seen edge-on through the split casing.
function pressure(b, rotor, rng) {
  b.lathe(
    zero,
    [
      [0.77, -0.29],
      [0.926, -0.17],
      [1.084, -0.121],
      [1.128, 0.057],
      [1.061, 0.143],
      [0.998, 0.176],
      [0.967, 0.117],
    ],
    [earth, iron, bronze, cream, slate, black],
    [STONE, BRASS, BRASS, STONE, BRASS, BRASS],
    32,
    'z'
  )
  b.disk([0, 0, -0.224], 0.933, 0.087, black, BRASS, 24, 'z', 0)
  for (let j = 0; j < 17; j++)
    b.at(
      zero,
      0,
      () => {
        const lit = j % 5 === 4
        b.block([0, 1.094, -0.013], [0.133, 0.132, 0.489], lit ? oxide : slate, BRASS, 0.032, 0.83)
        if (lit) b.block([0, 1.058, 0.236], [0.063, 0.131, 0.039], 0xffc669, GLOW)
      },
      1,
      0,
      (j * TAU) / 17
    )
  for (let j = 0; j < 3; j++) {
    const a = (TAU * j) / 3 + 0.186
    const oxidized = j === 1
    const c = oxidized ? oxide : earth
    b.lathe(
      zero,
      [
        [0.97, 0.411],
        [1.12, 0.38],
        [1.19, 0.257],
        [1.11, 0.039],
        [0.991, 0.061],
        [0.971, 0.291],
        [0.79, 0.291],
        [0.88, 0.35],
        [0.97, 0.411],
      ],
      [tint(c, 1.31), c, slate, iron, slate, forge, iron, bronze],
      [STONE, STONE, STONE, BRASS, BRASS, BRASS, BRASS, BRASS],
      8,
      'z',
      a,
      a + 1.29
    )
    const mid = a + 0.645
    for (let k = 0; k < 4; k++)
      b.at(
        zero,
        0,
        () => {
          b.block([0, 1.041, 0.401], [0.147, 0.17, 0.113], forge, BRASS, 0.021, 0.72)
          b.block([0, 1.039, 0.461], [0.077, 0.091, 0.029], bronze, BRASS)
        },
        1,
        0,
        -mid - 0.206 * (k - 1.5)
      )
  }
  rotor.lathe(
    zero,
    [
      [0.26, -0.14],
      [0.33, 0.03],
      [0.42, 0.14],
      [0.44, 0.23],
      [0.36, 0.26],
      [0.32, 0.348],
      [0.22, 0.363],
      [0.18, 0.414],
      [0, 0.413],
    ],
    [iron, brass, oxide, brass, brick, bronze, black, forge],
    BRASS,
    24,
    'z'
  )
  hub(rotor, [0, 0, 0.431], 0.174, bronze, 'z', 0xffd56e, 12)
  for (let j = 0; j < 13; j++)
    rotor.at(
      zero,
      0,
      () => {
        const c = tint(j % 4 ? copper : oxide, 0.74 + 0.47 * rng())
        rotor.plate(
          [
            [-0.064, 0.319],
            [-0.121, 0.571],
            [-0.057, 0.846],
            [0.161, 0.921],
            [0.106, 0.843],
            [0.048, 0.63],
            [0.14, 0.433],
            [0.139, 0.331],
          ],
          0.103,
          0.271,
          c,
          BRASS,
          0.092
        )
        rotor.beam([0.031, 0.447, 0.239], [-0.026, 0.639, 0.239], 0.031, 0.027, iron, BRASS)
        rotor.beam([-0.026, 0.639, 0.239], [0.031, 0.829, 0.239], 0.031, 0.027, iron, BRASS)
        rotor.block([0, 0.294, 0.351], [0.051, 0.036, 0.043], j % 3 ? black : gold, BRASS)
      },
      1,
      0,
      (j * TAU) / 13
    )
}

function waterwheel(rotor, rng) {
  // Local radius 1. Two races and bolted scoop buckets, with one
  // missing lip and a secondary spoked ring inside the heavy gear.
  gear(rotor, zero, 1, 0.265, 0x795239, 'z', 26)
  rotor.lathe(
    zero,
    [
      [0.63, 0.076],
      [0.63, 0.161],
      [0.66, 0.181],
      [0.704, 0.17],
      [0.703, 0.039],
    ],
    [black, bronze, brass, forge],
    BRASS,
    36,
    'z'
  )
  rotor.lathe(
    zero,
    [
      [0.151, 0.111],
      [0.179, 0.176],
      [0.17, 0.29],
      [0.131, 0.31],
      [0.071, 0.36],
      [0, 0.36],
    ],
    [iron, brass, oxide, iron, black],
    BRASS,
    12,
    'z'
  )
  const missing = Math.floor(rng() * 13)
  for (let j = 0; j < 13; j++)
    rotor.at(
      zero,
      0,
      () => {
        rotor.beam([0, 0.18, 0.043], [-0.162, 0.662, 0.103], 0.073, 0.093, forge, BRASS, 0.76)
        const col = tint(j % 4 === 2 ? oxide : 0x976039, 0.76 + 0.23 * rng())
        // Recessed bucket mouth, worn edge and ceramic spill lip.
        rotor.block([0, 0.766, -0.03], [0.227, 0.171, 0.427], col, BRASS, 0.016, 0.76)
        rotor.block([0, 0.763, 0.199], [0.17, 0.128, 0.039], iron, BRASS, 0.016)
        if (j !== missing) {
          rotor.block([-0.037, 0.79, 0.239], [0.148, 0.071, 0.152], brass, BRASS, 0.014, 0.78)
          rotor.block([-0.037, 0.79, 0.321], [0.084, 0.031, 0.026], black, BRASS)
        }
        for (let k of pair) {
          rotor.block([k * 0.121, 0.761, 0.159], [0.041, 0.263, 0.183], col, BRASS)
          rotor.block([k * 0.121, 0.741, 0.252], [0.031, 0.046, 0.043], gold, BRASS)
        }
        rotor.block([0.049, 0.957, 0.137], [0.064, 0.169, 0.069], iron, BRASS)
        rotor.disk([0.049, 0.958, 0.182], 0.024, 0.033, copper, BRASS, 6, 'z', 0)
        rotor.block([0, 0.235, 0.149], [0.061, 0.081, 0.121], gold, BRASS, 0.017, 0.74)
      },
      1,
      0,
      (j * TAU) / 13
    )
  hub(rotor, [0, 0, 0.37], 0.115, copper, 'z', 0xffce69, 12)
}

// Split into a turning assembly and a fixed frame, in one draw each.
export function driveFrame(r, h, pump) {
  const radius = (pump ? 0.74 : 0.91) * r
  const rise = 0.206 * h + radius * (pump ? 1.22 : 1.116)
  const y = Math.max(rise, 0.53 * h)
  return {
    radius,
    y,
    z: r * 0.434,
    hoist: Math.max(0, y + radius * 1.146 + r * 0.129 + 1 - 0.85 * h * 1.28),
  }
}

export function drive(b, mobile, r, h, frame, pump, x, z) {
  const rng = random(x * 641 - z * 33)
  const { radius: rad, y: cy, z: plane } = frame
  const axial = [0, cy, plane]
  if (pump) b.at(axial, 0, () => mobile.at(zero, 0, () => pressure(b, mobile, rng), rad), rad)
  else mobile.at(zero, 0, () => waterwheel(mobile, rng), rad)
  b.lathe(
    [0, cy, 0],
    [
      [0, -0.41 * r],
      [0.29 * r, -0.41 * r],
      [0.29 * r, 0.12 * r],
      [0.17 * r, 0.141 * r],
      [0.12 * r, 0.27 * r],
      [0.12 * r, plane],
    ],
    [earth, forge, bronze, brass, iron],
    BRASS,
    20,
    'z'
  )
  b.block([0, 0.93 * h, -0.404 * r], [1.33 * r, 0.076 * h, 0.16 * r], iron, BRASS)
  for (let k of pair) {
    const col = pump ? oxide : earth
    // The return pipes rise behind the vanes and bend into the bearing.
    b.beam(
      [k * 0.55 * r, -5, -0.064 * r],
      [k * 0.12 * r, cy + 1, -0.064 * r],
      r * 0.38,
      r * 0.34,
      iron,
      BRASS,
      0.83
    )
    b.block([k * r * 0.68, h * 0.22, -0.123 * r], [0.37 * r, 0.64 * h, 0.49 * r], brick, STONE, 0.51, 0.66)
    b.pipe(
      [
        [k * r * 0.87, -3, -0.32 * r],
        [k * 0.873 * r, h * 0.263, -0.32 * r],
        [k * 0.55 * r, cy - 0.126 * r, -0.269 * r],
        [k * 0.16 * r, cy, -0.269 * r],
      ],
      0.084 * r,
      bronze,
      BRASS
    )
    b.beam(
      [k * 0.87 * r, h * 0.143, -0.17 * r],
      [k * 0.29 * r, cy, 0.039 * r],
      r * 0.07,
      r * 0.18,
      bronze,
      BRASS,
      0.82
    )
    const dx = k * r * 0.859,
      dz = 0.064 * r
    b.beam(
      [dx, -2, dz],
      [k * r * 0.921, cy + 0.16 * r, 0.062 * r],
      r * 0.114,
      0.148 * r,
      tint(col, 0.82),
      BRASS,
      0.83
    )
    b.pipe(
      [
        [dx * 0.979, 0.141 * h, dz + 0.063 * r],
        [dx * 0.979, cy * 0.611, dz + 0.064 * r],
        [dx * 0.93, cy * 0.714, dz + 0.069 * r],
        [dx * 0.86, cy * 0.767, dz - 0.31 * r],
      ],
      0.035 * r,
      pump ? copper : oxide,
      BRASS,
      7
    )
    for (let i = 0; i < 3; i++) {
      let y = cy * (0.337 + 0.123 * i)
      b.block([dx * 0.99, y, dz + 0.061 * r], [0.122 * r, 0.037 * r, 0.14 * r], forge, BRASS)
      b.block([dx * 0.99, y, dz + 0.136 * r], [0.057 * r, 0.024 * r, 0.044 * r], brass, BRASS)
    }
    if (!pump) {
      // Steel counterweights on lifting slings, hanging behind the wheel.
      const s = k * 0.51 * r
      const y = cy * (k < 0 ? 0.96 : 1.25)
      b.block([s, y, -0.47 * r], [0.211 * r, 0.319 * r, 0.218 * r], slate, STONE, 0.33)
      for (let i of pair) {
        const u = s + 0.073 * i * r
        b.beam([u, y - 0.169 * r, -0.397 * r], [u, h * 0.93, -0.397 * r], 0.022 * r, 0.031 * r, iron, BRASS)
        b.block([s, y + 0.087 * i * r, -0.464 * r], [0.224 * r, 0.036 * r, 0.229 * r], copper, BRASS)
      }
    }
  }
}

// A cable-driven irrigation strainer. Guide eyes ride on two independent
// pairs of cables. Only the line scales, the perforated cage stays rigid.
export function strainer(root, mat, b, frame, r, h, tickers, x) {
  const arm = r * 0.61,
    height = h * 1.28
  const p = [0, frame.hoist + height * 0.817, 3.44 * arm - 0.41 * r]
  const ropes = new Form(),
    cage = new Form()
  const top = 0.41 * arm
  const t = 0.047 * arm
  b.at(p, 0, () => {
    b.block([0, 0.081 * arm, 0], [1.087 * arm, 0.26 * arm, 0.55 * arm], iron, BRASS, t)
    for (let s of pair) {
      b.beam(
        [s * 0.54 * arm, 0.24 * arm, 0.31 * arm],
        [s * 0.536 * arm, -0.073 * arm, -0.31 * arm],
        t,
        t * 1.46,
        bronze,
        BRASS
      )
      b.disk([s * 0.364 * arm, 0.047 * arm, 0], 0.137 * arm, 0.23 * arm, bronze, BRASS, 14, 'x')
      for (let side of pair) {
        const pt = [s * 0.373 * arm, 0, side * 0.108 * arm]
        ropes.beam(pt, [pt[0], -1, pt[2]], 0.019 * arm, 0.02 * arm, black, BRASS)
      }
    }
  })
  cage.at(
    zero,
    0,
    () => {
      cage.lathe(
        zero,
        [
          [0, -0.54],
          [0.17, -0.54],
          [0.21, -0.49],
          [0.224, -0.391],
          [0.348, -0.27],
          [0.368, 0.211],
          [0.32, 0.293],
          [0.194, 0.312],
          [0.211, 0.383],
          [0, 0.38],
        ],
        [black, iron, brass, brick, oxide, iron, copper, brass, black],
        [BRASS, BRASS, BRASS, STONE, BRASS, BRASS, BRASS, BRASS, BRASS],
        12
      )
      for (let y of [-0.229, 0.171, 0.229]) {
        cage.lathe(
          [0, y, 0],
          [
            [0.34, -0.039],
            [0.398, -0.042],
            [0.399, 0.029],
            [0.353, 0.03],
          ],
          [forge, y < 0 ? brass : slate, brass],
          BRASS,
          12
        )
      }
      for (let i = 0; i < 12; i++)
        cage.at(zero, (TAU * (i + 0.5)) / 12, () => {
          cage.block([0, -0.014, 0.363], [0.151, 0.369, 0.038], iron, BRASS, 0.011, 0.913)
          for (let s of pair) cage.block([s * 0.041, -0.024, 0.391], [0.033, 0.246, 0.022], black, BRASS)
          cage.block(
            [0, 0.076, 0.396],
            [0.112, 0.023, 0.024],
            i % 3 ? copper : 0xffc878,
            i % 3 ? BRASS : GLOW
          )
          cage.beam([0, -0.416, 0.211], [0, -0.233, 0.369], 0.051, 0.069, iron, BRASS)
        })
      for (let k of pair) {
        const pos = [k * 0.373, 0.393, 0]
        cage.disk(pos, 0.131, 0.114, iron, BRASS, 14, 'x')
        cage.disk([k * 0.437, 0.393, 0], 0.092, 0.029, copper, BRASS, 10, 'x')
        cage.beam([k * 0.378, -0.27, 0], pos, 0.094, 0.12, bronze, BRASS)
        for (let s of pair)
          cage.beam([k * 0.41, 0.286, 0], [k * 0.334, 0.146, s * 0.217], 0.061, 0.042, forge, BRASS)
      }
    },
    arm
  )
  const lines = ropes.build(root, mat)
  const frameMesh = cage.build(root, mat)
  lines.position.set(...p)
  const move = (t) => {
    const fraction = 0.5 + 0.5 * cos(x + t * 0.114)
    const drop = height * (0.342 - 0.128 * fraction) - top
    lines.scale.y = drop
    frameMesh.position.set(p[0], p[1] - drop - top, p[2])
  }
  move(0)
  tickers.push(move)
}
