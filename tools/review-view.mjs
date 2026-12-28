// Embedded in evidence/index.html. All plots are calculated from the local run records.
const get = (key) => document.getElementById(key)
const data = JSON.parse(get('evidence').textContent)
const { names } = data
const local = location.hostname === '127.0.0.1' && location.pathname === '/review/'
const root = local ? location.origin : 'http://127.0.0.1:8077'
const replay = (key, params = {}) =>
  root + '/?replay=/samples/sample-' + key + '&' + new URLSearchParams(params)
const nf = (value) => value.toLocaleString('en-GB')
const pad = (n) => String(n).padStart(2, '0')
const clock = (seconds) => Math.floor(seconds / 60) + ':' + pad(Math.floor(seconds % 60))
const text = (id, value) => {
  get(id).textContent = value
}
const link = (id, value) => {
  get(id).href = value
}
function el(type, label, cls) {
  const node = document.createElement(type)
  if (label != null) node.textContent = label
  if (cls) node.className = cls
  return node
}
function facts(id, rows) {
  get(id).replaceChildren(
    ...rows.map(([title, value]) => {
      const box = el('div')
      box.append(el('dt', title), el('dd', value))
      return box
    })
  )
}

text('title', names.title)
text('sdk', '04   /   Coworld ' + data.sdk)
text('digest', data.manifest)
text(
  'checks',
  data.verified +
    ' checks passed on this computer. The accelerated fixture exercises the full sequence with shortened encounters.'
)
if (local) {
  link('home', '/')
  link('gallery', '/gallery/')
  link('paired', '/study/')
  link('paths', '/routes')
  text(
    'hint',
    'The film follows six installations in selected episodes. Use the controls to enter any scene in the full replay.'
  )
}

function pager(select, left, right) {
  for (const [id, direction] of [
    [left, -1],
    [right, 1],
  ]) {
    get(id).onclick = () => {
      select.selectedIndex =
        (select.selectedIndex + direction + select.options.length) % select.options.length
      select.dispatchEvent(new Event('change'))
    }
  }
}

const film = get('film'),
  scenes = get('scenes')
for (const row of data.cuts) scenes.add(new Option(clock(row.start_frame / data.rate) + '    ' + row.title))
function mark(i) {
  const shot = data.cuts[i]
  scenes.selectedIndex = i
  const camera = { seat: shot.seat, view: 'track', at: shot.at }
  if (shot.yaw != null) camera.pose = [shot.yaw, shot.pitch, shot.zoom].join(',')
  link('inside', replay(shot.take, camera))
}
function sync() {
  const frame = Math.max(0, Math.floor(film.currentTime * data.rate + 0.01))
  const index = data.cuts.findLastIndex((r) => r.start_frame <= frame)
  if (index >= 0 && index !== scenes.selectedIndex) mark(index)
}
film.addEventListener('timeupdate', sync)
film.addEventListener('seeked', sync)
scenes.onchange = () => {
  const i = scenes.selectedIndex
  mark(i)
  film.currentTime = data.cuts[i].start_frame / data.rate
  film.play().catch(() => {})
}
mark(0)
film.src = 'expedition.mp4'
pager(scenes, 'back', 'next')

const cases = get('cases')
const stages = Object.keys(names.stages)
const descriptions = [
  'Gather supplies',
  'Meet the first machine',
  'Make final upgrades',
  'Survive the closure',
  'Recover and equip',
  'Enter the installation',
]
const profile = {
  fixture: 'short fixture',
  agent: 'accelerated',
  compact: 'compact · real time',
  local: 'local · real time',
}
const outcomes = { collapse: 'Clock expired', wipe: 'Team wipe', victory: 'Victory' }
const details = {
  'vault-solo':
    'Same seed and classes as the coordinated vault run. The three pilots use independent planning.',
  separate: 'An external Python starter and a JavaScript escort fly beside a Crew pilot.',
  'long-js': 'A long encounter selected to check a JavaScript pilot’s memory use.',
  compact:
    'A scripted browser drives one Ranger with keyboard commands. Two independent containers play beside it.',
  local:
    'The full real-time profile runs locally. One scripted keyboard player joins two independent containers.',
  interrupt:
    'One seat sends invalid orders, responds late, disconnects and rejoins. Check its fallback count.',
  silent: 'The middle pilot remains connected and never sends an order.',
  delay: 'One pilot delays replies to exercise the deadline. Every other rule is unchanged.',
  fixture:
    'This short scenario checks the package and protocol. It uses abbreviated days and lower durability.',
}
for (const [name, keys] of Object.entries(data.groups)) {
  const opt = el('optgroup')
  opt.label = name
  for (const key of keys) {
    const r = data.runs.find((q) => q.name === key)
    const title = r.title || names.enemies[32 + r.boss]
    opt.append(new Option(title, key))
  }
  cases.append(opt)
}
const moment = get('moment')
pager(moment, 'prev-moment', 'next-moment')
function indexMoments(run, key) {
  const seat = (n) => pad(n + 1) + ' ' + names.classes[run.team[n].kind]
  const rows = run.moments.map((e) => {
    const from = e.agent != null ? seat(e.agent) : ''
    const to = e.to != null ? seat(e.to) : ''
    const what = {
      phase: names.enemies[e.enemy] + ' · Phase II',
      transfer: from + ' gave ' + names.gear[e.item] + ' to ' + to,
      exchange: from + ' and ' + to + ' swapped ' + names.gear[e.item] + ' for ' + names.gear[e.received],
      supply: from + ' sent a kit to ' + to,
      revive: from + ' restarted ' + to,
      down: from + ' shut down',
      sever: from ? from + ' cut the clamp cable' : 'Clamp cable cut',
      tether: from + ' caught by the cable',
      absorb: from + ' shielded ' + to + ' for ' + e.amount,
      block: from + ' blocked ' + e.amount + ' for ' + to,
      heal: from + ' repaired ' + to + ' for ' + e.amount,
    }[e.kind]
    return new Option(clock(e.tick / 30) + '   ·   ' + what)
  })
  moment.replaceChildren(...rows)
  moment.onchange = () => {
    const e = run.moments[moment.selectedIndex]
    const focus = { seat: e.agent ?? 0, view: e.agent == null ? 'director' : 'track' }
    link('runup', replay(key, { ...focus, tick: Math.max(0, e.tick - 105) }))
    link(
      'decision',
      replay(key, {
        ...focus,
        tick: Math.max(0, e.tick - 1),
        trace: e.kind === 'down' ? 'risk' : e.kind === 'phase' ? 'recent' : 'team',
      })
    )
  }
  if (!rows.length) throw Error('No marked event in ' + run.name)
  const rescue = run.moments.findIndex((e) => e.kind === 'revive')
  moment.selectedIndex =
    rescue >= 0
      ? rescue
      : Math.max(
          0,
          run.moments.findIndex((e) => e.kind !== 'phase')
        )
  moment.onchange()
}
function selectRun() {
  const name = cases.value
  const run = data.runs.find((r) => r.name === name)
  const key = 'run-' + name
  indexMoments(run, key)
  text('target', names.enemies[32 + run.boss])
  text('label', profile[run.profile] + '   ·   Seed ' + run.seed + '   ·   Level ' + run.level)
  get('outcome').classList.toggle('loss', run.outcome !== 'victory')
  text('outcome', outcomes[run.outcome] || run.outcome)
  facts('summary', [
    ['Team score', run.score.toFixed(4)],
    ['Simulated', clock(run.ticks / 30)],
    ['CLI elapsed', clock(run.clock)],
    ['Speed', (run.ticks / (30 * run.clock)).toFixed(2) + '×'],
  ])
  get('segments').replaceChildren()
  get('steps').replaceChildren()
  stages.forEach((stage, i) => {
    const duration = run.periods[i]
    const segment = el(duration ? 'a' : 'div', null, 'step')
    const machine = names.enemies[run.fights[stage]]
    segment.append(el('small', names.stages[stage]), el('div', machine || descriptions[i]))
    segment.append(el('time', duration ? clock(duration / 30) : 'Unreached'))
    if (duration) {
      segment.href = replay(key, { chapter: stage })
      const bar = el('a')
      bar.href = segment.href
      bar.tabIndex = -1
      bar.style.flex = String(duration)
      bar.title = names.stages[stage] + '   ' + clock(duration / 30)
      get('segments').append(bar)
    } else segment.classList.add('skipped')
    get('steps').append(segment)
  })
  get('roster').replaceChildren(
    ...run.team.map((pilot, i) => {
      const tr = el('tr')
      const id = el('th')
      id.scope = 'row'
      id.append(el('span', pad(i + 1), 'num'), names.classes[pilot.kind])
      tr.append(id)
      for (const key of ['sent', 'faults', 'damage', 'repair', 'covered', 'saves', 'down'])
        tr.append(el('td', nf(pilot[key])))
      return tr
    })
  )
  const coverage = data.groups['Encounter coverage'].includes(name)
  const note = coverage
    ? 'Selected to cover distinct night machines and both phases of this final encounter.'
    : name.startsWith('repeat')
      ? 'A repeated seed and crew assignment for checking reproducibility.'
      : 'A fresh default job using three independent Crew containers and a new world seed.'
  text('detail', details[name] || note)
  link('result', 'official/' + name + '/results.json')
  link('verification', 'official/' + name + '/verification.json')
  link('begin', replay(key))
}
const start = new URLSearchParams(location.search).get('run')
cases.value = data.runs.some((r) => r.name === start) ? start : 'agent-1'
selectRun()
cases.onchange = () => {
  selectRun()
  if (local) history.replaceState(null, '', '?run=' + cases.value + '#recordings')
}
pager(cases, 'earlier', 'later')
function bar(title, value, label, limit, cls = '') {
  const row = el('div', null, 'bar ' + cls),
    track = el('div', null, 'track'),
    fill = el('div')
  fill.style.width = Math.min(100, (value / limit) * 100) + '%'
  track.append(fill)
  row.append(el('span', title), track, el('b', label))
  return row
}
const policies = {
  reactive: 'Reactive',
  solo: 'Solo',
  formation: 'Shared route',
  assist: 'Assistance',
  crew: 'Crew',
}
for (const [policy, wins] of Object.entries(data.study.choices)) {
  get('wins').append(
    bar(policies[policy], wins, wins, data.study.blocks, policy === 'crew' ? 'highlight' : '')
  )
}
const diff = data.study.change
const [up, , down] = diff.victory_up_equal_down
const value = (x) => Math.abs(x * 100).toFixed(2)
get('change').append(
  el('strong', 'One changed pilot'),
  el(
    'p',
    'With two partners fixed in each of ' +
      diff.pairs +
      ' pairs, replacing Solo with Crew turned ' +
      up +
      ' losses into wins and ' +
      down +
      ' wins into losses. The gain was ' +
      value(diff.wins.mean) +
      ' percentage points. The 95% interval across world blocks was ' +
      diff.wins.interval.map(value).join(' to ') +
      '.'
  )
)
const labels = {
  traverse: 'Travel',
  camp: 'Busy camp',
  storm: 'Storm front',
  night: 'First night',
  overview: 'Night overhead',
  return: 'Day two',
  night2: 'Second night',
  entry: 'Introduction',
  final: 'Final fight',
  change: 'Phase change',
  late: 'Second phase',
  fast: 'Replay at 4×',
  cutaway: 'Arena overhead',
}
function performancePanel(k) {
  const { total: t, scenes } = data.rendering[k]
  for (const button of get('rates').children) button.setAttribute('aria-pressed', button.value === k)
  facts('figures', [
    ['FPS', t.fps.toFixed(1)],
    ['P99 interval', t.p99.toFixed(1) + ' ms'],
    ['CPU callback', t.cpu.toFixed(1) + ' ms'],
    ['GPU timer', t.gpu.toFixed(1) + ' ms'],
  ])
  text(
    'renderNote',
    nf(t.slow) +
      ' of ' +
      nf(t.n) +
      ' frames took over 25 ms. CPU and GPU times are means and can overlap. The samples cover active playback after loading and seeking.'
  )
  get('times').replaceChildren(
    ...Object.entries(labels).map(([key, label]) => {
      const n = scenes[key].p95
      return bar(label, n, n.toFixed(1) + ' ms', 1000 / 15, n > 25 ? 'bad' : 'highlight')
    })
  )
}
for (const k of Object.keys(data.rendering)) {
  const button = el('button', k === '2160' ? '4K' : k + 'p')
  button.value = k
  button.onclick = () => performancePanel(k)
  get('rates').append(button)
}
performancePanel('1080')

function spanName(group) {
  if (group === 'all') return 'Complete run'
  if (group === 'deploy') return 'Deployment'
  const [day, part] = group.split('-')
  const title = names.stages[day] ?? day
  const label = {
    storm: 'Closing storm',
    intro: 'Opening fade',
    explore: day === 'prepare' ? '' : 'Travel',
    1: 'Phase I',
    2: 'Phase II',
  }[part]
  return label ? title + ' · ' + label : title
}
const images = get('images')
pager(images, 'before-image', 'after-image')
function livePanel(run) {
  for (const b of get('pacedRates').children) b.setAttribute('aria-pressed', String(b.value === run))
  const input = get('stretch')
  const d = data.live[run]
  const prev = input.value
  input.replaceChildren(new Option('Complete run', 'all'))
  for (const name of Object.keys(d.groups)) {
    if (name !== 'all') input.add(new Option(spanName(name), name))
  }
  if (Object.hasOwn(d.groups, prev)) input.value = prev
  const src = 'official/' + run + '/screens/'
  const captures = Object.entries(d.captures)
  const caption = (key, clip) =>
    ({ all: 'Final report', selection: 'Selection', spectator: 'Global spectator' })[key] ??
    spanName(clip.group)
  images.replaceChildren(
    ...captures.map(
      ([key, clip]) =>
        new Option((clip.tick == null ? '' : clock(clip.tick / 30) + '  ·  ') + caption(key, clip), key)
    )
  )
  const show = (key) => {
    const picture = d.captures[key]
    const label = caption(key, picture)
    images.value = key
    get('liveShot').alt = run + ' input test, ' + label
    get('liveShot').src = src + picture.name
    text(
      'captureLabel',
      'Capture ' + (images.selectedIndex + 1) + ' of ' + captures.length + '   ·   Full size ↗'
    )
    link('capture', src + picture.name)
    get('liveShotReplay').hidden = picture.tick == null
    if (picture.tick != null) {
      const intro = picture.group === 'final-intro'
      text('liveShotReplay', intro ? 'Watch the arrival ↗' : 'Watch this moment ↗')
      link(
        'liveShotReplay',
        replay('run-' + run, {
          seat: 1,
          view: 'track',
          ...(intro ? { chapter: 'final' } : { tick: Math.max(0, picture.tick - 90) }),
        })
      )
    }
    link('spectatorShot', src + d.captures.spectator.name)
  }
  images.onchange = () => {
    input.value = d.captures[images.value].group
    show(images.value)
    timing()
  }
  input.onchange = () => {
    show(input.value === 'all' ? 'all' : captures.find(([, pic]) => pic.group === input.value)[0])
    timing()
  }
  function timing() {
    const v = d.groups[input.value]
    facts('intervals', [
      ['FPS', v.fps.toFixed(2)],
      ['P99 interval', v.p99.toFixed(1) + ' ms'],
      ['Over 25 ms', nf(v.slow)],
      ['Longest', v.peak.toFixed(1) + ' ms'],
    ])
    text(
      'liveNote',
      nf(v.n) +
        ' frames at ' +
        d.sizes.map(([width, height]) => width + ' × ' + height).join(', ') +
        '. The longest recorded gap ended near ' +
        clock(v.tick / 30) +
        ' of game time.' +
        (v.previous == null ? '' : ' The previous frame callback took ' + v.previous.toFixed(1) + ' ms.')
    )
    link(
      'nearby',
      replay('run-' + run, { tick: Math.max(0, Math.floor(v.tick / 3) * 3 - 90), seat: 1, view: 'track' })
    )
  }
  input.onchange()
  link('liveStart', '#recordings')
  get('liveStart').onclick = () => {
    cases.value = run
    selectRun()
    if (local) history.replaceState(null, '', '?run=' + run + '#paced')
  }
}
for (const [key, title] of [
  ['compact', 'Compact'],
  ['local', 'Full length'],
]) {
  const b = el('button', title)
  b.value = key
  b.onclick = () => livePanel(key)
  get('pacedRates').append(b)
}
livePanel('compact')
