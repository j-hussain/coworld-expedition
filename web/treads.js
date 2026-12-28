// Deform only the shoes. Every equal-size run of vertices follows a rigid
// frame tangent to the drive drum, idler and straight sections.
import { DynamicDrawUsage, Sphere, Vector3 } from 'three'
import { PI, TAU, cos, sin } from './form.js'

export function treads(belt, count, radius, span, bound, pair = false) {
  const pitch = (span * 2 + TAU * radius) / count
  const mesh = belt.children[0],
    geo = mesh.geometry
  geo.boundingSphere = new Sphere(new Vector3(), bound)
  const { position, normal } = geo.attributes
  position.setUsage(DynamicDrawUsage)
  normal.setUsage(DynamicDrawUsage)
  const x = position.array,
    n = normal.array,
    X = x.slice(),
    N = n.slice()
  const stride = x.length / count
  const sets = pair ? 2 : 1,
    size = stride / sets
  let last = null,
    lastOther = null
  belt.userData.roll = (left, right = left) => {
    if (left === last && right === lastOther) return
    last = left
    lastOther = right
    for (let i = 0; i < count; i++)
      for (let s = 0; s < sets; s++) {
        const distance = s ? right : left
        const p = (((i * pitch + distance) % (pitch * count)) + pitch * count) % (pitch * count)
        const side = p < span + PI * radius ? 1 : -1
        const a = side > 0 ? p : p - span - PI * radius
        const angle = Math.max(0, a - span) / radius
        const u = cos(angle) * side,
          v = sin(angle) * side
        const y = radius * u,
          z = side * (Math.min(a, span) - span * 0.5) + radius * v
        const start = i * stride + s * size
        for (let j = start + 1; j < start + size; j += 3) {
          x[j] = y + u * X[j] - v * X[j + 1]
          x[j + 1] = z + v * X[j] + u * X[j + 1]
          n[j] = u * N[j] - v * N[j + 1]
          n[j + 1] = v * N[j] + u * N[j + 1]
        }
      }
    position.needsUpdate = normal.needsUpdate = true
  }
  belt.userData.roll(0)
}
