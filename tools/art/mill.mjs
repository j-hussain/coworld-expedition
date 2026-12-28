// Bake once when the mechanism geometry changes. A local hinge uses
// only its own casting for the ambient term. Moving shadows use the full
// assembled model. This keeps a folded plate from darkening after release.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gzipSync, gunzipSync } from 'node:zlib'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { availableParallelism } from 'node:os'
import { machine, machineCount as models, variants, regionalKind } from '../../web/machines/catalog.js'
import { signature } from '../../web/constructs/polish.js'
import { instances, range, bake } from './workshop.mjs'

const file = 'public/assets/shells.bin'
const magic = 0x314c4853
const cache = (id) => 'build/shells/' + id + '.bin'
function model(id, affinity = 0) {
  const mat = { uniforms: { dirt: { value: null } } }
  const mesh = []
  const rig = machine(id, mat, affinity)
  // Keep the mesh matrices in local space. The hinge may swing, telescope
  // or separate at runtime. Special-purpose plume shaders keep their UVs.
  rig.root.traverse((o) => {
    if (o.isMesh && o.material === mat) mesh.push(o)
  })
  return mesh
}
function inspect(chunk, parts) {
  let cursor = 0
  for (let m of parts) {
    if (chunk.length < cursor + 4 || signature(m.geometry, true) !== chunk.readUInt32LE(cursor))
      return false
    cursor += 4 + 3 * m.geometry.attributes.position.count
  }
  return cursor === chunk.length
}
function mill(m) {
  const tree = instances([m])
  const raw = bake(m, tree, true)
  const n = m.geometry.attributes.position.count
  const packed = Buffer.alloc(n * 3 + 4)
  const face = m.geometry.attributes.normal.array
  const smooth = new Int8Array(raw.buffer, raw.byteOffset + 4, n * 3)
  const access = new Uint8Array(raw.buffer, raw.byteOffset + 4 + 3 * n, n)
  const heights = new Uint16Array(raw.buffer, raw.byteOffset + 4 + 4 * n, n)
  packed.writeUInt32LE(raw.readUInt32LE(0))
  for (let i = 0; i < n; i++) {
    // RGB colour changes with affinity and never affects the bake. Pack
    // one edge bit and three signed corrections in one 16-bit field. The
    // edge distances themselves are already determined by the mesh.
    let f = heights[i] ? 32768 : 0
    for (let j = 0; j < 3; j++) {
      const k = i * 3 + j,
        delta = Math.round((smooth[k] - face[k]) / 5)
      f |= (Math.max(-15, Math.min(15, delta)) & 31) << (j * 5)
    }
    packed.writeUInt16LE(f, 4 + 2 * i)
    packed[4 + 2 * n + i] = access[i]
  }
  return packed
}
if (!isMainThread) {
  const id = workerData
  range(id < 12 ? 1.51 : id < 16 ? 2.03 : regionalKind(id) ? 2.49 : id < 32 ? 3.62 : id < 38 ? 5.43 : 1.94)
  const parts = model(id)
  if (
    !process.argv.includes('--rebuild') &&
    existsSync(cache(id)) &&
    inspect(readFileSync(cache(id)), parts)
  ) {
    parentPort.postMessage('cached')
  } else {
    const result = Buffer.concat(parts.map(mill))
    writeFileSync(cache(id), result)
    parentPort.postMessage(result.length)
  }
} else if (process.argv.includes('--check')) {
  const data = gunzipSync(readFileSync(file))
  if (data.readUInt32LE(0) !== magic || data.readUInt32LE(4 + 4 * models) !== data.length)
    throw Error('Invalid surface data')
  let n = 0
  for (let i = 0; i < models; i++) {
    const record = data.subarray(data.readUInt32LE(4 + i * 4), data.readUInt32LE(8 + i * 4))
    for (let affinity = 0; affinity < variants(i); affinity++) {
      if (!inspect(record, model(i, affinity))) throw Error('Rebuild surface data at machine ' + i)
      n++
    }
  }
  console.log(models + ' machines match their lighting across ' + n + ' configurations')
} else {
  const started = Date.now()
  mkdirSync('build/shells', { recursive: true })
  const n = Math.max(1, Math.min(6, +process.env.WORKERS || availableParallelism() - 2))
  const jobs = [
    34,
    37,
    36,
    31,
    32,
    ...Array.from({ length: models }, (_, i) => i)
      .filter((i) => ![34, 37, 36, 31, 32].includes(i))
      .reverse(),
  ]
  let completed = 0
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (jobs.length) {
        const id = jobs.shift()
        const length = await new Promise((resolve, reject) => {
          const worker = new Worker(new URL(import.meta.url), {
            workerData: id,
            argv: process.argv.slice(2),
          })
          worker.on('error', reject)
          worker.on('message', resolve)
          worker.on('exit', (code) => {
            if (code) reject(Error('Failed on ' + id + ' with ' + code))
          })
        })
        console.log(
          ++completed + '/' + models,
          'machine',
          id,
          length,
          Math.round((Date.now() - started) * 0.001) + 's'
        )
      }
    })
  )
  const h = Buffer.alloc(8 + 4 * models),
    out = [h]
  h.writeUInt32LE(magic, 0)
  h.writeUInt32LE(h.length, 4)
  for (let id = 0; id < models; id++) {
    const bytes = readFileSync(cache(id))
    out.push(bytes)
    h.writeUInt32LE(h.readUInt32LE(4 + 4 * id) + bytes.length, 8 + 4 * id)
  }
  const gz = gzipSync(Buffer.concat(out), { level: 9 })
  writeFileSync(file, gz)
  console.log(file, gz.length, 'bytes', Math.round((Date.now() - started) * 0.001) + 's')
}
