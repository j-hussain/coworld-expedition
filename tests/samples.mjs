// Emit a portable sample on first contact with each message variant in
// a verified replay. No sockets, runner config, URLs or credentials.
import { openEpisode } from '../tools/episode-reader.mjs'
import { once } from 'node:events'
const types = new Set()
async function sample(key, row) {
  if (types.has(key)) return
  types.add(key)
  if (!process.stdout.write(JSON.stringify(row) + '\n')) await once(process.stdout, 'drain')
}
for (const file of process.argv.slice(2)) {
  const { actions, results, info, length, seek } = await openEpisode(file, { commands: true })
  const initial = seek(0)
  const slot = 0
  const observation = (world) => ({ type: 'observation', v: 1, slot, last: null, world })
  await sample('start' + info.profile, { ...observation(initial), info })
  await sample('global', { type: 'observation', world: initial, info })
  await sample('final' + results.outcome, { type: 'final', results, info, world: seek(length) })
  for (let i = 0; i < length; i++) {
    const tick = i * 3
    for (const a of actions[i]) {
      const shape = Object.entries(a)
        .filter(([k, v]) => v != null)
        .map(([k]) => k)
        .join(',')
      const key = 'order-' + a.op + '-' + shape + '-' + (a.ping?.kind || '')
      if (!types.has(key)) await sample(key, { tick, action: a })
    }
    if (i % 15 !== 0) continue
    const w = seek(i)
    if (w.stage === 'final') await sample('arrival', { type: 'arrival', world: w, info })
    await sample('stage' + w.stage, observation(w))
    for (const event of w.events)
      if (!types.has('event' + event.kind)) await sample('event' + event.kind, observation(w))
    for (const q of w.team) {
      for (const k of ['signal', 'trade', 'offer', 'travel', 'zone', 'tether', 'cast']) {
        const key = 'pilot' + k + (k === 'cast' ? q.cast?.op : '')
        if (q[k] && !types.has(key)) await sample(key, observation(w))
      }
    }
    for (const e of w.enemies) {
      const key = 'kind' + e.kind + '-' + e.phase + '-' + (e.grid?.[0] ?? 0)
      if (!types.has(key)) await sample(key, observation(w))
    }
    for (const h of w.hazards) {
      const key =
        'hazard' +
        h.shape +
        '-' +
        h.pattern +
        '-' +
        (h.port ?? '') +
        '-' +
        Number(!!h.screen) +
        '-' +
        Number(!!h.echo)
      if (!types.has(key)) await sample(key, observation(w))
    }
  }
}
