// Common geometry and two-sided lighting bake for articulated castings.
import { Vector3, Matrix3 } from 'three'
import { signature } from '../../web/constructs/polish.js'
const { min, max, abs, sin, cos, sqrt, round } = Math
const vec = (x = 0, y = 0, z = 0) => new Vector3(x, y, z)
const clamp = (v, a = 0, b = 1) => max(a, min(b, v))
const GOLDEN = 2.39996323
let bias = 0.0028,
  far = 0.291
export function range(scale) {
  bias = 0.0028 * scale
  far = 0.291 * scale
}

function hierarchy(tris) {
  let x0 = Infinity,
    y0 = x0,
    z0 = x0,
    x1 = -x0,
    y1 = -x0,
    z1 = -x0
  for (let { a, b, c } of tris) {
    x0 = min(a.x, b.x, c.x, x0)
    x1 = max(a.x, b.x, c.x, x1)
    y0 = min(a.y, b.y, c.y, y0)
    y1 = max(a.y, b.y, c.y, y1)
    z0 = min(a.z, b.z, c.z, z0)
    z1 = max(a.z, b.z, c.z, z1)
  }
  let node = { x0, y0, z0, x1, y1, z1, left: null, right: null, faces: null }
  if (tris.length <= 6) {
    node.faces = tris
    return node
  }
  const extents = [x1 - x0, y1 - y0, z1 - z0],
    axis = ['x', 'y', 'z'][extents.indexOf(max(...extents))]
  tris.sort((a, b) => a.mid[axis] - b.mid[axis])
  const half = tris.length >> 1
  node.left = hierarchy(tris.slice(0, half))
  node.right = hierarchy(tris.slice(half))
  return node
}
function hit(node, x, y, z, dx, dy, dz, ix, iy, iz, dist) {
  let a = (node.x0 - x) * ix,
    b = (node.x1 - x) * ix
  let enter = max(0, min(a, b)),
    leave = min(dist, max(a, b))
  if (enter > leave) return dist
  a = (node.y0 - y) * iy
  b = (node.y1 - y) * iy
  enter = max(enter, min(a, b))
  leave = min(leave, max(a, b))
  if (enter > leave) return dist
  a = (node.z0 - z) * iz
  b = (node.z1 - z) * iz
  if (max(enter, min(a, b)) > min(leave, max(a, b))) return dist
  if (node.faces) {
    for (let i = 0; i < node.faces.length; i++) {
      const tri = node.faces[i],
        normal = tri.normal
      const denom = dx * normal.x + dy * normal.y + dz * normal.z
      if (abs(denom) < 1e-7) continue
      const q = tri.a
      const t = ((q.x - x) * normal.x + (q.y - y) * normal.y + (q.z - z) * normal.z) / denom
      if (t < 0.00031 || t >= dist) continue
      const px = x + t * dx - q.x,
        py = y + t * dy - q.y,
        pz = z + t * dz - q.z
      const u = px * tri.u.x + py * tri.u.y + pz * tri.u.z
      if (u < 0 || u > 1) continue
      const v = px * tri.v.x + py * tri.v.y + pz * tri.v.z
      if (v >= 0 && u + v <= 1) dist = t
    }
    return dist
  }
  const l = hit(node.left, x, y, z, dx, dy, dz, ix, iy, iz, dist)
  return hit(node.right, x, y, z, dx, dy, dz, ix, iy, iz, l)
}

function face(a, b, c) {
  const ab = b.clone().sub(a),
    ac = c.clone().sub(a)
  const normal = vec().crossVectors(ab, ac)
  if (normal.lengthSq() < 1e-14) return
  const d = 1 / normal.lengthSq()
  const u = vec().crossVectors(ac, normal).multiplyScalar(d)
  const v = vec().crossVectors(normal, ab).multiplyScalar(d)
  return {
    a,
    b,
    c,
    normal: normal.normalize(),
    mid: a
      .clone()
      .add(b)
      .add(c)
      .multiplyScalar(1 / 3),
    u,
    v,
  }
}
export function instances(parts) {
  const tris = []
  for (let mesh of parts) {
    const p = mesh.geometry.attributes.position
    const world = (i) => vec().fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld)
    for (let k = 0; k < p.count; k += 3) {
      let t = face(world(k), world(k + 1), world(k + 2))
      if (t) tris.push(t)
    }
  }
  return hierarchy(tris)
}
// Forward and reverse hemispheres are independent. Some close fitting
// sheets are visible from both sides when the device opens.
const directions = Array.from({ length: 48 }, (_, k) => {
  const r = sqrt((k + 0.5) / 48),
    a = GOLDEN * k
  return [r * cos(a), r * sin(a), sqrt(1 - r * r)]
})
function exposure(tree, p, n, s) {
  const tangent = (abs(n.y) > 0.96 ? vec(1) : vec(0, 1)).cross(n).normalize()
  const side = vec().crossVectors(n, tangent)
  const x = p.x + bias * s * n.x,
    y = p.y + bias * s * n.y,
    z = p.z + bias * s * n.z
  let total = 0
  for (let k = 0; k < directions.length; k++) {
    const q = directions[k]
    const dx = q[0] * tangent.x + q[1] * side.x + q[2] * n.x * s + 1e-9
    const dy = q[0] * tangent.y + q[1] * side.y + q[2] * n.y * s + 1e-9
    const dz = q[0] * tangent.z + q[1] * side.z + q[2] * n.z * s + 1e-9
    const t = hit(tree, x, y, z, dx, dy, dz, 1 / dx, 1 / dy, 1 / dz, far)
    const cover = 1 - t / far
    total += 1 - cover * cover
  }
  return round(15 * clamp(total / directions.length))
}
const rounded = (p) => [p.x, p.y, p.z].map((v) => round(v * 1e5)).join(':')
export function bake(mesh, tree, machined = false) {
  const g = mesh.geometry,
    P = g.attributes.position,
    C = g.attributes.pigment
  const n = P.count,
    data = Buffer.alloc(n * 6 + 4)
  data.writeUInt32LE(signature(g, machined))
  const normals = new Int8Array(data.buffer, data.byteOffset + 4, n * 3)
  const sky = new Uint8Array(data.buffer, data.byteOffset + 4 + n * 3, n)
  const altitude = new Uint16Array(data.buffer, data.byteOffset + 4 + n * 4, n)
  const vertices = new Map(),
    edges = new Map()
  const points = Array.from({ length: n }, (_, i) => vec().fromBufferAttribute(P, i))
  const keys = points.map(rounded)
  const faceNormals = []
  for (let i = 0; i < n; i += 3) {
    const tri = face(points[i], points[i + 1], points[i + 2])
    faceNormals[i / 3] = tri
    if (!tri) continue
    for (let j = 0; j < 3; j++) {
      const k = i + j,
        l = i + ((j + 1) % 3),
        r = i + ((j + 2) % 3)
      const v = keys[k]
      if (!vertices.has(v)) vertices.set(v, [])
      const sideA = points[l].clone().sub(points[k]),
        sideB = points[r].clone().sub(points[k])
      const angle = sideA.angleTo(sideB)
      const u = keys[l],
        w = keys[r],
        edge = u < w ? u + '/' + w : w + '/' + u
      if (!edges.has(edge)) edges.set(edge, [])
      const material = C.getW(k)
      vertices.get(v).push({ normal: tri.normal, angle })
      edges
        .get(edge)
        .push({
          k,
          normal: tri.normal,
          material,
          d: vec().crossVectors(sideA, sideB).length() / points[l].distanceTo(points[r]),
        })
    }
  }
  for (let same of edges.values())
    for (let entry of same) {
      // Stop at a lip, sharp crease, or a change of finish. Leave tessellation
      // lines in smooth bands invisible.
      if (
        !same.some(
          (other) =>
            other.k !== entry.k &&
            abs(entry.normal.dot(other.normal)) > 0.803 &&
            other.material === entry.material
        )
      ) {
        altitude[entry.k] = clamp(round(entry.d * 10000), 1, 65535)
      }
    }
  const transform = new Matrix3().getNormalMatrix(mesh.matrixWorld)
  for (let i = 0; i < n; i++) {
    if (machined) {
      const f = C.array[i * 4 + 3]
      if ((f >= 19 && f <= 22) || f === 3 || f === 14 || f === 27 || f === 29) {
        normals.set(g.attributes.normal.array.subarray(i * 3, i * 3 + 3), i * 3)
        sky[i] = 255
        continue
      }
    }
    const tri = faceNormals[Math.floor(i / 3)]
    if (!tri) continue
    const mean = vec()
    for (const q of vertices.get(keys[i])) {
      const d = q.normal.dot(tri.normal)
      if (d < 0.731) continue
      mean.addScaledVector(q.normal, clamp((d - 0.731) / 0.171) * q.angle)
    }
    const normal = mean.normalize().lerp(tri.normal, 0.11).normalize()
    normals[i * 3] = round(normal.x * 127)
    normals[i * 3 + 1] = round(normal.y * 127)
    normals[i * 3 + 2] = round(normal.z * 127)
    const local = points[i].clone().lerp(tri.mid, 0.148)
    const world = local.applyMatrix4(mesh.matrixWorld)
    normal.applyNormalMatrix(transform)
    sky[i] = exposure(tree, world, normal, 1) * 16 + exposure(tree, world, normal, -1)
  }
  return data
}
