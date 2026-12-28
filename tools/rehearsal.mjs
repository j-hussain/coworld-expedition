#!/usr/bin/env node
// Play the information available to one policy, then test individual changes
// with the actual replay engine. Keep recorded actions out of policy stdin.
import { once } from 'node:events'
import { createInterface } from 'node:readline'
import { openEpisode } from './episode-reader.mjs'

const help = [
  'node tools/rehearsal.mjs view REPLAY SEAT [START_TICK [DECISIONS]]',
  'node tools/rehearsal.mjs test REPLAY SEAT [HORIZON] < proposals.jsonl',
  'Use seat 0–2 and multiples of 3 for ticks. Horizon in decisions, 1–60.',
].join('\n')

function number(text, lo, hi, name) {
  const n = Number(text)
  if (!/^\d+$/.test(text) || !Number.isSafeInteger(n) || n < lo || n > hi)
    throw Error('Invalid ' + name + '. ' + help)
  return n
}
async function emit(row) {
  if (!process.stdout.write(JSON.stringify(row) + '\n')) await once(process.stdout, 'drain')
}

function feedback(ep, seat) {
  const reasons = new Map()
  const runs = ep.journal().fallbacks?.[seat]
  if (!runs) throw Error('Requires an episode with fallback annotations')
  for (const { tick, count, reason } of runs) {
    for (let i = 0; i < count; i++) reasons.set(tick + 3 * i, reason)
  }
  return reasons
}

async function view(ep, slot, reasons, rawStart, rawCount) {
  const from = number(rawStart ?? '0', 0, 3 * (ep.length - 1), 'starting tick')
  if (from % 3) throw Error('Choose a decision at a multiple of 3')
  const count = number(rawCount ?? String(ep.length), 1, 20490, 'decision count')
  let last = null,
    sendInfo = true
  // A missing seat receives nothing. Consume the previous response status
  // only on delivery. A mid-run excerpt acts like a fresh connection.
  for (let i = 0; i < Math.min(ep.length, from / 3 + count); i++) {
    const tick = i * 3
    const reason = reasons.get(tick) ?? null
    if (reason === 'absent') {
      sendInfo = true
      continue
    }
    if (tick >= from) {
      const world = ep.seek(i)
      if (world.tick !== tick) throw Error('Tick mismatch')
      const payload = { type: 'observation', v: 1, slot, last, world }
      if (sendInfo) {
        const cleared = new Set(world.cleared)
        payload.info = {
          ...ep.info,
          sites: ep.info.sites.map((s) => ({ ...s, cleared: cleared.has(s.id) })),
        }
      }
      await emit(payload)
      sendInfo = false
    }
    last = reason
  }
}

function change(branch, original, seat) {
  const fields = [
    'hp',
    'shield',
    'energy',
    'kits',
    'damage',
    'taken',
    'downed',
    'evades',
    'repairs',
    'revives',
    'prevented',
    'idles',
  ]
  const delta = {}
  for (const k of fields) {
    const sum = (b) => (seat === null ? b.team.reduce((v, row) => v + row[k], 0) : b.team[seat][k])
    const d = sum(branch) - sum(original)
    if (d !== 0) delta[k] = d
  }
  return delta
}

async function compare(ep, seat, reasons, rawSteps) {
  const steps = number(rawSteps ?? '20', 1, 60, 'comparison horizon')
  let line = 0
  const input = createInterface({ input: process.stdin, crlfDelay: Infinity })
  for await (const text of input) {
    ++line
    if (!text.trim()) continue
    try {
      if (Buffer.byteLength(text) > 2048) throw Error('Exceeds the 2048-byte pilot limit')
      const row = JSON.parse(text)
      if (
        !row ||
        typeof row !== 'object' ||
        Array.isArray(row) ||
        !Number.isInteger(row.tick) ||
        !row.action ||
        typeof row.action !== 'object' ||
        Array.isArray(row.action) ||
        Object.keys(row).some((k) => !['tick', 'action', 'lead'].includes(k)) ||
        (Object.hasOwn(row, 'lead') && row.lead !== 0)
      )
        throw Error('Supply a decision with tick and action. Use the actual execution tick and omit lead.')
      const { tick, action } = row
      const trial = ep.trial({ seat, tick, action, steps })
      const result = { line, seat, tick, op: action.op ?? 'idle', fallback: reasons.get(tick) ?? null }
      if (trial.rejected) {
        await emit({ ...result, rejected: trial.rejected })
        continue
      }
      const a = trial.recorded,
        b = trial.trial
      await emit({
        ...result,
        original: trial.original,
        steps: trial.steps,
        clipped: trial.clipped,
        end: [a.end, b.end],
        outcomes: [a.outcome, b.outcome],
        self: change(b, a, seat),
        team: change(b, a, null),
        first_invalid: b.team.map((p) => p.first_invalid),
      })
    } catch (e) {
      throw Error('Proposal line ' + line + '. ' + e.message, { cause: e })
    }
  }
}

async function main([mode, file, player, a, b, ...extra]) {
  if (
    !['view', 'test'].includes(mode) ||
    !file ||
    !player ||
    extra.length ||
    (mode === 'test' && b !== undefined)
  )
    throw Error(help)
  const seat = number(player, 0, 2, 'seat')
  const ep = await openEpisode(file)
  const reasons = feedback(ep, seat)
  if (mode === 'view') await view(ep, seat, reasons, a, b)
  else await compare(ep, seat, reasons, a)
}
process.stdout.on('error', (e) => {
  if (e.code === 'EPIPE') process.exit(0)
  throw e
})
main(process.argv.slice(2)).catch((e) => {
  console.error(e.message)
  process.exitCode = 2
})
