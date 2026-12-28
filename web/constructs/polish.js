// The six workshop models are articulated at runtime. Soft normals, local
// occlusion and distances to the edges of castings are computed off-line.
// A part still renders with its original normals when the shape changes.
import { BufferAttribute, DynamicDrawUsage } from 'three'

let surfaces
export async function loadCastings(request = fetch) {
  if (typeof DecompressionStream === 'undefined') return
  const response = await request('./assets/plates.bin')
  if (!response.ok || !response.body) throw Error('Missing workshop data')
  const bytes = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  surfaces = new DataView(bytes)
  if (surfaces.getUint32(0, true) !== 0x31504c54 || surfaces.getUint32(28, true) !== bytes.byteLength)
    throw Error('Incomplete workshop data')
}

export function signature(geometry, omitColor = false) {
  let h = 0x811c9dc5
  for (const field of ['position', 'pigment']) {
    const values = geometry.attributes[field].array
    // Minification can change a final floating point bit. Quantise the
    // position at the same tenth of a millimetre as the edge lengths.
    const scale = field === 'position' ? 10000 : 1
    const step = omitColor && field === 'pigment' ? 4 : 1
    for (let i = step - 1; i < values.length; i += step)
      h = Math.imul(h ^ Math.round(values[i] * scale), 16777619)
  }
  return h >>> 0
}
export function finishCasting(body, id, mat) {
  if (!surfaces) return
  let at = surfaces.getUint32(4 + id * 4, true)
  const end = surfaces.getUint32(8 + id * 4, true)
  let stale = false
  body.traverse((mesh) => {
    if (stale || !mesh.isMesh) return
    const g = mesh.geometry,
      n = g.attributes.position.count
    if (at + 4 + 6 * n > end || surfaces.getUint32(at, true) !== signature(g)) {
      stale = true
      return
    }
    at += 4
    const normal = new Int8Array(surfaces.buffer, at, n * 3)
    const sky = new Uint8Array(surfaces.buffer, at + n * 3, n)
    const altitudes = new Uint16Array(surfaces.buffer, at + n * 4, n)
    const edge = new Uint16Array(n * 3)
    for (let i = 0; i < n; i += 3) {
      const a = altitudes[i],
        b = altitudes[i + 1],
        c = altitudes[i + 2]
      let k = i * 3
      edge[k++] = a || 65535
      edge[k++] = b ? 0 : 65535
      edge[k++] = c ? 0 : 65535
      edge[k++] = a ? 0 : 65535
      edge[k++] = b || 65535
      edge[k++] = c ? 0 : 65535
      edge[k++] = a ? 0 : 65535
      edge[k++] = b ? 0 : 65535
      edge[k] = c || 65535
    }
    // Dynamic shoes update their existing buffers in place. Preserve
    // those bindings and the separate undeformed rest normals.
    if (g.attributes.normal.usage === DynamicDrawUsage) {
      g.attributes.normal.array.set(normal)
      g.attributes.normal.needsUpdate = true
    } else g.setAttribute('normal', new BufferAttribute(normal, 3, true))
    g.setAttribute('ambient', new BufferAttribute(sky, 1))
    g.setAttribute('edge', new BufferAttribute(edge, 3))
    mesh.material = mat
    at += 6 * n
  })
  if (stale || at !== end)
    console.warn('Changed geometry on chassis ' + id + '. Rebuild with node tools/art/plates.mjs.')
}
