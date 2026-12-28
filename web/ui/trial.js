// Replays only. Compute results on an isolated Rust clone. The public
// player socket has no way to access this or any future commands.
import { scrub } from './marks.js'

const options = {
  jump: 'Jump',
  dodge: 'Evade',
  idle: 'Move only',
  repair: 'Repair',
  primary: 'Primary',
  secondary: 'Secondary',
  skill: 'Skill',
  ultimate: 'Ultimate',
}
const directions = { same: 'Recorded', left: 'Left', right: 'Right', reverse: 'Back', brake: 'Still' }
const windows = { 10: '1 s', 20: '2 s', 40: '4 s', 60: '6 s' }
function controls(items, cmd, active) {
  return Object.entries(items)
    .map(
      ([id, label]) =>
        `<button data-cmd="${cmd}" data-val="${id}" aria-pressed="${id === active}">${label}</button>`
    )
    .join('')
}
function vector(a, p, dir) {
  if (dir === 'same') return a.move
  if (dir === 'brake') return [0, 0]
  const [x, z] = Math.hypot(...a.move) > 0.01 ? a.move : p.face
  return dir === 'left' ? [z, -x] : dir === 'right' ? [-z, x] : [-x, -z]
}
function report(v, seat) {
  if (v.rejected)
    return `<div class="refused">Unavailable here · ${scrub(v.rejected.replaceAll('_', ' '))}</div>
    <small>Step back with comma to test an earlier decision.</small>`
  const row = (label, run) => {
    const p = run.team[seat]
    return `<tr><th>${label}</th><td>${p.hp}</td><td>${p.energy}</td><td>${p.taken}</td><td>${p.damage}</td><td>${run.team.reduce((s, x) => s + x.downed, 0)}</td></tr>`
  }
  const skipped = v.trial.team.reduce((s, x) => s + x.idles, 0)
  const first = v.trial.team
    .flatMap((x, i) => (x.first_invalid ? [{ ...x.first_invalid, i }] : []))
    .sort((a, b) => a.tick - b.tick)[0]
  const copy = (run) => `${run.outcome || 'active'} ${run.end}`
  return `<table aria-label="Trial comparison">
    <thead><tr><th>Seat ${seat + 1}</th><th>HP</th><th>Energy</th><th>Taken</th><th>Dealt</th><th title="Team shutdowns in this interval">Downs</th></tr></thead>
    <tbody>${row('Actual', v.recorded)}${row('Trial', v.trial)}</tbody></table>
    <div class="trial-end">Actual · ${copy(v.recorded)} &nbsp; Trial · ${copy(v.trial)}</div>
    ${skipped ? `<small class="refused">${skipped} later ${skipped === 1 ? 'order fell' : 'orders fell'} back to idle. First at ${first.tick}, seat ${first.i + 1} · ${scrub(first.reason.replaceAll('_', ' '))}.</small>` : ''}
    ${v.clipped && !v.trial.outcome ? '<small>Recording ends here. Later survival is unknown.</small>' : ''}`
}
export class OrderTrial {
  op = 'jump'
  dir = 'same'
  steps = '20'
  restore(text) {
    if (!text || text.length > 40) return
    const [op, dir, steps, extra] = text.split(',')
    if (
      extra !== undefined ||
      !Object.hasOwn(options, op) ||
      !Object.hasOwn(directions, dir) ||
      !Object.hasOwn(windows, steps)
    )
      return
    Object.assign(this, { op, dir, steps })
  }
  bookmark() {
    return '&test=' + [this.op, this.dir, this.steps].join(',')
  }
  set(cmd, choice) {
    if (cmd === 'testOp' && Object.hasOwn(options, choice)) this.op = choice
    if (cmd === 'testDir' && Object.hasOwn(directions, choice)) this.dir = choice
    if (cmd === 'testWindow' && Object.hasOwn(windows, choice)) this.steps = choice
  }
  draw(s, a, w) {
    if (!a) return '<div class="trace-empty">Step back to a recorded decision.</div>'
    if (!s.paused) return '<div class="trace-empty">Pause to try one change.</div>'
    const { op, dir } = this
    const action = { op, move: vector(a, w.team[s.slot], dir) }
    const combat = ['primary', 'secondary', 'skill', 'ultimate'].includes(op)
    if (combat) {
      if (a.aim) action.aim = a.aim
      else if (a.target != null && ['primary', 'secondary', 'skill', 'ultimate'].includes(a.op))
        action.target = a.target
    }
    const result = s.rec.trial({ tick: w.tick, seat: s.slot, steps: +this.steps, action })
    return `<div class="trial">
      <div class="ops">${controls(options, 'testOp', op)}</div>
      <div class="dirs">${controls(directions, 'testDir', dir)}</div>
      <div class="dirs horizon" role="group" aria-label="Comparison length"><span>Compare</span>${controls(windows, 'testWindow', this.steps)}</div>
      ${report(result, s.slot)}
      <small>Replay one change for up to ${windows[this.steps]}. Keep later orders if legal. Turns use movement or facing. Downs count the whole team.</small>
      <pre>${scrub(JSON.stringify(action))}</pre>
    </div>`
  }
}
