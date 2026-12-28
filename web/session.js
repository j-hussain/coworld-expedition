// Everything needed to draw one view is public seat or spectator data. In
// particular a player's renderer never opens a second socket to the global feed.
import { Link } from './link.js'
import { loadAnticipation, Presentation } from './anticipation.js'
import { loadReplay, post } from './replay.js'
import { clamp } from './form.js'
import { order } from './ui/marks.js'

const search = new URLSearchParams(location.search)
const hash = new URLSearchParams(location.hash.slice(1))
const replayURL = hash.get('replay') || search.get('replay')
const route = location.pathname.split('/').filter(Boolean).at(-1)

export class Session {
  constructor(settings) {
    this.kind = replayURL
      ? 'replay'
      : route === 'player'
        ? 'player'
        : route === 'global'
          ? 'global'
          : document.body.dataset.launch
            ? 'local'
            : 'archive'
    this.slot = 0
    this.observer = null
    this.disabledAt = null
    this.menuSeat = 0
    this.classes = [2, 0, 5]
    this.names = ['You', 'Crew 02', 'Crew 03']
    this.humans = 1
    this.style = 'crew'
    this.seed = null
    this.history = []
    this.profile = 'local'
    this.phase = 'loading'
    this.selection = null
    this.selectTab = 'class'
    this.spin = this.bossSpin = this.impact = this.tick = 0
    this.lastFrame = -1
    this.cut = true
    this.speed = 1
    this.boss = 0
    this.lock = null
    this.loop = true
    this.paused = false
    this.settings = settings
    this.autoReady = hash.get('deploy') === '1'
    this.localReplay = null
    this.open = ''
    this.established = false
    this.primed = false
    this.playhead = 0
    this.retries = 0
    this.error = null
    this.ready = false
  }
  get shake() {
    return this.settings.shake
  }
  get classId() {
    return this.classes[this.menuSeat]
  }
  get canPilot() {
    return this.kind === 'player' && this.phase === 'active'
  }
  get watching() {
    return this.kind === 'replay' || this.kind === 'global'
  }
  // A disabled pilot can watch a teammate through the same shared radio.
  // The authenticated slot stays fixed for every input and inventory action.
  get disabled() {
    return this.canPilot && this.w?.team[this.slot].hp === 0
  }
  get vantage() {
    return this.disabled ? (this.observer ?? this.slot) : this.slot
  }
  follow(slot) {
    if (!Number.isInteger(slot) || slot < 0 || slot > 2) return
    if (this.watching) this.slot = slot
    else if (this.disabled) this.observer = slot
    else return
    this.cut = true
  }
  get socketChoice() {
    const p = this.w?.team[this.slot]
    if (!p?.offer || p.gear.length !== 3) return null
    const v = this.socketOverride
    return v?.rack === String(p.gear) && v.offer === String(p.offer) ? v.index : p.replace
  }
  pickSocket(delta) {
    const previous = this.socketChoice
    if (!this.canPilot || previous == null) return
    const p = this.w.team[this.slot]
    this.socketOverride = {
      rack: String(p.gear),
      offer: String(p.offer),
      index: (previous + delta + 3) % 3,
    }
  }
  get selecting() {
    return this.phase === 'select'
  }
  get profileName() {
    return {
      local: 'Full expedition',
      compact: 'Compact expedition',
      agent: 'Accelerated expedition',
      fixture: 'Certification run',
    }[this.profile]
  }
  get bossLocked() {
    return this.selection?.locked != null || this.kind === 'global'
  }
  fail(reason) {
    if (this.error) return
    this.error = String(reason?.message || reason)
    this.phase = 'error'
    if (this.kind === 'replay') post({ type: 'error', message: this.error })
    this.onError?.(this.error)
  }
  async start() {
    if (this.kind === 'replay') {
      await this.load(replayURL)
      // Only share public samples and recordings on this loopback launcher.
      // Never forward a signed URL, credentials or viewer query parameters.
      const local = document.body.dataset.launch
      const recorded = /^\/runs\/([0-9]{8}-[0-9]{6}-[0-9a-f]{8})\/replay$/.exec(replayURL)
      if (location.hostname === '127.0.0.1') {
        if (local === 'local' && /^\/samples\/sample-[a-z0-9-]{1,24}$/.test(replayURL))
          this.localSource = '/?replay=' + replayURL
        else if (local === 'review' && recorded && location.pathname === '/viewer/' + recorded[1] + '/')
          this.localSource = location.pathname + '?replay=' + replayURL
      }
      if (this.localSource) {
        const marker = this.markers.find((q) => q.stage === search.get('chapter'))
        const slot = Number(search.get('seat'))
        if (Number.isInteger(slot) && slot >= 0 && slot < 3) this.slot = slot
        const view = search.get('view')
        if (['director', 'track', 'overview'].includes(view)) this.initialView = view
        this.traceTab = search.get('trace')
        this.orbit = search.get('pose')
        const paused = search.get('hold') === '1' || Boolean(this.traceTab)
        // 'at' follows the 30 Hz viewer transport (including the 5 s
        // introduction). 'tick' follows the authoritative game clock.
        if (/^[0-9]{1,6}$/.test(search.get('tick'))) {
          const t = +search.get('tick')
          this.jump(t + (t >= this.intro ? this.delay : 0), paused)
        } else if (/^[0-9]{1,6}$/.test(search.get('at'))) this.jump(+search.get('at'), paused)
        else if (marker || paused) this.jump(marker?.at ?? 0, paused)
      }
    } else if (['player', 'global'].includes(this.kind)) {
      this.connect()
      if (this.kind === 'player') {
        try {
          this.project = await loadAnticipation()
        } catch {
          this.project = null
        }
      }
    } else this.phase = 'select'
  }
  async load(path) {
    this.localSource = this.initialView = this.traceTab = this.orbit = null
    this.kind = 'replay'
    this.phase = 'loading'
    this.open = ''
    this.error = null
    const rec = await loadReplay(path)
    this.info = null
    this.attach(rec.info)
    this.rec = rec
    this.results = rec.results
    this.markers = []
    let sum = 0
    this.intro = Infinity
    this.delay = 0
    rec.results.periods.forEach((duration, i) => {
      if (!duration) return
      this.markers.push({ stage: order[i], at: Math.ceil(sum / 3) * 3 })
      if (i === 5) {
        this.intro = Math.ceil(sum / 3) * 3
        this.delay = 150
      }
      sum += duration
    })
    this.end = rec.results.ticks + this.delay
    this.playhead = 0
    this.paused = false
    this.lastFrame = -1
    this.updateReplay(0)
  }
  attach(info) {
    if (this.info || !info) return
    this.info = info
    this.boss = info.boss
    this.classes = info.classes
    this.names = info.names
    this.profile = info.profile
    this.cut = true
  }
  connect() {
    if (this.error || this.phase === 'end') return
    const base = this.localConnection ?? new URL(location.href)
    const input = base.searchParams
    const url = new URL('../' + this.kind, base)
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
    if (this.kind === 'player') {
      this.link = new Link()
      this.slot = Number(input.get('slot'))
      this.menuSeat = this.slot
      url.searchParams.set('slot', String(this.slot))
      url.searchParams.set('token', input.get('token') || '')
      url.searchParams.set('browser', '1')
    }
    const ws = (this.ws = new WebSocket(url))
    ws.onmessage = (e) => {
      try {
        const packet = JSON.parse(e.data)
        this.retries = 0
        this.receive(packet)
      } catch (e) {
        this.fail(e)
      }
    }
    ws.onclose = (event) => {
      if (ws !== this.ws || this.phase === 'end' || this.error) return
      if (event.code === 1000 || event.code === 1005 || ++this.retries > 4) {
        this.fail('Connection closed. This seat may be open elsewhere, or the expedition has ended.')
      } else {
        this.notify?.('Signal lost. Reconnecting…')
        setTimeout(() => this.connect(), 400 * this.retries)
      }
    }
  }
  send(v) {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(v))
  }
  select(ready = this.ready) {
    if (this.kind !== 'player' || !this.selection) return
    this.ready = ready
    this.send({
      class: this.classId,
      ready: ready && this.primed,
      ...(this.bossLocked ? {} : { boss: this.boss }),
    })
  }
  receive(packet) {
    const { type, world: w, info } = packet
    if (type === 'echo') {
      this.link?.echo(packet.echo)
      return
    }
    if (type === 'selection') {
      const first = !this.selection
      this.selection = packet
      this.names = packet.names
      this.seconds = packet.seconds
      this.profile = packet.profile
      if (first) this.classes = packet.classes.slice()
      packet.roster.forEach((seat, i) => {
        if (i !== this.menuSeat || this.kind === 'global') this.classes[i] = seat.class ?? packet.classes[i]
      })
      this.boss = packet.locked ?? this.boss
      this.phase = 'select'
      if (first && this.autoReady) this.ready = true
      const me = packet.roster[this.slot]
      if (first || me.class == null) this.select()
      return
    }
    if (!w) return
    this.attach(info)
    let motion = null,
      live = false
    if (type === 'observation' && this.kind === 'player') {
      live = this.profile === 'compact' || this.profile === 'local'
      const decide = this.commands ?? (() => ({}))
      const action = live ? this.link.respond(packet, decide, (a) => this.send(a)) : decide(w)
      if (!live) this.send({ tick: w.tick, action })
      if (live && this.link.misses === 9) this.notify?.('Slow connection · Some commands missed')
      if (live && this.project) {
        try {
          motion = this.project(this, w, action)
        } catch {
          this.project = null
        }
      }
    }
    if (!this.info) return
    if (!this.established) this.open = ''
    this.established = true
    if (type === 'final') {
      this.results = packet.results
      this.onFinish?.()
      this.phase = 'end'
      this.open = ''
    } else if (type === 'deployment') {
      this.phase = 'deployment'
      this.open = ''
      const link = this.link
      if (link)
        for (let n = 1; n <= 3; n++)
          setTimeout(
            () => {
              if (this.link === link && this.phase === 'deployment')
                link.measure(n, (msg) => this.send(msg))
            },
            230 + n * 194
          )
    } else if (type === 'arrival') {
      this.started = performance.now()
      this.arrival = 0
      this.phase = 'arrival'
      this.open = ''
    } else if (type === 'observation') this.phase = 'active'
    else return
    const interpolate =
      this.next && this.next.stage === w.stage && this.next.tick + 3 === w.tick && this.phase === 'active'
    if (type !== 'deployment' && type !== 'arrival')
      for (let e of w.events) {
        if (
          [
            'down',
            'storm',
            'phase',
            'revive',
            'reboot',
            'recall',
            'stage',
            'boss',
            'level',
            'victory',
            'collapse',
            'wipe',
          ].includes(e.kind) &&
          this.history.length < 190
        )
          this.history.push(e)
      }
    this.stamp = performance.now()
    this.presentation =
      live && this.project
        ? new Presentation(
            interpolate ? this.next : w,
            this.slot,
            motion,
            interpolate ? this.presentation : null
          )
        : null
    this.w = interpolate && !this.presentation ? this.next : w
    this.next = w
    this.tick = this.w.tick
    if (!interpolate) this.cut = true
    if (packet.last === 'equipment_changed') this.notify?.('Equipment changed · Transaction cancelled')
    if (packet.last === 'invalid' || packet.last === 'malformed') this.notify?.('Command rejected')
  }
  jump(where, hold = this.paused) {
    if (!this.rec) return
    this.playhead = clamp(where, 0, this.end)
    this.endAge = 0
    this.paused = hold
    this.cut = true
    this.lastFrame = -1
    this.updateReplay(0)
  }
  togglePause() {
    if (!this.rec) return
    if (this.phase === 'end') this.jump(0, false)
    else this.paused = !this.paused
  }
  updateReplay(dt) {
    if (!this.paused) {
      if (this.phase === 'end') {
        this.endAge += dt
        if (this.loop && this.endAge >= 8) {
          this.jump(0, false)
          return
        }
      } else this.playhead = Math.min(this.playhead + dt * 30 * this.speed, this.end)
    }
    this.arrival = clamp((this.playhead - this.intro) / 150)
    const v = this.arrival > 0 && this.arrival < 1 ? this.intro : this.playhead - this.delay * this.arrival
    this.tick = v
    const step =
      this.playhead >= this.end ? this.rec.length : Math.min(this.rec.length - 1, Math.floor(v / 3))
    const nextPhase =
      this.playhead >= this.end
        ? 'end'
        : this.playhead >= this.intro && this.arrival < 1
          ? 'arrival'
          : 'active'
    if (this.phase !== nextPhase) {
      this.cut = true
      this.phase = nextPhase
      this.endAge = 0
      if (nextPhase === 'end' && !this.loop) this.paused = true
    }
    if (step !== this.lastFrame) {
      this.w =
        this.lastFrame >= 0 && step === this.lastFrame + 1 && this.next ? this.next : this.rec.at(step)
      this.next = step < this.rec.length ? this.rec.at(step + 1) : null
      this.lastFrame = step
    }
  }
  update(dt, now) {
    if (this.rec) this.updateReplay(dt)
    else if (this.phase === 'arrival') this.arrival = clamp((now - this.started) / 5000)
    else if (this.phase === 'active' && this.w)
      this.tick =
        this.w.tick +
        (this.presentation ? this.info.step : this.next.tick - this.w.tick) *
          clamp((now - this.stamp) * 0.01)
    if (this.disabled) {
      if (this.disabledAt == null) {
        this.disabledAt = this.tick
        this.lock = null
      }
      const watched = this.observer != null && this.observer !== this.slot
      if (watched && !this.w.team[this.observer].hp) this.observer = null
      if (this.observer == null && this.tick - this.disabledAt > 57 && !this.w.stage.startsWith('day')) {
        const active = this.w.team.findIndex((q) => q.hp > 0)
        if (active >= 0) this.follow(active)
      }
    } else if (this.disabledAt != null) {
      this.observer = null
      this.disabledAt = null
      this.cut = true
    }
    const viewed = this.w?.team[this.vantage]
    this.impact = viewed?.hit ? clamp(1 - (this.tick - viewed.hit) / 8) : 0
  }
}
