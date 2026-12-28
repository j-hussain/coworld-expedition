// Print public, seat-readable state and resolved orders from a local replay.
// node tools/trace.mjs replay [first tick] [last tick] [stride in ticks]
import { openEpisode } from './episode-reader.mjs'
const [file, start = 0, stop = Infinity, stride = 30] = process.argv.slice(2)
if (!file || !(stride >= 3)) throw Error('Supply replay and optional first/last tick and stride >=3')
const { length, results, actions, seek } = await openEpisode(file, { commands: true })
for (let t = Math.max(0, +start); t <= Math.min(stop, results.ticks); t += Number(stride)) {
  const idx = Math.min(length, Math.floor(t / 3)),
    w = seek(idx)
  console.log(JSON.stringify({ world: w, actions: actions[idx] }))
}
