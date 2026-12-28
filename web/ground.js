import * as T from 'three'
import { talus } from './frost.js'
import { fieldRuns, runDistance } from './irrigation.js'
import geography from '../data/geography.json' with { type: 'json' }
import {
  Form,
  instanceStream,
  uploadInstances,
  TAU,
  PI,
  sin,
  cos,
  random,
  clamp,
  smooth,
  unit,
  tint,
  dye,
  mix,
  group,
  TURF,
  SOIL,
  GRASS,
  ROCK,
  WATER,
  WET,
  around,
  plus,
} from './form.js'
export const map = geography
let grid
export async function elevation(request = fetch) {
  const r = await request('./elevation.bin')
  if (!r.ok) throw Error('Survey data unavailable')
  grid = new Int16Array(await r.arrayBuffer())
  if (grid.length !== 481 ** 2) throw Error('Incomplete terrain')
}
export function shoreMap() {
  const bathymetry = Uint8Array.from(grid, (v) => Math.round(clamp((v + 50) * 0.01) * 255))
  const texture = new T.DataTexture(bathymetry, 481, 481, T.RedFormat)
  texture.minFilter = texture.magFilter = T.LinearFilter
  texture.needsUpdate = true
  return texture
}
export function flood(x, z) {
  if (Math.min(Math.abs(x), Math.abs(z)) <= 20) return -3.56
  if (x > 24 && z < -24 && runDistance(x, z) < -0.07) return pavement(x, z) + 0.105
  if (x >= 24 && x <= 296 && z >= 24 && z <= 296) return -0.44 + 2.12 * smooth(22, 80, Math.min(x, z))
  return -Infinity
}
export function ground(x, z) {
  let u = clamp((x + 480) * 0.5, 0, 479.9999),
    v = clamp((z + 480) * 0.5, 0, 479.9999)
  const n = Math.floor(u) + Math.floor(v) * 481
  u %= 1
  v %= 1
  return 0.1 * mix(mix(grid[n], grid[n + 1], u), mix(grid[n + 481], grid[n + 482], u), v)
}
// Height on a rendered terrain triangle, used only by surface trim. Actual
// construct movement stays on the common bilinear height field.
export function pavement(x, z) {
  let u = clamp((x + 480) * 0.5, 0, 479.9999),
    v = clamp((z + 480) * 0.5, 0, 479.9999)
  const i = Math.floor(u),
    j = Math.floor(v),
    n = i + j * 481
  u -= i
  v -= j
  if (u + v <= 1) return 0.1 * ((1 - u - v) * grid[n] + u * grid[n + 1] + v * grid[n + 481])
  return 0.1 * ((u + v - 1) * grid[n + 482] + (1 - u) * grid[n + 481] + (1 - v) * grid[n + 1])
}
export const region = (x, z) => (x >= 0 ? 1 : 0) + (z >= 0 ? 2 : 0)
export function deck(x, z) {
  for (const [a, b, u, v] of map.causeways) {
    const dx = u - a,
      dz = v - b,
      t = ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz)
    if (t >= 0 && t <= 1 && (x - a - dx * t) ** 2 + (z - b - dz * t) ** 2 < 27.04)
      return mix(ground(a, b), ground(u, v), t)
  }
  return -Infinity
}
// Waypoints above the valley floor attach to the deck. For a pilot in the
// valley the immediate destination is one of the two ends of that span.
export function deckEntry(p, target) {
  const [x, z] = target
  if (!Number.isFinite(deck(x, z))) return null
  const [px, pz] = p.pos
  for (const [a, b, u, v] of map.causeways) {
    const dx = u - a,
      dz = v - b,
      len = dx * dx + dz * dz
    const t = ((x - a) * dx + (z - b) * dz) / len
    if (t < 0 || t > 1 || (x - a - dx * t) ** 2 + (z - b - dz * t) ** 2 >= 27.04) continue
    const f = clamp(((px - a) * dx + (pz - b) * dz) / len)
    const edge = Math.hypot(px - a - dx * f, pz - b - dz * f)
    if (edge < 5.2 && Math.abs(p.height - p.lift - mix(ground(a, b), ground(u, v), f)) <= 2.2) return null
    const cost = (i, j) => Math.hypot(i - px, j - pz) + Math.hypot(i - x, j - z)
    return cost(a, b) < cost(u, v) ? [a, b] : [u, v]
  }
  return null
}
export function floorAt(x, z) {
  return Math.max(ground(x, z), deck(x, z))
}
// Telemetry reports whether the viewer is beneath a raised causeway.
// Draw action previews on the deck occupied by the followed seat.
export function lowerLevel(p) {
  const [x, z] = p.pos
  return deck(x, z) > p.height - p.lift + 2 && ground(x, z) < p.height + 1
}
export const position = ([x, z], h = 0) => [x, floorAt(x, z) + h, z]
export const paths = [
  [
    [-480, -311],
    [-355, -297],
    [-260, -220],
    [-163, -273],
    [-90, -317],
    [69, -317],
    [136, -281],
    [221, -229],
    [275, -175],
    [367, -247],
    [458, -260],
  ],
  [
    [-480, -95],
    [-416, -79],
    [-313, -109],
    [-195, -74],
    [-117, -108],
    [0, -109],
    [72, -86],
    [96, -118],
    [171, -201],
    [275, -175],
    [338, -95],
    [480, -98],
  ],
  [
    [-480, 104],
    [-318, 109],
    [-263, 158],
    [-131, 95],
    [0, 109],
    [118, 140],
    [212, 104],
    [309, 109],
    [400, 85],
    [480, 99],
  ],
  [
    [-480, 324],
    [-407, 345],
    [-260, 363],
    [-139, 315],
    [0, 317],
    [92, 326],
    [171, 378],
    [247, 334],
    [358, 295],
    [474, 325],
  ],
  [
    [-317, -480],
    [-360, -375],
    [-360, -280],
    [-306, -155],
    [-317, 0],
    [-318, 109],
    [-376, 214],
    [-397, 357],
    [-317, 480],
  ],
  [
    [-109, -480],
    [-156, -368],
    [-105, -311],
    [-99, -242],
    [-68, -153],
    [-109, 0],
    [-131, 95],
    [-147, 221],
    [-109, 317],
    [-216, 410],
    [-236, 480],
  ],
  [
    [109, -480],
    [96, -373],
    [146, -299],
    [123, -216],
    [72, -86],
    [109, 0],
    [119, 161],
    [220, 215],
    [177, 296],
    [109, 312],
    [96, 480],
  ],
  [
    [322, -480],
    [355, -383],
    [340, -262],
    [275, -175],
    [317, 0],
    [336, 136],
    [360, 191],
    [358, 295],
    [370, 378],
    [317, 480],
  ],
  [
    [0, -480],
    [0, 480],
  ],
  [
    [-480, 0],
    [480, 0],
  ],
  [
    [0, 0],
    [73, -86],
  ],
  [
    [0, 0],
    [-94, -102],
  ],
  [
    [0, 0],
    [87, 87],
  ],
  [
    [0, 0],
    [-91, 91],
  ],
]
for (let [x, z, a, b] of map.causeways)
  paths.push([
    [x, z],
    [a, b],
  ])
const roads = []
for (const line of paths)
  for (let j = 1; j < line.length; j++) {
    let [x, z] = line[j - 1],
      [u, v] = line[j],
      a = u - x,
      b = v - z
    roads.push([
      x,
      z,
      a,
      b,
      a * a + b * b,
      Math.min(x, u) - 12,
      Math.max(x, u) + 12,
      Math.min(z, v) - 12,
      Math.max(z, v) + 12,
    ])
  }
export function pathDistance(x, z) {
  let best = 200
  for (let i = 0; i < roads.length; i++) {
    const v = roads[i]
    if (x < v[5] || x > v[6] || z < v[7] || z > v[8]) continue
    const dx = x - v[0],
      dz = z - v[1],
      t = clamp((dx * v[2] + dz * v[3]) / v[4])
    best = Math.min(best, (dx - t * v[2]) ** 2 + (dz - t * v[3]) ** 2)
  }
  return Math.sqrt(best)
}
// Broad bands of silt, fallen red leaves and drier grass. Use the same
// pattern for the colour on the survey and for individual plants, so the
// old gardens keep their outlines from the upper decks.
function bank(x, z) {
  return (
    sin(0.069 * x + 0.073 * z) + 0.638 * cos(0.113 * z - 0.031 * x) + 0.317 * sin(0.217 * x - 0.158 * z)
  )
}
function groundColor(x, z, r, noise) {
  const trail = pathDistance(x, z)
  const k =
    0.49 +
    0.19 * sin(x * 0.058 - z * 0.052) +
    0.16 * cos(z * 0.17 + x * 0.038) +
    0.14 * sin(x * 0.14 + sin(z * 0.1) * 4) +
    noise * 0.18
  let c = dye(
    [0x383e4b, 0x794521, 0x3a3436, 0x555052][r],
    [0x7d756b, 0xc99338, 0x685754, 0x807870][r],
    clamp(k)
  )
  if (r === 3) {
    const h = bank(x, z)
    const strain = smooth(0.29, 1.17, h + 0.18 * noise)
    const grass = dye(0x62612c, 0xb38d38, 0.749 * clamp(k))
    const base = dye(0x537962, 0x5e6d37, clamp(k * 0.94))
    const rust = dye(0x744c38, 0x8a3034, clamp(0.56 * k))
    let hue = dye(base, grass, smooth(-0.39, 0.968, h))
    hue = dye(hue, rust, smooth(1.18, 1.68, h + 0.063 * noise))
    const low = clamp(0.57 + 0.298 * cos(0.171 * x - 0.084 * z) + strain * 0.476)
    c = dye(c, hue, 0.824 * low * smooth(28, 44, Math.min(x, z)))
  }
  if (r === 1)
    c = dye(
      c,
      0x6e4230,
      0.65 * smooth(0.74, 0.93, noise * 0.15 + sin(0.071 * x + 0.032 * z) * cos(0.09 * z))
    )
  c = dye([0x746864, 0x9b7756, 0x574b47, 0x9c907c][r], c, smooth(2, 6.4, trail + noise))
  if (r === 1) c = dye(0x514339, c, smooth(0.16, 2.81, runDistance(x, z)))
  if (Math.min(Math.abs(x), Math.abs(z)) < 21)
    c = dye(0x444147, c, smooth(9, 21, Math.min(Math.abs(x), Math.abs(z))))
  // Glacial alluvium, then dark silt washed down the spillways. Allow
  // uneven tongues of these materials to reach into both adjoining banks.
  const axis = Math.min(Math.abs(x), Math.abs(z))
  const margin = smooth(21, 76, axis + 9 * sin(0.074 * x + 0.062 * z) + 4 * cos(0.21 * z - 0.1 * x))
  const channel = dye(
    dye(0x676467, 0x947c60, smooth(-138, 134, x)),
    dye(0x534747, 0x827360, smooth(-127, 126, x)),
    smooth(-137, 112, z)
  )
  c = dye(c, channel, (1 - margin) * smooth(7, 24, axis) * (0.47 + 0.32 * k))
  if (z < 0 && Math.abs(x) < 116)
    c = dye(c, 0x97805d, 0.46 * smooth(-121, -31, x) * (1 - smooth(39, 116, x)) * smooth(22, 67, -z))
  return tint(c, 0.921 + noise * 0.118)
}
// Both draw ranges have exactly the same 2 m perimeter. The coarse
// interior fans meet every boundary segment, even next to a close tile.
// The sky must never show through the valley from the top of a launch.
export function terrainIndices() {
  const fine = [],
    coarse = [],
    row = 41
  for (let z = 0; z < 40; z++)
    for (let x = 0; x < 40; x++) {
      const a = x + row * z
      fine.push(a, a + row, a + 1, a + 1, a + row, a + row + 1)
    }
  for (let z = 0; z < 40; z += 4)
    for (let x = 0; x < 40; x += 4) {
      const a = x + z * row,
        center = a + 2 * row + 2
      const face = (k, start, perimeter) => {
        const n = perimeter ? 1 : 4
        for (let j = 0; j < 4; j += n) coarse.push(center, start + j * k, start + (j + n) * k)
      }
      face(row, a, x === 0)
      face(1, a + 4 * row, z === 36)
      face(-row, a + 4 * row + 4, x === 36)
      face(-1, a + 4, z === 0)
    }
  return { fine, coarse }
}
function tile(mat, x0, z0, index) {
  const p = [],
    n = [],
    pigment = [],
    rng = random(x0 * 97 + z0 * 7 + 6182)
  let r = region(x0 + 40, z0 + 40)
  for (let j = 0; j <= 40; j++)
    for (let i = 0; i <= 40; i++) {
      const x = x0 + i * 2,
        z = z0 + j * 2,
        h = ground(x, z)
      p.push(x, h, z)
      n.push(...unit([ground(x - 1, z) - ground(x + 1, z), 2, ground(x, z - 1) - ground(x, z + 1)]))
      const c = groundColor(x, z, r, rng())
      pigment.push((c >> 16) & 255, (c >> 8) & 255, c & 255, r === 1 ? TURF : SOIL)
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(n, 3))
  g.setAttribute('pigment', new T.Uint8BufferAttribute(pigment, 4, true))
  g.setIndex(index)
  const mesh = new T.Mesh(g, mat)
  // Allow opaque structures to cover terrain before its material is evaluated.
  mesh.renderOrder = 1
  mesh.layers.enable(1)
  return mesh
}
export function pebble(b, x, y, z, w, h, color, rng, n = 6) {
  const phi = rng() * TAU
  let pts = Array.from({ length: n }, (_, i) => around(phi + (i * TAU) / n, w * (0.77 + 0.27 * rng())))
  const slant = rng() * 0.5 - 0.25
  let low = pts.map(([u, , v]) => [x + u, y - h * 0.21, z + v * 0.8])
  let top = pts.map(([u, , v]) => [
    x + u * 0.78,
    y + h * (0.76 + (u / w) * slant + 0.16 * rng()),
    z + v * 0.63,
  ])
  for (let i = 0; i < n; i++) {
    let j = (i + 1) % n
    b.quad(low[i], low[j], top[j], top[i], tint(color, 0.56), ROCK, tint(color, 0.9 + rng() * 0.15))
  }
  b.cap(top, color, ROCK)
}
function grassGeometry(r, variant) {
  const rng = random(39 + r * 45 + variant * 91),
    b = new Form()
  const banks = [
    [0x999261, 0xa5794e, 0x665346, 0x535851],
    [0xd5a94c, 0xc78939, 0x99471d, 0xf3cb76],
    [0x614139, 0x8a6248, 0x83432c, 0x4f4138],
    [0x728548, 0xb49346, 0x953633, 0x558070],
  ]
  let col = banks[r][variant]
  for (let i = 0; i < 19; i++) {
    let x = (rng() - 0.5) * 1.3,
      z = (rng() - 0.5) * 1.3
    const a = TAU * rng(),
      len = 0.193 + rng() * 0.607,
      w = 0.012 + rng() * 0.029
    const u = sin(a) * w,
      v = cos(a) * w,
      d = cos(a) * len * 0.39,
      s = sin(a) * len * 0.39
    const c = tint(col, 0.84 + rng() * 0.34),
      tip = tint(col, 1.19 + 0.31 * rng())
    const j = [x - u * 0.63 + d * 0.42 + 0.056, len * 0.59, z + v * 0.63 + s * 0.42],
      k = [x + u * 0.63 + d * 0.42 + 0.056, len * 0.59, z - v * 0.63 + s * 0.42]
    if (i < 5) {
      b.quad([x - u, -0.088, z + v], [x + u, -0.088, z - v], k, j, tint(c, 0.46), GRASS, c)
      b.tri(j, k, [x + d + 0.23, len, z + s], c, GRASS, c, tip)
    } else
      b.tri(
        [x - u, -0.088, z + v],
        [x + u, -0.088, z - v],
        [x + d + 0.19, len, z + s],
        tint(c, 0.55),
        GRASS,
        c,
        tip
      )
  }
  if (r === 1 || r === 3) {
    for (let i = 0; i < 3; i++) {
      const a = (TAU * i) / 3 + 0.22 * rng(),
        p = around(a, 0.24, -0.079)
      const flower = r === 3 && variant !== 1 && i === 0
      b.frond(
        p,
        plus(p, around(a - 0.71, 0.11, 0.71 + rng() * 0.29)),
        around(a, 0.48),
        tint(col, 0.67),
        flower ? (variant === 2 ? 0xd96d36 : 0xdaaf73) : tint(col, 1.15),
        flower ? 3 : 2
      )
    }
  }
  return b.geometry()
}
// Keep supplies visible in long grain. Index the actual seeded hatches,
// not every possible cache location. Cut grass also marks a spent site.
export function maintenance(sites, step) {
  const cells = new Map()
  for (const site of sites || []) {
    const r =
      site.kind === 'cache' ? 2.92 : site.kind === 'station' ? 4.59 : site.kind === 'rail' ? 5.91 : 0
    if (!r) continue
    const [x, z] = site.pos
    if (deck(x, z) > ground(x, z) + 2) continue
    const m = r + 5
    for (let i = Math.floor((x - m) / step); i <= Math.floor((x + m) / step); i++) {
      for (let j = Math.floor((z - m) / step); j <= Math.floor((z + m) / step); j++) {
        const key = i + 1000 * j
        if (!cells.has(key)) cells.set(key, [])
        cells.get(key).push({ x, z, r })
      }
    }
  }
  return cells
}
function apronEdge(zones, u, v) {
  let gap = 99
  for (const site of zones) gap = Math.min(gap, Math.sqrt((site.x - u) ** 2 + (site.z - v) ** 2) - site.r)
  return gap
}
function tufts(mat, r) {
  const g = group(null),
    meshes = []
  // Upper bounds at Ultra, even if every cell produced one variant.
  // The radius-six disk uses 100, 66 and 37 attempts in its three bands.
  const count = [3400, 12100, 1150, 6250][r]
  for (let i = 0; i < 4; i++) {
    const m = instanceStream(grassGeometry(r, i), mat, count)
    meshes.push(m)
    g.add(m)
  }
  const obj = new T.Object3D()
  let lastX, lastZ, lastQuality, lastZones
  return {
    g,
    update(x, z, quality, zones) {
      const cx = Math.round(x / 10),
        cz = Math.round(z / 10)
      if (cx === lastX && cz === lastZ && quality === lastQuality && zones === lastZones) return
      lastZones = zones
      lastX = cx
      lastZ = cz
      lastQuality = quality
      for (let m of meshes) m.count = 0
      const density = (r === 1 ? 1.23 : r === 2 ? 0.108 : r === 3 ? 0.63 : 0.34) * quality
      const span = quality < 0.8 ? 4 : 6
      for (let i = -span; i <= span; i++)
        for (let j = -span; j <= span; j++) {
          const ox = cx + i,
            oz = cz + j,
            far = i * i + j * j
          if (far > span * span + 3 || region(ox * 10 + 5, oz * 10 + 5) !== r) continue
          const local = zones.get(ox + 1000 * oz)
          const rng = random(Math.imul(ox, 83429) ^ Math.imul(oz, 184733))
          const n = density * (far < 11 ? 100 : far < 23 ? 66 : 37)
          for (let k = 0; k < n; k++) {
            const u = (ox + rng()) * 10,
              v = (oz + rng()) * 10
            const path = pathDistance(u, v)
            if (
              path < 2 + rng() * 1.2 ||
              Math.abs(u) < 19 ||
              Math.abs(v) < 19 ||
              Math.max(Math.abs(u), Math.abs(v)) > 479
            )
              continue
            if (r === 1 && runDistance(u, v) < 0.72) continue
            const night = map.night[r]
            let apron = (u - night[0]) ** 2 + (v - night[1]) ** 2 < 43 ** 2
            if (apron && (r !== 1 || rng() < 0.59)) continue
            const field =
              sin(u * 0.23 + v * 0.2) + 0.61 * cos(u * 0.17 - v * 0.1) + 0.36 * sin(u * 0.86 - v * 0.43)
            const marsh = r === 3 ? bank(u, v) + 0.191 * sin(u * 1.36 - v * 0.491) : 0
            if (r === 3 ? field + 0.34 * marsh < -0.279 : r !== 1 && field < 0.13) continue
            const variant =
              r === 3
                ? marsh > 1.24
                  ? 2
                  : marsh < -0.216
                    ? 3
                    : rng() + marsh * 0.63 > 0.917
                      ? 1
                      : 0
                : field > 1.2
                  ? 2
                  : field < -0.9
                    ? 3
                    : rng() > 0.47
                      ? 1
                      : 0
            const mesh = meshes[variant]
            if (mesh.count >= count) continue
            obj.position.set(u, ground(u, v) - 0.02, v)
            obj.rotation.y = rng() * TAU
            const h =
              (0.55 + rng() * 0.82) *
              (r === 1 ? 1.13 : r === 3 ? 0.853 : 0.66) *
              (0.4 + 0.6 * smooth(2, 6, path))
            const d = far > 11 ? 1.34 : 1.01
            const cut = local ? smooth(-0.14, 4.1, apronEdge(local, u, v)) : 1
            if (cut < 0.08) continue
            obj.scale.set(d, h * cut, d)
            obj.updateMatrix()
            mesh.setMatrixAt(mesh.count++, obj.matrix)
          }
        }
      for (const m of meshes) uploadInstances(m)
    },
  }
}
function scatter(mat) {
  // Rocks, displaced paving and loose scree follow the camera in 24 m cells.
  const object = group(null)
  const live = new Map()
  let last, oldZones
  function build(i, j, zones) {
    const b = new Form(),
      rng = random(i * 691 + j * 8401 + 58)
    const r = region(i * 24 + 12, j * 24 + 12)
    const deep = [0x645955, 0x766251, 0x483937, 0x695d56][r]
    for (let k = 0; k < 158; k++) {
      let x = (i + rng()) * 24,
        z = (j + rng()) * 24,
        road = pathDistance(x, z)
      if ((x - map.night[r][0]) ** 2 + (z - map.night[r][1]) ** 2 < 43 ** 2 && rng() < 0.82) continue
      if (r === 1 && runDistance(x, z) < 0.49) continue
      if (r === 1 && road > 5 && rng() < 0.55) continue
      let radius = 0.028 + Math.pow(rng(), 5) * (road < 3.8 ? 0.15 : 0.69)
      if (road > 6 && rng() < 0.04) radius *= 2
      if (zones && apronEdge(zones, x, z) < radius * 1.25) continue
      if (r === 0 && Math.min(-x, -z) > 22) {
        talus(b, x, z, radius, rng, pavement)
        if (radius > 0.347 && road > 4) {
          const j = 1 + Math.floor(3 * rng())
          for (let n = 0; n < j; n++)
            talus(
              b,
              x + radius * (rng() * 2.21 - 0.43),
              z + radius * (rng() * 2 - 1),
              radius * (0.17 + 0.29 * rng()),
              rng,
              pavement
            )
        }
        continue
      }
      pebble(
        b,
        x,
        ground(x, z) - 0.022,
        z,
        radius,
        radius * (0.25 + rng() * 0.45),
        tint(deep, 0.68 + rng() * 0.88),
        rng,
        4
      )
    }
    if (r === 3 || rng() < (r === 1 ? 0.2 : 0.67)) {
      for (let a = 0; a < 12; a++)
        for (let d = 0; d < 12; d++) {
          const x = i * 24 + a * 2,
            z = j * 24 + d * 2
          if ((x - map.night[r][0]) ** 2 + (z - map.night[r][1]) ** 2 < 43 ** 2) continue
          if (r === 1 && runDistance(x + 1, z + 1) < 1.21) continue
          if (Math.min(Math.abs(x + 1), Math.abs(z + 1)) < 22.5) continue
          if (zones && apronEdge(zones, x + 1, z + 1) < 0.94) continue
          if (pathDistance(x, z) > 3.4 && (r !== 3 || sin(x * 0.1) + cos(z * 0.12) < 0.7)) continue
          if (rng() < (r === 3 ? 0.16 : 0.45)) continue
          const p = (u, v) => [x + u, ground(x + u, z + v) + 0.067, z + v]
          const e = 0.016 + rng() * 0.047
          const c = tint([0x67646a, 0x865f4d, 0x564745, 0x82786c][r], 0.79 + rng() * 0.31)
          if (rng() < 0.54) b.quad(p(e, 0.02), p(0.02, 2 - e), p(2 - e, 2 - e), p(2 - e, 0.02), c, WET)
          else {
            const k = 0.26 + rng() * 0.77
            b.quad(p(e, k), p(0.02, 2 - e), p(2 - e, 2 - e), p(2 - e, 0.02), c, WET)
            b.tri(p(e, k), p(2 - e, e), p(k, e), c, WET)
            if (rng() < 0.39) b.tri(p(e, k - 0.086), p(k - 0.046, e), p(e, e), tint(c, 0.86), WET)
          }
        }
    }
    return b.build(object, mat, false)
  }
  return {
    object,
    update(x, z, zones) {
      if (zones !== oldZones) {
        for (let mesh of live.values()) {
          mesh.geometry.dispose()
          object.remove(mesh)
        }
        live.clear()
        oldZones = zones
        last = null
      }
      const a = Math.floor(x / 24),
        d = Math.floor(z / 24),
        key = a + 1000 * d
      if (last === key) return
      last = key
      let used = new Set()
      for (let i = a - 2; i <= a + 2; i++)
        for (let j = d - 2; j <= d + 2; j++) {
          let id = i + j * 1000
          if (Math.abs(i + 0.5) > 20 || Math.abs(j + 0.5) > 20) continue
          used.add(id)
          if (!live.has(id)) live.set(id, build(i, j, zones.get(id)))
        }
      for (const [id, mesh] of live)
        if (!used.has(id)) {
          mesh.geometry.dispose()
          object.remove(mesh)
          live.delete(id)
        }
    },
  }
}
export function terrain(parent, mat, meadow = mat, canals = mat, soil = [mat, mat], detail = mat) {
  const g = group(parent),
    tiles = []
  const water = new Form()
  const runs = fieldRuns(g, mat, water, pavement, pathDistance, detail)
  const { fine, coarse } = terrainIndices()
  const index = new T.Uint16BufferAttribute(fine.concat(coarse), 1)
  for (let i = -6; i < 6; i++)
    for (let j = -6; j < 6; j++) {
      let tileMesh = tile(soil[i >= 0 && j < 0 ? 0 : 1], i * 80, j * 80, index)
      tileMesh.geometry.setDrawRange(0, fine.length)
      tileMesh.userData.permanent = true
      g.add(tileMesh)
      tiles.push({ mesh: tileMesh, x: i * 80 + 40, z: j * 80 + 40 })
    }
  for (let j = 0; j < 2; j++)
    water.at([0, -3.56, 0], (j * PI) / 2, () => {
      for (let z = -480; z < 480; z += 4)
        if (!j || z < -20 || z >= 20)
          for (let x = -20; x < 20; x += 4) {
            water.quad([x, 0, z], [x, 0, z + 4], [x + 4, 0, z + 4], [x + 4, 0, z], 0x284351, WATER)
          }
    })
  // The low avenue and sluice in Monuma flood at the first terrace.
  for (let i = 0; i < 34; i++)
    for (let j = 0; j < 34; j++) {
      const at = (u, v) => {
        const x = 24 + (i + u) * 8,
          z = 24 + (j + v) * 8
        const y = flood(x, z)
        return [x, y, z]
      }
      water.quad(at(0, 0), at(1, 0), at(1, 1), at(0, 1), 0x244457, WATER)
    }
  water.build(g, canals, false).renderOrder = 49
  const grass = [0, 1, 2, 3].map((r) => tufts(meadow, r))
  for (const { g: field } of grass) g.add(field)
  const debris = scatter(mat)
  g.add(debris.object)
  let known, meadows, paving
  return (x, z, quality, sites) => {
    if (!meadows || known !== sites) {
      known = sites
      meadows = maintenance(sites, 10)
      paving = maintenance(sites, 24)
    }
    for (const t of tiles) {
      const distant = (x - t.x) ** 2 + (z - t.z) ** 2 > 396 ** 2
      t.mesh.geometry.setDrawRange(distant ? fine.length : 0, distant ? coarse.length : fine.length)
    }
    for (const t of grass) t.update(x, z, quality, meadows)
    debris.update(x, z, paving)
    runs(x, z)
  }
}
