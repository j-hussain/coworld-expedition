// The private local launcher stays in the tab that owns the user's display,
// audio and keyboard settings. Only the WebSocket needs to change port.
// Coworld supplies its own player and global pages and never uses these paths.
const local = document.body.dataset.launch === 'local' && location.hostname === '127.0.0.1'
const recording = document.body.dataset.launch === 'review' && location.hostname === '127.0.0.1'
const valid = /^[0-9]{8}-[0-9]{6}-[0-9a-f]{8}$/
const sample = /^sample-[a-z0-9-]{1,24}$/
const active = 'expedition.launching'
const roster = 'expedition.choices'

function store(key, value) {
  try {
    if (value) sessionStorage.setItem(key, JSON.stringify(value))
    else sessionStorage.removeItem(key)
  } catch {
    /* Session storage is optional in an embedded client. */
  }
}
function read(key) {
  try {
    return JSON.parse(sessionStorage.getItem(key))
  } catch {
    return null
  }
}

function attach(s, entry) {
  if (!local || !valid.test(entry?.key)) throw Error('Invalid expedition link')
  const source = new URL(entry.url)
  if (
    source.protocol !== 'http:' ||
    source.hostname !== '127.0.0.1' ||
    !source.port ||
    !['/client/player', '/client/global'].includes(source.pathname)
  )
    throw Error('Invalid local game address')
  s.kind = source.pathname.endsWith('player') ? 'player' : 'global'
  s.localConnection = source
  s.localReplay = entry.key
  s.returnHome = location.origin + '/'
  s.onFinish = () => store(active, null)
  s.phase = 'loading'
  s.open = ''
  s.autoReady = true
  s.launching = false
  s.menuSeat = 0
  s.selectTab = 'class'
}

export function restore(s) {
  if ((local || recording) && s.kind === 'replay') s.returnHome = location.origin + '/'
  if (!local || s.kind !== 'local') return
  const last = read(roster)
  if (
    last &&
    Array.isArray(last.classes) &&
    last.classes.length === 3 &&
    [...last.classes, last.boss].every((i) => Number.isInteger(i) && i >= 0 && i < 6) &&
    ['compact', 'local'].includes(last.profile) &&
    [0, 1, 2, 3].includes(last.humans) &&
    ['crew', 'solo', 'reactive'].includes(last.style)
  ) {
    for (let key of ['classes', 'boss', 'profile', 'humans', 'style']) s[key] = last[key]
  }
  const key = new URLSearchParams(location.hash.slice(1)).get('join')
  if (valid.test(key)) {
    const entry = read(active)
    if (entry?.key === key && Date.now() - entry.at < 3600000) {
      try {
        attach(s, entry)
        return
      } catch {
        /* The entry is stale. Look for the saved recording. */
      }
    }
    // A reload of the result screen can go straight to the recording.
    store(active, null)
    fetch('/api/runs')
      .then((r) => r.json())
      .then((rows) => {
        if (s.kind === 'local' && rows.some((item) => item.key === key)) watchLocal(key)
      })
      .catch(() => {})
    history.replaceState(null, '', location.pathname + location.search)
  }
}

export async function provision(s) {
  if (!local) throw Error('Local launcher unavailable')
  const { classes, profile, humans, boss, seed, style } = s
  const options = { classes, profile, humans, boss, seed, style }
  const response = await fetch('/api/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(options),
  })
  if (!response.ok) throw Error('Local server could not launch this run')
  const { url, key } = await response.json()
  const entry = { url, key, at: Date.now() }
  attach(s, entry)
  store(roster, options)
  // Only this tab can recover its own seat after a refresh. Tokens stay
  // out of the address bar, archive, links, localStorage and replay file.
  store(active, entry)
  history.replaceState(null, '', location.pathname + location.search + '#join=' + key)
}

export function returnHome(s) {
  if (!s.returnHome) return
  if (local && s.kind !== 'replay') {
    store(active, null)
    history.replaceState(null, '', location.pathname + location.search)
    location.reload()
  } else location.assign(s.returnHome)
}
export function watchLocal(key, chapter = '') {
  if (!local) return
  if (sample.test(key)) {
    const anchor = chapter ? '&chapter=' + encodeURIComponent(chapter) : ''
    location.assign('/?replay=/samples/' + key + anchor)
    return
  }
  if (!valid.test(key)) return
  location.assign('/viewer/' + key + '/#replay=/runs/' + key + '/replay')
}

export async function library() {
  if (!local) return []
  const response = await fetch('/api/runs', { cache: 'no-store' })
  if (!response.ok) throw Error('Cannot read the local archive')
  return (await response.json()).filter((row) => valid.test(row.key) || sample.test(row.key))
}
