// Negative tests exercise the production viewer, including the gzip reader.
import { readFile } from 'node:fs/promises'
import { gunzipSync, gzipSync } from 'node:zlib'
import { strict as assert } from 'node:assert'
import { readBounded, limit } from '../web/replay.js'

const file = process.argv[2]
if (!file) throw Error('Supply the path to a local gzip replay.')
const baseline = JSON.parse(gunzipSync(await readFile(file), { maxOutputLength: limit }))
const api = (await WebAssembly.instantiate(await readFile('public/rules.wasm'), {})).instance.exports
const read = (n) => JSON.parse(Buffer.from(api.memory.buffer, api.output(), n))
function load(blob) {
  const p = api.input(blob.length)
  new Uint8Array(api.memory.buffer, p, blob.length).set(blob)
  return read(api.load())
}
const expect = async (name, modify) => {
  const r = structuredClone(baseline)
  modify(r)
  const result = load(Buffer.from(JSON.stringify(r)))
  assert.ok(result.error, name + ' accepted')
  assert.ok(read(api.seek(0)).error, 'Unverified state is still available')
  console.log(name, result.error)
}
assert.ok(!load(Buffer.from(JSON.stringify(baseline))).error)
assert.ok(load(Buffer.from('{"version":1')).error)
await expect('missing checkpoint', (a) => a.checkpoints.splice(1, 1))
await expect('bad fingerprint', (a) => (a.checkpoints[0][1] = (a.checkpoints[0][1] + 1) >>> 0))
await expect('unknown version', (a) => (a.version = 99))
await expect('truncated input', (a) => a.actions.pop())
await expect('extra input', (a) => a.actions.push(a.actions.at(-1)))
await expect('invalid seat', (a) => (a.actions[0][0].ally = 3))
await expect('changed seed', (a) => (a.setup.seed = (a.setup.seed + 1) >>> 0))
await expect('changed outcome', (a) => (a.results.outcome = 'other'))
await expect('changed scores', (a) => (a.results.scores[1] = 0.03125))
await expect('changed repairs', (a) => a.results.players[0].stats.repairs++)
await expect('changed timeline', (a) => (a.results.timeline[0].kind = 'other'))
assert.ok(!load(Buffer.from(JSON.stringify(baseline))).error)
const compressed = new Blob([gzipSync(Buffer.alloc(510239))])
await assert.rejects(
  readBounded(compressed.stream().pipeThrough(new DecompressionStream('gzip')), 65536),
  /budget/
)
assert.equal(
  (await readBounded(compressed.stream().pipeThrough(new DecompressionStream('gzip')), 510239)).length,
  510239
)
await assert.rejects(readBounded(new Blob([]).stream()), /empty/)
console.log('All replay rejection checks passed.')
