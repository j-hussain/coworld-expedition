const routeConfig = JSON.parse(document.getElementById('archive').textContent)
const el = (id) => document.getElementById(id)
const { names } = routeConfig
const tint = ['#8feadb', '#f7c57a', '#adc8ff']
const stages = ['day1', 'night1', 'day2', 'night2', 'prepare', 'final']
const chapter = (i) => names.stages[stages[i]]
const TAU = Math.PI * 2
const cap = (x, a, b) => Math.min(Math.max(x, a), b)
const clock = (t) => Math.floor(t / 1800) + ':' + String(Math.floor(t / 30) % 60).padStart(2, '0')
const n2 = (n) => String(n + 1).padStart(2, '0')
const px = (pos) => pos[0] / 100
const py = (pos) => pos[1] / 100
const distance = (a, b) => Math.hypot(px(a) - px(b), py(a) - py(b))
const query = new URLSearchParams(location.search)
const local = routeConfig.example && location.hostname === '127.0.0.1' && location.pathname === '/routes'
let terrain,
  span = 0,
  sec = 0,
  stage = -1,
  play = 0
const views = []
const ctx = (canvas) => canvas.getContext('2d')
const circle = (c, x, y, r) => {
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
}
const stroke = (c, width, color) => {
  c.lineWidth = width
  c.strokeStyle = color
  c.stroke()
}
const line = (c, x, y, u, v, w, color) => {
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(u, v)
  stroke(c, w, color)
}

async function unpack(base64) {
  const compressed = Uint8Array.from(atob(base64), (ch) => ch.charCodeAt(0))
  const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Response(stream).arrayBuffer()
}

function bake(elev) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 960
  const c = ctx(canvas),
    image = c.createImageData(960, 960)
  const base = [
    [56, 77, 87],
    [100, 84, 49],
    [87, 51, 45],
    [50, 72, 69],
  ]
  const alt = (x, y) => elev[cap(y, 0, 480) * 481 + cap(x, 0, 480)] / 10
  for (let y = 0, i = 0; y < 960; y++)
    for (let x = 0; x < 960; x++) {
      const a = x >> 1,
        b = y >> 1
      const h = alt(a, b),
        slope = alt(a - 1, b - 1) - alt(a + 1, b + 1)
      const shade = cap(0.81 + 0.087 * slope + 0.001 * h, 0.51, 1.1)
      const contour = Math.abs(((h + 500) % 5) - 2.5) > 2.28 ? 8 : 0
      const color = h < 0.16 ? [14, 30, 40] : base[+(x >= 480) + 2 * (y >= 480)]
      for (const v of color) image.data[i++] = v * shade + contour
      image.data[i++] = 255
    }
  c.putImageData(image, 0, 0)
  c.translate(480, 480)
  for (let n = -400; n <= 400; n += 100) {
    line(c, n, -480, n, 480, 1, '#c5e0dc19')
    line(c, -480, n, 480, n, 1, '#c5e0dc19')
  }
  for (const [x, y, u, v] of routeConfig.causeways) line(c, x, y, u, v, 4, '#e0d0a752')
  for (const n of routeConfig.bridges) {
    line(c, -24, n, 24, n, 8, '#bfaf8a9c')
    line(c, n, -24, n, 24, 8, '#bfaf8a9c')
  }
  c.fillStyle = '#fff5d5ad'
  c.textAlign = 'center'
  c.font = '38px Georgia,serif'
  for (let i = 0; i < 4; i++) c.fillText(names.regions[i], i % 2 ? 240 : -240, i < 2 ? -421 : 441)
  return canvas
}

function icon(c, kind, x, y, q) {
  c.beginPath()
  switch (kind) {
    case 'camp':
    case 'field': {
      const r = (kind === 'camp' ? 5 : 6) * q
      c.moveTo(x, y - r)
      c.lineTo(x + r, y)
      c.lineTo(x, y + r)
      c.lineTo(x - r, y)
      c.closePath()
      if (kind === 'camp') {
        c.fillStyle = '#f6c688'
        c.fill()
      } else stroke(c, 2 * q, '#fe8e6b')
      break
    }
    case 'station':
      line(c, x - 6 * q, y, x + 6 * q, y, 2.7 * q, '#91d7ca')
      line(c, x, y - 6 * q, x, y + 6 * q, 2.7 * q, '#91d7ca')
      break
    case 'cache':
      c.strokeStyle = '#d3d2bc'
      c.lineWidth = 1.5 * q
      c.strokeRect(x - 3.5 * q, y - 3.5 * q, 7 * q, 7 * q)
      break
  }
}

function timeline(run) {
  let total = 0
  const chapters = run.periods.map((duration, i) => {
    const start = total
    total += duration
    const marker = run.events.find((e) => e[1] === 'storm' && e[0] >= start && e[0] < total)
    return { start, end: total, i, duration, marker }
  })
  const arena = (i) => {
    const prev = i === 1 ? 0 : 2
    const mark = chapters[prev].marker
    if (mark) return mark.slice(2)
    const boss = run.events.find((e) => e[1] === 'boss' && e[0] >= chapters[prev].end)
    return run.profile === 'fixture'
      ? [72, -86]
      : (routeConfig.night[Math.floor((boss?.[2] - 20) / 3)] ?? [0, 0])
  }
  for (const entry of chapters) entry.center = entry.i === 5 ? [0, 0] : arena(entry.i < 2 ? 1 : 3)
  return chapters
}
const latest = (rows, t) => {
  let lo = 0,
    hi = rows.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (rows[mid][0] > t) hi = mid - 1
    else lo = mid
  }
  return lo
}
const recAt = (v, t) => {
  const { run, chapters } = v
  const block =
    chapters.find((row) => row.duration > 0 && t < row.end) || chapters.findLast((row) => row.duration > 0)
  let id = latest(run.samples, t)
  // Do not draw the last pre-transfer position in a new arena.
  if (run.samples[id][0] < block.start && id < run.samples.length - 1) id++
  return { block, id, sample: run.samples[id] }
}

function plotMap(v, t, at, hist) {
  const { run, c } = v
  const { i, center, start, marker } = at.block
  const day = i === 0 || i === 2,
    final = i === 5
  const [xc, yc] = day ? [0, 0] : center
  const range = day ? 960 : final ? 128 : 141
  const q = range / 960
  c.save()
  c.translate(480, 480)
  c.scale(1 / q, 1 / q)
  c.translate(-xc, -yc)
  c.lineCap = 'round'
  c.lineJoin = 'round'
  if (final) {
    c.fillStyle = '#12191e'
    c.fillRect(-64, -64, 128, 128)
    for (const r of [13, 26, 39, 52]) {
      circle(c, 0, 0, r)
      c.fillStyle = '#7b755610'
      c.fill()
      stroke(c, (r === 52 ? 3 : 1.5) * q, r === 52 ? '#cfbb90' : '#e5d9ae35')
    }
    for (let n = 0; n < 8; n++) {
      const x = Math.cos((n * TAU) / 8),
        y = Math.sin((n * TAU) / 8)
      line(c, 0, 0, 52 * x, 52 * y, q, '#e5d9ae30')
    }
  } else {
    c.drawImage(terrain, -480, -480)
    if (day) {
      const cleared = new Set(hist.filter((e) => e[1] === 'clear' && e[0] >= start).map((e) => e[2]))
      for (const [j, [kind, x, y]] of run.sites.entries()) {
        c.globalAlpha = cleared.has(j) ? 0.16 : 0.88
        icon(c, kind, x, y, q * 2)
      }
      c.globalAlpha = 1
      if (marker && t >= marker[0]) {
        const ratio = cap(1 - (t - marker[0]) / run.closing, 0, 1)
        const radius = 45 + ((run.profile === 'fixture' ? 110 : 1220) - 45) * ratio * ratio
        circle(c, ...center, radius)
        stroke(c, 4, '#e09773')
        c.rect(-480, -480, 960, 960)
        c.fillStyle = '#4817279f'
        c.fill('evenodd')
      }
    } else {
      c.fillStyle = '#101b2199'
      c.fillRect(xc - 71, yc - 71, 142, 142)
    }
    if (!day || marker) {
      c.setLineDash([10 * q, 9 * q])
      circle(c, ...center, 45)
      stroke(c, 3 * q, '#f7cf8f')
      c.setLineDash([])
    }
  }
  const trail = +el('trails').value
  const from = trail ? Math.max(t - 30 * trail, start) : start
  const focus = +el('focus').value
  for (const seat of [1, 2, 3].sort((a, b) => +(a === focus) - +(b === focus))) {
    const color = tint[seat - 1]
    const emphasized = !focus || seat === focus
    let prev = null
    c.beginPath()
    for (let n = latest(run.samples, from); n <= at.id; n++) {
      const row = run.samples[n],
        p = row[seat]
      if (row[0] < from) continue
      if (!prev || distance(p, prev) > 28) c.moveTo(px(p), py(p))
      else c.lineTo(px(p), py(p))
      prev = p
    }
    c.globalAlpha = emphasized ? (day ? 0.78 : 0.5) : 0.18
    stroke(c, q * 6, '#050a0c')
    stroke(c, q * (focus === seat ? 5.25 : 3.4), color)
  }
  c.globalAlpha = 1
  for (const [tick, kind, agent, , ux, uy] of hist) {
    if (kind !== 'down' || tick < from || (focus && agent !== focus - 1)) continue
    const p = run.samples[latest(run.samples, tick)][agent + 1]
    const x = ux ?? px(p),
      y = uy ?? py(p),
      s = 8 * q
    for (const n of [-1, 1]) {
      line(c, x - s, y - n * s, x + s, y + n * s, 7 * q, '#0f141a')
      line(c, x - s, y - n * s, x + s, y + n * s, 4 * q, '#fd7956')
    }
  }
  for (const seat of [1, 2, 3].sort((a, b) => +(a === focus) - +(b === focus))) {
    const p = at.sample[seat]
    const x = px(p),
      y = py(p)
    circle(c, x, y, 16 * q)
    c.fillStyle = p[2] > 0 ? tint[seat - 1] : '#ff7552'
    c.fill()
    stroke(c, 3 * q, '#101718')
    c.textAlign = 'center'
    c.fillStyle = '#0e1719'
    c.font = 'bold ' + 21 * q + 'px system-ui'
    c.fillText(seat, x, y + 7.2 * q)
  }
  c.restore()
}

function describe([, kind, id, other], run) {
  const name = () => names.classes[run.classes[id]]
  const target = () => names.classes[run.classes[other]]
  const place = () =>
    ({ camp: 'Camp', field: 'Field boss', patrol: 'Patrol', cache: 'Cache', station: 'Station' })[
      run.sites[id]?.[0]
    ] ?? 'Site'
  switch (kind) {
    case 'clear':
      return place() + ' ' + id + ' cleared'
    case 'level':
      return 'Reached level ' + id
    case 'storm':
      return 'Front closing'
    case 'down':
      return 'Pilot ' + n2(id) + ' down · ' + (other === -1 ? 'Storm' : (names.enemies[other] ?? 'Impact'))
    case 'revive':
      return name() + ' restarted pilot ' + n2(other)
    case 'reboot':
      return name() + ' rebooted'
    case 'recover':
      return 'Supply recovered'
    case 'boss':
      return names.enemies[id] ?? 'Major encounter'
    case 'phase':
      return 'Phase II · ' + (names.enemies[id] ?? 'Major encounter')
    case 'transfer':
      return name() + ' gave equipment to ' + target()
    case 'dispatch':
      return 'Supply in transit'
    case 'recall':
      return name() + ' recalled pilot ' + n2(other)
    case 'salvage':
      return 'Salvage recovered'
  }
}
function lane(r, label, ticket) {
  const article = el('side').content.firstElementChild.cloneNode(true)
  const f = (s) => article.querySelector(s)
  const v = {
    run: r,
    chapters: timeline(r),
    downs: r.events.filter((e) => e[1] === 'down').map((e) => e[0]),
    article,
    c: ctx(f('.map')),
    f,
    ticket,
  }
  f('h2').textContent = label
  f('.map').setAttribute('aria-label', label + ' pilot routes')
  f('.identity').textContent =
    'Seed ' +
    r.seed +
    '  ·  ' +
    names.enemies[r.boss + 32] +
    '  ·  ' +
    { wipe: 'Wipe', victory: 'Victory', collapse: 'Timeout' }[r.success] +
    '  ' +
    r.score.toFixed(4)
  f('.moves a').hidden = !ticket
  for (const [i, k] of r.classes.entries()) {
    const div = document.createElement('div')
    div.style.setProperty('--c', tint[i])
    const b = document.createElement('b')
    b.textContent = n2(i) + ' ' + names.classes[k]
    const bar = document.createElement('i')
    bar.append(document.createElement('em'))
    div.append(b, bar, document.createElement('span'))
    f('.crew').append(div)
  }
  const jump = (dir) => {
    const now = v.start + sec
    const to = dir < 0 ? v.windows.findLast((t) => t < now) : v.windows.find((t) => t > now)
    if (to != null) {
      pause()
      display(to - v.start)
    }
  }
  f('.prev').onclick = () => jump(-1)
  f('.next').onclick = () => jump(1)
  document.querySelector('.two').append(article)
  views.push(v)
}
function display(t) {
  sec = cap(Math.round(t), 0, span)
  el('slider').value = sec
  el('times').textContent = clock(sec) + ' / ' + clock(span)
  el('slider').setAttribute('aria-valuetext', clock(sec))
  for (const v of views) {
    const { run, f } = v
    const idx = Math.min(v.start + sec, v.end)
    const at = recAt(v, idx)
    const hist = run.events.filter((e) => e[0] <= idx)
    const count = (kind) => hist.reduce((s, e) => s + Number(e[1] === kind), 0)
    plotMap(v, idx, at, hist)
    const last = hist.at(-1)
    const tip =
      idx === run.ticks
        ? 'Run complete'
        : idx === v.end
          ? 'Stage complete'
          : at.block.i === 5
            ? 'Final arena'
            : at.block.marker && idx >= at.block.marker[0]
              ? 'Front closing'
              : ''
    f('.status').textContent = tip
    f('.digits').textContent = chapter(at.block.i) + '  ·  ' + clock(idx)
    const players = at.sample.slice(1)
    const farthest = Math.max(
      distance(players[0], players[1]),
      distance(players[0], players[2]),
      distance(players[2], players[1])
    )
    const level = hist.findLast((e) => e[1] === 'level')?.[2] ?? 1
    const fields = [
      ['Level', level],
      ['Spread', Math.round(farthest) + ' m'],
      ['Downs', count('down')],
      ['Restarts', count('revive')],
    ]
    f('.facts').innerHTML = fields
      .map(([k, value]) => '<span>' + k + ' <b>' + value + '</b></span>')
      .join('')
    for (const [i, row] of [...f('.crew').children].entries()) {
      const [, , hp, max, kits] = players[i]
      row.querySelector('em').style.width = cap((hp / max) * 100, 0, 100) + '%'
      row.querySelector('span').textContent =
        (hp > 0 ? hp + '/' + max : 'Down') + ' · ' + kits + (kits === 1 ? ' kit' : ' kits')
    }
    const stamp = document.createElement('small')
    const action = document.createElement('span')
    stamp.textContent = clock(last?.[0] ?? 0)
    action.textContent = last ? describe(last, run) : 'Deployed'
    action.className = last?.[1] === 'down' ? 'hot' : last?.[1] === 'revive' ? 'cold' : ''
    f('.event').replaceChildren(stamp, action)
    f('.prev').disabled = !v.windows.some((x) => x < v.start + sec)
    f('.next').disabled = !v.windows.some((x) => x > v.start + sec)
    if (v.ticket)
      f('.moves a').href =
        '/?replay=/samples/' +
        v.ticket +
        '&tick=' +
        idx +
        '&seat=' +
        Math.max(0, +el('focus').value - 1) +
        '&trace=team'
  }
}

function strip() {
  const c = ctx(el('track')),
    w = (el('track').width = Math.round(el('track').clientWidth * 2)),
    h = (el('track').height = 60)
  for (const [i, v] of views.entries()) {
    const y = (i * h) / 2
    for (const p of v.chapters) {
      const start = Math.max(p.start, v.start),
        end = Math.min(p.end, v.end)
      if (start >= end) continue
      const x = ((start - v.start) * w) / span
      c.fillStyle = ['#5d6354', '#344763', '#76654d', '#414465', '#427675', '#7b4b40'][p.i]
      c.fillRect(x, y, ((end - start) * w) / span - 1, h / 2 - 3)
      if (p.marker) {
        const b = ((p.marker[0] - v.start) * w) / span
        c.fillStyle = '#dd784d7a'
        c.fillRect(b, y, ((p.end - p.marker[0]) * w) / span, h / 2 - 3)
      }
    }
    for (const t of v.windows) {
      const x = ((t - v.start) * w) / span
      line(c, x, y, x, y + h / 2 - 3, 5, '#202126')
      line(c, x, y, x, y + h / 2 - 3, 3, '#ffb090')
    }
  }
}

function setStage(id, at = 0) {
  pause()
  stage = id
  el('stage').value = String(id)
  span = 0
  for (const v of views) {
    const row = v.chapters[id]
    v.start = row?.start ?? 0
    // Keep the last decision on this side of a stage boundary.
    v.end = row && row.end !== v.run.ticks ? Math.max(row.start, row.end - 1) : (row?.end ?? v.run.ticks)
    v.windows = v.downs.filter((t) => t >= v.start && t <= v.end)
    span = Math.max(span, v.end - v.start)
  }
  el('slider').max = span
  strip()
  display(at)
  const mode =
    stage < 0
      ? 'Full expedition compares the same elapsed time in both runs.'
      : chapter(stage) + ' aligns the two stage entries. The shorter side holds its last frame.'
  el('note').textContent =
    mode +
    ' The bars show the two runs, with orange marks for shutdowns. Spread is the largest distance between any two pilots, including disabled ones. Night and final maps zoom into the arena.'
}

function pause() {
  if (play) cancelAnimationFrame(play)
  play = 0
  el('play').textContent = 'Play'
}
function toggle() {
  if (play) {
    pause()
    return
  }
  if (sec >= span) display(0)
  let previous = performance.now(),
    elapsed = sec
  const step = (now) => {
    elapsed += Math.min(100, now - previous) * 0.03 * Number(el('rate').value)
    previous = now
    if (Math.round(elapsed) !== sec) display(elapsed)
    if (sec >= span) pause()
    else play = requestAnimationFrame(step)
  }
  el('play').textContent = 'Pause'
  play = requestAnimationFrame(step)
}
function bind() {
  el('play').onclick = toggle
  el('stage').onchange = () => setStage(+el('stage').value)
  el('slider').oninput = (e) => {
    pause()
    display(+e.target.value)
  }
  for (const id of ['trails', 'focus']) el(id).onchange = () => display(sec)
  addEventListener('resize', strip)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause()
  })
  addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.target.matches('select,button,a')) return
    if (e.code === 'Space') {
      e.preventDefault()
      toggle()
    }
    if (['ArrowRight', 'ArrowLeft'].includes(e.code)) {
      e.preventDefault()
      pause()
      display(sec + (e.code === 'ArrowRight' ? 30 : -30))
    }
  })
}
function matched() {
  const keys = [query.get('a'), query.get('b')]
  const parsed = keys.map((s) =>
    /^sample-p([0-9]{4})-([012t])-(solo|reactive|crew|formation|assist)$/.exec(s)
  )
  const [a, b] = parsed
  if (!a || !b || keys[0] === keys[1] || a[1] !== b[1] || a[2] !== b[2])
    throw Error('Choose a matched pair in the trial index.')
  return parsed.map(([ticket, , group, policy]) => ({
    ticket,
    label:
      (group === 't' ? 'Team' : 'Pilot ' + (+group + 1)) +
      ' · ' +
      policy[0].toUpperCase() +
      policy.slice(1),
    group,
    policy,
  }))
}
async function begin() {
  el('brand').textContent = routeConfig.names.title + ' · Route study'
  document.title = routeConfig.names.title + ' · Compare routes'
  terrain = bake(new Int16Array(await unpack(routeConfig.landscape)))
  const live = local && query.has('a')
  const entries = live ? matched() : null
  let datasets
  if (live) {
    // The study loader uses the shipped read-only parser. Load sequentially
    // so the two complete playback engines need not coexist.
    datasets = []
    for (const entry of entries) datasets.push(await globalThis.studyReplay(entry.ticket))
  } else datasets = JSON.parse(new TextDecoder().decode(await unpack(routeConfig.data)))
  if (routeConfig.example) {
    el('back').hidden = false
    const state = new URLSearchParams({ seed: datasets[0].seed })
    if (!live || entries[0].group !== 't') {
      state.set('mode', 'mixed')
      state.set('focus', entries?.[0]?.group ?? '0')
    } else {
      state.set('left', entries[0].policy)
      state.set('right', entries[1].policy)
    }
    el('back').href = (local ? '/study/' : 'compare.html') + '#' + state
    if (local) {
      el('home').hidden = false
      el('home').href = '/'
    }
  }
  const tags = routeConfig.example ? ['Pilot 1 · Solo', 'Pilot 1 · Crew'] : ['Run A', 'Run B']
  for (const [i, r] of datasets.entries()) lane(r, entries?.[i].label ?? tags[i], entries?.[i].ticket)
  for (let i = 0; i < 6; i++)
    if (views.every((v) => v.run.periods[i] > 0)) el('stage').add(new Option(chapter(i), i))
  el('status').hidden = true
  document.querySelector('main').hidden = false
  const focus = query.get('seat')
  if (live && /^[012]$/.test(focus)) el('focus').value = String(+focus + 1)
  const at = live ? query.get('at') : 'start'
  const chapterIndex = stages.indexOf(at)
  const same = at === 'before' ? Math.max(0, Math.min(...datasets.map((d) => d.ticks)) - 360) : 0
  setStage(chapterIndex >= 0 && datasets.every((r) => r.periods[chapterIndex]) ? chapterIndex : -1, same)
  bind()
}
begin().catch((e) => {
  el('status').hidden = false
  el('status').textContent = 'Could not load these routes. ' + e.message
})
