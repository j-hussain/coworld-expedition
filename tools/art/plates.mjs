// Bake a tiny lighting record for every vertex of each construct. Rest
// state geometry is the exact mesh displayed by Three. Use --check during
// packaging to detect stale meshes without repeating the lighting bake.
import { readFileSync, writeFileSync } from 'node:fs'
import { gzipSync, gunzipSync } from 'node:zlib'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { signature } from '../../web/constructs/polish.js'
import { chassis } from '../../web/chassis.js'
const file = 'public/assets/plates.bin'
import { instances, bake } from './workshop.mjs'

function model(id) {
  let q = chassis(id)
  q.pose(0, {}, 0, true)
  q.body.updateMatrixWorld(true)
  const meshes = []
  q.body.traverse((obj) => {
    if (obj.isMesh) meshes.push(obj)
  })
  return meshes
}

if (!isMainThread) {
  const parts = model(workerData),
    tree = instances(parts)
  const buffer = Buffer.concat(parts.map((mesh) => bake(mesh, tree)))
  parentPort.postMessage(buffer)
} else if (process.argv.includes('--check')) {
  const data = gunzipSync(readFileSync(file))
  if (data.readUInt32LE() !== 0x31504c54 || data.readUInt32LE(28) !== data.length)
    throw Error('Invalid plate data')
  for (let i = 0; i < 6; i++) {
    let start = data.readUInt32LE(4 + i * 4)
    for (const mesh of model(i)) {
      if (signature(mesh.geometry) !== data.readUInt32LE(start))
        throw Error('Rebuild class ' + i + ' at ' + mesh.parent.name)
      start += 4 + 6 * mesh.geometry.attributes.position.count
    }
    if (start !== data.readUInt32LE(8 + i * 4)) throw Error('Rebuild class ' + i)
  }
  console.log('Six chassis match the workshop lighting records')
} else {
  const start = Date.now(),
    head = Buffer.alloc(32),
    chunks = [head]
  head.writeUInt32LE(0x31504c54, 0)
  head.writeUInt32LE(32, 4)
  const jobs = Array.from(
    { length: 6 },
    (_, id) =>
      new Promise((resolve, reject) => {
        const worker = new Worker(new URL(import.meta.url), { workerData: id })
        worker.on('error', reject)
        worker.on('message', resolve)
      })
  )
  for (let i = 0; i < 6; i++) {
    const next = await jobs[i]
    chunks.push(next)
    head.writeUInt32LE(head.readUInt32LE(4 + i * 4) + next.length, 8 + i * 4)
    console.log(i, next.length, 'bytes', Date.now() - start, 'ms')
  }
  const packed = gzipSync(Buffer.concat(chunks), { level: 9 })
  writeFileSync(file, packed)
  console.log('Workshop', packed.length, 'bytes', Date.now() - start, 'ms')
}
