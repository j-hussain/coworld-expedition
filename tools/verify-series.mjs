// Cross-check complete native or SDK episodes through the shipped WASM rules.
// node tools/verify-series.mjs runs/study build/audit.json [workers]
// node tools/verify-series.mjs --runs build/docker.json runs/a runs/b ...
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { isDeepStrictEqual } from 'node:util'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import path from 'node:path'
import Ajv from 'ajv/dist/2020.js'
import { openEpisode } from './episode-reader.mjs'

const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')
async function audit({ entries }) {
  const validator = new Ajv({ strict: false, validateSchema: true, inlineRefs: false }).compile(
    JSON.parse(await readFile(new URL('../docs/results.schema.json', import.meta.url)))
  )
  const results = []
  for (const { index, key, dir, row } of entries) {
    try {
      const full = path.join(dir, 'replay')
      const { length, results: r, seek, elapsed } = await openEpisode(full)
      assert(validator(r), JSON.stringify(validator.errors))
      assert.deepEqual(JSON.parse(await readFile(path.join(dir, 'results.json'))), r)
      assert(r.scores.every((s) => s === r.scores[0] && s >= 0 && s <= 1))
      assert.equal(r.scores[0] === 1, r.outcome === 'victory')
      assert.equal(length, Math.ceil(r.ticks / 3))
      if (row) {
        assert.equal(r.boss, row.boss)
        assert.equal(r.seed, row.seed)
        assert.equal(r.classes.join(''), row.classes)
        assert.equal(r.profile, row.profile)
        assert.equal(r.checksum, row.evidence.checksum)
        // The study exports the score to four decimal places. The full
        // unrounded wire value already matched the recorded results above.
        assert.equal(Number(r.scores[0].toFixed(4)), row.score)
        assert(Math.abs(r.scores[0] - row.score) < 1e-7)
        assert.equal(r.ticks, row.ticks)
        assert.equal(r.outcome, row.outcome)
        assert.deepEqual(r.periods, row.periods)
      }
      // Include a backwards seek and both sides of every phase transition.
      const probes = [0, Math.floor(length * 0.82), 8, Math.floor(length * 0.25)]
      for (const e of r.timeline) {
        if (!['phase', 'stage'].includes(e.kind)) continue
        const i = Math.ceil(e.tick / 3)
        probes.push(Math.max(0, i - 1), i)
      }
      probes.push(0, length)
      for (const i of probes) {
        const frame = seek(i)
        assert.equal(frame.tick, Math.min(i * 3, r.ticks))
      }
      let last = -1,
        n = 0
      const log = await readFile(path.join(dir, 'events.json'), 'utf8')
      const lines = log.trim().split('\n')
      for (const line of lines) {
        const e = JSON.parse(line)
        assert(Number.isInteger(e.tick) && e.tick >= last && e.tick <= r.ticks)
        last = e.tick
        const next = r.timeline[n]
        if (next && e.tick === next.tick && e.kind === next.kind && isDeepStrictEqual(e, next)) n++
      }
      assert.equal(n, r.timeline.length, 'Timeline is not an ordered subsequence of events')
      assert.equal(last, r.ticks)
      const bytes = await readFile(full)
      if (row) assert.equal(bytes.length, row.evidence.bytes)
      results.push({
        index,
        key,
        checksum: r.checksum,
        score: r.scores[0],
        outcome: r.outcome,
        seed: r.seed,
        ticks: r.ticks,
        decisions: length,
        events: lines.length,
        timeline: n,
        seeks: probes.length,
        bytes: bytes.length,
        sha256: hash(bytes),
        loadMs: Math.round(100 * elapsed) / 100,
      })
      if (results.length % 64 === 0) parentPort.postMessage({ increment: 64 })
    } catch (err) {
      throw new Error(key + ': ' + err.message, { cause: err })
    }
  }
  parentPort.postMessage({ items: results })
}

if (!isMainThread) await audit(workerData)
else {
  const [source, out, ...rest] = process.argv.slice(2)
  const single = source === '--runs'
  const jobs = single ? 1 : Number(rest[0] || 3)
  assert(source && out && Number.isInteger(jobs) && jobs >= 1 && jobs <= 8)
  const entries = single
    ? rest.map((dir, index) => {
        // Sensitivity trials in different world blocks share a policy name.
        const tail = path.resolve(dir).split(path.sep).slice(-3).join('/')
        const key = /^\d{4,}\/(team|seat[012])\/[a-z]+$/.test(tail) ? tail : path.basename(dir)
        return { key, dir, index }
      })
    : (await readFile(path.join(source, 'rows.jsonl'), 'utf8'))
        .trim()
        .split('\n')
        .map((line, index) => {
          const row = JSON.parse(line)
          const key = [
            String(row.block).padStart(4, '0'),
            row.slot == null ? 'team' : 'seat' + row.slot,
            row.policy,
          ].join('/')
          assert(/^\d{4,}\/(team|seat[012])\/[a-z]+$/.test(key))
          return { index, key, dir: path.join(source, key), row }
        })
  assert(entries.length > 0 && new Set(entries.map((e) => e.key)).size === entries.length)
  if (!single)
    assert.equal(entries.length, JSON.parse(await readFile(path.join(source, 'spec.json'))).episodes)
  let total = 0
  const start = Date.now()
  const list = await Promise.all(
    Array.from(
      { length: jobs },
      (_, i) =>
        new Promise((resolve, reject) => {
          const w = new Worker(new URL(import.meta.url), {
            workerData: { entries: entries.filter((e) => e.index % jobs === i) },
          })
          w.on('error', reject)
          w.on('exit', () => reject(Error('Worker exited without report')))
          w.on('message', (m) => {
            if (m.items) resolve(m.items)
            else {
              total += m.increment
              console.log(total, 'episodes checked in', Math.round((Date.now() - start) / 1000), 's')
            }
          })
        })
    )
  )
  const verified = list.flat().sort((a, b) => a.index - b.index)
  assert.equal(verified.length, entries.length)
  const totals = { runs: verified.length }
  for (const key of ['ticks', 'decisions', 'events', 'timeline', 'seeks', 'bytes'])
    totals[key] = verified.reduce((v, x) => v + x[key], 0)
  const rules = hash(
    await readFile(process.env.RULES_WASM || new URL('../public/rules.wasm', import.meta.url))
  )
  await mkdir(path.dirname(out), { recursive: true })
  await writeFile(out, JSON.stringify({ rules, totals, verified }, null, 2) + '\n')
  console.log('Passed', totals)
}
