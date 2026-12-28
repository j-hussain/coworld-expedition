#!/usr/bin/env node
// Diagnose finished public recordings without an authoritative server or a browser.
//   node tools/debrief.mjs runs/trial/replay
//   node tools/debrief.mjs runs/trial/replay --tick 41334 --seat 0 --radius 60
//   node tools/debrief.mjs runs/study/*/*/*/replay --json > runs/debrief.jsonl
import { readFile } from 'node:fs/promises'
import { parseArgs } from 'node:util'
import { pathToFileURL } from 'node:url'
import { openEpisode } from './episode-reader.mjs'

const terms = JSON.parse(await readFile(new URL('../data/names.json', import.meta.url), 'utf8'))
export const stages = ['day1', 'night1', 'day2', 'night2', 'prepare', 'final']
const pilots = [0, 1, 2]
const seconds = (t) => Number((t / 30).toFixed(2))
const xy = (p) => p.pos.map((n) => n / 100)
const between = (p, q) => Math.hypot(p.pos[0] - q.pos[0], p.pos[1] - q.pos[1]) / 100
const add = (map, key, n = 1) => (map[key] = (map[key] ?? 0) + n)
const source = (index, e) => (e.storm ? 'Storm' : (terms.enemies[index.enemies[e.source]] ?? 'Environment'))
const clock = (t) => `${Math.floor(t / 1800)}:${String(Math.floor(t / 30) % 60).padStart(2, '0')}`
const active = (a) => a.op !== 'idle' || a.choose != null || a.give != null
const moving = (a) => a.move.some((v) => Math.abs(v) > 0.01)
const stageAt = (report, tick) =>
  report.periods.find((p) => tick >= p.start && tick < p.end) ?? report.periods.at(-1)
const fallbackAt = (journal, seat, tick) =>
  journal.fallbacks?.[seat].find((r) => r.tick <= tick && tick < r.tick + 3 * r.count)?.reason

function startSeat(seat) {
  return {
    seat,
    orders: {},
    pings: {},
    equip: 0,
    from: {},
    patterns: {},
    threats: {},
    airborne: 0,
    screened: 0,
    damage: 0,
    punish: 0,
    taken: 0,
    evaded: 0,
    shielded: 0,
    heal: 0,
    help: 0,
    protect: 0,
    revive: 0,
    reboots: 0,
    recalls: 0,
    splits: 0,
    couplings: 0,
    supplied: 0,
    combos: 0,
    contributions: 0,
    alive: 0,
    committed: 0,
    isolated: 0,
    exhausted: 0,
    downs: [],
    stops: [],
    tail: 0,
  }
}
function startPeriod(stage, start, end) {
  return {
    stage,
    start,
    end,
    seconds: seconds(end - start),
    machine: null,
    cleared: [],
    maxSpread: 0,
    allNear: 0,
    regroup: null,
    interactions: {},
    seats: pilots.map(startSeat),
  }
}

// Look for eight or more seconds inside a 5 m disk without an action.
// This can be intentional, especially at a storm destination. A high
// directed fraction suggests a routing problem instead of waiting.
function stop(report, tracker, tick) {
  if (tracker.anchor && tick - tracker.anchor.tick >= 240) {
    report.stops.push({
      tick: tracker.anchor.tick,
      pos: xy(tracker.anchor.p),
      seconds: seconds(tick - tracker.anchor.tick),
      directed: Number((tracker.move / Math.max(1, tracker.orders)).toFixed(2)),
    })
  }
  tracker.anchor = null
}
function readDecision(out, track, row, order, ticks) {
  const alive = row.team.filter((p) => p.hp > 0)
  const apart = alive.flatMap((p, i) => alive.slice(i + 1).map((q) => between(p, q)))
  const spread = Math.max(...apart, 0)
  out.maxSpread = Math.max(out.maxSpread, Math.round(spread))
  if (alive.length === 3 && spread <= 30) out.allNear += ticks
  for (const i of pilots) {
    const s = out.seats[i],
      p = row.team[i],
      a = order[i],
      tr = track[i]
    add(s.orders, a.op)
    if (a.ping) add(s.pings, a.ping.kind)
    if (p.hp) {
      s.alive += ticks
      if (p.busy) s.committed += ticks
      if (p.energy < p.evade_cost) s.exhausted += ticks
      if (!alive.some((q) => p !== q && between(p, q) <= 30)) s.isolated += ticks
    }
    const quiet = p.hp && !(p.busy || p.stagger || active(a))
    if (!quiet || (tr.anchor && between(p, tr.anchor.p) > 5)) stop(s, tr, row.tick)
    if (quiet) {
      if (!tr.anchor) Object.assign(tr, { anchor: { tick: row.tick, p }, move: 0, orders: 0 })
      tr.orders++
      if (moving(a)) tr.move++
    }
    if (!quiet) tr.last = row.tick + ticks
  }
}

function event(out, index, e, decision) {
  const s = out.seats[e.agent]
  if (e.hazard != null && ['damage', 'block', 'evade', 'absorb', 'airborne', 'down'].includes(e.kind)) {
    const receiver = e.to != null ? out.seats[e.to] : s
    const label = e.pattern + '/' + e.shape
    const group = (receiver.threats[label] ??= {
      taken: 0,
      shielded: 0,
      evaded: 0,
      airborne: 0,
      downs: 0,
      hits: 0,
      committedHits: 0,
      belowReserve: 0,
      evadeCooling: 0,
      evadeAvailable: 0,
    })
    if (e.kind === 'damage') {
      group.taken += e.amount
      group.hits++
      const p = decision.state.team[e.agent]
      // At the decision preceding impact, before the chosen action
      // spends energy. Availability does not imply avoidance was safe.
      if (p.busy) group.committedHits++
      if (p.energy < p.evade_cost) group.belowReserve++
      if (p.evade_cd) group.evadeCooling++
      if (!p.busy && !p.stagger && !p.evade_cd && p.energy >= p.evade_cost) group.evadeAvailable++
    }
    if (e.kind === 'block' || e.kind === 'absorb') group.shielded += e.amount
    if (e.kind === 'evade') group.evaded++
    if (e.kind === 'airborne') group.airborne++
    if (e.kind === 'down') group.downs++
  }
  if (
    [
      'recall',
      'revive',
      'reboot',
      'missed_recall',
      'induction',
      'couple',
      'supply',
      'missed_supply',
      'sever',
      'detach',
      'reel',
      'tether',
      'echo',
      'overload',
      'snag',
      'taut',
      'shunt',
      'grounded',
      'shear',
      'overrun',
      'short',
    ].includes(e.kind)
  )
    add(out.interactions, e.kind)
  switch (e.kind) {
    case 'boss':
      out.machine = terms.enemies[e.enemy]
      break
    case 'clear':
      out.cleared.push(e.site)
      break
    case 'supply':
      s.supplied++
      break
    case 'induction':
      s.combos++
      for (const other of new Set(e.sources))
        if (other != null && other !== e.agent) out.seats[other].contributions++
      break
    case 'couple':
      s.couplings++
      break
    case 'hit':
      s.damage += e.amount
      if (e.punish) s.punish += e.amount
      break
    case 'damage':
      s.taken += e.amount
      add(s.from, source(index, e), e.amount)
      add(s.patterns, e.storm ? 'storm' : (e.pattern ?? 'unknown'), e.amount)
      break
    case 'heal':
      s.heal += e.amount
      if (Number.isInteger(e.from) && e.from !== e.agent) out.seats[e.from].help += e.amount
      break
    case 'block':
      if (e.to == null) break
    // falls through
    case 'absorb':
      out.seats[e.to].shielded += e.amount
      if (e.intercept) s.screened += e.amount
      if (e.agent !== e.to) s.protect += e.amount
      break
    case 'evade':
      s.evaded++
      break
    case 'airborne':
      s.airborne++
      break
    case 'equip':
      s.equip++
      break
    case 'revive':
      s.revive++
      break
    case 'reboot':
      s.reboots++
      break
    case 'recall':
      out.cleared.push(e.site)
      s.recalls++
      break
    case 'grounded':
      e.crew.forEach((used, i) => {
        if (used) out.seats[i].splits++
      })
      break
    case 'down': {
      const { state, actions } = decision
      const before = state.team[e.agent]
      const allies = state.team.flatMap((q, i) =>
        i === e.agent || q.hp <= 0
          ? []
          : [{ seat: i, metres: Math.round(between(before, q)), kits: q.kits }]
      )
      const act = actions[e.agent]
      s.downs.push({
        tick: e.tick,
        source: source(index, e),
        hazard: e.hazard,
        pattern: e.pattern,
        shape: e.shape,
        impact: e.impact,
        issued: state.tick,
        pos: xy(before),
        hp: before.hp,
        energy: before.energy,
        evadeCost: before.evade_cost,
        evadeCooldown: before.evade_cd,
        kits: before.kits,
        busy: before.busy,
        cast: before.cast,
        op: act.op,
        allies,
      })
      break
    }
  }
}

export function analyse(record) {
  const { results: r } = record,
    index = record.journal()
  const report = {
    profile: r.profile,
    seed: r.seed,
    boss: terms.enemies[32 + r.boss],
    classes: r.classes.map((i) => terms.classes[i]),
    outcome: r.outcome,
    stage: r.stage,
    ticks: r.ticks,
    score: Number(r.scores[0].toFixed(4)),
    level: r.level,
    checksum: r.checksum,
    firstMaxLevel: r.timeline.find((e) => e.kind === 'level' && e.level === 12)?.tick ?? null,
    network: r.network,
    players: r.players,
    fallbacks: index.fallbacks,
    periods: [],
  }
  let total = 0
  for (let j = 0; j < stages.length; j++) {
    const span = r.periods[j]
    if (span) report.periods.push(startPeriod(stages[j], total, total + span))
    total += span
  }
  if (total !== r.ticks) throw new Error('Incomplete stage history')
  // Stage changes may happen between two orders. Assign each elapsed tick
  // to the correct stage. Record the command in its issuing stage only.
  for (const p of report.periods) p.track = pilots.map(() => ({ last: p.start }))
  for (let start = 0; start < record.length; start += 300) {
    const { actions, events, states, offsets } = record.decisions(start)
    for (let k = 0; k < actions.length; k++) {
      const a = actions[k],
        row = states[k],
        end = states[k + 1].tick
      const p = stageAt(report, row.tick)
      readDecision(p, p.track, row, a, Math.min(end, p.end) - row.tick)
      if (end > p.end) {
        const next = stageAt(report, p.end)
        // This new stage has received no order yet.
        readDecision(
          next,
          next.track,
          { ...states[k + 1], tick: p.end },
          pilots.map(() => ({ op: 'idle', move: [0, 0] })),
          end - p.end
        )
        for (const seat of next.seats) seat.orders.idle--
      }
    }
    for (let k = 0; k < actions.length; k++)
      for (const e of events.slice(offsets[k], offsets[k + 1])) {
        // End-of-stage hits resolve before the stage switch. A boss/stage
        // announcement at the same tick belongs to the incoming period.
        const p = stageAt(
          report,
          Math.max(0, e.tick - (['stage', 'boss', 'signal', 'equip'].includes(e.kind) ? 0 : 1))
        )
        event(p, index, e, { state: states[k], actions: actions[k] })
      }
  }
  for (const p of report.periods) {
    const next = stageAt(report, p.end)
    if (p.stage.startsWith('day') && next?.stage.startsWith('night')) {
      const centre = r.timeline.find(
        (e) => e.kind === 'storm' && e.tick >= p.start && e.tick <= p.end
      )?.center
      if (centre) {
        const rows = index.samples.filter((s) => s.tick >= p.start && s.tick < p.end)
        const lastOutside = rows.findLastIndex((s) =>
          s.team.some((q) => q.hp > 0 && between(q, { pos: centre.map((x) => x * 100) }) > 45)
        )
        p.regroup = rows[lastOutside + 1]?.tick ?? p.end
      }
    }
    p.allNear = seconds(p.allNear)
    for (const i of pilots) {
      const s = p.seats[i],
        tr = p.track[i]
      stop(s, tr, p.end)
      s.tail = seconds(p.end - tr.last)
      for (const key of ['alive', 'isolated', 'exhausted', 'committed']) s[key] = seconds(s[key])
    }
    delete p.track
  }
  return report
}

export function inspect(record, seat, tick, radius = 60) {
  const from = Math.max(0, Math.floor((tick - radius) / 3)),
    to = Math.min(record.length, Math.floor((tick + radius) / 3) + 1)
  const index = record.journal(),
    history = []
  for (let i = from; i < to; i += 300) {
    const { actions, events, states, offsets } = record.decisions(i, Math.min(to - i, 300))
    for (let j = 0; j < actions.length; j++) {
      const { team, tick } = states[j],
        p = team[seat]
      const faults = fallbackAt(index, seat, tick)
      const resolved = events
        .slice(offsets[j], offsets[j + 1])
        .filter(
          (e) =>
            e.agent === seat ||
            e.partner === seat ||
            e.sources?.includes(seat) ||
            e.to === seat ||
            e.crew?.[seat] ||
            e.from === seat ||
            ['phase', 'stage', 'boss', 'wipe', 'collapse', 'victory'].includes(e.kind)
        )
      const row = {
        tick,
        pos: xy(p),
        hp: p.hp,
        shield: p.shield,
        energy: p.energy,
        stability: p.stability,
        kits: p.kits,
        busy: p.busy,
        protection: p.protection,
        stagger: p.stagger,
        guard: p.guard,
        cast: p.cast,
        order: actions[j][seat],
        fallback: faults,
        events: resolved.map((e) => ({
          ...e,
          ...(e.source != null || e.storm ? { machine: source(index, e) } : {}),
        })),
      }
      history.push(row)
    }
  }
  return history
}

function summary(report, slot) {
  const { profile, seed, boss, classes, score, outcome, stage, ticks, periods, checksum } = report
  console.log(`${profile}  seed ${seed}  ${boss}  ${classes.join(' / ')}`)
  console.log(`${clock(ticks)}  ${outcome} during ${stage}  score ${score}  checksum ${checksum}`)
  console.log('stage       start    span   all ≤30m  max gap   sites  machine')
  for (const p of periods)
    console.log(
      p.stage.padEnd(10),
      clock(p.start).padStart(6),
      String(p.seconds).padStart(7),
      String(p.allNear).padStart(8) + 's',
      String(p.maxSpread).padStart(6) + 'm',
      String(p.cleared.length).padStart(6),
      p.machine || ''
    )
  for (const i of slot == null ? pilots : [slot]) {
    const status = report.players[i].stats,
      n = report.network?.[i]
    console.log(
      `\nSeat ${i}   ${classes[i]}   ${status.revives} restarts   ${status.recalls ?? 0} recalls   ${status.reboots ?? 0} auto reboots   ${status.supplied ?? 0} kits handed off   ${status.couplings ?? 0} couplings   ${status.ally_repairs} ally repairs   ${status.ally_prevented} ally protection`
    )
    if (n)
      console.log(
        `${n.actions} actions   ${n.timeouts} timeouts   ${n.illegal} illegal   ${n.invalid} invalid   ${n.p95_us}µs p95`
      )
    const causes = {},
      patterns = {},
      trouble = [],
      defence = {}
    console.log('stage       dealt   lost   restored    alone  low E   longest quiet stop')
    for (const p of periods) {
      const s = p.seats[i]
      for (const [key, d] of Object.entries(s.from)) add(causes, key, d)
      for (const group of Object.values(s.threats)) {
        for (const k of ['hits', 'committedHits', 'belowReserve', 'evadeCooling', 'evadeAvailable'])
          add(defence, k, group[k])
      }
      for (const [key, d] of Object.entries(s.patterns)) add(patterns, key, d)
      const st = s.stops.toSorted((a, b) => b.seconds - a.seconds)[0]
      if (st?.directed > 0.75 && p.stage !== 'prepare') trouble.push(st)
      console.log(
        p.stage.padEnd(10),
        String(s.damage).padStart(6),
        String(s.taken).padStart(6),
        String(s.heal).padStart(9),
        String(s.isolated).padStart(7) + 's',
        String(s.exhausted).padStart(6) + 's',
        st ? `${st.seconds}s at ${clock(st.tick)} (${st.pos.join(', ')})` : ''
      )
    }
    if (defence.hits)
      console.log(
        `Before ${defence.hits} machine hits   ${defence.committedHits} committed   ${defence.belowReserve} below evade cost   ${defence.evadeCooling} evade cooling   ${defence.evadeAvailable} evade ready`
      )
    console.log(
      'Top losses   ' +
        Object.entries(causes)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 4)
          .map(([m, v]) => m + ' ' + v)
          .join(' · ')
    )
    console.log(
      'Attack losses   ' +
        Object.entries(patterns)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .map(([m, v]) => m + ' ' + v)
          .join(' · ')
    )
    for (const { tick, directed } of trouble)
      console.log(
        `Inspect route at tick ${tick} • ${Math.round(directed * 100)}% of orders requested movement`
      )
    for (const p of periods)
      for (const d of p.seats[i].downs) {
        const t = d.cast ?? (d.busy ? 'recovery' : d.op)
        console.log(
          `${clock(d.tick)}  shutdown at tick ${d.tick} by ${d.source}${d.pattern ? ` ${d.pattern}/${d.shape} #${d.hazard}` : ''} • order at ${d.issued} • ${t}, ${d.energy} energy (evade costs ${d.evadeCost}), ${d.kits} kits • ${d.allies.map((q) => 'seat ' + q.seat + ' ' + q.metres + 'm').join(', ') || 'last pilot'}`
        )
      }
  }
  console.log(
    '\nAlone means no live partner within 30 m. Quiet stops last at least 8 s inside 5 m without a combat or inventory action. Times are simulated.'
  )
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { values: v, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      json: { type: 'boolean' },
      seat: { type: 'string' },
      tick: { type: 'string' },
      radius: { type: 'string', default: '60' },
    },
  })
  const seat = v.seat == null ? null : Number(v.seat)
  if (
    !positionals.length ||
    (seat != null && !pilots.includes(seat)) ||
    (v.tick != null && ![v.tick, v.radius].every((n) => /^\d+$/.test(n)))
  )
    throw Error('Supply replay(s) [--seat 0|1|2] [--tick N --radius N] [--json]')
  for (const file of positionals) {
    const record = await openEpisode(file)
    if (v.tick != null) {
      const rows = inspect(record, seat ?? 0, Number(v.tick), Number(v.radius))
      if (v.json) console.log(JSON.stringify({ file, seat: seat ?? 0, history: rows }))
      else
        for (const r of rows)
          console.log(
            `${String(r.tick).padStart(5)}   ${r.pos.join(',').padStart(15)}  HP ${String(r.hp).padStart(3)}  E ${String(r.energy).padStart(3)}  idle in ${String(r.busy).padStart(2)}  protected ${String(r.protection).padStart(2)}   ${r.fallback || r.cast || r.order.op}   ${r.events.map((e) => [e.kind, e.amount, e.machine, e.pattern, e.shape, e.hazard ? '#' + e.hazard : ''].filter((x) => x != null).join(' ')).join(' · ')}`
          )
    } else {
      const report = analyse(record)
      if (v.json) console.log(JSON.stringify({ file, ...report }))
      else summary(report, seat)
    }
  }
}
