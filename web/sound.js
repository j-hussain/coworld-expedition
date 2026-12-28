// Diegetic effects synthesised from filtered air, friction and short resonances.
// No sampled material, backing track or simulation-dependent random input.
import { clamp, random } from './form.js'
export class Acoustics {
  constructor(settings) {
    this.settings = settings
    this.lastTick = -1
    this.clock = 0
    this.rng = random(8109)
  }
  unlock() {
    if (!this.settings.sound || !window.AudioContext) return
    if (!this.a) {
      const a = (this.a = new AudioContext({ latencyHint: 'interactive' }))
      const compressor = a.createDynamicsCompressor()
      compressor.threshold.value = -13
      compressor.knee.value = 15
      compressor.ratio.value = 5
      compressor.connect(a.destination)
      this.out = a.createGain()
      this.out.gain.value = 0
      this.out.connect(compressor)
      this.buffer = a.createBuffer(1, a.sampleRate * 7, a.sampleRate)
      const data = this.buffer.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = this.rng() * 2 - 1
      this.air = [90, 320, 1400, 3700].map((freq, i) => {
        const source = a.createBufferSource(),
          band = a.createBiquadFilter(),
          gain = a.createGain()
        gain.gain.value = 0
        source.buffer = this.buffer
        source.loop = true
        source.playbackRate.value = 0.73 + i * 0.133
        band.type = i === 0 ? 'lowpass' : 'bandpass'
        band.frequency.value = freq
        band.Q.value = i === 0 ? 0.54 : 1.16
        source.connect(band).connect(gain).connect(this.out)
        source.start(0, 1.43 * i)
        return { band, gain }
      })
    }
    if (this.a.state === 'suspended') this.a.resume().catch(() => {})
    this.volume()
  }
  volume() {
    if (!this.a) return
    const level = this.settings.sound && !document.hidden ? this.settings.volume : 0
    this.out.gain.setTargetAtTime(level, this.a.currentTime, 0.06)
  }
  pulse(hz, to, duration, gain, pan = 0, delay = 0, type = 'noise', attack = 0.005, q = 0.91) {
    const a = this.a
    if (
      !a ||
      !this.settings.sound ||
      document.hidden ||
      gain < 0.003 ||
      !Number.isFinite(gain) ||
      !Number.isFinite(pan)
    )
      return
    const t = a.currentTime + delay
    const g = a.createGain(),
      p = a.createStereoPanner()
    p.pan.value = clamp(pan, -1, 1)
    g.gain.setValueAtTime(0.00001, t)
    g.gain.linearRampToValueAtTime(gain, t + attack)
    g.gain.exponentialRampToValueAtTime(0.00001, t + duration)
    g.connect(p).connect(this.out)
    let source, freq
    if (type === 'noise') {
      source = a.createBufferSource()
      source.buffer = this.buffer
      const filter = a.createBiquadFilter()
      filter.type = 'bandpass'
      filter.Q.value = q
      source.connect(filter).connect(g)
      freq = filter.frequency
      source.start(t, this.rng() * (7 - duration))
    } else {
      source = a.createOscillator()
      source.type = type
      source.connect(g)
      freq = source.frequency
      source.start(t)
    }
    freq.setValueAtTime(hz, t)
    freq.exponentialRampToValueAtTime(to, t + duration * 0.83)
    source.stop(t + duration + 0.01)
  }
  tick() {
    this.pulse(2700, 610, 0.066, 0.108)
    this.pulse(820, 640, 0.052, 0.052, 0, 0.011, 'triangle')
  }
  metal(k, pan, base, delay = 0) {
    this.pulse(1800, 630, 0.137, 0.49 * k, pan, delay)
    for (let [f, d] of [
      [1, 0.29],
      [2.78, 0.13],
      [4.21, 0.1],
    ])
      this.pulse(f * base, f * base * 0.86, d, (0.076 * k) / f, pan, delay + 0.003, 'sine')
  }
  hit(k, pan, low = 78) {
    this.pulse(263, 57, 0.8, 0.96 * k, pan, 0.006)
    this.pulse(low * 1.6, 32, 0.4, 0.28 * k, pan, 0, 'sine')
  }
  event(e, w, k, p) {
    const who = w.team[e.agent],
      cls = who?.class
    switch (e.kind) {
      case 'supply':
        this.metal(0.64 * k, p, 433)
        this.pulse(620, 102, 0.163, 0.36 * k, p, 0.069, 'noise')
        break
      case 'signal':
        this.pulse(430, 915, 0.099, 0.086, 0, 0, 'triangle')
        break
      case 'strike': {
        const power = e.ability === 3 ? 1.28 : e.ability === 1 ? 1.09 : 1
        const v = power * k
        if (cls === 0) {
          this.metal(v * 0.97, p, 151)
          this.hit(v * 0.82, p, 94)
          this.pulse(1846, 530, 0.128, 0.32 * v, p, 0.073)
        } else if (cls === 1) {
          this.pulse(317, 4610, 0.19, 0.39 * v, p, 0, 'noise', 0.026)
          this.pulse(2780, 451, 0.218, 0.28 * v, p, 0.038, 'noise', 0.014)
          this.metal(v * 0.39, p, 535, 0.021)
          if (e.ability === 1) this.metal(v * 0.56, p, 687, 0.146)
        } else if (cls === 2) {
          this.pulse(2730, 111, 0.182, 0.073 * v, p, 0, 'triangle')
          this.pulse(4670, 289, 0.34, 0.44 * v, p, 0, 'noise', 0.002)
          this.metal(v * 0.53, p, 812, 0.043)
        } else if (cls === 3) {
          this.hit(v, p)
          this.pulse(2100, 172, 0.31, 0.51 * v, p)
          this.pulse(884, 86, 0.79, 0.27 * v, p, 0.075, 'noise', 0.027)
        } else if (cls === 4) {
          for (let n = 0; n < 3; n++)
            this.pulse(4210 - n * 683, 111, 0.157, 0.41 * v, p, 0.029 * n, 'noise', 0.004, 2.1)
          this.pulse(742, 74, 0.198, 0.065 * v, p, 0, 'triangle')
        } else {
          this.pulse(985, 134, 0.29, 0.047 * v, p, 0, 'triangle')
          this.pulse(2740, 886, 0.194, 0.29 * v, p, 0.014)
          this.metal(v * 0.48, p, 380, 0.06)
          if (e.tap) {
            this.pulse(4900, 362, 0.109, 0.31 * v, p, 0, 'noise', 0.007, 2.1)
            this.hit(0.371 * v, p, 183)
          }
        }
        if (e.ability === 3) this.hit(k, p, 125)
        break
      }
      case 'hit':
        this.metal(
          (e.guarded ? 0.41 : e.glancing ? 0.34 : 0.63) * k,
          p,
          e.guarded ? 407 : e.glancing ? 681 : 145 + e.amount * 0.32
        )
        break
      case 'couple':
        this.pulse(4300, 610, 0.088, 0.28 * k, p, 0, 'noise')
        this.metal(k * 0.57, p, 532, 0.042)
        this.pulse(150, 57, 0.162, 0.14 * k, p, 0.054, 'triangle')
        break
      case 'block':
        this.metal(1.3 * k, p, 440)
        this.hit(0.74 * k, p)
        break
      case 'damage':
        this.hit(0.8 * k, p, 159)
        this.metal(k, p, 123)
        break
      case 'dispatch':
      case 'dock':
        this.pulse(1720, 91, 1.39, 0.86 * k, p, 0, 'noise', 0.086)
        for (let i = 0; i < 3; i++) this.metal(k * (1 - i * 0.21), p, 185 + i * 22, i * 0.146)
        this.pulse(96, 31, 1.07, 0.249 * k, p, 0.044, 'triangle', 0.19)
        break
      case 'launch':
        this.metal(0.99 * k, p, 273)
        this.pulse(140, 1200, 0.281, 0.71 * k, p, 0, 'noise', 0.052, 2.11)
        this.pulse(96, 31, 0.661, 0.18 * k, p, 0.017, 'triangle')
        this.pulse(3700, 136, 0.81, 0.69 * k, p, 0.033, 'noise', 0.039)
        break
      case 'evade':
        this.pulse(2800, 160, 0.63, 0.36 * k, p, 0, 'noise', 0.053)
        if (e.refund != null) {
          this.metal(0.86 * k, p, 583)
          this.pulse(614, 4061, 0.21, 0.42 * k, p, 0.009, 'noise', 0.021, 2.4)
        }
        break
      case 'auxiliary':
        if (e.pattern === 'recoil') {
          this.metal(0.81 * k, p, 177)
          this.metal(0.84 * k, p, 205, 0.128)
          this.pulse(175, 2260, 1.14, 0.49 * k, p, 0, 'noise', 0.86, 1.5)
          this.pulse(35, 127, 0.89, 0.137 * k, p, 0.03, 'triangle', 0.64)
        }
        break
      case 'windup': {
        const d = clamp((e.impact - e.tick) / 30, 0.17, 2.3)
        if (e.pattern === 'blowdown') {
          this.pulse(248, 1860, d, 0.46 * k, p, 0, 'noise', d * 0.9, 2.14)
          this.metal(0.81 * k, p, 201)
          this.metal(0.72 * k, p, 396, 0.096)
        }
        this.pulse(75, 430, d + 0.19, 0.076 * k, p, 0, 'triangle', d * 0.8)
        this.pulse(185, 1470, d + 0.11, 0.173 * k, p, 0, 'noise', d * 0.85, 4)
        break
      }
      case 'short':
      case 'shear':
      case 'overrun':
      case 'spool':
      case 'sever':
      case 'reel':
      case 'tether':
        this.metal(0.91 * k, p, 609)
        this.pulse(983, 83, 0.47, 0.77 * k, p, 0.023, 'noise', 0.004, 0.37)
        this.pulse(372, 46, 0.39, 0.18 * k, p, 0.029, 'triangle', 0.007)
        break
      case 'echo':
        this.metal(0.66 * k, p, 481)
        this.pulse(129, 1930, 0.91, 0.61 * k, p, 0, 'noise', 0.089, 4.4)
        break
      case 'taut':
        this.metal(0.91 * k, p, 215)
        this.metal(0.8 * k, p, 371, 0.043)
        this.pulse(511, 96, 0.72, 0.55 * k, p, 0.06, 'noise', 0.069)
        break
      case 'snag':
        this.hit(1.11 * k, p, 83)
        this.metal(0.94 * k, p, 173, 0.06)
        this.pulse(1428, 36, 0.94, 0.61 * k, p, 0.034, 'noise', 0.014)
        break
      case 'shunt':
        this.pulse(3470, 66, 0.33, 0.71 * k, p, 0, 'noise', 0.009, 1.26)
        this.pulse(133, 704, 0.089, 0.31 * k, p, 0.02, 'triangle')
        this.metal(0.68 * k, p, 286, 0.159)
        break
      case 'overload':
        this.hit(0.86 * k, p, 104)
        this.pulse(1970, 97, 1.66, 0.54 * k, p, 0, 'noise', 0.022)
        break
      case 'impact':
        if (w.hazards.some((h) => h.id === e.id && h.pattern === 'blowdown' && h.shape === 'fan')) {
          this.pulse(1905, 270, 1.68, 1.36 * k, p, 0, 'noise', 0.041, 0.87)
          this.pulse(168, 43, 0.73, 0.53 * k, p, 0.012, 'triangle', 0.056)
        }
        this.hit(0.8 * k, p)
        this.pulse(1350, 122, 1.02, 0.22 * k, p)
        break
      case 'phase':
      case 'boss':
      case 'destroy':
      case 'down':
      case 'stagger': {
        const power = e.kind === 'phase' || e.kind === 'boss' ? 1.6 : k
        this.hit(power, p, 146)
        this.pulse(360, 42, 2.48, 1.4 * power, p, 0, 'noise', 0.076)
        this.metal(power, p, 134)
        this.pulse(2300, 110, 1.83, 0.28 * power, p, 0.15, 'noise', 0.047)
        break
      }
      case 'recall':
      case 'revive':
      case 'equip':
      case 'reboot':
      case 'heal':
        this.pulse(2200, 622, 0.54, 0.09 * k, p, 0, 'noise', 0.028, 7)
        this.pulse(221, 850, 0.23, 0.03 * k, p, 0.022, 'sine')
        break
    }
  }
  update(s, view, dt) {
    if (!this.a || !this.settings.sound || document.hidden) return
    const a = this.a,
      t = a.currentTime,
      w = s.w
    const stopping = s.paused || s.phase === 'end'
    if (s.phase === 'end' && this.endFrame !== w && view.finishing) {
      this.endFrame = w
      this.hit(2.07, 0, 61)
      this.pulse(277, 38, 4.19, 1.42, 0, 0, 'noise', 0.076)
      this.pulse(2120, 110, 3.81, 0.72, 0.31, 0.26, 'noise', 0.28)
      for (let i = 0; i < 5; i++)
        this.metal(1 - i * 0.134, i % 2 ? 0.56 : -0.43, 116 + 31 * i, 0.21 + i * 0.359)
    } else if (s.phase !== 'end') this.endFrame = null
    if (t >= this.clock) {
      this.clock = t + 0.13
      const r = view.visibleRegion
      let mixture = [
        [0.93, 0.18, 0.053, 0.021],
        [0.38, 0.19, 0.034, 0.059],
        [1.54, 0.18, 0.114, 0.04],
        [0.61, 0.156, 0.092, 0.021],
        [0.6, 0.09, 0.034, 0.021],
        [1.04, 0.12, 0.041, 0.021],
        [0.69, 0.13, 0.053, 0.02],
        [1.24, 0.175, 0.062, 0.02],
        [1.61, 0.235, 0.095, 0.041],
        [1.76, 0.23, 0.098, 0.031],
        [0.69, 0.145, 0.066, 0.061],
      ][r]
      const wind = 0.69 + 0.18 * Math.sin(t * 1.13) + 0.13 * Math.cos(t * 0.31)
      let front = w?.storm.closing ? 1.36 : 1
      const rider = w?.team[s.vantage]
      const motion = rider ? Math.hypot(...rider.velocity) : 0
      const rail = rider?.travel
      const speed = rail && !stopping ? clamp(0.25 + motion / 211) : 0
      const slip = speed * (0.64 + 0.36 * wind) * (1 + 0.32 * (rail ? rail[2] / (rail[2] + rider.busy) : 0))
      this.air.forEach(({ gain, band }, i) => {
        const v = mixture[i] * (0.64 + 0.36 * wind) * front * (s.selecting ? 0.55 : stopping ? 0.1 : 1)
        const amp = i === 1 && motion > 1 ? v + 0.051 * wind : v
        gain.gain.setTargetAtTime(amp + [1.12, 0.43, 0.089, 0.064][i] * slip, t, speed ? 0.092 : 0.24)
        band.frequency.setTargetAtTime(
          [87, 380, r === 2 ? 680 : 1400, 3600][i] * (0.72 + 0.36 * wind + speed * 0.37),
          t,
          speed ? 0.086 : 0.4
        )
      })
      if (!stopping && r === 2 && this.rng() < 0.046) this.hit(0.38, this.rng() * 1.8 - 0.9, 86)
      if (!stopping && motion > 3 && w.team[s.vantage].lift < 0.1)
        this.pulse(540, 380, 0.149, 0.097 * wind, 0)
    }
    if (!w || this.lastTick === w.tick || stopping || s.speed > 4) return
    const lastTick = this.lastTick
    const jump = Math.abs(lastTick - w.tick) > 27
    this.lastTick = w.tick
    const prior = this.touchdown
    const pilot = w.team[s.vantage]
    this.touchdown = pilot.travel
      ? { seat: s.vantage, tick: w.tick + pilot.busy, to: pilot.travel[1] }
      : null
    if (jump && s.phase !== 'arrival') return
    if (
      !jump &&
      prior &&
      prior.seat === s.vantage &&
      !pilot.travel &&
      prior.tick <= w.tick &&
      Math.hypot(pilot.pos[0] - prior.to[0], pilot.pos[1] - prior.to[1]) < 7
    ) {
      this.hit(0.93, 0, 98)
      this.metal(0.77, 0.11, 386, 0.018)
      this.pulse(3200, 349, 0.74, 0.51, -0.13, 0.057, 'noise', 0.072)
      this.pulse(470, 93, 0.43, 0.36, 0.1, 0.17, 'noise', 0.04)
    }
    const viewer = w.team[s.vantage].pos
    const angle = view.rig.yaw
    const own = w.team[s.vantage],
      charge = own.cast
    if (charge && w.tick - charge.elapsed >= lastTick && charge.wind >= 7 && s.speed <= 2) {
      const remaining = (charge.wind - charge.elapsed) / (30 * Math.max(1, s.speed || 1))
      const d = clamp(remaining, 0.092, 0.96)
      if (['secondary', 'skill', 'ultimate', 'primary'].includes(charge.op)) {
        // Short, rising friction follows the windup. The pressure drop
        // and impact still depend on the recorded release, even on a cancel.
        if (own.class === 3) {
          this.metal(0.37, -0.15, 165)
          this.pulse(307, 889, 0.55 * d, 0.22, 0.07, 0, 'noise', 0.22 * d, 2.3)
        } else if (own.class === 2 && charge.op !== 'primary') {
          this.pulse(315, 2600, d, 0.34, 0, 0, 'noise', 0.61 * d, 3.2)
          this.pulse(1450, 326, d * 0.58, 0.139, 0, 0, 'noise', d * 0.31, 1.78)
        } else if (own.class === 0) this.pulse(223, 79, d, 0.54, 0, 0, 'noise', 0.29 * d, 1.21)
        else if (own.class === 1) this.pulse(3241, 1204, d, 0.24, 0, 0, 'noise', 0.29 * d, 1.54)
        else if (own.class >= 4) this.pulse(259, 1320, d, 0.22, 0, 0, 'noise', 0.53 * d, 3.3)
      }
    }
    if ((w.stage === 'day2' || w.stage === 'prepare') && lastTick < w.since && w.since <= w.tick) {
      // Pressure returns to the basin. A hiss rolls past the listener
      // after the initial low burst, then drops down into the local wind.
      this.pulse(170, 36, 2.61, 1.07, 0, 0, 'noise', 0.045, 0.61)
      this.pulse(2900, 267, 3.2, 0.49, -0.64, 0.21, 'noise', 0.63, 1.7)
      this.pulse(1850, 381, 3.9, 0.44, 0.61, 0.62, 'noise', 0.73, 1.14)
      this.metal(0.57, 0.32, 167, 0.49)
    }
    if (w.stage.startsWith('day') || w.stage.startsWith('night')) {
      const mark = w.stage.startsWith('day') ? w.limit : w.since
      const crosses = (n) => lastTick < mark + n && w.tick >= mark + n
      const d = Math.hypot(viewer[0] - w.storm.center[0], viewer[1] - w.storm.center[1])
      const k = clamp(1.32 - d / 87)
      if (k > 0 && crosses(-42)) {
        this.metal(1.21 * k, -0.21, 104)
        this.pulse(290, 1814, 1.73, 0.36 * k, 0.18, 0, 'noise', 0.24, 2.13)
        this.pulse(137, 45, 2.01, 0.71 * k, 0, 0, 'noise', 0.37)
      }
      if (k > 0 && crosses(27)) {
        this.hit(2.06 * k, 0, 71)
        this.metal(0.94 * k, 0.11, 86)
        this.pulse(3200, 127, 0.83, 0.63 * k, -0.17, 0.01, 'noise', 0.009)
      }
    }
    // Iron links rattle faster as the grapples are drawn in. The
    // cadence follows recorded time and stops on a successful break.
    for (const h of w.hazards) {
      if (!h.haul || h.haul[2] <= w.tick) continue
      const local = h.haul[0] === s.vantage || h.haul[1] === s.vantage
      for (const t of [1, 13, 25, 36, 46, 54, 61]) {
        if (lastTick < h.start + t && w.tick >= h.start + t) {
          this.metal((local ? 0.61 : 0.31) * (t === 1 ? 1.18 : 0.73), 0, 322 + t * 4.4)
          this.pulse(1860, 127, 0.116, local ? 0.17 : 0.079, 0, 0.028, 'noise', 0.017)
          break
        }
      }
    }
    // A two-part latch is audible even if the tracking instrument is
    // offscreen. Remote partners hear the same action at lower gain.
    for (const h of w.hazards) {
      if (!h.guide || h.guide[1] <= lastTick || h.guide[1] > w.tick) continue
      const level = h.guide[0] === s.vantage ? 0.81 : 0.32
      this.metal(level, 0, 763)
      this.pulse(2180, 391, 0.083, level * 0.51, 0, 0.065, 'noise', 0.003)
      break
    }
    const kinds = new Set()
    for (let e of w.events) {
      const type = e.kind === 'strike' && e.agent === s.vantage ? 'localStrike' : e.kind
      if (kinds.has(type)) continue
      // Repair events identify the contributing seat. Projectiles use a coordinate pair.
      const source = Array.isArray(e.from)
        ? e.from
        : e.x != null
          ? [e.x, e.y]
          : (w.enemies.find((f) => f.id === e.source)?.pos ?? w.team[e.agent]?.pos ?? viewer)
      const dx = source[0] - viewer[0],
        dz = source[1] - viewer[1]
      const k = 1 / (1 + 0.0022 * (dx * dx + dz * dz))
      if (k < 0.039) continue
      kinds.add(type)
      this.event(
        e,
        w,
        Math.sqrt(k) * (type === 'strike' ? 0.69 : 1),
        clamp((dx * Math.cos(angle) - dz * Math.sin(angle)) / 16, -0.85, 0.85)
      )
    }
  }
}
