// Exercise the same seek interface as a browser, including nonmonotonic jumps.
import { openEpisode } from './episode-reader.mjs'
if (process.argv.length <= 2) throw Error('Supply at least one replay')
for (let file of process.argv.slice(2)) {
  const { length, results, seek, elapsed } = await openEpisode(file)
  for (let step of [0, Math.floor(length * 0.8), 524, 10, Math.floor(length * 0.25), 0, length]) {
    const frame = seek(step)
    if (frame.tick !== Math.min(step * 3, results.ticks)) throw Error('seek mismatch')
  }
  console.log(file, results.ticks, results.outcome, results.checksum, Math.round(elapsed) + ' ms')
}
