// Outer ranges. Height and exposure were baked by tools/art/relief.mjs.
// Build adjacent strips from the same height samples for seamless normals.
import * as T from 'three'
import { TAU, cos, sin, clamp } from './form.js'

export const samples = 1536,
  rows = 73,
  step = 12,
  inner = 666
let heights, exposure
export async function loadRelief() {
  const response = await fetch('./assets/relief.bin')
  if (!response.ok) throw Error('Missing mountain survey')
  const data = await response.arrayBuffer()
  if (data.byteLength !== 3 * samples * rows) throw Error('Incomplete mountain survey')
  heights = new Int16Array(data, 0, samples * rows)
  exposure = new Uint8Array(data, samples * rows * 2)
}

export function ranges(parent, mat) {
  const sectors = 16,
    width = samples / sectors,
    vertices = (width + 1) * rows
  const faces = new Uint16Array(width * (rows - 1) * 6)
  for (let i = 0, k = 0; i < width; i++)
    for (let j = 0; j < rows - 1; j++) {
      const a = i * rows + j,
        b = a + rows
      if ((i + j) % 2) faces.set([a, a + 1, b, a + 1, b + 1, b], k)
      else faces.set([a, a + 1, b + 1, a, b + 1, b], k)
      k += 6
    }
  const index = new T.BufferAttribute(faces, 1)
  for (let sector = 0; sector < sectors; sector++) {
    const pos = new Float32Array(vertices * 3)
    const normal = new Int8Array(vertices * 3)
    const color = new Uint8Array(vertices * 4)
    for (let i = 0; i <= width; i++) {
      const q = (sector * width + i) % samples,
        a = (q * TAU) / samples
      const s = sin(a),
        c = cos(a)
      const frost = 255 * clamp(0.42 - 0.45 * s - 0.63 * c)
      for (let j = 0; j < rows; j++) {
        const r = inner + j * step,
          k = j * samples + q,
          id = i * rows + j
        const u = id * 3,
          v = id * 4
        pos[u] = r * s
        pos[u + 1] = heights[k] / 32
        pos[u + 2] = r * c
        const across =
          ((heights[j * samples + ((q + 1) % samples)] -
            heights[j * samples + ((q + samples - 1) % samples)]) *
            samples) /
          (64 * TAU * r)
        const slope =
          (heights[j === rows - 1 ? k : k + samples] - heights[j === 0 ? k : k - samples]) / (64 * step)
        const inv = 127 / Math.sqrt(1 + slope * slope + across * across)
        normal[u] = (-across * c - slope * s) * inv
        normal[u + 1] = inv
        normal[u + 2] = (across * s - slope * c) * inv
        color[v] = (exposure[k] >> 4) * 17
        color[v + 1] = (exposure[k] & 15) * 17
        color[v + 2] = frost
        color[v + 3] = 30
      }
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.BufferAttribute(pos, 3))
    geo.setAttribute('normal', new T.BufferAttribute(normal, 3, true))
    geo.setAttribute('pigment', new T.BufferAttribute(color, 4, true))
    geo.setIndex(index)
    geo.computeBoundingSphere()
    parent.add(new T.Mesh(geo, mat))
  }
}
