// Systematic camera audit. Sample equally spaced moments of active day
// traversal in each region, leaving steering to the live follow camera.
import { openEpisode } from './episode-reader.mjs'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
const [file, out, count = '12', seat = '0'] = process.argv.slice(2)
const episode = await openEpisode(file)
const { results } = episode
const a = results.periods[0],
  b = a + results.periods[1],
  c = b + results.periods[2]
const areas = [[], [], [], []]
for (const { tick, team } of episode.journal().samples) {
  if (!(
    (tick > 90 && tick < a - episode.info.closing_ticks) ||
    (tick > b + 90 && tick < c - episode.info.closing_ticks)
  ))
    continue
  const p = team[seat]
  if (!p.hp) continue
  const [x, z] = p.pos
  if (Math.abs(x) < 1000 || Math.abs(z) < 1000) continue
  areas[Number(x >= 0) + 2 * Number(z >= 0)].push(tick)
}
await mkdir(out, { recursive: true })
for (const [region, area] of areas.entries()) {
  const n = Math.min(+count, area.length)
  const shots = Array.from({ length: n }, (_, i) => {
    const at = area[Math.min(area.length - 1, Math.floor(((i + 0.5) / n) * area.length))]
    return { at, name: 'r' + region + '-' + at, mode: 'track', seat: +seat, lead: 30, speed: 3, wait: 80 }
  })
  console.log(region, area.length, 'daytime seconds', shots.length, 'samples')
  await writeFile(path.join(out, region + '.json'), JSON.stringify(shots))
}
