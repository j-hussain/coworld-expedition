// Minimal Node reader for analysis tools. Seek by decision frame or tick
// through the same verified WASM implementation used by the browser.
import { readFile } from 'node:fs/promises'
import { gunzipSync, inflateSync } from 'node:zlib'
import { limit, tryOrder } from '../web/replay.js'
const code = await WebAssembly.compile(
  await readFile(process.env.RULES_WASM || new URL('../public/rules.wasm', import.meta.url))
)
export async function openEpisode(file, { commands = false } = {}) {
  const api = (await WebAssembly.instantiate(code, {})).exports
  const decode = (n) => {
    const state = JSON.parse(Buffer.from(api.memory.buffer, api.output(), n))
    if (state.error) throw Error(state.error)
    return state
  }
  let record = await readFile(file)
  if (record.length > limit) throw Error('Recording exceeds input budget')
  if (record[0] === 31) record = gunzipSync(record, { maxOutputLength: limit })
  else if (record[0] === 120) record = inflateSync(record, { maxOutputLength: limit })
  const ptr = api.input(record.length)
  new Uint8Array(api.memory.buffer, ptr, record.length).set(record)
  const start = performance.now()
  const { length, results, info } = decode(api.load())
  const seek = (i) => decode(api.seek(Math.min(length, Math.max(0, Math.floor(i)))))
  const last = seek(length)
  if (last.tick !== results.ticks || last.result !== results.outcome) throw Error('Outcome mismatch')
  const elapsed = performance.now() - start
  let index = null
  const journal = () => (index ??= decode(api.journal()))
  const decisions = (start, count = 300) => decode(api.decisions(start, count))
  return {
    length,
    results,
    info,
    seek,
    journal,
    decisions,
    trial: (q) => tryOrder(api, decode, q),
    tick: (t) => seek(t / 3),
    elapsed,
    actions: commands ? JSON.parse(record).actions : undefined,
  }
}
