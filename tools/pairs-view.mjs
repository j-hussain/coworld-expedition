// Self-contained comparison. All numbers come from the original trials.
const $ = (id) => document.getElementById(id)
const data = JSON.parse($('study').textContent)
const offline = location.protocol === 'file:'
const hasRecordings = document.body.hasAttribute('data-recordings')
const params = new URLSearchParams(location.hash.slice(1))
const words = ['Solo', 'Formation', 'Assist', 'Crew', 'Reactive']
const names = words.map((s) => s.toLowerCase())
const places = ['Siege', 'Relays', 'Sphere', 'Drydock', 'Furnaces', 'Vault']
const stages = ['day1', 'night1', 'day2', 'night2', 'prepare', 'final']
const tickets = new Map()
const label = (s) => (s === 'escort' ? 'JavaScript' : words[names.indexOf(s)])
const letter = (i) => 'ABCDEF'[i]
const bossName = (i) => data.enemies[32 + i]
const winner = (r) => r.outcome === 'victory'
const plus = (n, k) => (n < 0 ? '−' : n > 0 ? '+' : '') + Math.abs(n).toFixed(k)
const percent = (n) => (n * 100).toFixed(1) + '%'
const clock = (t) => Math.floor(t / 1800) + ':' + String(Math.floor(t / 30) % 60).padStart(2, '0')
const tone = (n) => (n > 0 ? 'up' : n < 0 ? 'down' : '')
const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const checked = (s, values, initial) => (values.includes(s) ? s : initial)
const selection = (id, initial) => {
  const el = $(id)
  el.value = checked(
    params.get(id),
    Array.from(el.options).map((o) => o.value),
    initial
  )
}
for (const style of names) for (const id of ['left', 'right']) $(id).add(new Option(label(style), style))
$('boss').add(new Option('All installations', 'all'))
for (const b of places.keys()) $('boss').add(new Option(letter(b) + ' · ' + bossName(b), b))
$('brand').textContent = data.title
document.title = data.title + ' · Matched trials'
$('gallery').href = offline ? '../gallery.html' : '/gallery/'
$('home').href = offline ? 'http://127.0.0.1:8077/' : '/'
for (const id of ['boss', 'partners', 'seat']) selection(id, 'all')
selection('left', 'solo')
selection('right', 'crew')
let mixed = params.get('mode') === 'mixed',
  active
let pairs = [],
  groups = []
let when = params.get('at') || 'before'
let jumpInto = params.get('seed')
let requested = params.get('focus')
let position = 0
const key = (r) => r.world + '-' + (r.slot ?? 't')
for (const r of data.rows) {
  const id = key(r)
  if (!tickets.has(id)) tickets.set(id, new Map())
  tickets.get(id).set(r.style, r)
}
const go = (n) => (pairs.length + n) % pairs.length
function choose(changed) {
  if ($('left').value === $('right').value) {
    const other = changed === 'left' ? 'right' : 'left'
    $(other).value = $(changed).value === 'solo' ? 'crew' : 'solo'
  }
  $('mixed').setAttribute('aria-pressed', mixed)
  $('team').setAttribute('aria-pressed', !mixed)
  for (const id of ['partnerLabel', 'seatLabel']) $(id).hidden = !mixed
  for (const id of ['controlLabel', 'changeLabel']) $(id).hidden = mixed
  const left = mixed ? 'solo' : $('left').value
  const right = mixed ? 'crew' : $('right').value
  pairs = []
  const pick = $('boss').value,
    seat = $('seat').value,
    partners = $('partners').value
  for (const t of tickets.values()) {
    const a = t.get(left),
      b = t.get(right)
    if (!a || !b || mixed !== (a.slot !== null)) continue
    if (pick !== 'all' && a.boss !== +pick) continue
    if (mixed && ((seat !== 'all' && a.slot !== +seat) || (partners !== 'all' && a.partners !== partners)))
      continue
    const kind = winner(a) ? (winner(b) ? 'both' : 'loss') : winner(b) ? 'win' : 'neither'
    pairs.push({ a, b, kind })
  }
  pairs.sort((x, y) => x.a.boss - y.a.boss || x.a.world - y.a.world || x.a.slot - y.a.slot)
  const hasThree = mixed && seat === 'all'
  let prior = pairs.findIndex(
    ({ a }) => String(a.seed) === jumpInto && (!mixed || !requested || String(a.slot) === requested)
  )
  if (prior === -1 && active)
    prior = pairs.findIndex(({ a }) => active.seed === a.seed && (!mixed || a.slot === (active.slot ?? 0)))
  if (prior === -1) prior = pairs.findIndex(({ kind }) => kind === 'loss')
  if (prior === -1) prior = pairs.findIndex(({ kind }) => kind === 'win')
  position = Math.max(prior, 0)
  jumpInto = requested = null
  const grouped = new Map()
  for (const [index, { a }] of pairs.entries()) {
    if (!grouped.has(a.world)) grouped.set(a.world, { a, index, items: [] })
    grouped.get(a.world).items.push(pairs[index])
  }
  groups = [...grouped.values()]
  $('explanation').textContent = mixed
    ? 'Change one pilot from Solo to Crew. Hold the other two policies, the three classes and the seed fixed.'
    : 'Change all three pilots from ' +
      label(left) +
      ' to ' +
      label(right) +
      '. Each pair shares a seed, ordered classes and a final installation.'
  const n = pairs.length
  const counts = {}
  for (const k of ['win', 'loss', 'both', 'neither']) counts[k] = pairs.filter((p) => p.kind === k).length
  const sa = pairs.reduce((v, p) => v + p.a.score, 0) / 10000 / n
  const sb = pairs.reduce((v, p) => v + p.b.score, 0) / 10000 / n
  const wa = counts.loss + counts.both,
    wb = counts.win + counts.both
  const flip = (100 * (wb - wa)) / n
  const stat = (title, value, caption, className = '') =>
    '<div><small>' +
    title +
    '</small><div class="figure ' +
    className +
    '">' +
    value +
    '</div><div class="startEnd">' +
    caption +
    '</div></div>'
  $('stats').innerHTML =
    stat(
      'Win rate',
      plus(flip, 2) + ' <span>pp</span>',
      percent(wa / n) + ' → ' + percent(wb / n),
      tone(flip)
    ) +
    stat('Team score', plus(sb - sa, 4), sa.toFixed(4) + ' → ' + sb.toFixed(4), tone(sb - sa)) +
    stat('Wins', wa + ' <span>→</span> ' + wb, 'out of ' + n + ' per side')
  const reference = data.intervals[mixed ? 'mixed' : 'team']
  const full = left === 'solo' && right === 'crew' && n === reference.pairs
  $('uncertainty').textContent = full
    ? '95% paired intervals run from ' +
      reference.wins.interval.map((v) => plus(v * 100, 2)).join(' to ') +
      ' percentage points for wins and ' +
      reference.score.interval.map((v) => plus(v, 4)).join(' to ') +
      ' for score. We resampled whole worlds 5,000 times.'
    : 'Descriptive comparison of ' +
      groups.length +
      ' worlds. The win rate change is in percentage points. A few close outcomes can dominate a small group.'
  $('count').textContent = groups.length + ' seeds · ' + n + ' pairs'
  for (const [id, k, word] of [
    ['nextWin', 'win', ' gained'],
    ['nextLoss', 'loss', ' lost'],
  ]) {
    const btn = $(id)
    btn.querySelector('span').textContent = counts[k] + word + (counts[k] ? ' →' : '')
    btn.disabled = !counts[k]
    btn.onclick = () => {
      for (let i = 1; i <= n; i++)
        if (pairs[go(position + i)].kind === k) {
          show(go(position + i), true)
          break
        }
    }
  }
  $('both').textContent = counts.both + ' won both'
  $('neither').textContent = counts.neither + ' lost both'
  $('how').textContent =
    (hasThree
      ? 'Each seed has three strips, one per changed seat, starting at the top. '
      : 'Each mark is one world. ') +
    'Choose a mark or use the arrow keys. Gained and lost jump to reversals.'
  const grid = $('matrix')
  grid.replaceChildren()
  for (const [b, place] of places.entries()) {
    const panel = groups.filter((g) => g.a.boss === b)
    if (!panel.length) continue
    const band = document.createElement('div')
    band.className = 'band'
    band.innerHTML =
      '<div class="boss"><span class="mono">' +
      letter(b) +
      '</span>' +
      place +
      '</div><div class="worlds"></div>'
    const targets = band.lastElementChild
    targets.style.gridTemplateColumns = 'repeat(' + panel.length + ', minmax(0,1fr))'
    for (const { a, index, items } of panel) {
      const w = document.createElement('button')
      w.tabIndex = -1
      w.className = 'world' + (hasThree ? ' triple' : '')
      w.id = 'world-' + a.world
      const caption =
        bossName(b) +
        ', seed ' +
        a.seed +
        ', ' +
        items
          .map(
            ({ kind }) => ({ win: 'gained', loss: 'lost', both: 'won both', neither: 'lost both' })[kind]
          )
          .join(', ')
      w.title = caption
      w.setAttribute('aria-label', caption)
      w.innerHTML = items.map(({ kind }) => '<i class="' + kind + '"></i>').join('')
      w.onclick = (e) => {
        const part = hasThree
          ? Math.min(2, Math.max(0, e.detail ? Math.floor((e.offsetY / w.clientHeight) * 3) : active.slot))
          : 0
        show(index + part, true)
      }
      w.onkeydown = (e) => {
        const step = { ArrowLeft: -items.length, ArrowRight: items.length, ArrowUp: -1, ArrowDown: 1 }[
          e.key
        ]
        if (!step) return
        e.preventDefault()
        show(go(position + step))
        grid.querySelector('.current').focus({ preventScroll: true })
      }
      targets.append(w)
    }
    grid.append(band)
  }
  show(position)
}

// Keep links on the launcher's sample route. The page never handles a seat URL.
function locate() {
  const { a, b } = pairs[position]
  when = $('chapter').value
  const routes = $('routes')
  if (hasRecordings) {
    const duet = new URLSearchParams({ a: a.sample, b: b.sample, at: when })
    if (mixed) duet.set('seat', a.slot)
    routes.href = '/routes?' + duet
  } else {
    routes.href = offline ? 'routes.html' : '/routes'
    routes.textContent = 'Example route comparison · siege mech ↗'
  }
  const state = new URLSearchParams()
  if (mixed) state.set('mode', 'mixed')
  for (const id of mixed ? ['partners', 'seat', 'boss'] : ['left', 'right', 'boss']) {
    if ($(id).value !== 'all') state.set(id, $(id).value)
  }
  state.set('seed', a.seed)
  if (mixed) state.set('focus', a.slot)
  state.set('at', when)
  try {
    history.replaceState(null, '', '#' + state)
  } catch {
    // Some offline viewers prohibit history changes. Keep both comparisons usable.
  }
  for (const [id, r] of [
    ['openA', a],
    ['openB', b],
  ]) {
    const btn = $(id)
    btn.textContent = 'Watch ' + label(r.style) + ' ↗'
    const time =
      when === 'before'
        ? 'tick=' + Math.max(0, Math.min(a.ticks, b.ticks) - 360)
        : when === 'start'
          ? 'tick=0'
          : 'chapter=' + when
    if (hasRecordings)
      btn.href = '/?replay=/samples/' + r.sample + '&' + time + '&seat=' + (r.slot ?? 0) + '&trace=team'
  }
}
function show(index, reveal = false) {
  position = index
  const { a, b } = pairs[position]
  active = a
  const prior = document.querySelector('.current')
  if (prior) {
    prior.tabIndex = -1
    prior.removeAttribute('aria-current')
    prior.classList.remove('current')
    prior.querySelector('.active')?.classList.remove('active')
  }
  const cell = $('world-' + a.world)
  cell.classList.add('current')
  cell.tabIndex = 0
  cell.setAttribute('aria-current', 'true')
  cell.children[cell.childElementCount === 1 ? 0 : a.slot].classList.add('active')
  $('seed').textContent = 'Seed ' + a.seed
  $('title').textContent = bossName(a.boss)
  const roles = [...a.classes].map((c, i) => {
    const role = esc(data.classes[c])
    return a.slot === i ? '<strong>' + role + '</strong>' : role
  })
  $('choice').innerHTML =
    roles.join(' · ') +
    (mixed
      ? '<br>Change seat ' +
        (a.slot + 1) +
        ' with ' +
        a.pilots
          .filter((p, i) => i !== a.slot)
          .map(label)
          .join(' and ')
      : '')
  const result = (r) =>
    winner(r)
      ? '<span class="up">Victory</span>'
      : '<span class="down">' +
        (r.outcome === 'wipe' ? 'Wipe' : 'Timeout') +
        '</span><b>' +
        esc(data.stages[r.stage]) +
        '</b>'
  const rows = [
    ['Outcome', result],
    ['Shared score', (r) => (r.score / 10000).toFixed(4)],
    ['Time in play', (r) => clock(r.ticks)],
    ['Team level', (r) => r.level],
    ['Shutdowns', (r) => r.down],
    ['Restarts', (r) => r.restarts],
    ['Gear transfers', (r) => r.gifts],
    ['Ally repairs¹', (r) => r.repaired],
  ]
  if (a.misses || b.misses) rows.push(['Missed replies', (r) => r.misses])
  $('result').innerHTML =
    '<thead><tr><th>Measure</th><th>' +
    label(a.style) +
    '</th><th>' +
    label(b.style) +
    '</th></tr></thead><tbody>' +
    rows
      .map(
        ([name, fn], i) =>
          '<tr' +
          (i ? '' : ' class="result"') +
          '><td>' +
          name +
          '</td><td>' +
          fn(a) +
          '</td><td>' +
          fn(b) +
          '</td></tr>'
      )
      .join('') +
    '</tbody>'
  const select = $('chapter')
  $('caseNav').hidden = $('links').hidden = !hasRecordings
  select.replaceChildren()
  select.add(new Option('12 s before the earlier finish', 'before'))
  select.add(new Option('Deployment', 'start'))
  for (const i of [1, 2, 3, 4, 5]) {
    const ok = (r) => r.lengths[i] > 0
    if (ok(a) && ok(b)) select.add(new Option(data.stages[stages[i]] + ' · stage entry', stages[i]))
  }
  select.value = checked(
    when,
    Array.from(select.options).map((o) => o.value),
    'before'
  )
  $('detail').textContent =
    '¹ Integrity restored to teammates. ' +
    (hasRecordings
      ? 'Links open paused on the team trace. Stage entries align the two fights. The earlier finish option uses the same tick.'
      : 'Recordings open through the local launcher with the original study attached. You can rerun this pair without that archive.')
  const launch = (r, id) => {
    const team = r.pilots.map((p) => (p === 'escort' ? 'examples/js-player/pilot.mjs' : p)).join(',')
    return (
      'python tools/episode.py --profile agent --seed ' +
      r.seed +
      ' --boss ' +
      r.boss +
      ' --classes ' +
      r.lineup +
      ' --styles ' +
      team +
      ' --out "$case_dir/' +
      id +
      '"'
    )
  }
  $('command').textContent = [
    '. tools/env.sh',
    'umask 077',
    'mkdir -p runs',
    'case_dir=$(mktemp -d runs/pair.XXXXXX) && (',
    '  ' + launch(a, 'a') + ' &&',
    '  ' + launch(b, 'b') + ' &&',
    '  echo "$case_dir"',
    ')',
  ].join('\n')
  $('copy').textContent = 'Copy commands'
  locate()
  if (reveal && matchMedia('(max-width:920px)').matches) $('case').scrollIntoView({ block: 'start' })
}
$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('command').textContent)
    $('copy').textContent = 'Copied'
  } catch {
    const range = document.createRange()
    range.selectNodeContents($('command'))
    const set = window.getSelection()
    set.removeAllRanges()
    set.addRange(range)
    $('copy').textContent = 'Selected for copying'
  }
}
for (const id of ['boss', 'seat', 'partners', 'left', 'right']) $(id).onchange = () => choose(id)
$('mixed').onclick = () => {
  mixed = true
  choose()
}
$('team').onclick = () => {
  mixed = false
  choose()
}
$('previous').onclick = () => show(go(position - 1))
$('next').onclick = () => show(go(position + 1))
$('chapter').onchange = locate
choose()
