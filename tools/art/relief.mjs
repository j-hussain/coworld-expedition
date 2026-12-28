// Bake the mountains beyond the traversable survey. Run from the project root
// with node tools/art/relief.mjs. The model stays in world metres at runtime.
import { writeFileSync } from 'node:fs'
import { samples as N, rows as M, inner as start, step } from '../../web/relief.js'

// Ridge lines surveyed from south through east. Each row follows a knife
// edge, saddle or shoulder from end to end (bearing, range, altitude).
// The leading slope is the steepest fall across the ridge, in m/m.
const divides = [
  // The capital. A drowned river through two long asymmetric headlands.
  [
    1.25,
    [343, 1160, 140],
    [350, 1260, 214],
    [356, 1320, 251],
    [7, 1290, 238],
    [13, 1310, 170],
    [18, 1350, 190],
    [23, 1210, 99],
  ],
  [1.72, [13, 1020, 15], [18, 980, 101], [24, 976, 148], [26, 915, 152], [33, 923, 105], [41, 965, 49]],
  [
    1.35,
    [21, 1370, 109],
    [28, 1320, 245],
    [32, 1285, 283],
    [38, 1230, 194],
    [47, 1320, 115],
    [54, 1260, 163],
    [58, 1208, 240],
    [63, 1270, 294],
    [67, 1290, 259],
    [74, 1320, 197],
  ],
  [
    1.87,
    [47, 1120, 39],
    [53, 1090, 111],
    [60, 1030, 120],
    [63, 989, 166],
    [66, 948, 191],
    [70, 924, 158],
    [79, 1015, 119],
    [85, 996, 65],
  ],
  [1.12, [73, 1350, 160], [78, 1280, 213], [89, 1290, 176], [95, 1390, 129], [103, 1350, 162]],
  // Irrigation catchment. Long ridges, rolling lower spurs and a pass
  // where the old sluice points directly into the high valley.
  [
    0.83,
    [98, 1170, 85],
    [111, 1260, 213],
    [116, 1320, 233],
    [122, 1320, 279],
    [126, 1240, 310],
    [134, 1170, 229],
    [141, 1100, 201],
    [145, 1127, 119],
  ],
  [0.76, [104, 863, 48], [113, 958, 93], [120, 957, 131], [125, 1035, 170], [132, 1084, 103]],
  [0.68, [131, 895, 63], [139, 919, 95], [145, 946, 107], [149, 936, 73], [152, 991, 42]],
  [
    1.19,
    [138, 1355, 154],
    [146, 1380, 196],
    [151, 1360, 247],
    [154, 1292, 315],
    [159, 1266, 259],
    [165, 1210, 279],
    [173, 1120, 143],
    [178, 1197, 157],
  ],
  [0.98, [152, 1080, 89], [164, 988, 149], [170, 962, 129], [174, 995, 92], [180, 856, 64]],
  // Precipia. Two glacial valleys open onto an arête and the high massif.
  [
    1.22,
    [165, 1350, 225],
    [176, 1370, 217],
    [180, 1270, 335],
    [184, 1280, 402],
    [189, 1220, 263],
    [195, 1165, 201],
    [201, 1250, 313],
    [207, 1220, 368],
    [213, 1280, 259],
  ],
  [
    1.56,
    [184, 1030, 139],
    [190, 931, 211],
    [194, 1004, 229],
    [199, 1080, 190],
    [204, 1071, 131],
    [208, 1110, 161],
  ],
  [
    1.64,
    [203, 1380, 306],
    [212, 1360, 393],
    [216, 1315, 457],
    [218, 1240, 388],
    [222, 1190, 468],
    [225, 1212, 591],
    [227, 1245, 548],
    [230, 1280, 528],
    [235, 1340, 453],
    [239, 1355, 412],
    [243, 1310, 431],
  ],
  [
    1.53,
    [207, 1060, 131],
    [214, 983, 242],
    [217, 984, 197],
    [221, 1063, 299],
    [225, 1078, 319],
    [227, 1010, 209],
    [229, 953, 223],
    [231, 893, 157],
  ],
  [2.34, [215, 882, 146], [216, 944, 261], [218, 987, 182], [220, 1033, 372], [223, 1139, 423]],
  [1.36, [234, 851, 94], [233, 994, 271], [231, 1030, 353], [233, 1120, 414]],
  [
    1.62,
    [239, 951, 119],
    [243, 865, 196],
    [249, 905, 228],
    [253, 972, 194],
    [257, 1056, 263],
    [263, 1065, 252],
    [268, 986, 219],
    [272, 952, 153],
  ],
  [
    1.33,
    [234, 1170, 230],
    [238, 1119, 279],
    [243, 1195, 339],
    [248, 1310, 488],
    [250, 1264, 453],
    [253, 1255, 469],
    [261, 1290, 330],
    [266, 1315, 287],
    [271, 1325, 373],
    [277, 1248, 310],
    [282, 1140, 204],
  ],
  // Soots. A tilted basalt cap and the torn edge of a collapsed caldera.
  [
    1.21,
    [272, 1053, 130],
    [279, 983, 183],
    [287, 965, 139],
    [292, 1047, 157],
    [298, 935, 83],
    [306, 943, 125],
  ],
  [
    1.04,
    [281, 1288, 212],
    [286, 1320, 296],
    [291, 1289, 290],
    [297, 1231, 258],
    [302, 1260, 268],
    [308, 1210, 119],
  ],
  [
    1.8,
    [294, 1120, 85],
    [301, 1102, 185],
    [304, 1065, 218],
    [308, 1010, 159],
    [313, 958, 120],
    [318, 927, 66],
  ],
  [
    1.46,
    [300, 1360, 196],
    [307, 1300, 255],
    [310, 1280, 343],
    [315, 1260, 321],
    [317, 1262, 322],
    [319, 1278, 404],
    [322, 1317, 389],
    [327, 1330, 218],
    [335, 1260, 143],
    [339, 1170, 156],
  ],
  [2.38, [304, 1130, 211], [306, 1093, 265], [311, 1068, 246], [315, 1030, 204], [318, 1054, 83]],
  [
    1.16,
    [315, 1140, 111],
    [321, 1093, 185],
    [329, 1068, 135],
    [333, 1030, 176],
    [338, 907, 97],
    [344, 888, 51],
  ],
  [1.35, [329, 1370, 198], [339, 1310, 227], [346, 1277, 236], [350, 1259, 216]],
]
const { sin, cos, sqrt, abs, floor, imul, max, min, PI } = Math
const tau = 2 * PI,
  deg = PI / 180
// Each segment sweeps an inclined cone. Solve for the tangent on the
// uphill side of the nearest point. This holds the silhouette together
// even where a descending ridge bends sharply or forks into two spurs.
const edges = []
for (const [slope, ...chain] of divides) {
  const points = chain.map(([a, r, h]) => [sin(a * deg) * r, cos(a * deg) * r, h])
  for (let i = 1; i < points.length; i++) {
    const [x, z, y] = points[i - 1]
    const [xx, zz, yy] = points[i]
    const d = Math.hypot(xx - x, zz - z)
    const m = (yy - y) / d
    // On steeper steps the larger end cap contains the smaller one.
    // Only the exposed cap contributes to the envelope there.
    const stretch = abs(m) < slope ? m / sqrt(slope * slope - m * m) : null
    const reach = max(y, yy) / slope + 20
    edges.push({
      x,
      z,
      y,
      slope,
      m,
      stretch,
      d,
      c: (xx - x) / d,
      s: (zz - z) / d,
      left: min(x, xx) - reach,
      right: max(x, xx) + reach,
      near: min(z, zz) - reach,
      far: max(z, zz) + reach,
    })
  }
}
function height(x, z) {
  let top = 0
  for (const e of edges) {
    if (x < e.left || x > e.right || z < e.near || z > e.far) continue
    const a = x - e.x,
      b = z - e.z
    const along = a * e.c + b * e.s,
      across = abs(b * e.c - a * e.s)
    const u = e.stretch === null ? (e.m > 0 ? e.d : 0) : min(e.d, max(0, along + e.stretch * across))
    top = max(top, e.y + e.m * u - e.slope * sqrt((along - u) ** 2 + across ** 2))
  }
  return top
}
const arr = new Float32Array(N * M)
const sat = (v) => max(0, min(1, v)),
  fade = (t) => t * t * (3 - 2 * t)
const mix = (a, b, t) => a + (b - a) * t
function random(i, j) {
  let v = imul(i, 1597334677) ^ imul(j, 3812015801)
  v = imul(v ^ (v >>> 16), 0x7feb352d)
  v = imul(v ^ (v >>> 15), 0x846ca68b)
  return ((v ^ (v >>> 16)) >>> 0) / 2147483648 - 1
}
function noise(x, z, s = 1) {
  x /= s
  z /= s
  const i = floor(x),
    j = floor(z),
    u = fade(x - i),
    v = fade(z - j)
  return mix(mix(random(i, j), random(i + 1, j), u), mix(random(i, j + 1), random(i + 1, j + 1), u), v)
}
function elevation(x, z, r) {
  const a = x + noise(x + 43, z, 157) * 37 + noise(z, x, 57) * 12 + noise(x - 32, z, 21) * 3.4
  const b = z + noise(z, x - 73, 193) * 45 + noise(x, z, 68) * 14 + noise(z, x + 81, 24) * 4.3
  const crest = height(a, b)
  const bed = 46 + 52 * noise(a, b, 236) + 18 * noise(b, a, 89)
  const blend = 44
  let h = max(crest, bed) + max(0, blend - abs(crest - bed)) ** 2 / (4 * blend)
  const u = a * 0.819 + b * 0.574,
    v = b * 0.819 - a * 0.574
  const ridge = (p, q, s) => 0.36 - abs(noise(p, q, s))
  // A nearly vertical joint set subdivides the faces. Long ribs feed the
  // gullies below the snowline, where the ledges broaden into fans of talus.
  const ribs =
    76 * ridge(b, a + 71, 127) +
    39 * ridge(u + 27, v, 64) +
    22 * ridge(u * 0.61, v + 15, 32) +
    11 * ridge(a, b, 17) +
    5.7 * ridge(b, a, 9)
  const crests = fade(sat((h - 38) / 310))
  const volcanic = fade(sat(z / 319)) * fade(sat(-x / 347))
  // The gentler catchment above the dam shows long, shallow benches.
  const terraced = fade(sat(-z / 320)) * fade(sat(x / 367))
  h += ribs * (0.41 + 0.63 * crests) * (1 - terraced * 0.37)
  h += terraced * 7.2 * sin(h * 0.064 + u * 0.002)
  h += crests * (1 - terraced) * 13 * (ridge(a * 0.45 + b, b - a, 24) + ridge(u, v * 0.6, 48))
  h += volcanic * (sin(h * 0.179) * 3.8 + sin(h * 0.051) * 4.4)
  // The spillways open into a drowned quarter. Keep the cornice behind
  // the old terminal towers, where the long diagonal of the city would
  // otherwise intersect the first ridge halfway up their facades.
  const corner = fade(sat((min(x, z) - 226) / 211))
  const valley = corner * fade(sat((r - start) / 93)) * (1 - fade(sat((r - 865) / 182)))
  h = mix(h, -38 + h * 0.116, Math.min(1, valley * 1.13))
  return mix(-97, h * 0.958, fade(sat((r - start) / 158))) * (1 - 0.76 * fade(sat((r - 1365) / 145)))
}
for (let i = 0; i < N; i++) {
  let s = sin((i * tau) / N),
    c = cos((i * tau) / N)
  for (let j = 0; j < M; j++) {
    let r = start + j * step
    arr[j * N + i] = elevation(s * r, c * r, r)
  }
}
// Route precipitation downhill. Cutting gullies into the broad slopes
// preserves the long direction of the spurs as the viewer moves past them.
const order = Uint32Array.from(arr, (_, k) => k).sort((a, b) => arr[b] - arr[a])
const flow = new Float32Array(arr.length).fill(1)
for (let idx of order) {
  const i = idx % N,
    j = (idx - i) / N
  if (j === 0 || j === M - 1) continue
  let steep = 0,
    lowest = idx
  for (let k = -1; k <= 1; k++)
    for (let l = -1; l <= 1; l++)
      if (k || l) {
        const other = (j + k) * N + ((i + N + l) % N)
        const dx = (l * (start + j * step) * tau) / N,
          dz = k * step
        const slope = (arr[idx] - arr[other]) / sqrt(dx * dx + dz * dz)
        if (slope > steep) {
          steep = slope
          lowest = other
        }
      }
  if (lowest !== idx) {
    flow[lowest] += flow[idx] * 0.957
    arr[idx] -= min(steep * 6.2, 1.97 * Math.log(flow[idx]))
  }
}
function ground(x, z) {
  let r = (sqrt(x * x + z * z) - start) / step
  if (r < 0 || r >= M - 1) return -150
  const q = (Math.atan2(x, z) / tau + 1) * N,
    i = floor(q) % N,
    j = floor(r) * N
  const u = q % 1,
    k = (i + 1) % N
  return mix(mix(arr[i + j], arr[k + j], u), mix(arr[i + j + N], arr[k + j + N], u), r % 1)
}
// Occlusion of the setting sun by distant peaks. Four bits store exposure
// to the open sky and four store direct light. The actual colour is dynamic.
const count = N * M,
  buffer = new ArrayBuffer(count * 3),
  view = new DataView(buffer)
for (let i = 0; i < N; i++) {
  const s = sin((i * tau) / N),
    c = cos((i * tau) / N)
  for (let j = 0; j < M; j++) {
    const idx = i + j * N,
      r = start + j * step,
      x = r * s,
      z = r * c,
      h = arr[idx]
    let shadow = 0,
      cavity = 0
    for (let len = 8; len < 795; len *= 1.25) {
      let m = ground(x - 0.606 * len, z - 0.796 * len) - h - 0.505 * len
      shadow = max(shadow, sat(m / (2.3 + 0.084 * len)))
    }
    for (let k = 0; k < 8; k++) {
      const u = sin((k * tau) / 8),
        v = cos((k * tau) / 8)
      let slope = 0
      for (const len of [19, 48, 96, 193]) slope = max(slope, (ground(x + len * u, z + len * v) - h) / len)
      cavity += slope / sqrt(1 + slope * slope)
    }
    view.setInt16(idx * 2, Math.round(h * 32), true)
    view.setUint8(
      count * 2 + idx,
      Math.round((1 - shadow) * 15) * 16 + Math.round(sat(1 - cavity / 6) * 15)
    )
  }
}
writeFileSync('public/assets/relief.bin', new Uint8Array(buffer))
