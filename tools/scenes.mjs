// Choose cuts from simulation evidence, before observing render times.
// node tools/scenes.mjs replay-file shots.json
import { writeFile } from 'node:fs/promises'
import { openEpisode } from './episode-reader.mjs'
import { cuts } from './inspect.mjs'

const [file, out] = process.argv.slice(2)
const rec = await openEpisode(file)
const days = ['day1', 'night1', 'day2', 'night2', 'prepare', 'final']
let tick = 0
const markers = rec.results.periods.map((length, i) => {
  const at = Math.ceil(tick / 3) * 3
  tick += length
  return { at, stage: days[i] }
})
const intro = markers[5].at
if (rec.results.outcome !== 'victory') throw Error('Use a complete victory for every benchmark')
const standard = cuts({ markers, intro, end: tick + 150, results: rec.results })
const groups = []
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
for (let at = 180; at < intro; at += 30) {
  const w = rec.tick(at)
  if (!w.stage.startsWith('day') || w.storm.closing) continue
  const row = { at, stage: w.stage, views: [] }
  for (const p of w.team) {
    const local = w.enemies.filter((e) => e.hp > 0 && distance(e.pos, p.pos) <= 38).length
    const pressure = w.hazards.filter(
      (h) => distance(h.a, p.pos) <= 38 || distance(h.b, p.pos) <= 38
    ).length
    row.views.push({ pos: p.pos, active: p.hp > 0, density: local * 4 + pressure })
  }
  groups.push(row)
}
let travel, camp
for (let i = 0; i < groups.length - 6; i++) {
  const window = groups.slice(i, i + 7)
  const at = window[0].at
  if (window.at(-1).at - at !== 180) continue
  for (let seat = 0; seat < 3; seat++) {
    const points = window.map((row) => row.views[seat])
    if (points.some((v) => !v.active)) continue
    const density = points.reduce((k, p) => k + p.density, 0)
    if (!camp || density > camp.value) camp = { value: density, seat, at }
    const progress = distance(points[0].pos, points[6].pos)
    if (!travel || progress > travel.value) travel = { value: progress, seat, at }
  }
}
const shot = (name, { seat, at }) => ({ name, seat, at, mode: 'track' })
const plan = [
  shot('traverse', travel),
  shot('camp', camp),
  ...standard.filter((s) => !['crossing', 'field'].includes(s.name)),
  { name: 'cutaway', seat: 1, at: intro + 488, mode: 'overview' },
]
if (
  plan.length !== 13 ||
  plan.some((x) => !Number.isFinite(x.at) || x.at < 0 || x.at + 180 * (x.speed || 1) > tick + 150)
)
  throw Error('Missing or incomplete cut')
await writeFile(out, JSON.stringify(plan, null, 2) + '\n')
console.log(file, plan.length, 'clips, busiest group', camp, 'fastest crossing', travel)
