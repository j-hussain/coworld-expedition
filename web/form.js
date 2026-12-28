// A small modelling vocabulary for cast metal, ceramics and excavated masonry.
// Triangles are batched by articulation. Pigments are stored as display values.
import * as T from 'three'
export const PI = Math.PI,
  TAU = PI * 2,
  { cos, sin, sqrt } = Math
export const up = [0, 1, 0],
  right = [1, 0, 0],
  front = [0, 0, 1],
  zero = [0, 0, 0]
export const STONE = 0,
  BRASS = 1,
  ENAMEL = 2,
  GLOW = 3,
  TURF = 4,
  LEAF = 5,
  CLOTH = 6,
  GLASS = 7,
  ROCK = 8,
  WET = 9,
  SOIL = 10,
  BLADE = 11,
  MIST = 12,
  WATER = 13,
  FIRE = 14,
  GRASS = 15
export const plus = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const mul = (a, v) => [a[0] * v, a[1] * v, a[2] * v]
export const mix = (a, b, t) => a + (b - a) * t
export const blend = (a, b, t) => plus(a, mul(minus(b, a), t))
export const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
export const unit = (a) => mul(a, 1 / (Math.sqrt(a[0] ** 2 + a[1] ** 2 + a[2] ** 2) || 1))
export const around = (a, r, y = 0) => [sin(a) * r, y, cos(a) * r]
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(v, b))
export const smooth = (a, b, v) => {
  let t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const random = (seed) => () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
export const rgb = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255]
export const tint = (c, k) =>
  (Math.min(255, ((c >> 16) & 255) * k) << 16) |
  (Math.min(255, ((c >> 8) & 255) * k) << 8) |
  Math.min(255, (c & 255) * k)
export const dye = (a, b, t) =>
  (mix((a >> 16) & 255, (b >> 16) & 255, t) << 16) |
  (mix((a >> 8) & 255, (b >> 8) & 255, t) << 8) |
  mix(a & 255, b & 255, t)
export const group = (parent, p = zero) => {
  let g = new T.Group()
  parent?.add(g)
  g.position.set(...p)
  return g
}
export const ease = (x) => 1 - Math.pow(1 - clamp(x), 3)
export class Form {
  constructor() {
    this.p = []
    this.n = []
    this.c = []
    this.m = new T.Matrix4()
    this.transformed = false
  }
  at(p, yaw, fn, scale = 1, tilt = 0, roll = 0) {
    const last = this.m,
      on = this.transformed
    const q = new T.Matrix4().makeRotationFromEuler(new T.Euler(tilt, yaw, roll, 'YXZ'))
    if (scale !== 1) q.scale(new T.Vector3(...(Array.isArray(scale) ? scale : [scale, scale, scale])))
    q.setPosition(...p)
    this.m = on ? last.clone().multiply(q) : q
    this.transformed = true
    fn(this)
    this.m = last
    this.transformed = on
    return this
  }
  turn(p) {
    if (!this.transformed) return p
    const [x, y, z] = p,
      e = this.m.elements
    return [
      e[0] * x + e[4] * y + e[8] * z + e[12],
      e[1] * x + e[5] * y + e[9] * z + e[13],
      e[2] * x + e[6] * y + e[10] * z + e[14],
    ]
  }
  point(p, n, c, f) {
    this.p.push(...p)
    this.n.push(n[0] * 127, n[1] * 127, n[2] * 127)
    this.c.push((c >> 16) & 255, (c >> 8) & 255, c & 255, f)
  }
  tri(a, b, c, col, finish = 0, cb = col, cc = col) {
    a = this.turn(a)
    b = this.turn(b)
    c = this.turn(c)
    const normal = unit(cross(minus(b, a), minus(c, a)))
    this.point(a, normal, col, finish)
    this.point(b, normal, cb, finish)
    this.point(c, normal, cc, finish)
    return this
  }
  quad(a, b, c, d, col, f = 0, col2 = col) {
    this.tri(a, b, d, col, f, col, col2)
    this.tri(d, b, c, col2, f, col, col2)
    return this
  }
  // Flexible sprig. Pack atlas coordinates into the usual normal bytes.
  // These thin double-sided leaves shade as whole sprays, independent of
  // the view direction, so this costs no additional vertex stream.
  frond(base, end, w, c0, c1, shape = 0) {
    const a = this.turn(minus(base, w)),
      b = this.turn(plus(base, w))
    const d = this.turn(minus(end, w)),
      c = this.turn(plus(end, w))
    const f = 19 + shape
    const l = [0, 0, 1],
      r = [1, 0, 1],
      u = [0, 1, 1],
      v = [1, 1, 1]
    this.point(a, l, c0, f)
    this.point(b, r, c0, f)
    this.point(d, u, c1, f)
    this.point(d, u, c1, f)
    this.point(b, r, c0, f)
    this.point(c, v, c1, f)
    return this
  }
  // Sweep matching profiles with one or several finish bands.
  join(rows, col, f = 0, closed = true) {
    for (let r = 1; r < rows.length; r++) {
      let a = rows[r - 1],
        b = rows[r]
      for (let j = 0; j < a.length - (closed ? 0 : 1); j++) {
        let k = (j + 1) % a.length
        let c = Array.isArray(col) ? col[(r - 1) % col.length] : col
        let mat = Array.isArray(f) ? f[(r - 1) % f.length] : f
        this.quad(a[j], a[k], b[k], b[j], c, mat)
      }
    }
    return this
  }
  cap(points, c, f = 0) {
    for (let i = 1; i < points.length - 1; i++) this.tri(points[0], points[i], points[i + 1], c, f)
    return this
  }
  // Extrusions are described in the positive XY plane, with depth along Z.
  plate(outline, z, depth, col, f = 0, lip = 0) {
    const mid = outline.reduce(([x, y], [u, v]) => [x + u / outline.length, y + v / outline.length], [0, 0])
    const row = (dz, s) => outline.map(([x, y]) => [mix(x, mid[0], s), mix(y, mid[1], s), z + dz * depth])
    const rows = lip
      ? [row(-0.5, lip), row(-0.32, 0), row(0.32, 0), row(0.5, lip)]
      : [row(-0.5, 0), row(0.5, 0)]
    this.join(rows, lip ? [tint(col, 1.15), tint(col, 0.76), tint(col, 1.13)] : tint(col, 0.85), f)
    // Concave cuts require real polygon triangulation. A fan fills the
    // missing portion of an L-shaped panel or a torn edge.
    let positive = false,
      negative = false
    for (let j = 0; j < outline.length; j++) {
      const a = outline[j],
        b = outline[(j + 1) % outline.length],
        d = outline[(j + 2) % outline.length]
      const turn = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0])
      if (turn > 1e-7) positive = true
      if (turn < -1e-7) negative = true
    }
    if (positive && negative) {
      const triangles = T.ShapeUtils.triangulateShape(
        outline.map((p) => new T.Vector2(...p)),
        []
      )
      for (let row of [rows[0], rows.at(-1)])
        for (let [a, b, c] of triangles) this.tri(row[a], row[b], row[c], col, f)
    } else {
      this.cap(rows[0], col, f)
      this.cap(rows.at(-1), col, f)
    }
    return this
  }
  // Architectural courses. Optional bevel and narrow top.
  block(p, size, c, f = 0, bevel = 0, taper = 1) {
    const [x, y, z] = p,
      w = size[0] * 0.5,
      h = size[1] * 0.5,
      d = size[2] * 0.5
    const b = Math.min(bevel, w * 0.65, h * 0.8, d * 0.65)
    function row(a, v, s) {
      const l = w * s - v,
        r = d * s - v
      return [
        [x - l, y + a, z - r],
        [x + l, y + a, z - r],
        [x + l, y + a, z + r],
        [x - l, y + a, z + r],
      ]
    }
    const rows = b
      ? [row(-h, b, 1), row(-h + b, 0, 1), row(h - b, 0, taper), row(h, b, taper)]
      : [row(-h, 0, 1), row(h, 0, taper)]
    this.join(rows, b ? [tint(c, 0.7), c, tint(c, 1.15)] : c, f)
    this.cap(rows[0], tint(c, 0.7), f)
    this.cap(rows.at(-1), tint(c, 1.05), f)
    return this
  }
  beam(a, b, w, d, c, f = 0, taper = 1) {
    const axis = unit(minus(b, a))
    const across = unit(cross(axis, Math.abs(axis[2]) > 0.92 ? up : front))
    const depth = cross(across, axis)
    const row = (p, s) =>
      [
        [-1, 1],
        [1, 1],
        [1, -1],
        [-1, -1],
      ].map(([u, v]) => plus(plus(p, mul(across, w * 0.5 * u * s)), mul(depth, d * 0.5 * v * s)))
    const rows = [row(a, 1), row(b, taper)]
    return this.join(rows, c, f).cap(rows[0], c, f).cap(rows[1], c, f)
  }
  // Bands on a lathed profile. Coordinates [radius, signed height].
  lathe(p, profile, c, f = 1, n = 16, axis = 'y', start = 0, end = TAU) {
    let arc = Math.abs(end - start) < TAU - 0.00001
    const rows = profile.map(([r, h]) =>
      Array.from({ length: arc ? n + 1 : n }, (_, i) => {
        const a = mix(start, end, i / n),
          x = r * sin(a),
          z = r * cos(a)
        return plus(p, axis === 'z' ? [x, z, h] : axis === 'x' ? [h, z, x] : [x, h, z])
      })
    )
    this.join(rows, c, f, !arc)
    if (arc) {
      let base = Array.isArray(c) ? c[0] : c,
        mat = Array.isArray(f) ? f[0] : f
      this.cap(
        rows.map((r) => r[0]),
        base,
        mat
      )
      this.cap(
        rows.map((r) => r.at(-1)),
        base,
        mat
      )
    }
    return this
  }
  disk(p, r, h, c, f = 1, n = 16, axis = 'y', bevel = 0.09) {
    let b = Math.min(h * 0.2, r * bevel)
    return this.lathe(
      p,
      b
        ? [
            [0, -h / 2],
            [r - b, -h / 2],
            [r, -h / 2 + b],
            [r, h / 2 - b],
            [r - b, h / 2],
            [0, h / 2],
          ]
        : [
            [0, -h / 2],
            [r, -h / 2],
            [r, h / 2],
            [0, h / 2],
          ],
      b ? [tint(c, 0.73), c, c, tint(c, 1.16), c] : c,
      f,
      n,
      axis
    )
  }
  ring(p, r, w, h, c, f = 1, n = 32, axis = 'y', start = 0, end = TAU) {
    let b = Math.min(w * 0.19, h * 0.28)
    return this.lathe(
      p,
      [
        [r - w, -h / 2],
        [r - b, -h / 2],
        [r, b - h / 2],
        [r, h / 2 - b],
        [r - b, h / 2],
        [r - w, h / 2],
        [r - w, -h / 2],
      ],
      [c, tint(c, 1.16), c, tint(c, 1.19), c, tint(c, 0.66)],
      f,
      n,
      axis,
      start,
      end
    )
  }
  pipe(path, r, c, f = 1, n = 8) {
    let normal = null
    const rows = path.map((p, i) => {
      const t = unit(minus(path[Math.min(i + 1, path.length - 1)], path[Math.max(0, i - 1)]))
      let v = unit(cross(t, normal || (Math.abs(t[1]) > 0.89 ? right : up)))
      let u = unit(cross(t, v))
      normal = mul(u, -1)
      let radius = Array.isArray(r) ? r[i] : r
      return Array.from({ length: n }, (_, k) =>
        plus(p, plus(mul(u, cos((k * TAU) / n) * radius), mul(v, sin((k * TAU) / n) * radius)))
      )
    })
    this.join(rows, c, f)
    return this
  }
  // A single draw during combat. The marks delimit complete panels
  // that may separate when the mechanism is destroyed.
  joint() {
    const n = this.p.length / 3
    if (n > 0 && n !== this.joints?.at(-1)) (this.joints ??= []).push(n)
  }
  geometry() {
    const geo = new T.BufferGeometry()
    if (this.joints) {
      this.joint()
      geo.userData.joints = this.joints
      this.joints = null
    }
    geo.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    geo.setAttribute('normal', new T.Int8BufferAttribute(this.n, 3, true))
    geo.setAttribute('pigment', new T.Uint8BufferAttribute(this.c, 4, true))
    geo.computeBoundingSphere()
    this.p = []
    this.n = []
    this.c = []
    return geo
  }
  build(parent, mat, shadow = true) {
    const mesh = new T.Mesh(this.geometry(), mat)
    parent.add(mesh)
    mesh.layers.enable(0)
    if (shadow) mesh.layers.enable(1)
    return mesh
  }
}

// Per-cell props and moving ordnance are packed from index zero every
// update. Upload only the active transforms. A zero draw count alone still
// makes Three update the attributes of a visible, uncullable instance mesh.
export function instanceStream(geometry, material, capacity) {
  const mesh = new T.InstancedMesh(geometry, material, capacity)
  mesh.frustumCulled = false
  mesh.visible = false
  mesh.count = 0
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  return mesh
}
export function uploadInstances(mesh) {
  mesh.visible = mesh.count > 0
  const a = mesh.instanceMatrix
  a.clearUpdateRanges()
  if (!mesh.visible) return
  a.addUpdateRange(0, a.itemSize * mesh.count)
  a.needsUpdate = true
}
