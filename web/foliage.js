// Wind-animated branch and leaf geometry. Trees grow on the unwalkable lips of
// the old works. Lower plants are set in loose drifts beside the roads.
import * as T from 'three'
import {
  Form,
  instanceStream,
  uploadInstances,
  TAU,
  PI,
  sin,
  around,
  plus,
  mul,
  blend,
  tint,
  group,
  random,
  LEAF,
  ROCK,
} from './form.js'
import { ground, region, pathDistance } from './ground.js'
export function spray(b, x, y, z, w, h, col, rng, n = 13) {
  const center = [x, y, z]
  for (let i = 0; i < n; i++) {
    const a = rng() * TAU,
      q = (0.25 + 0.75 * rng()) * w
    const stem = around(a, q, h * (0.63 + rng() * 0.4 - (0.36 * q) / w))
    const mid = plus(center, plus(mul(stem, 0.44), [0, h * 0.29, 0])),
      end = plus(center, stem)
    b.beam(center, mid, w * 0.044, w * 0.043, tint(col, 0.47), LEAF, 0.45)
    b.beam(mid, end, w * 0.025, w * 0.024, tint(col, 0.73), LEAF, 0.24)
    for (let j = 0; j < 4; j++) {
      const v = blend(mid, end, j * 0.24),
        c = tint(col, 0.65 + rng() * 0.64)
      for (let s of [-1, 1]) {
        const phi = a + s * (0.86 - j * 0.13),
          side = around(phi, w * 0.24, h * (0.15 + j * 0.02)),
          tip = plus(v, side)
        const box = blend(v, tip, 0.5),
          rim = around(phi + PI * 0.5, 0.069 * w)
        b.quad(v, plus(box, rim), tip, plus(box, mul(rim, -1)), c, LEAF, tint(c, 1.32))
      }
    }
  }
}
export function cypress(b, p, h, r, c, rng) {
  const tilt = h * (rng() - 0.5) * 0.086
  b.pipe(
    [p, plus(p, [tilt * 0.25, h * 0.35, 0]), plus(p, [tilt, h * 0.96, 0])],
    [r * 0.21, r * 0.123, r * 0.02],
    0x36271e,
    ROCK,
    6
  )
  for (let i = 0; i < 25; i++) {
    const t = i / 25,
      y = 0.19 + 0.71 * t,
      a = i * 2.39
    const w = (1 - t * 0.72) * (0.74 + 0.52 * rng()) * r
    const core = plus(p, [tilt * y, h * y, 0])
    const branch = plus(core, around(a, w * 0.81, 0.063 * h))
    b.beam(core, branch, 0.062 * r, 0.083 * r, 0x4c3b2a, ROCK, 0.35)
    let color = tint(c, 0.81 + 0.46 * rng() + t * 0.39)
    for (let s of [-1, 1]) {
      let tip = plus(branch, around(a + s * 0.33, w * 0.68, h * 0.123 * (1 - t * 0.31)))
      b.frond(core, tip, around(a + s * 1.24, 0.77 * w), tint(color, 0.58), tint(color, 1.53), 1)
    }
  }
}
// An articulated timber-like skeleton is useful for the reclaimed architecture
// and the petrified structures of the last archive.
export function root(b, path, r, col, rng, twigs = 1) {
  let radii = path.map((p, i) => r * (1.11 - (0.96 * i) / (path.length - 1)) * (0.88 + 0.26 * rng()))
  b.pipe(path, radii, col, ROCK, 9)
  for (let j = 0; j < 3; j++) {
    const row = path.map((p, i) =>
      plus(p, around(i * 0.78 + j * 2.09, radii[i] * 0.89, sin(i * 2.39 + j) * radii[i] * 0.4))
    )
    b.pipe(
      row,
      radii.map((v) => v * 0.286),
      tint(col, 0.84 + 0.21 * j),
      ROCK,
      5
    )
  }
  for (let i = 1; i < path.length - 1; i++)
    if (twigs && rng() < 0.59) {
      const v = path[i],
        a = rng() * TAU
      const d = around(a, 2.4 * radii[i], rng() * radii[i] * 2.6)
      const end = plus(plus(v, d), [0, 2.7 * radii[i], 0])
      b.pipe([v, plus(v, d), end], [radii[i] * 0.43, radii[i] * 0.29, 0.015], col, ROCK, 5)
    }
}
export function overgrowth(b, p, r, h, rng, leaf = 0x865026, wood = 0x352824, detail = true) {
  const local = random((rng() * 4294967296) >>> 0)
  const trunk = Array.from({ length: 11 }, (_, i) => plus(p, around(i * 0.82, r * 0.097, i * h * 0.091)))
  root(b, trunk, r * 0.216, wood, local, 0)
  for (let i = 0; i < 9; i++) {
    const a = i * 2.39,
      t = local(),
      start = trunk[3 + (i % 6)],
      w = r * (0.76 + 0.44 * t)
    const hinge = plus(start, around(a + 0.24, w * 0.33, h * 0.124))
    const mid = plus(start, around(a, w * 0.48, h * 0.18))
    const tip = plus(mid, around(a + 0.41, w * 0.43, h * (0.073 + local() * 0.092)))
    b.pipe([start, hinge, mid, tip], [r * 0.115, r * 0.081, r * 0.051, r * 0.017], wood, ROCK, 6)
    for (let k = 0; k < 5; k++) {
      const branch = plus(tip, around(a + k * 2.39, 0.43 * w, (local() - 0.41) * h * 0.16))
      const elbow = plus(blend(tip, branch, 0.58), around(a + 0.91 * k, -0.061 * w, -0.019 * h))
      b.pipe([tip, elbow, branch], [r * 0.043, r * 0.026, r * 0.006], wood, ROCK, 4)
      const color = tint(leaf, 0.76 + 0.63 * local())
      for (let j = 0; j < (detail ? 10 : 6); j++) {
        const phi = a + j * 2.39
        const center = plus(branch, around(phi, w * 0.27 * local(), (local() - 0.51) * w * 0.14))
        const end = plus(center, around(phi, w * (0.24 + local() * 0.24), w * (0.56 * local() - 0.12)))
        const width = around(phi + 1.57, (0.23 + local() * 0.12) * w, (local() - 0.5) * w * 0.31)
        b.frond(center, end, width, tint(color, 0.66), tint(color, 0.97 + 0.63 * local()), 0)
      }
    }
  }
}
export function hanging(b, p, w, h, col, rng, n = 14) {
  for (let i = 0; i < n; i++) {
    const x = (rng() - 0.5) * w,
      len = (0.27 + rng() * 0.73) * h
    const a = plus(p, [x, 0, rng() * 0.19]),
      q = plus(a, [(rng() - 0.5) * 0.37, -len, 0.16])
    b.beam(a, q, 0.053, 0.041, 0x3e3920, ROCK, 0.36)
    for (let t = 0.13; t < 0.92; t += 0.29)
      b.frond(
        blend(a, q, t - 0.13),
        plus(blend(a, q, t + 0.11), [sin(i * 2.39) * 0.21, 0, 0.12]),
        [Math.min(0.56, len * 0.15), 0.061, 0.15],
        tint(col, 0.52),
        tint(col, 1.42),
        0
      )
    for (let j = 0; j < Math.min(12, Math.ceil(len * 3)); j++) {
      const center = blend(a, q, j / 12),
        c = tint(col, 0.66 + rng() * 0.59)
      const s = j % 2 ? -1 : 1
      b.tri(
        center,
        plus(center, [s * 0.27, -0.17, 0.21]),
        plus(center, [s * 0.23, -0.49, 0.12]),
        c,
        LEAF,
        c,
        tint(c, 1.35)
      )
    }
  }
}
export function verge(parent, material) {
  const g = group(parent),
    forms = [],
    spots = []
  for (let i = 0; i < 6; i++) {
    const b = new Form(),
      rng = random(355 + i)
    spray(
      b,
      0,
      -0.056,
      0,
      0.54 + rng() * 0.37,
      0.67 + rng() * 0.43,
      [0x8e3024, 0xa74921, 0x6c3157, 0xc18236, 0x565024, 0x67432d][i],
      rng,
      6
    )
    for (let j = 0; j < 5; j++) {
      const a = j * 2.39,
        p = around(a, 0.32, -0.16)
      b.frond(
        p,
        plus(p, around(a, 0.26, 0.86 + rng() * 0.48)),
        around(a + 1.39, 0.51),
        0x56421b,
        [0xbd4424, 0xba4023, 0x973467, 0xd18d37, 0x7e872a, 0x79422d][i],
        3
      )
    }
    const m = instanceStream(b.geometry(), material, 230)
    g.add(m)
    forms.push(m)
  }
  const rng = random(644),
    obj = new T.Object3D()
  for (let n = 0; n < 4200; n++) {
    let x = (rng() - 0.5) * 960,
      z = (rng() - 0.5) * 960,
      r = region(x, z)
    if (Math.abs(x) < 23 || Math.abs(z) < 23 || pathDistance(x, z) < 4) continue
    let d = pathDistance(x, z)
    if ((r === 0 && rng() < 0.52) || (r === 2 && rng() < 0.88) || (r === 3 && rng() < 0.45)) continue
    const type = [rng() < 0.6 ? 5 : 4, Math.floor(rng() * 4), 5, rng() < 0.5 ? 4 : 0][r]
    const amount = (d > 11 ? 2 : 3) + Math.floor(rng() * 4)
    let cluster = []
    for (let j = 0; j < amount; j++) {
      const u = x + (rng() - 0.5) * 5,
        v = z + (rng() - 0.5) * 3.3
      if (pathDistance(u, v) < 2.8) continue
      obj.position.set(u, ground(u, v), v)
      obj.scale.setScalar(0.37 + rng() * 0.96)
      obj.rotation.y = TAU * rng()
      obj.updateMatrix()
      cluster.push(obj.matrix.clone())
    }
    spots.push({ x, z, type, cluster })
  }
  let last
  return (x, z, q) => {
    let id = Math.floor(x / 19) + 1000 * Math.floor(z / 19) + 100000 * q
    if (id === last) return
    last = id
    for (let m of forms) m.count = 0
    for (let c of spots) {
      if ((x - c.x) ** 2 + (z - c.z) ** 2 > Math.pow(q > 0.8 ? 66 : 40, 2)) continue
      let m = forms[c.type]
      for (let matrix of c.cluster) if (m.count < 230) m.setMatrixAt(m.count++, matrix)
    }
    for (let m of forms) uploadInstances(m)
  }
}
