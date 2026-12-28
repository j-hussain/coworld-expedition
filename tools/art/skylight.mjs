// Integrate distant sky visibility over the actual fixed field. Orthographic
// depth images are built offline in RAM. Only quantised vertex occlusion ships.
import { readFileSync, writeFileSync } from 'node:fs'
import { gzipSync, gunzipSync } from 'node:zlib'
import { Group, MeshBasicMaterial, Vector3 } from 'three'
import { terrain, elevation } from '../../web/ground.js'
import { civilWorks } from '../../web/monuments.js'
import { nightWorks } from '../../web/nightworks.js'
import { stamp } from '../../web/skylight.js'

const file = 'public/assets/skylight.bin'
const scene = new Group(),
  mat = new MeshBasicMaterial(),
  meshes = []
await elevation(() => new Response(readFileSync('public/elevation.bin')))
terrain(scene, mat)
civilWorks(scene, mat, [], [], [])
nightWorks(scene, mat, [], [])
scene.updateMatrixWorld(true)
let total = 0
scene.traverse((obj) => {
  if (!obj.userData.permanent) return
  meshes.push(obj)
  total += obj.geometry.attributes.position.count
})
const length = 8 + meshes.length * 8 + total
console.log(meshes.length, 'static batches,', total, 'vertices')
const check = process.argv.includes('--check')
const bytes = check ? gunzipSync(readFileSync(file)) : Buffer.alloc(length)
function header(at, v) {
  if (!check) bytes.writeUInt32LE(v, at)
  else if (bytes.readUInt32LE(at) !== v) throw Error('Stale skylight data. Run node tools/art/skylight.mjs')
}
header(0, 0x31414f53)
header(4, length)
let cursor = 8
const records = meshes.map((mesh) => {
  const { position } = mesh.geometry.attributes
  header(cursor, position.count)
  header(cursor + 4, stamp(mesh))
  cursor += 8
  const start = cursor
  cursor += position.count
  return { mesh, start }
})
if (check) {
  if (cursor !== bytes.length) throw Error('Incomplete lighting record')
  console.log('Skylight matches the field')
  process.exit(0)
}

const side = 3072,
  scale = side / 1520
const depth = new Float32Array(side * side)
const coords = new Float32Array(total * 3),
  projected = new Float32Array(total * 3)
const shade = new Float32Array(total)
const pt = new Vector3()
let top = 0
for (const r of records) {
  const { mesh } = r
  const { position } = mesh.geometry.attributes
  r.offset = top
  for (let i = 0; i < position.count; i++) {
    pt.fromBufferAttribute(position, i)
      .applyMatrix4(mesh.matrixWorld)
      .toArray(coords, top * 3)
    top++
  }
}

function triangle(a, b, c) {
  const p = projected
  const ax = p[a],
    ay = p[a + 1],
    az = p[a + 2],
    bx = p[b],
    by = p[b + 1],
    cx = p[c],
    cy = p[c + 1]
  const loX = Math.max(0, Math.ceil(Math.min(ax, bx, cx))),
    hiX = Math.min(side - 1, Math.max(ax, bx, cx))
  const loY = Math.max(0, Math.ceil(Math.min(ay, by, cy))),
    hiY = Math.min(side - 1, Math.max(ay, by, cy))
  if (loX > hiX || loY > hiY) return
  const dx = bx - ax,
    dy = by - ay,
    ex = cx - ax,
    ey = cy - ay
  const area = dx * ey - dy * ex
  if (Math.abs(area) < 1e-6) return
  const px = ey / area,
    py = -ex / area,
    qx = -dy / area,
    qy = dx / area
  const dz = p[b + 2] - az,
    ez = p[c + 2] - az
  for (let y = loY; y <= hiY; y++) {
    let s = px * (loX - ax) + py * (y - ay),
      t = qx * (loX - ax) + qy * (y - ay)
    for (let x = loX; x <= hiX; x++, s += px, t += qx) {
      if (s >= 0 && t >= 0 && s + t <= 1) {
        const j = x + side * y
        depth[j] = Math.max(depth[j], az + dz * s + ez * t)
      }
    }
  }
}

// Equal solid angles over the upper hemisphere. Test the four pixel
// neighbours with a finite falloff so distant ranges do not black out valleys.
const count = 40
for (let pass = 0; pass < count; pass++) {
  const ang = pass * 2.39996323,
    s = Math.sin(ang),
    c = Math.cos(ang),
    y = (pass + 0.5) / count
  const h = Math.sqrt(1 - y * y)
  depth.fill(-1e4)
  for (let j = 0; j < coords.length; j += 3) {
    const u = coords[j],
      v = coords[j + 1] - 64,
      w = coords[j + 2]
    const across = u * c - w * s,
      along = u * s + w * c
    projected[j] = side * 0.5 + scale * across
    projected[j + 1] = side * 0.5 + scale * (v * h - along * y)
    projected[j + 2] = along * h + v * y
  }
  for (const { mesh, offset } of records) {
    const { index, drawRange, attributes } = mesh.geometry
    const start = 3 * offset
    if (index) {
      const a = index.array
      for (let j = 0; j < Math.min(drawRange.count, a.length); j += 3)
        triangle(start + 3 * a[j], start + 3 * a[j + 1], start + 3 * a[j + 2])
    } else {
      const k = start + attributes.position.array.length
      for (let j = start; j < k; j += 9) triangle(j, j + 3, j + 6)
    }
  }
  for (let i = 0, j = 0; i < total; i++, j += 3) {
    const x = projected[j] | 0,
      z = projected[j + 1] | 0
    if (x < 0 || z < 0 || x >= side - 1 || z >= side - 1) continue
    const at = x + z * side
    let occlusion = 0
    for (let k = 0; k < 4; k++) {
      const gap = depth[at + (k & 1) + (k >> 1) * side] - projected[j + 2]
      if (gap > 0.56) occlusion += Math.min(1, (gap - 0.56) * 1.4) * (0.21 + 0.79 / (1 + 0.019 * gap))
    }
    shade[i] += (occlusion * 0.25) / count
  }
}
for (const { mesh, start, offset } of records) {
  const n = mesh.geometry.attributes.position.count
  for (let i = 0; i < n; i++) bytes[start + i] = Math.round(31 * Math.min(1, shade[offset + i] * 1.42))
}
const compressed = gzipSync(bytes, { level: 9 })
writeFileSync(file, compressed)
console.log(compressed.length, 'bytes')
