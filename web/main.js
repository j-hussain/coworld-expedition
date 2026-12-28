import './ui/base.css'
import './ui/lobby.css'
import './ui/flight.css'
import './ui/review.css'
import './ui/inspect.css'
import './ui/drawer.css'
import './ui/equipment.css'
import { Stage } from './stage.js'
import { provision, restore, returnHome, watchLocal } from './launcher.js'
import { Session } from './session.js'
import { Controls } from './controls.js'
import { Acoustics } from './sound.js'
import { post } from './replay.js'
import { n, tool, markup, scrub, label, two, id } from './ui/marks.js'
import { Lobby } from './ui/lobby.js'
import { bake } from './ui/chart.js'
import { Hud } from './ui/hud.js'
import { Review, speeds } from './ui/review.js'
import { Inspector } from './ui/inspect.js'
import { Drawer } from './ui/drawer.js'
import { clamp } from './form.js'

const app = id('stage'),
  canvas = id('frame'),
  loading = id('loading')
const defaults = {
  grade: 2,
  reflect: true,
  cutaway: true,
  scale: 0,
  shake: !matchMedia('(prefers-reduced-motion)').matches,
  profile: false,
  figures: true,
  hints: true,
  sound: true,
  volume: 0.46,
  sensitivity: 1,
}
const settings = { ...defaults }
try {
  const source = JSON.parse(localStorage.getItem('expedition.v1'))
  for (let key in settings) if (typeof settings[key] === typeof source?.[key]) settings[key] = source[key]
  if (![0, 1, 2, 3].includes(settings.grade)) settings.grade = 2
  if (settings.scale !== -1) settings.scale = settings.scale > 0 ? clamp(settings.scale, 0.4, 2) : 0
  settings.sensitivity = clamp(settings.sensitivity, 0.25, 2)
  settings.volume = clamp(settings.volume)
} catch {
  /* A corrupt preferences record can safely fall back to defaults. */
}
const s = new Session(settings)
restore(s)
if (s.kind === 'replay') post({ type: 'loading' })
const audio = new Acoustics(settings)
const nav = new URLSearchParams(location.hash.slice(1))
const origin = nav.get('home')
if (origin && /^http:\/\/127\.0\.0\.1:\d+\/$/.test(origin)) s.returnHome = origin
function title() {
  document.title =
    n.title +
    ' · ' +
    { global: 'Spectator', player: 'Field', local: 'Crew', archive: 'Archive', replay: 'Replay' }[s.kind]
}
title()

let stage,
  controls,
  lobby,
  hud,
  review,
  drawer,
  inspector,
  toastTimer,
  committed = false,
  hidden = false
let last = performance.now(),
  lastMeter = 0,
  count = 0,
  delta = 0
const test = new URLSearchParams(location.search).has('measure')
let statistics
function notice(txt) {
  const el = id('notice')
  clearTimeout(toastTimer)
  label(el, txt)
  el.classList.add('show')
  toastTimer = setTimeout(() => el.classList.remove('show'), 2550)
}
s.notify = notice
s.onError = (message) => {
  loading.hidden = false
  loading.innerHTML = `<div><span class="cap">${s.kind === 'replay' ? 'Replay unavailable' : 'Signal interrupted'}</span>
   <p>${scrub(message)}</p>
   ${
     s.returnHome
       ? '<button class="secondary" data-cmd="home">Return to launcher</button>'
       : '<button class="secondary" data-cmd="reload">Retry</button>'
   }</div>`
}

function save() {
  try {
    localStorage.setItem('expedition.v1', JSON.stringify(settings))
  } catch {
    /* Private browsing can disallow storage. */
  }
}
function resize() {
  stage?.resize()
  drawer?.resize()
}
function updateLocal() {
  s.names = s.classes.map((_, i) =>
    i < s.humans ? (i === 0 ? 'You' : 'Pilot ' + two(i + 1)) : s.style + ' ' + two(i + 1)
  )
}
async function openFile(file) {
  if (!file) return
  if (file.size > 32 * 1024 * 1024) {
    notice('File exceeds the replay limit')
    return
  }
  const url = URL.createObjectURL(file)
  try {
    if (s.kind === 'local') s.returnHome = location.origin + '/'
    loading.hidden = false
    drawer.show('')
    await s.load(url)
    last = performance.now()
    stage.rig.reset('director')
  } catch (e) {
    s.fail(e)
  } finally {
    URL.revokeObjectURL(url)
  }
}
async function deploy() {
  if (s.ready || s.launching || s.kind === 'global' || !s.selecting) return
  if (s.kind === 'archive') {
    command('openfile')
    return
  }
  if (s.kind === 'player') {
    s.select(true)
    return
  }
  s.launching = true
  try {
    await provision(s)
    title()
    drawer.show('')
    controls.clear()
    loading.hidden = false
    label(id('load-label'), 'Preparing deployment')
    await s.start()
    prime()
    last = performance.now()
  } catch (e) {
    s.launching = false
    if (s.kind === 'local') notice(e.message)
    else s.fail(e)
  }
}
function command(cmd, value, hold) {
  switch (cmd) {
    case 'deploy':
      deploy()
      break
    case 'openfile': {
      const input = document.createElement('input')
      input.type = 'file'
      input.onchange = () => openFile(input.files[0])
      input.click()
      break
    }
    case 'inspect':
      if (s.kind !== 'player') {
        s.menuSeat = +value
        s.spin = 0
        s.selectTab = 'class'
      }
      break
    case 'select':
      lobby.choose(+value)
      break
    case 'tab':
      s.selectTab = s.selectTab === 'boss' ? 'class' : 'boss'
      break
    case 'class':
    case 'boss':
      s.selectTab = cmd
      break
    case 'browse':
      lobby.choose(((s.selectTab === 'boss' ? s.boss : s.classId) + value + 6) % 6)
      break
    case 'manual':
      drawer.read(value)
      break
    case 'manual-role':
      drawer.read('kit', +value)
      break
    case 'guide':
    case 'options':
    case 'library':
    case 'mode':
    case 'map':
    case 'timeline':
    case 'pack':
      drawer.show(cmd)
      break
    case 'close':
      drawer.show('')
      canvas.focus({ preventScroll: true })
      break
    case 'home':
      returnHome(s)
      break
    case 'shelf':
      drawer.shelf = value
      drawer.sync(true)
      drawer.el.firstElementChild.scrollTop = 0
      break
    case 'chapter': {
      const row = drawer.records.find((row) => row.key === value && row.sample)
      if (row) watchLocal(value, row.stage)
      break
    }
    case 'record':
      watchLocal(value)
      break
    case 'reload':
      location.reload()
      break
    case 'hud':
      if (s.inspecting) {
        inspector.toggle()
        resize()
      }
      hidden = !hidden
      s.uiHidden = hidden
      app.classList.toggle('hide-ui', hidden)
      break
    case 'reset':
      Object.assign(settings, defaults)
      save()
      resize()
      audio.unlock()
      drawer.sync(true)
      break
    case 'sound':
      settings.sound = !settings.sound
      save()
      audio.unlock()
      audio.volume()
      break
    case 'expand':
      if (document.fullscreenElement) document.exitFullscreen()?.catch(() => {})
      else app.requestFullscreen?.().catch(() => notice('Fullscreen not available in this window'))
      break
    case 'unpin':
      hud.chart.clear()
      break
    case 'track':
      hud.chart.listen(value == null ? null : +value)
      break
    case 'view':
      if (s.disabled) controls.resetDrive()
      s.follow(+value)
      stage.rig.reset()
      break
    case 'camera':
      stage.rig.reset({ track: 'director', director: 'overview', overview: 'track' }[stage.rig.mode])
      break
    case 'bearing':
      if (s.canPilot && !s.disabled && s.w.stage.startsWith('day') && hud.point) {
        controls.unlock()
        stage.rig.face(s.w.team[s.slot].pos, hud.point)
      }
      break
    case 'lock':
      controls.cycleTarget()
      break
    case 'ally': {
      if (!s.canPilot) break
      const slot = +value
      if (s.w.team[s.slot].class === 5) {
        controls.ally = controls.ally === slot ? null : slot
        notice(controls.ally == null ? 'Link to weakest nearby ally' : 'Link to ' + s.names[slot])
      } else if (slot !== s.slot) hud.chart.listen(slot)
      break
    }
    case 'press':
      if (s.canPilot) controls.press(value)
      break
    case 'socket':
      s.pickSocket(+value)
      break
    case 'replace':
      if (s.socketChoice != null) s.pickSocket(+value - s.socketChoice)
      break
    case 'choose':
      if (s.canPilot && s.w.team[s.slot].offer) {
        const p = s.w.team[s.slot]
        if (+value < 2 && p.gear.includes(p.offer[+value])) {
          notice('Module already installed')
          break
        }
        controls.gift = null
        controls.take = {
          choice: +value,
          socket: s.socketChoice,
          offer: String(p.offer),
          rack: String(p.gear),
        }
        s.socketOverride = null
      }
      break
    case 'locate-recall':
      hud.chart.radio.rescue(+value)
      break
    case 'recall':
      if (s.canPilot) controls.recall(+value)
      break
    case 'supply':
      if (s.canPilot) {
        command('close')
        controls.queue = { op: 'supply', ally: +value, expires: performance.now() + 420 }
      }
      break
    case 'give':
      if (s.canPilot) {
        if (controls.give(Math.floor(value / 3), value % 3)) command('close')
        else notice('Transfer unavailable')
      }
      break
    case 'analysis':
      if (s.rec) {
        if (hidden) command('hud')
        inspector.toggle()
        resize()
      }
      break
    case 'diagnose': {
      const e = s.rec && s.results.timeline.findLast((x) => x.kind === 'down' && x.agent === +value)
      if (!e) break
      command('view', +value)
      inspector.seek(Math.max(0, Math.floor((e.tick - 1) / 3) * 3))
      if (!s.inspecting) command('analysis')
      inspector.tab('risk')
      break
    }
    case 'testWindow':
    case 'testDir':
    case 'testOp':
      inspector.experiment(cmd, value)
      break
    case 'analyzeTab':
      inspector.tab(value)
      break
    case 'traceTo':
      inspector.seek(+value)
      break
    case 'traceNext':
      inspector.step(+value)
      break
    case 'pause':
      s.togglePause()
      break
    case 'restart':
      s.jump(0, false)
      break
    case 'hold':
      s.loop = !s.loop
      s.paused = !s.loop
      review.report(s.results)
      break
    case 'rewind':
      s.jump(s.playhead - 150, false)
      break
    case 'goto':
      command('close')
      s.jump(+value, false)
      break
    case 'seek':
      s.jump(s.playhead + value, hold)
      break
    case 'rate': {
      const idx = speeds.indexOf(s.speed)
      s.speed = speeds[value ? clamp(idx + value, 0, speeds.length - 1) : (idx + 1) % speeds.length]
      break
    }
  }
}

function listen() {
  addEventListener('resize', resize)
  document.addEventListener('visibilitychange', () => {
    audio.volume()
    stage.budget.clear()
    last = performance.now()
  })
  addEventListener('pointerdown', () => audio.unlock(), { passive: true })
  addEventListener('keydown', () => audio.unlock())
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    s.fail('Graphics context lost. Reload to reconnect.')
  })
  app.addEventListener('click', (e) => {
    if (e.target === id('drawer')) {
      command('close')
      return
    }
    const button = e.target.closest('button[data-cmd]')
    if (!button || button.disabled) return
    audio.tick()
    try {
      command(button.dataset.cmd, button.dataset.val)
    } catch (e) {
      s.fail(e)
    }
    if (button.isConnected) button.blur()
  })
  id('drawer').addEventListener('input', (e) => {
    const el = e.target,
      k = el.dataset.setting
    if (el.id === 'loop') {
      s.loop = el.checked
      return
    }
    if (el.id === 'seed') {
      s.seed = el.value === '' ? null : clamp(Math.floor(+el.value), 0, 4294967295)
      return
    }
    if (!k) return
    if (Object.hasOwn(settings, k)) {
      settings[k] = el.type === 'checkbox' ? el.checked : +el.value
      if (k === 'grade' || k === 'scale') resize()
      if (k === 'sound' || k === 'volume') {
        audio.unlock()
        audio.volume()
      }
      save()
    } else {
      if (k === 'pace') s.profile = el.value
      if (k === 'seats') s.humans = +el.value
      if (k === 'partner') s.style = el.value
      if (k.startsWith('class')) s.classes[+k.at(-1)] = +el.value
      updateLocal()
    }
  })
  if (s.kind === 'local' || s.kind === 'archive') {
    app.ondragover = (e) => e.preventDefault()
    app.ondrop = (e) => {
      e.preventDefault()
      if (['archive', 'local'].includes(s.kind)) openFile(e.dataTransfer.files[0])
    }
  }
}
function tools() {
  const playing = !!s.w
  markup(
    id('tools'),
    (s.kind === 'replay' && s.returnHome ? tool('home', 'Return to launcher', 'prev') : '') +
      (playing ? tool('pack', 'Equipment (I)') + tool('map', 'Field map (M)') : '') +
      tool('guide', 'Field manual (H)', 'help') +
      tool('sound', settings.sound ? 'Mute sound' : 'Enable sound', settings.sound ? 'sound' : 'muted') +
      tool('options', 'Display and sound (O)', 'gear') +
      (document.fullscreenEnabled ? tool('expand', 'Fullscreen') : '')
  )
}
function meter(now, dt) {
  const panel = id('metrics')
  panel.hidden = !settings.profile
  if (!settings.profile) return
  count++
  delta += dt
  if (now - lastMeter < 410) return
  const { render, memory } = stage.renderer.info
  label(
    panel,
    `${(count / delta).toFixed(0)} fps · ${((delta * 1000) / count).toFixed(1)} ms\n${canvas.width} × ${canvas.height} · GPU ${stage.gpuMs == null ? 'n/a' : stage.gpuMs.toFixed(1) + ' ms'}\n${render.calls} draws · ${Math.round(render.triangles / 1000)}k tris\n${memory.geometries} meshes · ${memory.textures} textures${s.link?.typical != null ? '\nLink ' + s.link.typical + ' ms · Lead ' + s.link.lead * 100 + ' ms' : ''}`
  )
  count = delta = 0
  lastMeter = now
}
function paint(now) {
  const start = performance.now()
  const elapsed = Math.max(0, (now - last) / 1000)
  last = now
  const dt = Math.min(0.13, elapsed)
  s.update(dt, start)
  controls.update(dt)
  if (s.phase === 'loading' || s.error) return
  if (!document.hidden && s.phase === 'active' && !s.paused && !s.open) stage.adapt(elapsed * 1000)
  if (app.dataset.phase !== s.phase || app.dataset.kind !== s.kind) {
    app.dataset.phase = s.phase
    app.dataset.kind = s.kind
    app.className = s.kind + (s.selecting ? '' : ' playing') + (hidden ? ' hide-ui' : '')
  }
  id('lobby').hidden = !s.selecting
  id('flight').hidden = s.selecting
  tools()
  if (s.selecting) {
    lobby.update()
    stage.preview(s, now * 0.001, dt)
  } else if (s.w) {
    const t = s.tick / 30 + (s.w.stage === 'final' ? (s.phase === 'arrival' ? s.arrival : 1) * 5 : 0)
    stage.play(s, t, dt)
    hud.update()
    review.update()
    if (s.inspecting) inspector.update()
  }
  drawer.sync()
  audio.update(s, stage, dt)
  meter(start, elapsed)
  loading.hidden = true
  if (!committed) {
    committed = true
    if (s.kind === 'replay') setTimeout(() => post({ type: 'ready' }), 0)
  }
  if (statistics && statistics.enabled && statistics.frames.length < 36000) {
    const { render, memory } = stage.renderer.info
    const sample = [
      elapsed * 1000,
      performance.now() - start,
      null,
      render.calls,
      render.triangles,
      memory.geometries,
      memory.textures,
      s.tick,
      s.w?.enemies.length ?? 0,
      s.w?.hazards.length ?? 0,
    ]
    if (stage.lastProbe) stage.lastProbe.frame = sample
    statistics.frames.push(sample)
  }
}
function frame(now) {
  if (s.error) return
  try {
    paint(now)
  } catch (e) {
    console.error(e)
    s.fail(e)
    return
  }
  requestAnimationFrame(frame)
}
function prime() {
  if (s.watching) {
    stage.rig.reset(s.initialView ?? 'director')
    if (s.localSource && s.w) stage.rig.restore(s.orbit, s.w.stage)
  }
  if (s.rec && s.traceTab) {
    command('analysis')
    if (s.localSource && s.traceTab === 'trial')
      inspector.trial.restore(new URLSearchParams(location.search).get('test'))
    inspector.tab(s.traceTab)
  }
  if (s.kind === 'player' || s.kind === 'global') {
    label(id('load-label'), 'Preparing deployment')
    stage.primeMachines()
  }
  if (s.kind === 'player') {
    stage.warm()
    bake()
    s.primed = true
    if (s.selection && s.ready && s.selecting) s.select(true)
  } else if (s.kind === 'global') stage.buildWorld()
}
async function run() {
  if (s.kind === 'local') updateLocal()
  stage = new Stage(canvas, settings)
  controls = new Controls(canvas, stage.rig, s, command)
  s.point = (kind, pos) => controls.ping(kind, pos)
  lobby = new Lobby(s)
  hud = new Hud(s, stage, controls)
  review = new Review(s, stage)
  inspector = new Inspector(s, stage)
  drawer = new Drawer(s, stage, review, controls)
  listen()
  if (test) {
    statistics = { s, stage, settings, command, resize, frames: [], enabled: false, controls }
    window.expedition = statistics
  }
  await Promise.all([s.start(), stage.init()])
  prime()
  last = performance.now()
  // Commit an initial picture even in hidden Coworld iframes without rAF.
  frame(last)
}
run().catch((e) => {
  console.error(e)
  s.fail(e)
})
