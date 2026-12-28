// Structural kit used for both the surviving viaducts and the six terminal sites.
import { TAU, PI, sin, cos, tint, STONE, BRASS, GLOW, CLOTH, FIRE, zero, plus, blend } from './form.js'
export const iron = 0x403633,
  black = 0x231f25,
  bronze = 0x986442,
  gold = 0xe6ad62,
  ash = 0x6e5f56,
  cream = 0xbfa88a,
  light = 0xffad45,
  rust = 0x824630
export const boulder = [0x675d59, 0x7b6453, 0x493c3a, 0x77675d]
export const copper = [0x7f6442, 0x925838, 0x56352b, 0x88613e]
export const accent = [0x9fdfff, 0xffce6f, 0xff5924, 0x78edda]
export const standard = [0x374c62, 0x902d1d, 0xb63e20, 0x862127]
function course(b, y, w, h, d, c, mat = 0, bevel = 0.06, taper = 1) {
  b.block([0, y, 0], [w, h, d], c, mat, bevel, taper)
}
export function pennant(b, p, w, h, color, rng, dir = 0) {
  // Narrow forked, weathered cloth held between metal clamps.
  b.at(p, dir, () => {
    const at = (u, v) => [(u - 0.5) * w, -v * h, 0.14 * w * sin(u * 9 + v * 4) + 0.25 * w * v * v]
    for (let i = 0; i < 7; i++) {
      const left = i / 7,
        end = left + 1 / 7
      const r = 1 - 0.19 * Math.abs(left - 0.48) - rng() * 0.1
      const c = tint(color, 0.75 + rng() * 0.25)
      b.quad(at(left, 0), at(end, 0), at(end, r), at(left, r + 0.023), c, CLOTH, tint(c, 0.65))
    }
    b.beam([-w * 0.55, 0, 0], [w * 0.55, 0, 0], w * 0.083, w * 0.078, bronze, BRASS)
    for (let s of [-1, 1]) {
      b.beam(
        [0, -h * 0.16, w * 0.15],
        [s * w * 0.32, -h * 0.32, w * 0.15],
        w * 0.037,
        w * 0.04,
        gold,
        BRASS
      )
      b.beam(
        [s * w * 0.32, -h * 0.32, w * 0.15],
        [0, -h * 0.48, w * 0.15],
        w * 0.037,
        w * 0.04,
        gold,
        BRASS
      )
    }
  })
}
export function column(b, w, h, d, c, detail = 1) {
  const h0 = h * 0.12
  course(b, h * 0.5, w, h, d, c, STONE, detail ? w * 0.045 : 0, 0.78)
  course(b, h0 * 0.5, w * 1.38, h0, d * 1.36, tint(c, 0.86), STONE, 0, 0.82)
  course(b, h - 0.05 * w, w * 1.16, 0.26 * w, d * 1.22, tint(c, 1.13), STONE, 0, 0.98)
  if (!detail) return
  for (let k of [0.13, 0.81, 0.91])
    course(
      b,
      h * k,
      w * (1.2 - 0.19 * k),
      w * 0.091,
      d * (1.24 - 0.23 * k),
      k === 0.81 ? bronze : tint(c, 0.74),
      k === 0.81 ? BRASS : STONE,
      0
    )
  for (let j of [-1, 1]) {
    b.beam(
      [j * w * 0.28, h * 0.16, d * 0.5],
      [j * w * 0.26, h * 0.89, d * 0.395],
      0.08 * w,
      0.038 * d,
      tint(c, 0.54),
      STONE
    )
  }
}
// Arch span runs locally along X. Both faces are usable.
export function arch(b, w, h, d, c, detail = 1) {
  let r = w * 0.5,
    thickness = w * 0.102,
    y = h - r - thickness
  let steps = detail ? 15 : 9
  function point(a, len, z) {
    return [cos(a) * len, y + sin(a) * len, z]
  }
  for (let i = 0; i < steps; i++) {
    const a = (PI * i) / steps,
      e = (PI * (i + 1)) / steps
    const color = tint(c, 0.85 + 0.12 * Math.abs(sin(i * 130.4)))
    const v = (t, z) => point(t, r, z)
    for (let m of [1, -1]) {
      let z = d * 0.5 * m
      let l = v(a, z),
        k = v(e, z)
      const upper = detail ? r + thickness : r
      b.quad(point(a, upper, z), point(e, upper, z), [k[0], h, z], [l[0], h, z], color)
      if (detail)
        b.quad(l, k, point(e, upper, z), point(a, upper, z), tint(color, i === 7 ? 1.36 : 1.14), STONE)
    }
    b.quad(v(a, -d / 2), v(e, -d / 2), v(e, d / 2), v(a, d / 2), tint(c, 0.58))
  }
  // Fill the spandrel behind the dressed arch.
  for (let s of [1, -1]) {
    b.block([s * (r + thickness * 0.45), y + (h - y) * 0.5, 0], [thickness * 0.92, h - y, d], c)
    b.block([s * (r + thickness * 0.4), y, 0], [thickness * 1.3, 0.09 * r, d * 1.18], tint(c, 1.13))
  }
  course(b, h, r * 2.44, 0.12 * r, d * 1.18, tint(c, 1.13), 0, 0)
  if (detail) {
    course(b, h - 0.13 * r, r * 2.44, 0.044 * r, d * 1.14, tint(c, 0.6), 0, 0)
    b.block([0, h - 0.22 * r, 0], [r * 0.23, 0.49 * r, d * 1.24], tint(c, 1.1), 0, 0.05 * r, 0.79)
    b.block([0, h - 0.2 * r, d * 0.63], [r * 0.087, 0.38 * r, 0.06 * r], bronze, BRASS)
  }
}
export function viaduct(b, start, end, count, depth, c, detail = 1, missing = []) {
  const dx = end[0] - start[0],
    dz = end[2] - start[2]
  const gap = Math.hypot(dx, dz) / count
  const yaw = -Math.atan2(dz, dx),
    span = gap / 1.205
  b.at(start, yaw, () => {
    for (let i = 0; i <= count; i++) {
      if (missing.includes(i) && missing.includes(i - 1)) continue
      let h = depth + 4
      b.at([gap * i, -h, 0], 0, () => column(b, gap * 0.18, h - gap * 0.497, gap * 0.21, c, detail))
      if (i < count && !missing.includes(i))
        b.at([gap * (i + 0.5), -h, 0], 0, () => arch(b, span, h, gap * 0.184, c, detail))
      if (detail && i % 3 === 0)
        b.block([i * gap, gap * 0.065, 0], [0.25 * gap, gap * 0.19, gap * 0.31], c, 0, 0.27, 0.86)
    }
  })
}
export function hub(b, p, r, c = bronze, axis = 'z', lit = light, n = 20) {
  b.lathe(
    p,
    [
      [r * 0.21, r * 0.4],
      [r * 0.53, r * 0.4],
      [r * 0.63, r * 0.32],
      [r * 0.67, r * 0.19],
      [r * 0.88, r * 0.19],
      [r, r * 0.08],
      [r, -r * 0.17],
      [r * 0.81, -r * 0.26],
    ],
    [tint(c, 1.3), c, black, c, tint(c, 1.28), c, iron],
    BRASS,
    n,
    axis
  )
  b.disk(
    plus(p, axis === 'z' ? [0, 0, 0.39 * r] : [0, 0.39 * r, 0]),
    r * 0.22,
    r * 0.04,
    lit,
    GLOW,
    n,
    axis,
    0
  )
}
export function gear(b, p, r, t, c, axis = 'z', teeth = 24, detail = 1) {
  b.at(
    p,
    0,
    () => {
      b.ring(zero, r, 0.156 * r, t, c, BRASS, Math.max(20, teeth), 'z')
      if (detail) b.ring([0, 0, 0.55 * t], r * 0.94, r * 0.032, 0.16 * t, gold, BRASS, teeth, 'z')
      for (let j = 0; j < teeth; j++) {
        const a = (j * TAU) / teeth
        b.at(
          [sin(a) * r, cos(a) * r, 0],
          0,
          () => b.block(zero, [(r * 2.72) / teeth, r * 0.19, t * 1.06], tint(c, j % 2 ? 0.86 : 1), BRASS),
          1,
          0,
          -a
        )
        if (j % 3 === 0)
          b.beam([0, 0, 0], [sin(a) * r * 0.9, cos(a) * r * 0.9, 0], 0.08 * r, t * 0.5, c, BRASS, 1.65)
      }
      hub(b, zero, 0.3 * r, c, 'z', light, 16)
    },
    1,
    axis === 'y' ? -PI / 2 : 0
  )
}
export function cable(b, start, end, sag, width, c = black, steps = 12) {
  const pts = Array.from({ length: steps + 1 }, (_, i) => {
    let f = i / steps,
      p = blend(start, end, f)
    p[1] -= f * (1 - f) * sag * 4
    return p
  })
  b.pipe(pts, width, c, BRASS, 5)
}
export function boiler(b, r, h, c, hot = true, detail = 1) {
  b.lathe(
    zero,
    [
      [r, 0],
      [r * 0.95, h * 0.09],
      [r * 0.76, h * 0.2],
      [r * 0.76, h * 0.55],
      [r * 0.57, h * 0.72],
      [r * 0.53, h * 0.94],
      [r * 0.66, h],
      [r * 0.42, h],
      [r * 0.42, h * 0.87],
    ],
    [iron, c, black, c, iron, bronze, c, black],
    BRASS,
    16
  )
  for (let j = 0; j < 12; j++) {
    const a = (TAU * j) / 12
    b.at(zero, a, () => {
      b.block([0, h * 0.365, r * 0.76], [r * 0.33, h * 0.39, r * 0.13], c, BRASS, r * 0.025)
      if (hot) b.block([0.195 * r, h * 0.35, r * 0.765], [r * 0.062, h * 0.27, 0.07 * r], 0xff7125, FIRE)
      if (detail && j % 2 === 0)
        b.pipe(
          [
            [0, h * 0.09, r * 1.1],
            [0, h * 0.25, r * 0.91],
            [0, h * 0.6, r * 0.89],
            [0, h * 0.74, r * 0.67],
            [0, h * 0.93, r * 0.65],
          ],
          r * 0.074,
          bronze,
          BRASS,
          6
        )
    })
  }
  for (let v of [0.08, 0.21, 0.53, 0.59, 0.75, 0.9])
    b.disk(
      [0, h * v, 0],
      r * (v < 0.1 ? 1.04 : v < 0.6 ? 0.93 : 0.7),
      h * 0.028,
      tint(c, 1.4),
      BRASS,
      16,
      'y',
      0
    )
  if (hot) b.disk([0, h * 0.98, 0], r * 0.48, r * 0.03, 0xff8533, GLOW, 16, 'y', 0)
}
export function spire(b, r, h, c, rng, lightColor, detail = 1) {
  course(b, h * 0.37, r * 1.17, h * 0.74, r * 1.16, c, STONE, 0.1 * r, 0.64)
  course(b, h * 0.805, r * 0.74, h * 0.23, r * 0.74, tint(c, 0.81), STONE, 0, 0.82)
  for (let j = 0; j < 4; j++)
    b.at(zero, (j * PI) / 2, () => {
      const u = h * (0.86 + rng() * 0.17)
      for (let s of [-1, 1]) {
        b.beam(
          [s * r * 0.46, 0, r * 0.57],
          [s * r * 0.31, u, r * 0.3],
          r * 0.29,
          r * 0.28,
          tint(c, 1.08),
          STONE,
          0.58
        )
        b.beam(
          [s * r * 0.46, 0, r * 0.76],
          [s * r * 0.41, h * 0.48, r * 0.48],
          r * 0.2,
          r * 0.4,
          tint(c, 0.96),
          STONE,
          0.6
        )
      }
      b.block([0, h * 0.82, r * 0.361], [0.18 * r, h * 0.27, r * 0.045], black)
      b.block([0, h * 0.82, r * 0.395], [0.045 * r, h * 0.16, r * 0.02], lightColor, GLOW)
      if (detail) {
        b.at([0, h * 0.48, r * 0.5], 0, () => arch(b, r * 0.49, r * 0.58, 0.22 * r, tint(c, 1.21), 1))
        for (let k = 0; k < 3; k++) {
          let t = k % 2 ? 1 : -1
          b.block([t * 0.16 * r, (0.53 + k * 0.06) * h, r * 0.469], [r * 0.069, h * 0.139, 0.04 * r], black)
        }
      }
    })
  for (let j of [0.17, 0.42, 0.61, 0.76]) {
    course(b, j * h, (1.46 - j * 0.64) * r, h * 0.018, (1.46 - j * 0.64) * r, tint(c, 1.16), STONE, 0)
    if (detail)
      course(
        b,
        j * h - h * 0.017,
        (1.33 - j * 0.57) * r,
        h * 0.012,
        (1.33 - j * 0.57) * r,
        bronze,
        BRASS,
        0
      )
  }
}
export function derrick(b, r, h, col, detailed = false) {
  for (let s of [-1, 1]) {
    b.beam([s * r * 0.64, 0, 0], [s * r * 0.34, h, 0], r * 0.29, r * 0.4, col, BRASS, 0.72)
    b.beam(
      [s * r * 0.46, h * 0.66, 0],
      [s * r * 0.46, h * 0.89, 1.7 * r],
      r * 0.13,
      r * 0.11,
      bronze,
      BRASS
    )
    cable(b, [s * r * 0.34, h, 0], [s * r * 0.26, h * 0.81, 3.1 * r], r * 0.12, 0.043 * r)
  }
  b.block([0, h * 0.85, r], [r * 0.94, r * 0.33, r * 5.7], iron, BRASS, r * 0.07, 0.91)
  b.block([0, h * 0.68, -1.2 * r], [1.26 * r, h * 0.38, 1.48 * r], col, STONE, 0.27)
  for (let i = 0; i < 3; i++)
    b.block([0, h * 0.86, (0.69 + i) * r], [r * 1.04, r * 0.45, r * 0.12], bronze, BRASS)
  if (detailed === 'press') return
  for (let x of [-0.21, 0.21])
    cable(b, [x * r, h * 0.82, 3.44 * r], [x * r, h * 0.47, 3.44 * r], 0, r * 0.026)
  if (!detailed) b.block([0, h * 0.47, 3.44 * r], [r * 0.66, r * 0.82, r * 0.74], col, BRASS, 0.36)
}
