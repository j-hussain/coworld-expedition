// Per-part normal correction, front/back occlusion and machined lips.
// The record does not encode a joint transform, a pose or a pigment.
import { BufferAttribute } from 'three'
import { signature } from '../constructs/polish.js'
import { machineCount as models } from './catalog.js'
let data
export async function loadShells(request = fetch) {
  if (typeof DecompressionStream === 'undefined') return
  const reply = await request('./assets/shells.bin')
  if (!reply.ok || !reply.body) throw Error('Missing shell data')
  const bytes = await new Response(reply.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const table = new DataView(bytes)
  if (table.getUint32(0, true) !== 0x314c4853 || table.getUint32(4 + 4 * models, true) !== bytes.byteLength)
    throw Error('Invalid shell data')
  data = table
}
function attributes(g, at) {
  const { normal, position } = g.attributes
  const n = position.count,
    N = normal.array,
    P = position.array
  // A previous hinge can have an odd number of triangles.
  const code =
    at % 2 ? new Uint16Array(data.buffer.slice(at, at + 2 * n)) : new Uint16Array(data.buffer, at, n)
  const exposure = new Uint8Array(data.buffer, at + 2 * n, n)
  for (let i = 0, j = 0; i < n; i++, j += 3) {
    // Sign-extend the compressed normal deltas.
    const k = code[i]
    N[j] = Math.min(127, Math.max(-127, N[j] + 5 * ((k << 27) >> 27)))
    N[j + 1] = Math.min(127, Math.max(-127, N[j + 1] + 5 * ((k << 22) >> 27)))
    N[j + 2] = Math.min(127, Math.max(-127, N[j + 2] + 5 * ((k << 17) >> 27)))
  }
  normal.needsUpdate = true
  // Interpolate each of three distances across a triangle. A shared
  // edge on a smooth surface stays far away at all three vertices.
  const seam = new Uint16Array(n * 3)
  for (let i = 0, j = 0; i < n; i += 3, j += 9) {
    const x = P[j + 3] - P[j],
      y = P[j + 4] - P[j + 1],
      z = P[j + 5] - P[j + 2]
    const u = P[j + 6] - P[j],
      v = P[j + 7] - P[j + 1],
      w = P[j + 8] - P[j + 2]
    const a = x * x + y * y + z * z,
      b = u * u + v * v + w * w,
      c = x * u + y * v + z * w
    const ab = Math.sqrt(Math.max(0, a * b - c * c)) * 2000
    const h0 = code[i] >> 15,
      h1 = code[i + 1] >> 15,
      h2 = code[i + 2] >> 15
    if (!h0) seam[j] = seam[j + 3] = seam[j + 6] = 65535
    else seam[j] = Math.min(65535, Math.max(1, ab / Math.sqrt(a + b - c * 2)))
    if (!h1) seam[j + 1] = seam[j + 4] = seam[j + 7] = 65535
    else seam[j + 4] = Math.min(65535, Math.max(1, ab / Math.sqrt(b)))
    if (!h2) seam[j + 2] = seam[j + 5] = seam[j + 8] = 65535
    else seam[j + 8] = Math.min(65535, Math.max(1, ab / Math.sqrt(a)))
  }
  g.setAttribute('edge', new BufferAttribute(seam, 3))
  g.setAttribute('ambient', new BufferAttribute(exposure, 1))
}

// Validate the whole record before changing any of the attributes. During
// art development a changed machine simply retains its original finish.
export function mill(q, finish) {
  if (!data || !finish) return
  const id = q.id
  let at = data.getUint32(4 + 4 * id, true)
  const end = data.getUint32(8 + 4 * id, true)
  const parts = []
  q.root.traverse((mesh) => {
    if (!mesh.isMesh || mesh.material !== q.material) return
    const g = mesh.geometry,
      n = g.attributes.position.count
    if (at + 4 + 3 * n > end || data.getUint32(at, true) !== signature(g, true)) {
      at = end + 1
      return
    }
    parts.push({ mesh, start: at + 4 })
    at += 4 + 3 * n
  })
  if (at !== end) {
    console.warn('Machine ' + id + ' changed. Rebuild with node tools/art/mill.mjs.')
    return
  }
  for (const { mesh, start } of parts) {
    attributes(mesh.geometry, start)
    mesh.material = finish
  }
  return parts.length
}
