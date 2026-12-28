// Validate every public world and every recorded action of a set of
// complete SDK episodes with the author-facing JSON schemas.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { openEpisode } from '../tools/episode-reader.mjs'
import Ajv from 'ajv/dist/2020.js'

const ajv = new Ajv({ strict: false, validateSchema: true, inlineRefs: false })
async function compile(name) {
  const text = await readFile(new URL('../docs/' + name + '.schema.json', import.meta.url))
  return ajv.compile(JSON.parse(text))
}
const message = await compile('messages')
const result = await compile('results')
const order = await compile('actions')
const keys = new Map(),
  events = new Set(),
  stages = new Set(),
  machines = new Set(),
  actions = new Set(),
  shapes = new Set()
const files = process.argv.slice(2)
assert(files.length, 'Supply recording paths')
let frames = 0,
  ops = 0,
  liveZone = 0
for (const file of files) {
  const ep = await openEpisode(file, { commands: true })
  const check = (validator, v, i) => {
    if (validator(v)) return
    const errors = validator.errors.filter((e) => e.keyword !== 'enum' && e.keyword !== 'oneOf')
    console.error(file, i, errors.map((e) => [e.instancePath, e.message, e.params]).slice(-14))
    throw Error('Schema mismatch')
  }
  check(result, ep.results, ep.length)
  const info = ep.info
  for (let i = 0; i <= ep.length; i++) {
    const world = ep.seek(i)
    frames++
    if (i < ep.length) {
      check(
        message,
        { type: 'observation', v: 1, slot: i % 3, last: null, world, info: i === 0 ? info : undefined },
        i
      )
      for (const action of ep.actions[i]) {
        check(order, { tick: i * 3, action }, i)
        actions.add(action.op)
        ops++
      }
    } else check(message, { type: 'final', world, results: ep.results, info }, i)
    stages.add(world.stage)
    for (const p of world.team) if (p.zone) liveZone++
    for (const e of world.events) events.add(e.kind)
    for (const enemy of world.enemies) machines.add(enemy.kind)
    for (const h of world.hazards) shapes.add(h.pattern)
    if (!keys.has(world.stage)) keys.set(world.stage, 0)
    keys.set(world.stage, keys.get(world.stage) + 1)
  }
  console.log('Verified', file, ep.results.profile, ep.results.outcome, ep.length, 'decisions')
}
console.log(
  JSON.stringify({
    episodes: files.length,
    frames,
    ops,
    liveZone,
    stages: Object.fromEntries(keys),
    events: events.size,
    patterns: shapes.size,
    actions: [...actions].sort(),
    machines: [...machines].sort((a, b) => a - b),
  })
)
