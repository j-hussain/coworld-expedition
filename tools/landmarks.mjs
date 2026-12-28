// Generate reproducible inspection angles from legal pilot positions.
// Aimed landmark checks complement the unbiased chase shots in survey.mjs.
import { readFile, writeFile } from 'node:fs/promises'
import { receiver } from '../web/astrometry.js'
import { openEpisode } from './episode-reader.mjs'
import { map, region, ground, elevation } from '../web/ground.js'

const [file, out, area = '2', first = '0', count = '8'] = process.argv.slice(2)
const entries = map.landmarks.filter(
  ([k, x, z]) => region(x, z) === +area && !['pier', 'support', 'abutment', 'scar', 'marker'].includes(k)
)
const candidates = entries
  .slice(+first, +first + +count)
  .map(([kind, x, z, r, h], id) => ({ kind, x, z, r, h, id: id + +first, views: [null, null] }))
await elevation(async (path) => new Response(await readFile('public/' + path)))
const game = await openEpisode(file)
function sightline(e, u, v, y, d) {
  const dx = (e.x - u) / d,
    dz = (e.z - v) / d,
    base = ground(e.x, e.z)
  const optical = ['lens', 'array', 'dish'].includes(e.kind)
  const axis = optical && receiver([e.kind, e.x, e.z, e.r, e.h])
  const centre = base + (optical ? axis.pivot : e.h * 0.66)
  let slope = (centre - y) / d,
    mask = -4
  for (let l = 3; l < d - e.r; l += 3.25) {
    const floor = ground(u + dx * l, v + dz * l)
    mask = Math.max(mask, (floor - y - 1.18) / l)
  }
  // Estimate the obstruction from the radial footprints. A lift high enough
  // for the camera to clear a hill still leaves a tower behind a near spire.
  for (let [, x, z, r, h] of map.landmarks) {
    const l = (x - u) * dx + (z - v) * dz
    if (l < 0 || l > d - e.r) continue
    const w = Math.abs((x - u) * dz - (z - v) * dx)
    if (w < r * 0.97) mask = Math.max(mask, (ground(x, z) + h * 0.92 - y) / Math.max(l, 2))
  }
  const top = optical ? axis.pivot + axis.radius : e.h
  const eye = Math.max(0.91, ground(u - dx * 10, v - dz * 10) - y + 0.91)
  return {
    penalty:
      242 * Math.max(0, mask - slope + 0.104) +
      Math.max(0, (base + top - y) / d + 0.093 * eye - 0.584) * 244,
    pitch: Math.max(-0.128, Math.min(0.39, 0.084 - Math.atan(slope) * 0.73)),
  }
}
const day = game.results.periods[0],
  again = day + game.results.periods[1]
for (const { tick } of game.journal().samples) {
  if (!(
    (tick > 90 && tick < day - game.info.closing_ticks) ||
    (tick > again + 90 && tick < again + game.results.periods[2] - game.info.closing_ticks)
  ))
    continue
  const w = game.tick(tick)
  for (const [seat, q] of w.team.entries()) {
    const [u, v] = q.pos
    if (!q.hp || q.travel || region(u, v) !== +area) continue
    for (let e of candidates) {
      const dx = u - e.x,
        dz = v - e.z,
        d = Math.hypot(dx, dz)
      if (d > e.h * 3.93 + 65 || d < e.r + 4) continue
      const yaw = Math.atan2(dx, dz)
      const optical = ['lens', 'array', 'dish'].includes(e.kind)
      const az = optical ? receiver([e.kind, e.x, e.z, e.r, e.h]).yaw : Math.atan2(-e.x, -e.z) + 0.39
      const side = Math.cos(yaw - az)
      const idx = side > 0 ? 0 : 1
      const desired = idx ? e.r * 2.61 + 31 : e.h * 1.7 + 21
      const { penalty, pitch } = sightline(e, u, v, q.height, d)
      const score =
        Math.abs(d - desired) + (optical ? 51 : 18) * (1 - Math.abs(side)) + (q.cast ? 23 : 0) + penalty
      if (e.views[idx] && score >= e.views[idx].score) continue
      e.views[idx] = {
        at: tick,
        name: e.kind + e.id + (idx ? 'b' : 'a'),
        mode: 'track',
        seat,
        lead: 12,
        speed: 2,
        wait: 75,
        manual: 9,
        yaw,
        pitch,
        zoom: 10.34,
        score,
      }
    }
  }
}
const shots = candidates.flatMap((e) => e.views.filter(Boolean))
console.log(shots.length, 'surveyed views from', candidates.length, 'landmarks')
await writeFile(out, JSON.stringify(shots) + '\n')
