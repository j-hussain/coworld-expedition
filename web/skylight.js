import { BufferAttribute } from 'three'

// Hemispherical visibility on the fixed survey. Movable machines, encounter
// props and effects never contribute to this record. Fold it into the existing
// vertex colours once, leaving the real-time geometry and shaders unchanged.
let field
export async function loadSkylight(request = fetch) {
  if (typeof DecompressionStream === 'undefined') return
  const response = await request('./assets/skylight.bin')
  if (!response.ok || !response.body) throw Error('Missing skylight data')
  const raw = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  field = new DataView(raw)
  if (field.getUint32(0, true) !== 0x31414f53 || field.getUint32(4, true) !== raw.byteLength)
    throw Error('Incomplete skylight data')
}

// Sample the world transform and local coordinates. Permit submillimetre
// variation between JS engines while detecting changes to a batch.
export function stamp(mesh) {
  const { position } = mesh.geometry.attributes
  let h = position.count
  const add = (v) => {
    h = Math.imul(h ^ Math.round(v * 1000), 16777619)
  }
  for (const v of mesh.matrixWorld.elements) add(v)
  for (let i = 0; i < position.array.length; i += Math.max(1, Math.floor(position.count / 101)))
    add(position.array[i])
  return h >>> 0
}

export function applySkylight(root) {
  if (!field) return
  let offset = 8
  root.traverse((mesh) => {
    if (!mesh.userData.permanent || offset >= field.byteLength) return
    const start = offset + 8
    offset = start + field.getUint32(offset, true)
    const { position, pigment } = mesh.geometry.attributes
    if (
      offset > field.byteLength ||
      offset - start !== position.count ||
      stamp(mesh) !== field.getUint32(start - 4, true)
    )
      return
    const data = new Uint8Array(field.buffer, start, position.count)
    const c = pigment.array
    for (let i = 0, j = 0; i < data.length; i++, j += 4) {
      // Leave emissive strips, flowing water and foliage masks untouched.
      const m = c[j + 3]
      if (m === 3 || m === 14 || m === 13 || (m >= 17 && m <= 22) || m === 32) continue
      const amount = data[i] / 31
      c[j] *= 1 - 0.48 * amount
      c[j + 1] *= 1 - 0.45 * amount
      c[j + 2] *= 1 - 0.38 * amount
    }
    pigment.needsUpdate = true
  })
}

// Form writes triangle soup. A static quad commonly shares two corners
// between successive faces. Reuse just those with identical rounded
// normals, positions AND baked pigment, leaving every material seam intact.
// This runs once before the first upload and never touches articulated rigs.
export function indexStone(geo) {
  if (geo.index || geo.userData.joints || Object.keys(geo.attributes).length !== 3) return
  const { position, normal, pigment } = geo.attributes
  if (
    !position ||
    position.itemSize !== 3 ||
    !normal ||
    !pigment ||
    position.count < 192 ||
    pigment.itemSize !== 4 ||
    normal.itemSize !== 3 ||
    !(pigment.array instanceof Uint8Array)
  )
    return
  const p = position.array,
    n = normal.array,
    colors = pigment.array
  const c = new Uint32Array(colors.buffer, colors.byteOffset, position.count)
  const size = position.count
  const indices = size < 65535 ? new Uint16Array(size) : new Uint32Array(size)
  let count = 0
  for (let i = 0; i < size; i++) {
    const a = i * 3
    let found = false
    for (let k = i - 1; k >= i - 4 && k >= 0; k--) {
      const j = indices[k],
        b = j * 3
      if (
        c[i] !== c[j] ||
        p[a] !== p[b] ||
        p[a + 1] !== p[b + 1] ||
        p[a + 2] !== p[b + 2] ||
        n[a] !== n[b] ||
        n[a + 1] !== n[b + 1] ||
        n[a + 2] !== n[b + 2]
      )
        continue
      indices[i] = j
      found = true
      break
    }
    if (found) continue
    const b = count * 3
    p[b] = p[a]
    p[b + 1] = p[a + 1]
    p[b + 2] = p[a + 2]
    n[b] = n[a]
    n[b + 1] = n[a + 1]
    n[b + 2] = n[a + 2]
    c[count] = c[i]
    indices[i] = count++
  }
  for (const attr of [position, normal, pigment]) {
    // Release the unused tails along with the original triangle buffers.
    attr.array = attr.array.slice(0, count * attr.itemSize)
    attr.count = count
  }
  geo.setIndex(new BufferAttribute(indices, 1))
}
