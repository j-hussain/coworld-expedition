// Monuma's distributor, freight towers, relay masts and roof gardens.
// Shapes at walking height nest in the original surveyed circular blocks.
// The upper stories are separate assemblies carried by a common plinth.
import { PI, TAU, sin, random, zero, tint, STONE, BRASS, GLOW, GLASS } from './form.js'
import { iron, bronze, black, cable, hub } from './architecture.js'
import { archive, balcony, bay } from './municipal.js'
import { cypress, hanging, overgrowth } from './foliage.js'
import { drape } from './pennons.js'
const shell = 0x8c7e6d,
  lower = 0x75635b,
  ash = 0x524843,
  lime = 0xb59978,
  mist = 0xcbaf91
const green = 0x344f49,
  copper = 0x774338,
  silt = 0x56532b,
  gilt = 0xc88c55,
  lamp = 0x83dfda
const pair = [-1, 1]
const forms = {
  308: 'pressure',
  121: 'quay',
  454: 'quay',
  52: 'lock',
  303: 'signal',
  53: 'ruin',
  284: 'ruin',
  240: 'signal',
  438: 'quay',
  129: 'garden',
  154: 'garden',
}
const trim = {
  pressure: 0x8e7863,
  quay: 0x75685f,
  lock: 0x957b63,
  signal: 0x75635e,
  ruin: 0x645b55,
  garden: 0x9a806e,
}

function block(b, r, high, color, depth) {
  b.block(
    [0, high * 0.5 - depth * 0.5, 0],
    [1.271 * r, high + depth, 1.243 * r],
    color,
    STONE,
    0.061 * r,
    0.778
  )
  for (let face = 0; face < 4; face++)
    b.at(zero, face * PI * 0.5, () => {
      const c = tint(color, 1.137)
      b.beam(
        [r * 0.444, -depth, r * 0.523],
        [r * 0.383, high + 0.173 * r, r * 0.406],
        0.341 * r,
        0.286 * r,
        c,
        STONE,
        0.773
      )
      b.beam(
        [r * 0.452, -depth, r * 0.703],
        [r * 0.412, high * 0.77, r * 0.503],
        0.263 * r,
        0.225 * r,
        color,
        STONE,
        0.65
      )
      b.beam(
        [r * 0.516, -depth, r * 0.611],
        [r * 0.481, high * 0.69, r * 0.523],
        0.093 * r,
        0.174 * r,
        copper,
        BRASS,
        0.712
      )
      for (let sign of pair) {
        const x = sign * r * 0.376
        b.beam(
          [x, -depth, 0.713 * r],
          [x * 0.981, high * 0.63, 0.591 * r],
          r * 0.128,
          r * 0.211,
          tint(color, 1.19),
          STONE,
          0.54
        )
        b.beam(
          [x, -0.64 * depth, 0.811 * r],
          [x * 0.95, high * 0.61, 0.645 * r],
          0.033 * r,
          0.061 * r,
          bronze,
          BRASS,
          0.61
        )
      }
      const half = 0.887 * r
      b.block([0, 0.173 * high, 0.612 * r], [half, 0.166 * r, 0.232 * r], c, STONE, 0.017 * r)
      b.block([0, 0.173 * high, 0.732 * r], [half * 0.91, 0.032 * r, 0.021 * r], iron, BRASS)
      for (let k = -3; k <= 3; k++)
        b.block([k * 0.121 * r, 0.177 * high, 0.741 * r], [0.027 * r, 0.123 * r, 0.047 * r], bronze, BRASS)
    })
  for (const [f, w] of [
    [0.38, 1.287],
    [0.78, 1.219],
    [1, 1.164],
  ]) {
    b.block([0, high * f - 0.045 * r, 0], [w * r, 0.083 * r, w * r], ash, STONE, 0.19, 0.949)
    b.block(
      [0, high * f, 0],
      [(w + 0.012) * r, 0.038 * r, (w + 0.012) * r],
      tint(color, 1.31),
      STONE,
      0.173
    )
    b.block([0, high * f - 0.092 * r, 0], [w * r, 0.016 * r, w * r], bronze, BRASS)
  }
}

export function pulley(r, h) {
  return { radius: r * 0.432, y: 0.673 * h, z: 0.759 * r }
}

// The surviving distribution machinery runs a continuous tension cycle
// around an off-centre transmission. Its rear drum is keyed into the shaft.
function distributor(b, mobile, joint, tickers, r, h, rng) {
  const { radius: R, y, z } = pulley(r, h)
  joint.position.set(0, y, z)
  tickers.push((t) => {
    joint.rotation.z = t * 0.103 + 0.014 * sin(t * 0.72)
  })
  b.block([0, 0.617 * h, 0], [0.961 * r, 0.427 * h, 0.935 * r], ash, STONE, 0.827, 0.777)
  b.block([0, 0.794 * h, 0], [0.63 * r, 0.116 * h, 0.648 * r], green, BRASS, 0.94, 0.88)
  b.disk([0, y, 0.566 * r], R * 0.171, 0.467 * r, green, BRASS, 20, 'z')
  b.disk([0, y, 0.488 * r], R * 1.176, 0.124 * r, bronze, BRASS, 34, 'z', 0)
  b.disk([0, y, 0.546 * r], R * 1.03, 0.018 * r, black, BRASS, 34, 'z', 0)
  for (let [v, c, fin] of [
    [0.59, green, BRASS],
    [0.53, black, BRASS],
    [0.42, lamp, GLOW],
  ]) {
    b.ring([0, y, 0.575 * r], v * R, 0.033 * R, 0.04 * R, c, fin, 24, 'z')
  }
  mobile.ring(zero, R, 0.174 * R, 0.322 * R, green, BRASS, 42, 'z')
  mobile.ring([0, 0, R * 0.113], 0.957 * R, 0.056 * R, 0.126 * R, bronze, BRASS, 40, 'z')
  mobile.ring([0, 0, R * 0.056], 0.726 * R, 0.086 * R, 0.131 * R, bronze, BRASS, 32, 'z')
  for (let i = 0; i < 28; i++)
    mobile.at(
      zero,
      0,
      () => {
        mobile.block(
          [0, 0.91 * R, 0.166 * R],
          [0.144 * R, 0.193 * R, 0.107 * R],
          i % 4 ? bronze : gilt,
          BRASS,
          0.126
        )
        if (i % 2 === 0)
          mobile.beam(
            [-0.13 * R, 0.214 * R, 0],
            [0.037 * R, 0.917 * R, 0.068 * R],
            R * 0.144,
            R * 0.182,
            i % 4 ? iron : gilt,
            BRASS,
            0.63
          )
        if (i % 4 === 0)
          mobile.block([0, 0.88 * R, 0.227 * R], [0.044 * R, 0.104 * R, 0.024 * R], lamp, GLOW)
      },
      1,
      0,
      (TAU * i) / 28
    )
  hub(mobile, [0, 0, R * 0.094], 0.349 * R, bronze, 'z', lamp, 19)
  for (const s of pair) {
    // Two galleries flank the transfer deck. Stays support the thin
    // elevated centre shaft without crossing the exposed transmission.
    const x = s * r * 0.55
    b.beam([x, -r, 0.341 * r], [x * 0.871, 0.774 * h, 0.381 * r], 0.285 * r, 0.38 * r, shell, STONE, 0.863)
    b.beam([x, 0.447 * h, 0.573 * r], [x * 0.917, 0.782 * h, 0.575 * r], 0.127 * r, 0.19 * r, bronze, BRASS)
    b.beam([x, 0.636 * h, 0.682 * r], [x, 0.841 * h, 0.56 * r], 0.182 * r, 0.16 * r, lime, STONE, 0.46)
    b.beam(
      [x, 0.705 * h, 0.479 * r],
      [x * 0.591, h * 0.918, 0.214 * r],
      0.116 * r,
      0.13 * r,
      green,
      BRASS,
      0.77
    )
    for (let v of pair) {
      const a = s * r * 0.462,
        d = v * 0.27 * r
      b.block([a, h * 0.763, d], [r * 0.163, h * 0.239, r * 0.254], lower, STONE, 0.31, 0.79)
      b.block([a, h * 0.877, d], [0.127 * r, 0.098 * r, 0.218 * r], bronze, BRASS, 0.417)
      cable(b, [s * 0.086 * r, h * 0.97, v * 0.084 * r], [a, h * 0.881, d], 0.043 * r, 0.421, iron, 8)
    }
    b.block([x, h * 0.476, 0.563 * r], [0.321 * r, 0.189 * r, 0.517 * r], ash, STONE, 0.34)
    drape(
      b,
      [x, 0.479 * h, 0.912 * r],
      0.213 * r,
      h * (s === 1 ? 0.336 : 0.277),
      s === 1 ? 0x77231d : 0x952115,
      rng
    )
    b.at(zero, s * PI * 0.5, () => {
      balcony(b, 1.344 * r, 0.431 * h, 0.573 * r, rng, silt)
      for (let j = -2; j <= 2; j++)
        bay(b, j * r * 0.151, 0.487 * h, r * 0.546, r * 0.103, r * 0.213, 1, rng)
      for (let j = 0; j < 5; j++)
        b.block(
          [-0.32 * r + 0.156 * r * j, 0.656 * h, 0.416 * r],
          [0.097 * r, r * 0.673, 0.153 * r],
          bronze,
          BRASS
        )
      b.block([0, 0.756 * h, 0.344 * r], [0.75 * r, r * 0.213, 0.283 * r], lime, STONE, 0.242)
      hanging(b, [s * 0.181 * r, h * 0.764, 0.501 * r], 0.246 * r, r * 0.37, 0x8d5221, rng, 11)
      b.beam(
        [0.31 * r, 0.443 * h, 0.671 * r],
        [0.31 * r, 0.317 * h, 0.637 * r],
        0.143 * r,
        0.131 * r,
        green,
        BRASS
      )
    })
  }
  // The long cantilever at the back serves the counterweight run.
  b.at(zero, PI, () => {
    b.beam([0, h * 0.563, 0], [0, h * 0.531, 0.79 * r], 0.733 * r, 0.194 * r, lime, STONE, 0.88)
    for (const s of pair) {
      const x = s * r * 0.246
      b.block([x, h * 0.637, r * 0.618], [0.178 * r, h * 0.237, 0.147 * r], lower, STONE, 0.277)
      b.block([x, h * 0.716, r * 0.734], [0.086 * r, h * 0.08, 0.109 * r], green, BRASS)
      b.beam([x, h * 0.702, 0.802 * r], [x, h * 0.373, 0.799 * r], 0.58, 0.51, black, BRASS)
      b.block([x, h * 0.412, 0.791 * r], [0.12 * r, h * 0.071, 0.173 * r], bronze, BRASS, 0.48)
    }
    b.block([0, h * 0.752, r * 0.496], [0.743 * r, r * 0.134, r * 0.483], mist, STONE, 0.31)
    drape(b, [0, h * 0.711, 0.811 * r], 0.234 * r, 0.306 * h, 0x731918, rng)
  })
  for (let i = 0; i < 4; i++)
    b.at(zero, i * PI * 0.5, () => {
      b.block([0, 0.879 * h, 0.126 * r], [0.243 * r, h * 0.229, 0.259 * r], shell, STONE, 0.326, 0.71)
      b.block([0, 0.903 * h, 0.261 * r], [0.171 * r, h * 0.206, 0.196 * r], ash, STONE, 0.3, 0.78)
      b.block([0, 0.907 * h, 0.34 * r], [0.117 * r, h * 0.181, 0.091 * r], black, BRASS, 0.21)
      b.block([0, 0.917 * h, 0.396 * r], [0.034 * r, h * 0.148, 0.031 * r], 0xffc166, GLOW)
      for (const s of pair) {
        b.beam(
          [s * 0.171 * r, 0.798 * h, 0.319 * r],
          [s * 0.13 * r, h, 0.259 * r],
          0.119 * r,
          0.116 * r,
          mist,
          STONE,
          0.661
        )
        b.block([s * 0.136 * r, h * 0.984, 0.26 * r], [0.107 * r, 0.082 * r, 0.107 * r], bronze, BRASS)
      }
    })
  b.disk([0, h, 0], 0.162 * r, 0.196 * r, green, BRASS, 18, 'y')
  b.ring([0, h + 0.083 * r, 0], 0.173 * r, 0.036 * r, 0.047 * r, bronze, BRASS, 16)
  b.disk([0, h + 0.174 * r, 0], 0.071 * r, 0.217 * r, iron, BRASS, 14, 'y')
  b.disk([0, h + 0.291 * r, 0], 0.048 * r, 0.071 * r, 0xffac4d, GLOW, 9, 'y')
}

// Former vertical carrier. A partly detached shuttle hangs between two
// tapered rails, with one of its side panels torn away. The west quay has
// lost a complete upper gallery above the suspended cage.
function freight(b, r, h, rng, x) {
  const broken = x === 121
  const h1 = h * (broken ? 0.923 : 0.966)
  const width = 0.327 * r
  b.block([0, 0.63 * h, -0.281 * r], [1.04 * r, 0.242 * h, 0.476 * r], ash, STONE, 0.327, 0.716)
  b.block([0, 0.735 * h, -0.277 * r], [0.891 * r, 0.064 * h, 0.534 * r], lime, STONE, 0.16, 0.94)
  for (const s of pair) {
    const peak = s > 0 && broken ? h * 0.839 : h1
    const end = s * r * 0.406
    const shaft = peak - h * 0.4
    b.block([end, h * 0.4 + shaft * 0.5, 0.173 * r], [width, shaft, 0.558 * r], lower, STONE, 0.196, 0.813)
    b.beam(
      [s * 0.37 * r, h * 0.468, 0.387 * r],
      [s * 0.39 * r, peak, 0.416 * r],
      0.173 * r,
      0.16 * r,
      tint(lime, s === 1 ? 1 : 0.818),
      STONE,
      0.796
    )
    b.beam(
      [s * 0.242 * r, h * 0.573, 0.12 * r],
      [s * 0.258 * r, peak - 0.16 * r, 0.11 * r],
      0.044 * r,
      0.101 * r,
      bronze,
      BRASS
    )
    for (let i = 0; i < 6; i++)
      b.block(
        [end, peak - shaft * (0.08 + 0.122 * i), 0.45 * r],
        [width * 0.741, 0.243, 0.173 * r],
        bronze,
        BRASS
      )
    b.block([end, peak, 0.18 * r], [width * 1.017, 0.091 * r, 0.524 * r], lime, STONE, 0.14)
    b.block([end, h * 0.671, -0.297 * r], [0.111 * r, h * 0.257, 0.345 * r], iron, BRASS, 0.21)
    if (s < 0 || !broken) {
      b.block([end, peak + 0.074 * r, 0.129 * r], [0.134 * r, 0.137 * r, 0.197 * r], bronze, BRASS)
      b.beam(
        [end, peak, 0.087 * r],
        [end * 0.916, peak + (s === 1 ? 0.288 : 0.513) * r, 0.087 * r],
        0.067 * r,
        0.111 * r,
        green,
        BRASS,
        0.656
      )
    } else {
      for (let k = 0; k < 6; k++) {
        let x = end + (rng() - 0.5) * 0.19 * r,
          z = (rng() - 0.241) * 0.38 * r
        b.block(
          [x, peak + 0.029 * r, z],
          [0.069 * r, 0.31 * r * rng(), 0.176 * r],
          tint(shell, 0.79 + 0.472 * rng()),
          STONE
        )
      }
      hanging(b, [end, peak, 0.455 * r], 0.22 * r, 0.642 * r, 0x833d17, rng, 11)
    }
  }
  b.at(
    [0, h1 - 0.062 * r, 0.117 * r],
    0,
    () => {
      b.block([0, 0, 0], [0.935 * r, 0.123 * r, 0.208 * r], green, BRASS, 0.22)
      b.beam(
        [-0.39 * r, -0.188 * r, 0.182 * r],
        [0.39 * r, 0, 0.183 * r],
        0.051 * r,
        0.069 * r,
        bronze,
        BRASS
      )
      b.beam(
        [-0.39 * r, -0.188 * r, -0.154 * r],
        [0.39 * r, 0, -0.151 * r],
        0.051 * r,
        0.069 * r,
        bronze,
        BRASS
      )
      b.disk([-0.061 * r, 0, 0], 0.181 * r, 0.467 * r, bronze, BRASS, 20, 'z')
      hub(b, [-0.061 * r, 0, 0.237 * r], 0.144 * r, iron, 'z', broken ? copper : lamp, 16)
    },
    1,
    0,
    broken ? -0.204 : 0.027
  )
  const deck = h * (broken ? 0.637 : 0.714)
  for (let s of pair) {
    const z = 0.12 * r,
      x = s * 0.131 * r
    for (let j of pair)
      b.beam(
        [x, deck + 0.075 * r, z + j * 0.045 * r],
        [x - 0.029 * r, h1 - 0.05 * r, z + j * 0.045 * r],
        r * 0.018,
        r * 0.021,
        bronze,
        BRASS
      )
  }
  b.at(
    [0, deck, 0.169 * r],
    0,
    () => {
      b.block([0, 0, 0], [0.392 * r, 0.342 * r, 0.421 * r], iron, BRASS, 0.161, 0.811)
      b.block([0, -0.13 * r, 0], [0.429 * r, 0.063 * r, 0.44 * r], lime, STONE)
      b.block([0, 0.14 * r, 0], [0.359 * r, 0.039 * r, 0.4 * r], green, BRASS)
      b.block([0, 0.03 * r, 0.217 * r], [0.285 * r, 0.136 * r, 0.048 * r], black, GLASS)
      for (let j = -2; j <= 2; j++) {
        if (broken && j === 2) continue
        b.block([j * 0.067 * r, 0.032 * r, 0.251 * r], [0.013 * r, 0.19 * r, 0.024 * r], bronze, BRASS)
      }
      b.block(
        [0, 0.122 * r, 0.247 * r],
        [0.174 * r, 0.019 * r, 0.032 * r],
        broken ? copper : lamp,
        broken ? BRASS : GLOW
      )
    },
    1,
    broken ? 0.098 : 0,
    broken ? -0.082 : 0
  )
  for (let n = 1; n < 4; n += 2)
    b.at(zero, n * PI * 0.5, () => {
      balcony(b, 0.87 * r, h * 0.621, 0.497 * r, rng, broken ? 0x70612b : 0x8b3413)
      for (let j = 0; j < 3; j++)
        bay(b, r * (j - 1) * 0.206, h * 0.478, 0.632 * r, r * 0.166, 0.131 * h, n === 1 ? 1 : 2, rng)
    })
  if (broken) overgrowth(b, [0, h * 0.731, -0.344 * r], 0.371 * r, 0.52 * r, rng, 0xb13919, 0x36251e, false)
}

function signal(b, r, h, rng, x) {
  const key = x === 303
  b.block([0, 0.728 * h, 0], [0.701 * r, h * 0.29, 0.893 * r], ash, STONE, 0.186, 0.83)
  b.disk([0, h * 0.73, 0], 0.66 * r, 0.179 * r, iron, BRASS, 12)
  b.disk([0, h * 0.737, 0], 0.689 * r, 0.041 * r, bronze, BRASS, 16)
  for (let n = 0; n < 4; n++)
    b.at(zero, (n * PI) / 2, () => {
      const peak = n % 2 === (key ? 0 : 1) ? 1 : 0.828
      b.beam(
        [-0.24 * r, h * 0.516, r * 0.327],
        [-0.16 * r, h * peak, 0.266 * r],
        0.32 * r,
        0.173 * r,
        lime,
        STONE,
        0.627
      )
      b.block([0.167 * r, h * 0.636, r * 0.46], [0.241 * r, h * 0.227, 0.211 * r], shell, STONE, 0.23)
      b.block([-0.087 * r, h * 0.625, r * 0.433], [0.107 * r, h * 0.143, 0.053 * r], iron, BRASS)
      if (peak === 1) {
        b.block([-0.158 * r, h * 0.917, 0.363 * r], [0.073 * r, h * 0.195, 0.072 * r], bronze, BRASS)
        b.block([-0.158 * r, h * 0.935, 0.419 * r], [0.039 * r, h * 0.119, 0.043 * r], lamp, GLOW)
      } else {
        b.beam(
          [0.131 * r, h * 0.74, 0.381 * r],
          [0.113 * r, 0.867 * h, 0.891 * r],
          0.114 * r,
          0.161 * r,
          green,
          BRASS,
          0.49
        )
        cable(
          b,
          [0.131 * r, h * 0.74, 0.481 * r],
          [0.113 * r, 0.841 * h, 0.818 * r],
          r * 0.136,
          r * 0.016,
          bronze,
          9
        )
        b.disk([0.12 * r, 0.844 * h, 0.79 * r], 0.092 * r, 0.163 * r, bronze, BRASS, 10, 'x', 0)
      }
      if (n % 2)
        b.block([0.03 * r, 0.583 * h, 0.51 * r], [0.731 * r, 0.137 * r, 0.283 * r], ash, STONE, 0.21)
    })
  b.disk([0, h * 0.848, 0], r * 0.219, 0.23 * h, green, BRASS, 12)
  b.disk([0, h * 0.873, 0], r * 0.361, 0.117 * r, bronze, BRASS, 20)
  b.disk([0, h * 0.937, 0], r * 0.241, 0.088 * r, lamp, GLOW, 16)
  b.beam([0, h * 0.873, 0], [-0.107 * r, h * 1.137, 0.026 * r], r * 0.086, r * 0.099, bronze, BRASS, 0.287)
  b.disk([-0.09 * r, h * 1.098, 0.023 * r], 0.029 * r, 0.092 * r, lamp, GLOW, 8, 'y', 0)
}

// The collapsed sector faces the avenue, revealing the exposed lift shaft.
// Other towers have grown a second canopy over their roof cisterns.
function split(b, r, h, kind, high, rng) {
  const fall = kind === 'ruin',
    garden = kind === 'garden'
  const red = garden ? 0xae3d17 : 0x7b6524
  for (let n = 0; n < 4; n++)
    b.at(zero, (n * PI) / 2, () => {
      const span = fall && n === 0 ? 0.043 * r : fall && n === 1 ? 0.16 * r : 0.31 * r
      const peak = fall && n === 1 ? h * 0.772 : fall && n === 0 ? high + 0.077 * r : h - 0.193 * r
      const H = peak - high
      b.block([r * 0.395, high + H * 0.5, r * 0.361], [span, H, 0.316 * r], shell, STONE, 0.216, 0.71)
      for (let u of pair) {
        const x = r * (0.394 + 0.054 * u)
        if (fall) {
          const k = r * rng()
          b.beam(
            [x, peak - 0.423 * r, r * 0.38],
            [x + 0.117 * k, peak + 0.37 * k, r * 0.34],
            0.107 * r,
            0.131 * r,
            lower,
            STONE,
            0.61
          )
          b.beam(
            [x, peak - 0.11 * r, r * 0.38],
            [x - 0.067 * k, peak + 0.52 * k, r * 0.39],
            0.021 * r,
            0.016 * r,
            bronze,
            BRASS
          )
        } else {
          if (u === 1) b.block([r * 0.4, peak, r * 0.413], [0.303 * r, 0.096 * r, 0.382 * r], lime, STONE)
          if (u === 1)
            b.block([0, peak, r * 0.398], [0.841 * r, 0.11 * r, 0.271 * r], tint(shell, 1.1), STONE, 0.23)
        }
      }
      if (n === 2 || (!fall && n === 0)) {
        for (let j = -1; j <= 1; j++) {
          b.block([j * 0.173 * r, high + H * 0.49, r * 0.372], [0.111 * r, H, 0.21 * r], ash, STONE)
          b.block(
            [j * 0.173 * r, high + H * 0.5, 0.481 * r],
            [0.061 * r, H * 0.81, 0.033 * r],
            n > 0 ? green : bronze,
            BRASS
          )
        }
        b.block([0, peak - 0.081 * r, 0.392 * r], [0.729 * r, 0.193 * r, 0.356 * r], lime, STONE, 0.21)
        if (garden) hanging(b, [0, peak, 0.583 * r], 0.824 * r, 0.922 * r, red, rng, 15)
      }
      if (fall || garden) hanging(b, [0.236 * r, high, 0.526 * r], 0.37 * r, 0.73 * r, red, rng, 8)
    })
  if (fall) {
    for (let j = 0; j < 3; j++)
      cable(
        b,
        [-0.414 * r, h - r * 0.302, r * 0.411],
        [0.39 * r, high - 0.018 * r, r * 0.42],
        (0.23 + 0.36 * rng()) * r,
        0.136,
        bronze,
        13
      )
    b.beam(
      [-0.46 * r, high + 0.43 * r, 0.267 * r],
      [-0.69 * r, h * 0.935, 0.37 * r],
      0.154 * r,
      0.26 * r,
      iron,
      BRASS,
      0.76
    )
    overgrowth(b, [-0.27 * r, high - 0.04 * r, r * 0.25], 0.235 * r, 0.38 * r, rng, red, 0x35251b, false)
  } else {
    b.block([0, h - 0.12 * r, 0], [1.073 * r, 0.163 * r, 1.069 * r], ash, STONE, 0.16)
    b.block([0, h - 0.042 * r, 0], [1.151 * r, 0.078 * r, 1.145 * r], lime, STONE)
    if (garden) {
      overgrowth(b, [-0.138 * r, h - 0.138 * r, 0.061 * r], 0.541 * r, 0.891 * r, rng, red, 0x35251b, false)
      cypress(b, [0.39 * r, h - 0.033 * r, -0.31 * r], 0.992 * r, 0.097 * r, 0x392f27, rng)
    } else {
      b.disk([0, h + 0.113 * r, 0], 0.341 * r, 0.409 * r, bronze, BRASS, 12)
      b.disk([0, h + 0.323 * r, 0], 0.319 * r, 0.057 * r, green, BRASS, 12)
    }
  }
}

export function tower(b, mobile, joint, tickers, desc) {
  const [id, x, z, r, h] = desc
  const kind = forms[x],
    rng = random(x * 37 + z)
  const fraction = { pressure: 0.512, quay: 0.556, lock: 0.651, signal: 0.57, ruin: 0.606, garden: 0.689 }[
    kind
  ]
  const high = h * fraction
  block(b, r, high, trim[kind], Math.max(9, r * 0.929))
  archive(b, r, h, id, x, rng)
  if (kind === 'pressure') distributor(b, mobile, joint, tickers, r, h, rng)
  else if (kind === 'quay') freight(b, r, h, rng, x)
  else if (kind === 'signal') signal(b, r, h, rng, x)
  else split(b, r, h, kind, high, rng)
}
