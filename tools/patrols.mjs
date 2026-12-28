// Find normal gameplay perspectives on announced day attacks, using only
// recorded public events. Group by file to minimise viewer startup cost.
// node tools/patrols.mjs .work/day runs/sweep/crew/*/*/replay
import { openEpisode } from './episode-reader.mjs'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import path from 'node:path'
const [out, ...files] = process.argv.slice(2)
const max = Number(process.env.SHOTS || 3)
const best = Array.from({ length: 20 }, () => [])
for (const file of files) {
  const run = await openEpisode(file)
  const log = (await readFile(path.join(path.dirname(file), 'events.json'), 'utf8'))
    .trim()
    .split('\n')
    .map((s) => JSON.parse(s))
  let day = true
  for (const ev of log) {
    if (ev.kind === 'stage') day = ev.stage.startsWith('day')
    if (!day || ev.kind !== 'windup') continue
    const w = run.tick(ev.impact - 6)
    const e = w.enemies.find((v) => v.id === ev.source)
    if (!e || !e.charge || e.kind > 19) continue
    for (const [seat, p] of w.team.entries()) {
      if (!p.hp || p.travel) continue
      const dist = (v) => Math.hypot(v.pos[0] - p.pos[0], v.pos[1] - p.pos[1]) - v.radius
      const d = dist(e)
      if (d > 20 || w.enemies.some((v) => dist(v) < d - 0.1)) continue
      const ideal = e.kind >= 12 ? 9 : 5
      const cost =
        Math.abs(d - ideal) +
        Math.abs(p.height - e.height) +
        2 * Number(ev.agent !== seat) +
        0.3 * w.hazards.length
      best[e.kind].push({
        at: w.tick,
        seat,
        mode: 'track',
        kind: e.kind,
        phase: e.phase,
        pattern: e.pattern,
        cost,
        file,
      })
    }
  }
}
for (let id = 0; id < 4; id++) {
  const dir = path.join(out, String(id))
  await mkdir(dir, { recursive: true })
  const group = new Map()
  for (const k of [id * 3, id * 3 + 1, id * 3 + 2, 12 + id, 16 + id]) {
    const choices = best[k].sort((a, b) => a.cost - b.cost)
    const seen = []
    for (let j = 0; j < max && choices.length; j++) {
      const next =
        choices.find((c) => !seen.some((d) => c.phase === d.phase)) ??
        choices.find((c) => !seen.some((d) => c.pattern === d.pattern)) ??
        choices[0]
      const { at, seat, mode, file, pattern, phase } = next
      seen.push(next)
      let batch = group.get(file)
      if (!batch) {
        batch = []
        group.set(file, batch)
      }
      batch.push({ at, seat, mode, name: 'machine-' + k + '-' + phase + '-' + pattern + '-' + j })
      for (let i = choices.length - 1; i >= 0; i--)
        if (choices[i].file === file && Math.abs(choices[i].at - at) < 40) choices.splice(i, 1)
    }
    console.log(k, seen.map((c) => c.pattern + '-' + c.phase).join(','))
  }
  const script = ['#!/bin/bash', 'set -eu']
  let key = 0
  for (let [file, shots] of group) {
    const plan = path.join(dir, 'shots' + key + '.json')
    await writeFile(plan, JSON.stringify(shots, null, 2) + '\n')
    const quote = (s) => "'" + s.replaceAll("'", "'\\''") + "'"
    script.push(
      'SHEET=3 node tools/capture.mjs ' +
        [file, path.join(dir, String(key)), plan].map(quote).join(' ') +
        ' 900'
    )
    key++
  }
  await writeFile(path.join(dir, 'capture.sh'), script.join('\n') + '\n')
}
