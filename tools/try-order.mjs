#!/usr/bin/env node
// Re-run a short part of a completed recording with a single changed decision.
import { openEpisode } from './episode-reader.mjs'
const [file, seat, tick, json, steps = '20', ...extra] = process.argv.slice(2)
if (!file || !json || extra.length || ![seat, tick, steps].every((x) => /^\d+$/.test(x))) {
  console.error('Usage: node tools/try-order.mjs path/to/replay seat tick \'{"op":"jump"}\' [steps=20]')
  process.exit(2)
}
try {
  const action = JSON.parse(json)
  const ep = await openEpisode(file)
  const result = ep.trial({ seat: +seat, tick: +tick, steps: +steps, action })
  console.log(JSON.stringify(result, null, 2))
  if (result.rejected) process.exitCode = 1
} catch (error) {
  console.error(error.message)
  process.exitCode = 2
}
