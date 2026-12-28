// Trace runoff on the survey once, never during play. Render-only distances
// to the authored tracks share this texture. Neither channel defines travel.
import { readFileSync, writeFileSync } from 'node:fs'
import { gzipSync, gunzipSync } from 'node:zlib'
import { clamp } from '../../web/form.js'
import { pathDistance, ground, elevation } from '../../web/ground.js'

const file = 'public/assets/sediment.bin',
  width = 481,
  size = width * width
await elevation(() => new Response(readFileSync('public/elevation.bin')))
const height = new Float32Array(size),
  rain = new Float32Array(size).fill(1),
  grade = new Float32Array(size)
const order = []
for (let i = 0; i < size; i++) {
  const x = i % width,
    z = Math.floor(i / width)
  height[i] = ground(2 * x - 480, 2 * z - 480)
  if (x > 0 && z > 0 && x < 480 && z < 480) order.push(i)
}
const offsets = [1, -1, width, -width, width + 1, width - 1, -width + 1, -width - 1]
const drops = new Float32Array(8)
order.sort((a, b) => height[b] - height[a])
for (const i of order) {
  let total = 0
  for (let j = 0; j < 8; j++) {
    const drop = (height[i] - height[i + offsets[j]]) * (j < 4 ? 0.5 : 0.35355)
    grade[i] += drop
    total += drops[j] = Math.max(0, drop) ** 2
  }
  if (total > 0) for (let j = 0; j < 8; j++) rain[i + offsets[j]] += (0.972 * rain[i] * drops[j]) / total
}
for (let i = 0; i < size; i++) rain[i] = clamp(0.124 + 0.154 * Math.log(rain[i]) - 0.26 * grade[i])
const pixels = 1920
const data = Buffer.alloc(pixels * pixels * 2)
for (let j = 0, n = 0; j < pixels; j++) {
  for (let i = 0; i < pixels; i++) {
    const x = (i + 0.5) / 4,
      z = (j + 0.5) / 4,
      ix = x | 0,
      iz = z | 0
    const a = ix + width * iz,
      dx = x - ix,
      dz = z - iz
    const bank = (k) => (1 - dx) * rain[k] + dx * rain[k + 1]
    const silt = (1 - dz) * bank(a) + dz * bank(a + width)
    data[n++] = Math.min(255, Math.round(pathDistance(x * 0.5 - 480, z * 0.5 - 480) * 32))
    data[n++] = Math.round(silt * 31) * 8
  }
}
if (process.argv.includes('--check')) {
  if (!data.equals(gunzipSync(readFileSync(file))))
    throw Error('Rebuild sediment with node tools/art/sediment.mjs')
} else writeFileSync(file, gzipSync(data, { level: 9 }))
console.log('Track and drainage record:', readFileSync(file).length, 'bytes')
