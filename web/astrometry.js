// Precipia's altitude drives rotate around horizontal trunnions. Express
// all clearances in the radius of the instrument, not the footprint of its
// much older stone pier. From east to west the service ways terminate at
// the outside faces of these forks.
import { Form, PI, TAU, sin, cos, tint, group, STONE, BRASS, GLOW, GLASS, ENAMEL, zero } from './form.js'
import { hub, cable, black, bronze, iron, gold } from './architecture.js'

const arms = [-1, 1],
  slate = 0x3d3c4b,
  ice = 0xa5ddeb,
  white = 0xc9b69c
const brass = 0xbf874f,
  honey = 0xffb64b,
  electric = 0x83eeff,
  alloy = 0x6f6765,
  copper = 0x764c36
const back = 0x2d2731,
  blue = 0x365068,
  front = 0x687888
const sizes = { array: 0.899, dish: 0.918, lens: 0.923 }

export function receiver([id, x, z, r, h]) {
  // One fan sits inside the third span's narrow service bay.
  const radius = r * (x === -293 ? 0.738 : sizes[id])
  const yaw =
    x === -458 ? 0.92 : x === -451 ? 1.98 : x === -293 ? PI - 0.073 : id === 'dish' ? 0.443 : 0.535
  const deck = 0.336 * h + 0.57
  const pivot = deck + 1.198 * radius
  return { radius, yaw, pivot, deck }
}

// Frosted rims and a warm edge indicate which optical surfaces are live.
function objective(b, z, r, colour = 0x1c3745, lum = ice) {
  b.at(
    [0, 0, z],
    0,
    () => {
      b.lathe(
        zero,
        [
          [1.16, -0.32],
          [1.16, -0.061],
          [1.056, 0.01],
          [1.01, -0.013],
          [1, -0.14],
          [0.976, -0.17],
          [0.957, -0.208],
        ],
        [back, brass, bronze, black, lum, brass],
        [BRASS, BRASS, BRASS, BRASS, GLOW, BRASS],
        40,
        'z'
      )
      b.lathe(
        zero,
        [
          [0.967, -0.201],
          [0.927, -0.136],
          [0.793, -0.096],
          [0.55, -0.061],
          [0.31, -0.046],
          [0, -0.031],
        ],
        [tint(colour, 1.44), colour, tint(colour, 0.78), tint(colour, 0.62), tint(colour, 0.61)],
        GLASS,
        40,
        'z'
      )
      b.ring([0, 0, -0.006], 1.09, 0.018, 0.037, gold, BRASS, 40, 'z', 0.42, 4.63)
    },
    r
  )
}

// The bearing castings flare over the circular gallery. Two exposed arcs of
// rack teeth bring the two elevations into register. No upright passes
// through the rotating shell. Only the pair of journals enters it.
function fork(b, id, x) {
  const main = id === 'array' && x === -235
  b.disk([0, -1.22, 0], 1.055, 0.104, slate, STONE, 28, 'y')
  b.disk([0, -1.153, 0], 0.942, 0.048, iron, BRASS, 28)
  b.ring([0, -1.119, 0], 0.973, 0.103, 0.027, copper, BRASS, 36)
  b.ring([0, -1.106, 0], 0.921, 0.011, 0.013, brass, BRASS, 36)
  b.ring([0, -1.124, 0], 0.734, 0.067, 0.063, bronze, BRASS, 36)
  for (let sign of arms)
    b.at(zero, sign < 0 ? PI : 0, () => {
      b.block([0.9, -1.246, 0], [0.62, 0.217, 0.66], alloy, STONE, 0.038, 0.92)
      b.block([1.101, -1.129, 0], [0.419, 0.071, 0.593], slate, BRASS, 0.028)
      b.beam([0.69, -1.29, 0], [1.162, -1.006, 0], 0.185, 0.296, iron, BRASS)
      b.plate(
        [
          [1.045, -1.107],
          [1.287, -1.102],
          [1.242, -0.434],
          [1.192, 0.073],
          [1.083, 0.077],
          [1.074, -0.736],
        ],
        0,
        0.397,
        id === 'lens' ? blue : alloy,
        STONE,
        0.045
      )
      for (let side of arms) {
        b.beam(
          [1.27, -1.095, 0.262 * side],
          [1.184, -0.016, 0.166 * side],
          0.079,
          0.088,
          bronze,
          BRASS,
          0.714
        )
        b.beam(
          [1.087, -1.098, 0.243 * side],
          [1.106, -0.171, 0.176 * side],
          0.041,
          0.049,
          brass,
          BRASS,
          0.526
        )
        b.block([1.18, -0.82, 0.221 * side], [0.094, 0.442, 0.027], back, BRASS, 0.009, 0.94)
        b.block([1.18, -0.829, 0.236 * side], [0.018, 0.324, 0.009], main ? honey : ice, GLOW)
        b.block([1.144, -0.127, 0.2 * side], [0.15, 0.093, 0.099], iron, BRASS, 0.023)
      }
      b.disk([1.172, 0, 0], 0.258, 0.241, back, BRASS, 20, 'x')
      b.disk([1.241, 0, 0], 0.207, 0.196, bronze, BRASS, 24, 'x')
      b.at([1.346, 0, 0], PI * 0.5, () => {
        hub(b, zero, 0.18, copper, 'z', main ? honey : electric, 20)
        b.ring([0, 0, 0.051], 0.136, 0.012, 0.018, brass, BRASS, 24, 'z')
        b.ring(zero, 0.249, 0.019, 0.033, brass, BRASS, 32, 'z', PI * 0.61, PI * 1.39)
        for (let j = -5; j <= 5; j++)
          b.at(
            zero,
            0,
            () => {
              b.block(
                [0, -0.231, 0.037],
                [0.012, j === 0 ? 0.081 : 0.036, 0.032],
                j === 0 ? ice : bronze,
                j === 0 ? GLOW : BRASS
              )
            },
            1,
            0,
            0.22 * j
          )
      })
      for (let s of arms) {
        b.pipe(
          [
            [1.268, -1.145, 0.16 * s],
            [1.341, -0.951, 0.181 * s],
            [1.333, -0.633, 0.174 * s],
            [1.27, -0.283, 0.123 * s],
            [1.233, -0.072, 0.098 * s],
          ],
          0.031,
          bronze,
          BRASS,
          6
        )
      }
      b.beam([1.176, -0.993, 0], [1.409, -0.496, 0], 0.166, 0.22, alloy, STONE, 0.82)
      b.block([1.324, -0.51, 0], [0.241, 0.126, 0.421], iron, BRASS, 0.011)
      b.block([1.275, -0.636, 0], [0.176, 0.068, 0.493], copper, BRASS, 0.01)
      // Countershaft and flexible traces returning under the bearing block.
      b.disk([1.307, -0.837, 0], 0.123, 0.369, slate, BRASS, 12)
      for (let j of [-1, 0, 1]) b.disk([1.307, -0.84 + j * 0.133, 0], 0.134, 0.034, brass, BRASS, 14)
      cable(b, [1.326, -0.299, 0.031], [1.379, -0.894, 0.129], 0.141, 0.016, back, 10)
    })
}

function shaft(b, d) {
  for (let s of arms) {
    b.disk([s * (1.136 + d) * 0.5, 0, 0], 0.093, 1.136 - d, slate, BRASS, 12, 'x')
    b.disk([s * 0.973, 0, 0], 0.139, 0.108, bronze, BRASS, 16, 'x')
    b.disk([s * 1.022, 0, 0], 0.119, 0.036, brass, BRASS, 16, 'x')
    b.beam([s * 1.018, -0.142, 0], [s * 1.017, -0.322, 0], 0.031, 0.033, gold, BRASS, 0.67)
    b.disk([s * 1.017, -0.322, 0], 0.029, 0.046, honey, GLOW, 7)
  }
}

// This gimbal carries the large collector. The counter-rotating aperture
// pivots on its own bearings, inside the ~0.82 radius central opening.
function equator(b, large) {
  shaft(b, 0.918)
  b.ring(zero, 0.973, 0.144, 0.136, alloy, BRASS, 56, 'z')
  b.ring(zero, 0.986, 0.049, 0.057, bronze, BRASS, 56, 'z')
  for (let s of arms) {
    b.ring([0, 0, s * 0.068], 0.942, 0.024, 0.019, brass, BRASS, 56, 'z')
    b.ring([0, 0, s * 0.067], 0.849, 0.019, 0.022, large ? honey : ice, GLOW, 56, 'z')
    b.disk([0, s * 0.801, 0], 0.071, 0.177, bronze, BRASS, 16)
  }
  for (let j = 0; j < 24; j++) {
    const step = TAU / 24,
      a = j * step
    if (![5, 6, 12, 17, 18].includes(j) && large)
      b.ring(
        zero,
        0.997,
        0.129,
        0.157,
        j % 3 === 2 ? alloy : white,
        STONE,
        3,
        'z',
        a + 0.012,
        a + step - 0.012
      )
    b.at(
      zero,
      0,
      () => {
        if (j % 3 === 0) {
          b.block([0, 0.921, 0], [0.084, 0.201, 0.243], copper, BRASS, 0.019, 0.89)
          b.block([0, 0.979, 0], [0.089, 0.046, 0.257], brass, BRASS)
          for (let s of arms) b.block([0, 0.926, s * 0.121], [0.033, 0.104, 0.013], back, BRASS)
        } else {
          b.block([0, 0.893, 0.089], [0.014, 0.072, 0.014], brass, BRASS)
        }
      },
      1,
      0,
      -a
    )
  }
}

function sensor(b, large) {
  b.ring(zero, 0.722, 0.084, 0.135, bronze, BRASS, 48, 'z')
  b.ring(zero, 0.648, 0.014, 0.141, brass, BRASS, 48, 'z')
  for (let s of arms) {
    b.disk([0, s * 0.738, 0], 0.085, 0.096, iron, BRASS, 12)
    b.ring([0, 0, 0.042 * s], 0.686, 0.019, 0.072, black, BRASS, 44, 'z')
  }
  for (let i = 0; i < 8; i++)
    b.at(
      zero,
      0,
      () => {
        b.block([0, 0.688, 0], [0.055, 0.125, 0.167], brass, BRASS, 0.012)
      },
      1,
      0,
      i * PI * 0.25
    )
  if (large) {
    b.disk(zero, 0.643, 0.179, back, BRASS, 40, 'z')
    for (let s of arms)
      b.at(zero, s === 1 ? 0 : PI, () => {
        objective(b, 0.186, 0.54, 0x17192b, honey)
        for (let i = 0; i < 32; i++)
          b.at(
            zero,
            0,
            () => {
              b.block(
                [0, 0.644, 0.121],
                [0.009, i % 4 === 0 ? 0.087 : 0.039, 0.013],
                i % 4 === 0 ? honey : brass,
                i % 4 === 0 ? GLOW : BRASS
              )
            },
            1,
            0,
            (i * PI) / 16
          )
      })
  } else {
    for (let side of arms) {
      b.beam([0, side * 0.441, -0.044], [0, side * 0.699, -0.044], 0.088, 0.127, slate, BRASS)
      b.beam([side * 0.429, 0, 0], [side * 0.699, 0, 0], 0.079, 0.114, brass, BRASS)
    }
    for (let i = -2; i <= 2; i++) {
      const len = i === 0 ? 0.99 : Math.abs(i) === 1 ? 0.88 : 0.63
      b.block([0, i * 0.19, 0], [len, 0.156, 0.197], iron, BRASS, 0.026)
      for (let j = -2; j <= 2; j++) {
        b.block(
          [j * len * 0.197, 0.19 * i, 0.089],
          [len * 0.18, 0.114, 0.053],
          j === 0 ? front : blue,
          GLASS
        )
        b.block([j * len * 0.197, 0.19 * i, 0.117], [len * 0.14, 0.026, 0.011], electric, GLOW)
      }
      b.block([0, 0.19 * i, -0.112], [len * 0.94, 0.021, 0.03], gold, BRASS)
    }
  }
}

// Dishes on the lower slopes relay the measurements back to the plateau.
// The western dish is a slatted fan. The eastern one has a tiled bowl
// with an open run of three panels where the feed flexes have broken away.
function reflector(b, fan) {
  shaft(b, 0.899)
  const profile = [
    [0.18, -0.198],
    [0.41, -0.142],
    [0.64, -0.036],
    [0.817, 0.083],
    [0.942, 0.203],
  ]
  b.disk([0, 0, -0.241], 0.313, 0.173, back, BRASS, 24, 'z')
  b.disk([0, 0, -0.355], 0.169, 0.141, brass, BRASS, 16, 'z')
  b.disk([0, 0, -0.406], 0.241, 0.042, bronze, BRASS, 16, 'z')
  b.ring([0, 0, 0.192], 0.959, 0.04, 0.049, bronze, BRASS, 48, 'z')
  b.ring([0, 0, 0.22], 0.947, 0.015, 0.014, gold, BRASS, 48, 'z')
  hub(b, [0, 0, -0.167], 0.238, iron, 'z', electric)
  if (fan) {
    // Separated horizontal reflectors give a different edge-on silhouette.
    for (let j = -7; j <= 7; j++) {
      const y = j * 0.116
      const edge = Math.sqrt(0.932 ** 2 - y * y)
      for (let q = 0; q < 12; q++) {
        const p = (i, k) => {
          const x = (i / 6 - 1) * edge
          return [x, y + k * 0.047, (x * x + y * y) * 0.461 - 0.209 + 0.011 * k]
        }
        b.quad(p(q, -1), p(q + 1, -1), p(q + 1, 1), p(q, 1), j % 2 ? front : alloy, ENAMEL)
        b.beam(p(q, 1), p(q + 1, 1), 0.017, 0.018, j % 3 ? bronze : gold, BRASS)
      }
    }
  } else
    for (let j = 0; j < 32; j++) {
      const phi = (j * PI) / 16
      if (j === 19 || j === 20 || j === 8) continue
      b.lathe(
        zero,
        profile,
        [front, alloy, j % 4 === 3 ? front : creamPanel(j), j % 4 === 3 ? alloy : white],
        ENAMEL,
        2,
        'z',
        phi + 0.003,
        phi + PI / 16 - 0.003
      )
    }
  for (let j = 0; j < 16; j++)
    b.at(
      zero,
      0,
      () => {
        b.beam([0, 0.209, -0.311], [0, 0.949, 0.17], 0.058, 0.066, bronze, BRASS, 0.367)
        b.beam([0, 0.498, -0.123], [0, 0.457, -0.118], 0.054, 0.17, back, BRASS)
        b.beam([0, 0.631, -0.054], [0, 0.58, 0.003], 0.036, 0.092, alloy, BRASS)
        if (j % 4 === 2) {
          b.block([0, 0.954, 0.188], [0.092, 0.069, 0.132], bronze, BRASS, 0.012)
          b.beam([0, 0.931, 0.21], [0, 0.083, 0.766], 0.022, 0.024, slate, BRASS, 1.15)
          b.beam([0.117, 0.931, 0.21], [0.061, 0.083, 0.766], 0.008, 0.009, bronze, BRASS)
          b.block([0, 0.941, 0.259], [0.022, 0.038, 0.023], electric, GLOW)
        }
        if (j % 4 === 0) b.block([0, 0.881, 0.151], [0.069, 0.131, 0.048], gold, BRASS)
      },
      1,
      0,
      (-PI * j) / 8
    )
  for (let s of arms) b.beam([s * 0.18, 0, -0.293], [s * 0.974, 0, 0.024], 0.146, 0.19, slate, BRASS, 0.511)
  b.lathe(
    zero,
    [
      [0.031, 0.589],
      [0.082, 0.646],
      [0.081, 0.731],
      [0.13, 0.732],
      [0.13, 0.793],
      [0.074, 0.793],
      [0.057, 0.907],
      [0.027, 0.933],
    ],
    [electric, black, slate, bronze, brass, white, iron],
    [GLOW, BRASS, BRASS, BRASS, BRASS, ENAMEL, BRASS],
    12,
    'z'
  )
  b.disk([0, 0, 0.929], 0.029, 0.031, honey, GLOW, 9, 'z')
}
function creamPanel(j) {
  return [0xd7cbb4, 0xb5b5a8, 0xc7b99e][j % 3]
}
function telescope(b, large) {
  shaft(b, 0.33)
  // Sliding sections, spill shield at the aperture and the end stop at
  // the back. The weight below the axis balances the off-centre finder.
  b.lathe(
    zero,
    [
      [0, -0.819],
      [0.267, -0.819],
      [0.346, -0.759],
      [0.341, -0.587],
      [0.281, -0.584],
      [0.266, 0.287],
      [0.328, 0.319],
      [0.33, 0.727],
      [0.406, 0.77],
      [0.429, 0.93],
      [0.426, 1.04],
      [0.371, 1.04],
      [0.342, 0.81],
      [0.31, 0.701],
      [0, 0.7],
    ],
    [slate, bronze, white, brass, blue, bronze, white, copper, alloy, white, brass, iron, back, black],
    [BRASS, BRASS, ENAMEL, BRASS, BRASS, BRASS, ENAMEL, BRASS, ENAMEL, ENAMEL, BRASS, BRASS, BRASS, BRASS],
    28,
    'z'
  )
  b.disk(zero, 0.427, 0.211, slate, BRASS, 24, 'z')
  objective(b, 0.947, 0.307, 0x24516a, electric)
  for (let [z, r] of [
    [-0.746, 0.361],
    [-0.618, 0.372],
    [-0.406, 0.289],
    [-0.287, 0.287],
    [-0.101, 0.453],
    [0.103, 0.453],
    [0.289, 0.313],
    [0.431, 0.342],
    [0.696, 0.351],
    [0.824, 0.423],
    [1.012, 0.447],
  ]) {
    b.ring([0, 0, z], r, 0.05, 0.043, bronze, BRASS, 24, 'z')
    b.ring([0, 0, z + 0.018], r + 0.004, 0.014, 0.012, brass, BRASS, 24, 'z')
  }
  b.at([0, 0, -0.858], PI, () => hub(b, zero, 0.236, bronze, 'z', honey, 16))
  for (let i = 0; i < 8; i++)
    b.at(
      zero,
      0,
      () => {
        b.beam([0, 0.37, -0.618], [0, 0.467, -0.111], 0.031, 0.031, brass, BRASS, 0.81)
        b.beam([0, 0.398, 0.111], [0, 0.387, 0.824], 0.021, 0.021, bronze, BRASS, 0.63)
        if (i % 2 === 0) b.block([0, 0.352, 0.566], [0.028, 0.035, 0.284], iron, BRASS)
      },
      1,
      0,
      (PI * i) / 4
    )
  for (let s of arms) {
    b.beam([0, -0.309, 0.12 * s], [0, -0.69, 0.21 * s], 0.144, 0.106, bronze, BRASS, 0.86)
    b.beam([0.169 * s, -0.676, 0.35], [0.39 * s, -0.161, 0], 0.065, 0.072, iron, BRASS)
    b.beam([s * 0.333, 0.114, 0], [s * 0.641, 0.177, 0], 0.203, 0.17, copper, BRASS, 0.33)
  }
  b.block([0, -0.701, 0], [0.431, 0.231, 0.72], slate, BRASS, 0.04)
  b.block([0, -0.763, 0], [0.478, 0.091, 0.766], copper, BRASS, 0.032)
  for (let i = -2; i <= 2; i++)
    b.block([i * 0.072, -0.688, 0.366], [0.019, 0.131, 0.021], i ? black : honey, i ? BRASS : GLOW)
  for (let s of large ? arms : [1]) {
    b.at([0.236 * s, 0.458, 0], 0, () => {
      b.beam([0, -0.251, 0], [0, 0, 0], 0.065, 0.207, slate, BRASS)
      b.disk(zero, 0.114, 0.963, bronze, BRASS, 16, 'z')
      for (let t of [-0.471, -0.22, 0.348, 0.453]) b.disk([0, 0, t], 0.14, 0.054, iron, BRASS, 12, 'z')
      objective(b, 0.483, 0.107, 0x3e3948, honey)
    })
  }
}

export function mount(root, joint, b, mat, desc, tickers) {
  const [id, x] = desc
  const { radius, yaw, pivot } = receiver(desc)
  root.rotation.y = yaw
  b.at([0, pivot, 0], 0, () => fork(b, id, x), radius)
  joint.position.y = pivot
  joint.scale.setScalar(radius)
  const drive = new Form()
  if (id === 'array') {
    const large = x === -235,
      axis = group(joint)
    equator(drive, large)
    const lens = new Form()
    sensor(lens, large)
    lens.build(axis, mat)
    const animate = (t) => {
      joint.rotation.x = -0.33 + 0.55 * sin(t * 0.089 + x)
      axis.rotation.y = t * 0.169 + x
    }
    tickers.push(animate)
    animate(0)
  } else {
    if (id === 'dish') reflector(drive, x === -293)
    else telescope(drive, x === -87)
    const animate = (t) => {
      joint.rotation.x =
        id === 'dish' ? -0.643 + 0.39 * cos(t * 0.176 + x) : -0.434 + 0.361 * sin(t * 0.14 + x)
    }
    tickers.push(animate)
    animate(0)
  }
  drive.build(joint, mat)
}
