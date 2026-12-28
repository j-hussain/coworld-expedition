// Temporary geometry is written to a single bounded stream. The amber rim
// represents the authoritative footprint; the moving stripe counts down.
import * as T from 'three'
import {
  TAU,
  PI,
  sin,
  cos,
  clamp,
  smooth,
  mix,
  plus,
  minus,
  blend,
  around,
  mul,
  unit,
  cross,
  random,
} from './form.js'
import { floorAt, ground, lowerLevel, flood } from './ground.js'
import { lightPath, headAt } from './fieldgear.js'
import { wake } from './flight.js'
import { tones } from './sites.js'
import { release } from './releases.js'
import { nightStroke, disengage } from './nightstroke.js'
import { sights, guidedBeam, broadside, tracking, returnArc, pressureValve, slagRail } from './guidance.js'
import { tripline, tension, heave, furnaceLink } from './tension.js'
import { powered, current } from './power.js'
import { lens, refraction } from './refraction.js'
import { sweepArc, tip } from './sweep.js'
import { vent } from './lift.js'
import { circuit } from './warnings.js'
import { energy } from './chassis.js'
import { fieldPulse } from './constructs/station.js'
import { cut, ram, sparks, shelter, slip, intake, skid } from './contacts.js'
import { chamber, detonate, charge as rifle, rail, converge } from './ballistics.js'
const water = 0x48b5d2,
  foam = 0xc5f2ff
const hydraulic = (q) => q?.id === 24 || q?.id === 4 || q?.id === 50
const white = 0xfff2b6,
  fire = 0xff5b23,
  hot = 0xffbc51,
  red = 0xff4e29,
  blue = 0x47dbff,
  green = 0x65eab9
const vs = `
 attribute vec4 ink;
 attribute float footprint;
 varying vec4 paint;
 void main(){
   paint=ink;
   vec4 v=viewMatrix*vec4(position,1.);
   paint.a*=smoothstep(.09,.84,-v.z)*(1.-smoothstep(78.,197.,-v.z));
   gl_Position=projectionMatrix*v;
   if(footprint>.5&&gl_Position.w>1.8){
     // Retain the true projected edge while clearing small reliefs in
     // the surface. Pull depth by a bounded distance in view metres.
     float gaze=abs(cameraPosition.y-position.y)/gl_Position.w;
     float lift=clamp(.264/(gaze+.012),.26,.83);
     gl_Position.z+=projectionMatrix[3].z*lift/(gl_Position.w-lift);
   }
 }`
const fs = `
 varying vec4 paint;
 void main(){gl_FragColor=paint;}`
const pvs = `
 attribute vec4 ink;
 attribute float size;
 uniform float pixels;
 varying vec4 paint;
 void main(){
   paint=ink;
   vec4 v=viewMatrix*vec4(position,1.);
   paint.a*=smoothstep(.41,2.7,-v.z)*(1.-smoothstep(79.,194.,-v.z));
   gl_PointSize=clamp(size*pixels/-v.z,1.,254.);
   if(paint.a<=0.){ gl_Position=vec4(2.,2.,2.,1.); return; }
   gl_Position=projectionMatrix*v;
 }`
const pfs = `
 varying vec4 paint;
 void main(){
   vec2 o=gl_PointCoord-.5;
   float r=length(o)*2.;
   float a=max(0.,1.-r);
   gl_FragColor=vec4(paint.rgb,paint.a*a*a*(.58+1.42*a));
 }`
class Stream {
  constructor(parent, n, mode, points = false) {
    const g = (this.g = new T.BufferGeometry())
    this.ink = new T.Uint8BufferAttribute(new Uint8Array(4 * n), 4, true)
    this.vertices = new T.Float32BufferAttribute(new Float32Array(3 * n), 3)
    this.sizes = points ? new T.Float32BufferAttribute(new Float32Array(n), 1) : null
    this.flags = points ? null : new T.Uint8BufferAttribute(new Uint8Array(n), 1)
    if (this.flags) g.setAttribute('footprint', this.flags)
    this.n = n
    this.count = 0
    this.footprint = 0
    this.uniforms = { pixels: { value: 720 } }
    g.setAttribute('ink', this.ink)
    g.setAttribute('position', this.vertices)
    if (points) g.setAttribute('size', this.sizes)
    for (let a of Object.values(g.attributes)) a.setUsage(T.DynamicDrawUsage)
    const shader = new T.ShaderMaterial({
      vertexShader: points ? pvs : vs,
      fragmentShader: points ? pfs : fs,
      uniforms: this.uniforms,
      depthWrite: false,
      transparent: true,
      blending: mode,
      side: T.DoubleSide,
      forceSinglePass: true,
    })
    this.mesh = points ? new T.Points(g, shader) : new T.Mesh(g, shader)
    this.mesh.frustumCulled = false
    parent.add(this.mesh)
    this.mesh.renderOrder = points ? 159 : mode === T.AdditiveBlending ? 148 : 141
  }
  vertex(p, c, a, size = 1) {
    if (this.count >= this.n) return
    const i = this.count++
    this.vertices.array.set(p, 3 * i)
    let color = this.ink.array,
      j = i * 4
    color[j] = c >> 16
    color[j + 1] = c >> 8
    color[j + 2] = c
    color[j + 3] = clamp(a) * 255
    if (this.sizes) this.sizes.array[i] = size
    else this.flags.array[i] = this.footprint
  }
  send(pixels) {
    this.g.setDrawRange(0, this.count)
    this.uniforms.pixels.value = pixels
    this.mesh.visible = !!this.count
    if (!this.count) return
    for (let a of Object.values(this.g.attributes)) {
      a.clearUpdateRanges()
      a.addUpdateRange(0, this.count * a.itemSize)
      a.needsUpdate = true
    }
    this.count = 0
  }
  quad(a, b, c, d, col, alpha, tail = alpha) {
    this.vertex(a, col, alpha)
    this.vertex(b, col, alpha)
    this.vertex(d, col, tail)
    this.vertex(d, col, tail)
    this.vertex(b, col, alpha)
    this.vertex(c, col, tail)
  }
}
const direction = (p) => Math.atan2(p[0], p[1])
export class Effects {
  constructor(scene) {
    this.soft = new Stream(scene, 108000, T.NormalBlending)
    this.glow = new Stream(scene, 54000, T.AdditiveBlending)
    this.dots = new Stream(scene, 5500, T.AdditiveBlending, true)
    this.events = []
    this.last = -1
    this.lastStage = ''
    this.protection = [0, 0, 0]
    this.flash = [-60, -60, -60]
    this.localPoint = new T.Vector3()
  }
  lighting(flares, plumes) {
    this.flares = flares
    this.plumes = plumes.filter((q) => q.hot !== false && q.p[0] < 0 && q.p[2] > 0)
  }
  infrastructure(t) {
    let eye = this.eye
    for (let { p, size, c, strength } of this.flares || []) {
      let d = (eye[0] - p[0]) ** 2 + (eye[2] - p[2]) ** 2
      if (d > 194 ** 2) continue
      const value = (0.92 + 0.058 * sin(t * 4.2 + p[0]) + 0.061 * sin(t * 9.17 + p[2])) * strength
      this.point(p, size, c, value)
      this.point(p, size * 0.27, white, value * 0.37)
    }
    for (let { p, scale } of this.plumes || []) {
      let d = (eye[0] - p[0]) ** 2 + (eye[2] - p[2]) ** 2
      if (d > 112 ** 2) continue
      const size = Math.min(6, scale) * 0.79
      for (let j = 0; j < 21; j++) {
        let a = j * 2.39 - p[0] + 0.81 * t
        const age = (t * (0.16 + 0.044 * cos(j * 4)) + j * 0.71) % 1
        const point = plus(p, around(a, size * (0.3 + age), size * (0.08 + 2.79 * age)))
        point[0] += size * age * age
        this.point(point, size * (0.057 + (j % 4) * 0.021), j % 4 ? hot : fire, 0.97 * (1 - age * age))
      }
    }
  }
  reset() {
    this.events.length = 0
    this.last = -1
    this.protection.fill(0)
    this.flash.fill(-60)
  }
  get ground() {
    return this.final ? zeroH : this.below ? floorUnder : topSurface
  }
  pt(p, h = 0.12) {
    return [p[0], this.ground(...p) + h, p[1]]
  }
  along(p, r, a, y = 0.12) {
    const x = p[0] + r * sin(a),
      z = p[1] + r * cos(a)
    return [x, this.ground(x, z) + y, z]
  }
  point(p, size, c, a) {
    this.dots.vertex(p, c, a, size)
  }
  beam(p, d, w, c, a, tail = a, stream = this.glow) {
    let v = mul(unit(cross(minus(d, p), minus(this.eye, p))), w * 0.5)
    stream.quad(plus(p, v), minus(p, v), minus(d, v), plus(d, v), c, a, tail)
  }
  arc(start, end, width, c, a, t, bend = 0.43) {
    let last = start
    const count = Math.min(21, Math.floor(Math.hypot(...minus(start, end)) * 0.58) + 4)
    const rng = random(372 + Math.floor(t * 22))
    for (let j = 1; j <= count; j++) {
      let at = blend(start, end, j / count)
      if (j < count) at = plus(at, [(rng() - 0.5) * bend, (rng() - 0.5) * bend, (rng() - 0.5) * bend])
      this.beam(last, at, width, c, a)
      this.beam(last, at, width * 3.7, c, a * 0.21)
      last = at
    }
  }
  ring(p, r, w, c, a, start = 0, end = TAU, h = 0.131, stream = this.glow) {
    if (a <= 0 || r < 0.01) return
    let steps = clamp(Math.ceil((end - start) * (r + 0.5) * 0.72), 9, 102)
    steps = Math.ceil(steps)
    let x = this.along(p, r, start, h),
      y = this.along(p, r - w, start, h)
    for (let j = 1; j <= steps; j++) {
      let v = mix(start, end, j / steps),
        u = this.along(p, r, v, h),
        l = this.along(p, Math.max(0, r - w), v, h)
      stream.quad(x, u, l, y, c, a, a * (w > 0.41 ? 0.31 : 0.94))
      x = u
      y = l
    }
  }
  // A moving set of inward or outward double chevrons differentiates an
  // overload from a live pool, including without colour information.
  valves(h, tick, team) {
    const into = h.shape === 'share'
    if (into ? tick >= h.impact : tick < h.impact || tick > h.impact + 91) return
    const c = into ? 0x97f6ff : 0xff9452
    const u = into ? ((tick - h.start) % 21) / 21 : ((tick - h.impact) % 18) / 18
    const phase = into ? 1 - u : u
    const radius = h.radius
    const count = into ? 8 : clamp(Math.floor(radius * 1.37), 6, 17)
    const brightness = 0.61 + 0.31 * sin(PI * u)
    const width = 0.12
    for (let k = 0; k < count; k++) {
      const phi = ((k + 0.5) * TAU) / count
      const run = radius - 1.36 + phase * 0.81
      const front = this.along(h.a, run, phi, 0.31)
      const rear = run + (into ? 0.53 : -0.53)
      const right = this.along(h.a, rear, phi + 0.62 / rear, 0.31)
      const left = this.along(h.a, rear, phi - 0.62 / rear, 0.31)
      const hub = this.along(h.a, run + (into ? 0.23 : -0.23), phi, 0.31)
      this.glow.quad(left, front, right, hub, c, brightness)
      if (into) {
        this.point(front, 0.64, c, 0.63)
        this.beam(left, front, width, c, 0.71)
        this.beam(front, right, width, c, 0.71)
      }
    }
    if (into) {
      const start = this.pt(h.a, 0.71)
      for (const i of circuit(h, team)) {
        const p = team[i].pos
        this.ring(p, 1.32, 0.17, c, 0.93, 0, TAU, 0.34)
        if (i === h.bound) continue
        const anchor = this.pt(p, 0.71)
        this.beam(start, anchor, 0.13, c, 0.94)
        this.point(blend(start, anchor, u), 1.14, c, 0.91)
      }
    } else {
      const pulse = 1 - u
      this.ring(h.a, radius, 0.207, 0xff6727, 0.69 + 0.24 * pulse, 0, TAU, 0.24)
      this.ring(h.a, radius * u, 0.081, 0xff9f46, 0.47 * pulse, 0, TAU, 0.28)
    }
  }
  // Oxide rafts open over a molten bed. Keep the brightest seams thin
  // so the red perimeter and the moving links survive even in a cluster.
  slag(h, tick, fade) {
    const age = tick - h.impact,
      r = h.radius
    const pulse = 1 - (age % 18) / 18
    const life = fade * smooth(0, 8, age) * smooth(110, 96, age)
    if (life < 0.001) return
    const sector = TAU / 11
    const rng = random(h.id * 717 + 131)
    const ring = (row, i) => {
      const theta = i * sector + row * 0.116 + sin(i * 1.714 + row * 0.839 + h.id) * 0.115
      const d =
        [0.105, 0.43, 0.72, 0.962][row] + (0.063 - 0.009 * row) * sin(i * 2.637 + row * 1.712 + h.id)
      return this.along(h.a, d * r, theta, 0.154)
    }
    for (let i = 0; i < 11; i++) {
      const k = (i + 1) % 11
      for (let j = 0; j < 3; j++) {
        const a = ring(j, i),
          b = ring(j, k),
          u = ring(j + 1, k),
          v = ring(j + 1, i)
        const mix = rng()
        const glow = life * (0.51 + 0.21 * sin(age * 0.132 + mix * 23) + 0.14 * pulse)
        const centre = blend(blend(a, u, 0.5), blend(b, v, 0.5), 0.5)
        const gap = 0.059 + 0.127 * mix + 0.035 * sin(age * 0.094 + mix * 19)
        const plate = [a, b, u, v].map((p) => blend(p, centre, gap))
        this.soft.quad(...plate, mix > 0.5 ? 0x47232a : 0x391c22, life * 0.84, life * 0.67)
        const cut = blend(u, b, mix * 0.63 + 0.24)
        this.beam(u, cut, 0.056 + 0.031 * mix, j === 1 ? 0xff6927 : 0xe94815, glow, glow * 0.46)
        if (j === 1) {
          this.beam(u, v, 0.052, 0xff531c, glow * 0.46, glow)
          const ember = (age * 0.037 + mix * 3) % 1
          const randomHeight = 0.27 + mix * 1.23
          const height = ember * randomHeight
          const p = plus(u, [ember * 0.18, height, ember * 0.13])
          this.point(u, 0.79 + 0.39 * mix, 0xff671e, glow * 0.81)
          this.point(p, 0.29 + 0.16 * mix, hot, glow * (1 - ember))
          this.beam(p, plus(p, [0.062, 0.08 + 0.25 * mix, 0.03]), 0.091, fire, glow * (1 - ember), 0)
        }
      }
    }
  }
  water(h, tick, muzzle, end) {
    const dt = tick - h.impact
    const strength = clamp((h.end - tick) / 9)
    if (h.shape === 'pool') {
      if (dt < 0) return
      const r = h.radius
      this.ring(h.a, r * 0.97, r * 0.96, 0x13475b, 0.72 * strength, 0, TAU, 0.167, this.soft)
      for (let k = 0; k < 6; k++) {
        const phi = k * 2.41 + h.id
        const s = clamp(0.53 + 0.31 * sin(k * 1.57))
        const anchor = [h.a[0] + sin(phi) * r * s, h.a[1] + cos(phi) * r * s]
        const u = (tick * 0.046 + k * 0.17) % 1
        this.ring(anchor, r * (0.044 + u * 0.31), 0.081, foam, (1 - u) * 0.68 * strength, 0, TAU, 0.24)
        const jet = 0.31 + 0.23 * sin(tick * 0.61 + k * 3.31)
        this.beam(this.pt(anchor), this.pt(anchor, 1.17 + jet), 0.21, water, 0.71 * strength, 0)
        for (let j = 0; j < 5; j++) {
          const f = (u + j * 0.21) % 1
          const p = this.along(anchor, f * 0.913, j * 2.39, 0.14 + f * (1 - f) * (3.69 + 4 * jet))
          this.point(p, 0.16 + 0.28 * f, foam, 0.81 * strength)
        }
      }
      return
    }
    if (h.shape === 'ring' || h.shape === 'line' || h.shape === 'fan' || h.shape === 'share') return
    // Thrown from one real pipe. The arc reaches the signalled point
    // on the impact frame, followed by spray and a widening surface wave.
    const life = clamp(1 + dt / Math.min(31, (h.impact - h.start) * 0.81))
    if (life <= 0) return
    const high = h.pattern === 'mortar' ? 13.41 : 5.61
    const at = (t) => {
      const v = blend(muzzle, end, t)
      v[1] += 4 * t * (1 - t) * high
      return v
    }
    let head = at(life),
      alpha = 0.98 * clamp(1 - dt * 0.25)
    this.point(head, 1.69, foam, alpha)
    for (let i = 1; i <= 16; i++) {
      const u = life - i * 0.031
      if (u < 0) break
      const tail = at(u),
        k = alpha * (1 - i / 17)
      this.beam(head, tail, 0.54, 0x3295ab, k, 0.93 * k, this.soft)
      this.beam(head, tail, 0.116, foam, k, 0.81 * k)
      const spray = plus(tail, around(h.id + i * 2.399, 0.13 + 0.49 * (1 - k), -0.036 * i))
      this.point(spray, 0.28 + (i % 3) * 0.19, water, k)
      head = tail
    }
  }
  gust(h, tick) {
    const u = clamp((tick - h.start) / (h.impact - h.start))
    const power = smooth(0.31, 1, u) * (1 - smooth(h.impact, h.end + 1, tick))
    if (power < 0.05) return
    const [x, z] = h.a
    if (h.shape === 'line') {
      const down = [h.b[0] - x, h.b[1] - z]
      const len = Math.hypot(...down) || 1
      const px = -down[1] / len,
        pz = down[0] / len
      for (let i = 0; i < 13; i++) {
        const t = (tick * 0.037 + ((0.81 * i) % 1)) % 1
        const v = i + tick * 0.154
        const k = sin(v) * h.radius * 0.841
        const aim = [x + px * k + down[0] * t, z + pz * k + down[1] * t]
        const hgt = 1.99 + 1.731 * cos(v)
        const a = this.pt(aim, hgt)
        const b = this.pt([aim[0] - down[0] * 0.163, aim[1] - down[1] * 0.163], hgt - 0.137)
        this.beam(a, b, 0.091, foam, power * 0.69, 0)
        this.point(a, 0.87, power > 0.81 ? white : hot, power * 0.43)
      }
    } else if (h.shape === 'low' || h.shape === 'ring') {
      for (let j = 0; j < 4; j++) {
        const trail = j * 0.25 * TAU + tick * 0.13
        const d = h.shape === 'low' ? mix(0.19, 0.84, power) * h.radius : h.radius - 0.21 - 2.14 * power
        let prev = this.along(h.a, d, trail, 0.43)
        for (let i = 1; i <= 9; i++) {
          const v = i / 9
          const p = this.along(h.a, d + 0.76 * sin(i * 0.44), trail - v * 1.323, 0.49 + 1.31 * v)
          this.beam(prev, p, 0.191 * (1 - v * 0.73), foam, (1 - v) * power * 0.67)
          prev = p
        }
      }
    }
  }
  area(h, tick, wet = false, rooted = false) {
    const { radius: r, shape } = h
    // A directional screen divides the beam into a hot section and
    // an insulated lane behind the current shield. Show both edges so a
    // pilot can recognise the danger if the defence drops before impact.
    const b = h.screen?.[1] ?? tip(h, tick)
    if (h.sweep) sweepArc(this, h, tick, b)
    let a = h.a
    if (shape === 'line' && ['rush', 'tension', 'crossing'].includes(h.pattern) && tick >= h.impact) {
      const u = clamp((tick - h.impact) / Math.max(1, h.end - h.impact))
      a = [mix(h.a[0], b[0], u), mix(h.a[1], b[1], u)]
      this.ring(a, r, 0.34, fire, 0.91)
    }
    const charge = clamp((tick - h.start) / (h.impact - h.start))
    const on = tick >= h.impact
    const fade = on ? clamp((h.end + 2 - tick) / 4) : 1
    const fill =
      (0.09 + 0.15 * charge + 0.19 * charge ** 4) * fade * (rooted && shape === 'pool' ? 0.74 : 1)
    const pulse = on ? 0.83 : 0.49 + 0.14 * sin(tick * 0.57) + 0.27 * charge
    const alpha = pulse * fade
    const following = h.guide && tick < h.guide[1]
    const color = following
      ? tracking
      : shape === 'share'
        ? 0x5ad9ff
        : shape === 'low'
          ? 0xffb749
          : shape === 'pool'
            ? 0xff5d22
            : 0xff5324
    const danger = following
      ? 0x943b80
      : shape === 'share'
        ? 0x257cc1
        : shape === 'low'
          ? 0xf58c33
          : rooted && shape === 'pool'
            ? 0x95382c
            : 0xcb311a
    if (shape === 'line') {
      let dx = b[0] - a[0],
        dz = b[1] - a[1],
        len = Math.hypot(dx, dz) || 1
      let u = -dz / len,
        v = dx / len,
        phi = Math.atan2(dx, dz)
      let steps = Math.ceil(len / (this.final ? 6 : 2.2))
      let pt = (t, k) => this.pt([a[0] + dx * t + u * k, a[1] + dz * t + v * k])
      let wave = clamp(charge ** 1.9) * r
      for (let j = 0; j < steps; j++) {
        let t = j / steps,
          s = (j + 1) / steps
        this.soft.quad(pt(t, r), pt(t, -r), pt(s, -r), pt(s, r), danger, fill)
        for (let sign of [-1, 1]) {
          this.glow.quad(
            pt(t, r * sign),
            pt(s, r * sign),
            pt(s, (r - 0.156) * sign),
            pt(t, (r - 0.156) * sign),
            color,
            alpha
          )
          this.glow.quad(
            pt(t, wave * sign),
            pt(s, wave * sign),
            pt(s, (wave - 0.084) * sign),
            pt(t, (wave - 0.084) * sign),
            color,
            alpha * 0.41
          )
        }
      }
      if (h.screen) {
        const x = h.b[0] - b[0],
          z = h.b[1] - b[1]
        const cyan = 0x61dfff
        const leg = (t, s, y = 0.07) => this.pt([b[0] + x * t + u * s, b[1] + z * t + v * s], y)
        const lim = Math.max(1, Math.ceil(Math.hypot(x, z) / (this.final ? 4.32 : 2.1)))
        for (let j = 0; j < lim; j++) {
          const t = j / lim,
            d = (j + 1) / lim
          this.soft.quad(leg(t, r), leg(t, -r), leg(d, -r), leg(d, r), 0x1f9fc9, alpha * 0.1)
          for (let sign of [-1, 1])
            this.beam(leg(t, r * sign), leg(t + (d - t) * 0.8, r * sign), 0.12, cyan, alpha * 0.83)
        }
        this.beam(leg(0, r), leg(0, -r), 0.26, cyan, alpha)
        this.point(leg(0, 0, 1.44), on ? 4.56 : 1.73, cyan, 0.91)
      }
      this.ring(a, r, 0.14, color, alpha, phi + PI * 0.5, phi + PI * 1.5)
      this.ring(b, r, 0.14, color, alpha, phi - PI * 0.5, phi + PI * 0.5)
      for (let i = 0; i < 7; i++) {
        const p = pt(((i + charge * 2) % 7) / 7, 0)
        this.point(p, 0.69, color, 0.75)
      }
    } else {
      let start = 0,
        end = TAU,
        inner = shape === 'ring' ? h.inner : 0
      if (shape === 'fan') {
        const half = Math.acos(clamp(h.inner, -1, 1)),
          mid = direction(b)
        start = mid - half
        end = mid + half
        for (let v of [start, end]) this.beam(this.pt(a), this.along(a, r, v), 0.18, color, alpha)
      }
      let n = this.final ? 1 : Math.ceil((r - inner) / 2.7)
      for (let j = 1; j <= n; j++) {
        this.ring(a, mix(inner, r, j / n), (r - inner) / n, danger, fill, start, end, 0.124, this.soft)
      }
      this.ring(a, r, 0.134, color, alpha, start, end)
      if (inner) this.ring(a, inner, 0.149, color, alpha, start, end)
      if (!on) {
        this.ring(a, mix(inner, r, charge), 0.11, color, alpha * 0.71, start, end)
        for (let j = 0; j < 10; j++) {
          let angle = mix(start, end, (j + 0.39) / 10)
          const p = this.along(a, r - 0.21, angle)
          this.point(p, 0.76, color, 0.62)
        }
        if (shape === 'disk' || shape === 'share' || shape === 'pool') {
          this.beam(this.pt(a), this.pt(a, 0.49 + 2.74 * charge), 0.086, color, alpha, 0)
          this.ring(a, 0.83, 0.094, color, alpha)
        }
      } else if (shape === 'pool' && !wet && !rooted) {
        if (this.final) this.slag(h, tick, fade)
        else
          for (let j = 0; j < 21; j++) {
            let v = this.along(a, r * clamp(0.61 + 0.34 * sin(j * 11.3)), j * 2.39 + tick * 0.006, 0.17)
            this.point(v, 1.11 + 0.51 * sin(j + tick * 0.31), hot, 0.54 * fade)
            this.beam(
              v,
              plus(v, [0.04, 0.6 + 0.52 * sin(tick * 0.19 + j), 0.17]),
              0.31,
              fire,
              0.37 * fade,
              0
            )
          }
      }
    }
    if (on) {
      let life = clamp((tick - h.impact) / 6)
      if (h.shape === 'line') {
        this.beam(this.pt(a, 0.7), this.pt(b, 0.67), 0.79 * (1 - life), 0xffc066, 0.87)
        this.beam(this.pt(a, 0.8), this.pt(b, 0.77), 2.41 * (1 - life), red, 0.41)
      } else this.ring(a, r * (0.77 + 0.23 * life), 0.64, wet ? water : hot, (1 - life) * 0.86)
    }
  }
  burst(at, r, t, c, n, seed = 0, flare = 1) {
    let rng = random(seed * 753 + 18431)
    const alpha = 1 - smooth(0.14, 1, t)
    this.point(at, r * (0.81 + 1.67 * t), c, alpha * 0.71 * flare)
    this.point(at, r * (1.21 - t), white, alpha * flare)
    for (let i = 0; i < n; i++) {
      let angle = rng() * TAU,
        dist = r * (0.21 + rng() * 1.2),
        vy = r * (0.31 + rng() * 1.21)
      let pos = (u) => plus(at, around(angle, dist * u, u * vy - r * 1.26 * u * u))
      let p = pos(t),
        d = pos(Math.max(0, t - 0.13)),
        shade = i % 3 === 0 ? white : c
      this.beam(p, d, r * 0.017, shade, alpha, alpha * 0.07)
      this.point(p, r * 0.17, shade, alpha * mix(0.57, 1, flare))
    }
  }
  collect(w, s, foes, players) {
    if (this.last === w.tick) return
    if (this.last > w.tick || this.lastStage !== w.stage || w.tick - this.last > 81) this.reset()
    for (let i = 0; i < 3; i++) {
      const now = w.team[i].shield
      if (this.last >= 0 && Math.abs(now - this.protection[i]) >= 3) this.flash[i] = w.tick
      this.protection[i] = now
    }
    this.last = w.tick
    this.lastStage = w.stage
    this.events = this.events.filter((e) => w.tick - e.tick < 66)
    for (let event of w.events) {
      let pos = event.x != null ? [event.x, event.y] : event.pos || event.from
      let item = { ...event, where: pos }
      if (event.kind === 'couple' || event.kind === 'hit') {
        const target = w.enemies.find((m) => m.id === event.id)
        const p = w.team[event.agent].pos
        const angle = (item.back = Math.atan2(p[0] - pos[0], p[1] - pos[1]))
        if (target && !target.hull) {
          item.where = [pos[0] + target.radius * sin(angle), pos[1] + target.radius * cos(angle)]
        }
        const pivot = target?.kind === 35 ? (target.hull ? 2 : 1.22) : (foes.get(event.id)?.pivot ?? 1.17)
        item.contact = this.pt(item.where, clamp(pivot * 0.74, 0.74, 2.08))
      }
      if (event.kind === 'impact') {
        item.area = w.hazards.find((h) => h.id === event.id)
        item.wet = hydraulic(foes.get(item.area?.source))
      }
      if (event.kind === 'strike' || event.kind === 'block' || event.kind === 'evade') {
        const p = w.team[event.agent]
        item.dir = event.direction ?? p.cast?.aim ?? p.face
        item.start = p.pos
        if (event.kind === 'strike') {
          const actor = players[event.agent]
          item.reach = s.info.kits[event.agent][event.ability].reach
          item.source = actor.muzzle(0)
          if (p.class === 4) {
            item.ports = [0, 1, 2].map((k) => actor.muzzle(k))
            item.currents = w.events.filter(
              (h) => h.kind === 'induction' && h.tick === event.tick && h.agent === event.agent
            )
          }
          if (p.class === 5 || p.class === 1) item.offhand = actor.muzzle(1)
        }
        const e = foes.get(event.contact ?? p.cast?.target)
        item.height =
          e?.id === 35 && (e.fx?.expanded || p.class <= 1) ? 1.48 : e ? Math.min(9.1, e.pivot) : 1.21
      }
      if (item.where && Math.hypot(item.where[0] - this.eye[0], item.where[1] - this.eye[2]) > 134) continue
      this.events.push(item)
    }
    if (this.events.length > 138) this.events.splice(0, this.events.length - 138)
  }
  showEvent(e, tick, w) {
    let dt = tick - e.tick
    if (dt < 0) return
    const j = e.agent,
      p = w.team[j],
      kind = e.kind
    if (kind === 'strike' && dt < 18) {
      let from = e.source || this.pt(e.from, p.class === 0 ? 1.21 : 1.44),
        end = this.pt(e.to, e.height)
      let c = energy[p.class],
        r = e.radius || 1
      if (p.class <= 1) {
        if (p.class === 1) cut(this, e, dt, p)
        else ram(this, e, dt)
      } else if (p.class === 3) {
        detonate(this, e, dt)
      } else if (p.class === 5 && e.ability >= 2) {
        this.ring(e.from, (0.11 + dt / 19) * r, 0.61, green, 0.87 - dt / 22)
        for (let m of w.team)
          if (Math.hypot(m.pos[0] - e.from[0], m.pos[1] - e.from[1]) < r) {
            this.arc(from, this.pt(m.pos, 1.46), 0.089, green, 0.7 - dt / 29, tick / 30)
          }
      } else if (p.class === 2) rail(this, e, end, dt)
      else if (p.class === 5) converge(this, e, end, dt)
      else if (p.class === 4 && dt < 12) {
        const alpha = 1 - smooth(0.12, 1, dt / 12)
        this.arc(from, end, 0.104, c, alpha, tick / 30, 0.74)
        const present = [0, 1, 2].map((k) => e.currents?.some((h) => h.sources[k] != null))
        for (let i = 0; i < 3; i++)
          if (present[i]) {
            const off = plus(end, around((i * TAU) / 3 + dt * 0.067, 0.547))
            this.arc(e.ports[i], off, 0.044, tones[i], alpha * 0.73, tick / 30 + i * 0.31, 0.394)
            this.point(off, 1.31, tones[i], alpha)
          }
        for (let i = 0; i < 3; i++) {
          const mark = e.ability === 1 ? 0.47 + (0.53 * dt) / 12 : 1 - smooth(0, 1, dt / 12) * 0.84
          const angle = (i * TAU) / 3 + 0.021 * dt
          this.ring(e.to, r * mark, 0.18, present[i] ? tones[i] : c, alpha * 0.76, angle, angle + 1.95)
        }
        this.point(from, 1.61, c, alpha)
        this.burst(end, e.ability === 3 ? 4.7 : 1.91, dt / 12, c, 11, e.tick, 0.38 * alpha)
      }
    }
    if (kind === 'couple' && dt < 13) {
      // Two short counter-wound traces meet at the contacted plate.
      const life = dt / 13,
        focus = e.contact,
        alpha = 1 - life
      this.point(focus, 2.37, white, clamp(1 - life * 2.7))
      for (let i = 0; i < 2; i++) {
        const color = tones[i ? e.previous : e.affinity]
        let from = focus
        for (let j = 1; j <= 8; j++) {
          const t = j / 8,
            a = i * PI + life * 2.8 + t * 2.34 + e.id
          const r = (0.56 + life * 1.23) * t
          const end = plus(focus, [r * cos(a), r * (i ? 1 : -1) * 0.78, r * sin(a)])
          this.beam(from, end, 0.104 * alpha, color, alpha * (1 - t * 0.54))
          from = end
        }
        this.point(from, 0.87, color, alpha)
      }
    }
    if (kind === 'short' && dt < 18) {
      const life = dt / 18,
        fade = 1 - life
      const from = this.pt(e.from, 1.4),
        pivot = this.pt(e.where, 7)
      this.arc(from, pivot, 0.17 * fade, green, fade, tick / 30, 0.46)
      this.ring(e.where, 6.64 + 4.11 * life, 0.31, green, fade)
      this.burst(pivot, 4.21, life, green, 19, e.tick)
    }
    if (kind === 'shear' && dt < 17) {
      const v = dt / 17
      const cut = this.pt(e.where, 1.57)
      const reel = this.pt(e.to, 2.84)
      const tip = blend(cut, reel, smooth(0, 0.86, v))
      tip[1] += sin(PI * v) * 1.8
      this.beam(tip, reel, 0.21, green, 0.91 * (1 - v))
      this.burst(tip, 1.76, v, green, 11, e.tick)
    }
    if (kind === 'overrun' && dt < 22) {
      const life = dt / 22
      this.ring(e.where, 1 + life * 6, 0.31, green, 0.92 * (1 - life))
      this.burst(this.pt(e.where, 1.35), 4.1, life, green, 24, e.tick)
    }
    if (kind === 'snag' && dt < 22) {
      const life = dt / 22
      const centre = this.pt(e.where, 0.81 + life * 10.39)
      this.point(centre, (1 - life) * 5.83, green, 0.72)
      this.ring(e.where, 1 + life * 10, 0.351, green, 0.94 - life)
      for (const end of [e.a, e.b]) {
        const tip = blend(this.pt(end, 0.93), centre, clamp(life * 1.5))
        this.beam(tip, centre, 0.19, hot, 1 - life)
        this.burst(tip, 2.97, life, green, 12, e.tick)
      }
    }
    if (kind === 'shunt' && dt < 19) {
      const life = dt / 19,
        fade = 1 - life
      const start = this.pt(e.where, 0.92)
      const target = this.pt(e.to, 9.26)
      this.ring(e.where, 1.39 + life * 6.18, 0.42, blue, fade)
      this.arc(start, target, 0.41 * fade, green, fade, tick / 30, 0.91)
      this.beam(start, target, 0.25 * fade, white, fade)
      this.point(blend(start, target, clamp(life * 2)), 6.8, green, fade)
      this.burst(target, 4.11, clamp(life * 1.46), blue, 17, e.tick)
    }
    if (kind === 'impact' && dt < 12) {
      const h = e.area
      let life = dt / 12,
        pos = this.pt(e.where, 0.45)
      if (e.beam_end) {
        const end = this.pt(e.beam_end, 1.29),
          fade = 1 - life
        this.beam(pos, end, 3.21 * fade, fire, fade * 0.73, 0.47)
        this.beam(pos, end, 0.87 * fade, white, fade)
        this.burst(pos, 2.87, life, hot, 18, e.tick)
        return
      }
      if (h?.front) return
      if (this.archive && h && ['seeds', 'tension', 'crush', 'flood'].includes(h.pattern)) {
        if (h.shape !== 'line') {
          this.ring(h.a, h.radius * life, 0.21, 0xff7132, 0.67 * (1 - life))
          this.burst(pos, Math.min(2.41, h.radius * 0.56), life, 0xd48842, 9, e.tick)
        }
      } else if (e.wet && h && h.shape !== 'line' && h.shape !== 'share') {
        this.burst(pos, Math.min(5.8, h.radius), life, water, 31, e.tick)
        this.ring(h.a, h.radius * life, 0.34, foam, 0.61 * (1 - life))
        this.beam(pos, plus(pos, [0, 7.31 * (1 - life), 0]), 1.19, water, 0.73 * (1 - life), 0)
      } else if (!h || h.shape === 'disk' || h.shape === 'share' || h.shape === 'pool') {
        this.burst(pos, Math.min(h?.radius || 3.41, 8.1), life, fire, 24, e.tick)
        this.beam(pos, plus(pos, [0, 8 * (1 - life), 0]), 1.31, hot, 0.63 - life * 0.63, 0)
      } else if (h.shape === 'line') {
        this.beam(pos, this.pt(h.b, 0.46), 0.57 * (1 - life), hot, 1 - life)
      } else {
        this.ring(h.a, h.radius * clamp(0.78 + life * 0.37), 1.31, hot, 1 - life)
      }
    }
    if ((kind === 'recall' || kind === 'reboot') && dt < 26 && e.where) {
      const life = dt / 26,
        power = 1 - life
      const hue = kind === 'recall' ? green : hot
      this.ring(e.where, 0.78 + 2.09 * life, 0.16, hue, power)
      this.ring(e.where, 1.27, 0.09, hue, power, 0, TAU, 0.22 + 3 * life)
      this.beam(
        this.pt(e.where),
        this.pt(e.where, 2.31 + 5.37 * power),
        0.52 * power,
        hue,
        0.62 * power,
        0.41 * power
      )
      this.burst(this.pt(e.where, 1.13), 2.6, life, hue, 16, e.tick)
    }
    if (kind === 'heal' && dt < 21) {
      let life = dt / 21
      this.ring(e.where, 1.31, 0.13, green, 1 - life, 0, TAU, 0.14 + life * 2.29)
      this.point(this.pt(e.where, 1.17), 3.66, green, 0.51 * (1 - life))
    }
    if ((kind === 'sever' || kind === 'reel' || kind === 'detach') && dt < 16 && e.where)
      this.burst(this.pt(e.where, 1.34), 3.73, dt / 16, kind === 'sever' ? green : hot, 23, e.tick)
    if (kind === 'link' && dt < 23)
      this.arc(this.pt(e.from, 2.74), this.pt(e.pos, 2.26), 0.17, green, 1 - dt / 23, tick / 30)
    if ((kind === 'dock' || kind === 'dispatch' || kind === 'recover') && dt < 33) {
      const color = kind === 'recover' ? green : e.enemy === 44 ? hot : blue
      const radius = kind === 'recover' ? 24 : 8
      this.ring(e.where, Math.max(0.25, (radius * dt) / 33), 0.331, color, 0.81 * (1 - dt / 33))
      this.burst(this.pt(e.where, 1.61), 5.33, dt / 33, color, 31, e.tick)
    }
    if (kind === 'evade' && e.refund != null) slip(this, e, p, dt)
    if (kind === 'block' && dt < 14) this.burst(this.pt(e.where, 1.11), 2.24, dt / 14, blue, 17, e.tick)
    if (kind === 'hit' && dt < 10) sparks(this, e, dt)
    if (kind === 'damage' && dt < 9) this.burst(this.pt(e.where, 0.86), 1.91, dt / 9, red, 14, e.tick)
    if ((kind === 'wreck' || kind === 'destroy' || kind === 'stagger' || kind === 'phase') && dt < 34) {
      const breakage = kind === 'stagger',
        shift = kind === 'phase'
      const mass = shift ? 9.1 : e.enemy >= 12 ? 6.51 : 3.77
      const flash = shift ? 0.91 : (breakage ? 0.31 : 0.53) * (1 - smooth(0.15, 5.8, dt))
      this.burst(
        this.pt(e.where, mass * 0.33),
        mass,
        dt / 34,
        breakage ? blue : hot,
        breakage ? 17 : 30,
        e.id ?? e.tick,
        flash
      )
      const radius = smooth(-2, 16, dt) * mass
      const fade = 1 - smooth(4, shift ? 27 : 17, dt)
      if (breakage) {
        for (let j = 0; j < 6; j++)
          this.ring(
            e.where,
            radius,
            0.16,
            blue,
            fade * 0.64,
            (j * PI) / 3 + 0.1,
            ((j + 1) * PI) / 3 - 0.1,
            0.25 + dt * 0.04
          )
      } else if (fade) this.ring(e.where, radius, 0.33, hot, fade * 0.69)
    }
  }
  shield(p, slot, spot, tick, t) {
    const guard = p.guard > 0
    const spark = 1 - smooth(0, 13, tick - this.flash[slot])
    const energy = clamp(p.shield / 52)
    if (!guard && !energy && !spark) return
    // The smaller field shows remaining insulation. Only the Vanguard's
    // arced screen can intercept a strike aimed at the rest of the crew.
    const radius = guard ? 2.43 : 1.46
    const direction = guard ? Math.atan2(p.face[0], p.face[1]) : t * 0.51
    const span = guard ? 2 * Math.acos(0.08) : TAU
    const n = guard ? 10 : 12,
      inc = span / n
    const c = guard ? 0x66d7ff : 0x52ddce
    const peak = guard ? 0.68 : 0.03 + 0.14 * energy + 0.69 * spark
    const low = guard ? -0.51 : -0.43
    const arc = (a, y, r = 1) => plus(spot, around(a, r * radius * (1 - 0.115 * (y - 0.32) ** 2), y))
    for (let j = 0; j < n; j++) {
      const a = direction + (j + 0.5) * inc - span * 0.5
      const k = guard ? 0.79 + 0.21 * cos(3.71 * a + t * 1.94) : 0.64 + 0.36 * sin(j * 1.4 + t)
      const h = guard ? 1.46 + 0.37 * cos(a - direction) : 0.19 + 0.27 * energy + 0.81 * spark
      const lo = arc(a - inc * 0.494, low),
        hi = arc(a + inc * 0.494, low)
      const u = arc(a - inc * 0.463, h - 0.24),
        v = arc(a + inc * 0.463, h - 0.24),
        q = arc(a, h)
      const split = arc(a, low - 0.11)
      const power = peak * k
      if (guard || spark > 0.04) {
        this.glow.quad(lo, hi, v, u, c, 0.029 * power, power * 0.21)
        this.glow.quad(u, v, q, q, c, power * 0.18, power * 0.41)
        this.beam(u, q, 0.037, c, power)
        this.beam(v, q, 0.037, c, power)
        this.beam(lo, u, 0.017, c, power * 0.34, power * 0.51)
        if (j % 2 === 0) {
          this.beam(arc(a, h - 0.17), arc(a, h - 0.38), 0.046, white, power * 0.81)
          this.point(q, 0.67, c, power * 0.73)
        }
      }
      this.beam(lo, split, 0.031, c, power * 0.89)
      this.beam(hi, split, 0.031, c, power * 0.89)
      if (!guard && j % 3 !== 1) this.beam(u, q, 0.025, c, power * 0.72)
    }
    if (guard)
      for (let sign of [-1, 1]) {
        const a = direction + (sign * span) / 2
        this.beam(arc(a, low), arc(a, 1.39), 0.063, white, 0.94)
        this.point(arc(a, low), 1.03, c, 0.84)
      }
    if (spark > 0.21) this.point(spot, 2.91, c, 0.44 * spark)
  }
  player(q, p, slot, w, tick, t, s) {
    let obj = q.root.position,
      pos = [obj.x, obj.z],
      spot = [obj.x, obj.y + 0.71, obj.z],
      angle = q.root.rotation.y,
      c = energy[p.class]
    if (this.survey && p.hp) {
      const ink = [0x62e0da, 0xffcc63, 0x8cacff][slot]
      const pointer = angle
      const radius = slot === s.vantage ? 2.12 : 1.72
      this.ring(pos, radius, 0.168, ink, 0.84, pointer + 0.34, pointer + TAU - 0.34, 0.194)
      for (const sign of [-1, 1]) {
        this.beam(
          plus(spot, around(pointer + sign * 0.38, radius, -0.37)),
          plus(spot, around(pointer, radius + 0.77, -0.21)),
          0.139,
          ink,
          0.96
        )
      }
    }
    if (p.flight) wake(this, spot, p.flight, p.class)
    if (p.impulse) skid(this, p, spot, tick)
    if (!p.hp) {
      if (p.flight?.land < 0) {
        this.point(spot, 1.49, red, 0.73)
        return
      }
      this.ring(pos, 1.93, 0.13, 0xff8b4c, 0.71)
      if (w.stage.startsWith('day') && Math.hypot(...(p.velocity || [0, 0])) > 0.3 && !p.travel) {
        for (let s of [-1, 1]) {
          const rail = plus(spot, around(angle + (s * PI) / 2, 0.48, -0.43))
          this.beam(
            rail,
            plus(rail, around(angle + PI, 1.34 + 0.23 * sin(t * 21), -0.21)),
            0.065,
            hot,
            0.74
          )
        }
      }
      this.beam(spot, plus(spot, [0, 6, 0]), 0.11, red, 0.86, 0)
      this.point(spot, 2.47, red, 0.58 + 0.19 * sin(t * 5))
      return
    }
    const cast = p.cast
    if (p.invuln && cast?.op === 'dodge') {
      for (let s of [-1, 1]) {
        const a = plus(spot, around(angle + (s * PI) / 2, 0.52, 0.24))
        this.beam(a, plus(a, around(angle + PI, 3.71, -0.39)), 0.17, blue, 0.87, 0)
      }
    }
    this.shield(p, slot, spot, tick, t)
    if (
      p.guard &&
      w.team[s.vantage] &&
      Math.hypot(w.team[s.vantage].pos[0] - pos[0], w.team[s.vantage].pos[1] - pos[1]) < 11
    )
      shelter(this, p, spot)
    if (cast) {
      const elapsed = cast.elapsed
      const wind = clamp(elapsed / Math.max(1, cast.wind))
      const charging = elapsed < cast.wind
      if (cast.op === 'supply' && w.team[cast.ally] && charging) {
        const to = w.team[cast.ally]
        const end = [to.pos[0], to.height + 1.13, to.pos[1]]
        const curve = (u) => {
          const v = blend(spot, end, u)
          v[1] += 4.31 * u * (1 - u)
          return v
        }
        const moving = curve(wind)
        this.beam(curve(Math.max(0, wind - 0.23)), moving, 0.087, green, 0.06, 0.89)
        this.point(moving, 1.23, green, 0.77)
        this.point(moving, 0.51, white, 1)
      } else if (cast.op === 'recall' && charging) {
        const site = s.info.sites[cast.target],
          ally = w.team[cast.ally]
        if (site) {
          const port = this.pt(site.pos, 1.73)
          this.arc(spot, port, 0.063, green, 0.74, t, 0.18)
          this.ring(site.pos, 2.68, 0.14, green, 0.97, t, t + TAU * wind, 0.21)
          this.point(port, 1.38 + 2.21 * wind, green, 0.72)
        }
        if (ally && !ally.hp) {
          this.ring(ally.pos, 1.92, 0.18, green, 0.96, 0, TAU * wind, 0.22)
          this.ring(ally.pos, 1.29, 0.08, green, 0.71, t, t + TAU, 0.21 + wind * 2.47)
        }
      } else if (
        cast.op === 'repair' ||
        cast.op === 'revive' ||
        (p.class === 5 && cast.op === 'secondary')
      ) {
        const ally = w.team[cast.ally]
        if (ally) {
          const dest = [ally.pos[0], ally.height + 1.21, ally.pos[1]]
          if (p.class === 5) {
            this.arc(q.muzzle(0), dest, 0.065, green, 0.81, t, 0.224)
            this.arc(q.muzzle(1), dest, 0.065, green, 0.81, t + 0.23, 0.224)
          } else this.arc(spot, dest, 0.103, green, 0.86, t, 0.26)
        }
        this.point(spot, 3.17, green, 0.61)
        this.ring(pos, 1.31, 0.14, green, 0.91, 0, TAU * wind, 0.21)
      } else if (['primary', 'secondary', 'skill', 'ultimate'].includes(cast.op) && charging) {
        const ability = ['primary', 'secondary', 'skill', 'ultimate'].indexOf(cast.op)
        const spec = s.info.kits[slot][ability],
          follow = slot === s.vantage
        if (p.class === 3) {
          chamber(this, q, cast, spec, wind, follow, tick)
        } else if (p.class === 2) {
          rifle(this, q, cast, wind, follow, spec)
        } else if (p.class === 4) {
          const target = w.enemies.find((e) => e.id === cast.target)
          const center = [obj.x, obj.y + 1.512, obj.z]
          for (let i = 0; i < 3; i++) {
            const node = q.muzzle(i)
            const charge = target?.state[i] ? 1 : 0.22
            const color = [fire, blue, hot][i]
            this.arc(node, center, 0.043, color, charge * wind, t, 0.16)
            this.point(node, 0.648 + charge * 1.19, color, wind * charge)
          }
          this.point(center, 1.82, c, 0.618 * wind)
        } else if (p.class === 1 || p.class === 5) {
          for (let i = 0; i < 2; i++) this.point(q.muzzle(i), 0.6 + wind * 1.279, c, 0.6)
        } else if (cast.op === 'ultimate') {
          this.point(q.muzzle(), 0.77 + wind * 1.67, c, 0.82)
        }
      }
    }
    if (p.zone) fieldPulse(this, p, w, tick, slot === s.vantage)
  }
  opponent(q, e, w, tick, t, foes, lock, info) {
    const n = q.root.position,
      u = [n.x, n.z],
      pivot = q.cradle?.visible ? q.pivot : Math.min(q.pivot, q.tall * 0.66)
    let v = [n.x, n.y + pivot, n.z],
      c = q.light
    const h = q.fx
    if (this.survey && e.kind >= 20 && e.kind < 38 && !e.hull) {
      const angle = direction(e.aim || e.face)
      const ink = e.break_left ? blue : 0xffa874
      for (let j = 0; j < 8; j++) {
        const a = angle + ((j + 0.5) * TAU) / 8
        this.ring(u, e.radius, 0.14, ink, 0.82, a - 0.32, a + 0.32, 0.21)
      }
      for (const sign of [-1, 1])
        this.beam(
          this.along(u, e.radius, angle + sign * 0.13, 0.23),
          this.along(u, e.radius + 1.49, angle, 0.26),
          0.17,
          ink,
          0.97
        )
    }
    if (e.grid) current(this, q, e, w, info, v, t)
    if (e.tow) {
      const dx = w.storm.center[0] - n.x,
        dz = w.storm.center[1] - n.z
      const length = Math.hypot(dx, dz),
        back = length - 5.74
      const strength = 0.79 + 0.17 * sin(t * 7)
      // Pulse down the cable into the pressure lift. A stagger darkens
      // the weapon system, but the two capstans keep hauling the load.
      for (let s of [-1, 1]) {
        const p = (d) => [
          n.x + (dx * d - dz * 0.264 * s) / length,
          n.y + 0.42,
          n.z + (dz * d + dx * 0.264 * s) / length,
        ]
        if (back > 3.72) this.beam(p(3.63), p(back), 0.058, c, 0.68)
        for (let d = 3.73 + ((tick * 0.176 + s * 9) % 5); d < back; d += 5) {
          this.beam(p(d), p(Math.min(back, d + 1.21)), 0.116, c, 0.93)
          if (s === 1) this.point(p(d), 1.14, c, 0.7)
        }
      }
      const disk = [n.x + (dx * back) / length, n.z + (dz * back) / length]
      this.ring(disk, 0.683, 0.169, c, strength, 0, TAU, 0.39)
      if (e.tow[1] - tick < 160) this.point(this.pt(disk, 0.51), 2.86, c, 0.615 * strength)
    }
    if (e.kind >= 20 && e.kind < 32 && e.support > 0) {
      const a = t * 0.44,
        k = Math.min(1, e.support / 32)
      for (let j = 0; j < 7; j++) {
        const r = a + (j * TAU) / 7
        this.ring(u, e.radius + 0.26, 0.17, blue, 0.76 * k, r, r + 0.64, 0.48)
        this.ring(u, e.radius + 0.18, 0.096, blue, 0.47 * k, r, r + 0.64, 0.74)
        this.beam(
          this.along(u, e.radius + 0.21, r, 0.38),
          this.along(u, e.radius - 0.86, r, e.radius * 0.8),
          0.116,
          blue,
          0.55 * k,
          0.05
        )
      }
    }
    if (e.kind >= 38 && e.kind <= 43 && !e.break_left) {
      const boss = w.enemies.find((m) => m.kind >= 32 && m.kind < 38)
      if (boss) {
        let parent = foes.get(boss.id)
        if (parent) {
          const p = parent.root.position
          const cableEnd = [p.x, p.y + parent.pivot, p.z]
          if (e.kind === 43) {
            const k = e.pattern === 'mend' ? 0.95 : 0.34
            this.arc(v, cableEnd, 0.078 + 0.051 * k, 0x9af6c6, k, t, 0.19)
            this.point(blend(v, cableEnd, (t * 0.62) % 1), 1.74, 0xffed88, 0.69 * k)
          } else this.arc(v, cableEnd, 0.13, 0xc17aff, 0.94, t, 0.91)
          if (q.cradle?.visible) {
            const foot = this.pt(u, 0.14)
            this.beam(v, foot, 0.24, q.light, 0.57, 0.38)
            this.ring(u, e.radius, 0.17, q.light, 0.78, 0, TAU, 0.23)
            this.point(foot, 4.6, q.light, 0.84)
          }
        }
      }
    }
    const hue = e.break_left ? blue : e.mark ? 0xffd472 : e.vulnerable ? 0xffb748 : 0xff7137
    if (e.id === lock || e.mark || e.vulnerable || e.break_left) {
      for (let j = 0; j < 4; j++) {
        let a = (j * PI) / 2 + t * 0.61
        this.ring(u, e.radius + 0.34, e.id === lock ? 0.167 : 0.087, hue, 0.81, a, a + 1.16)
      }
    }
    if (q.stays && h) {
      q.shaft.updateWorldMatrix(true, false)
      const bearing = this.localPoint.set(0, 0, 0).applyMatrix4(q.shaft.matrixWorld).toArray()
      for (let [i, stay] of q.stays.entries()) {
        stay.updateWorldMatrix(true, false)
        const node = this.localPoint.setFromMatrixPosition(stay.matrixWorld).toArray()
        const k = 0.5 + 0.5 * sin(i * 1.81 + t * 2.17)
        const link = blend(node, bearing, 0.73)
        link[1] -= 1.03
        this.beam(node, link, 0.109, c, 0.27 + k * 0.19, 0.11)
        this.beam(link, bearing, 0.093, c, 0.11, 0.36)
        this.point(node, 2.04, c, 0.56)
        if (h.power > 0.09) this.beam(node, bearing, 0.19, c, h.power * 0.46)
      }
    }
    if (q.thread) {
      const [carriage, ...spools] = q.thread.map((end) => {
        end.updateWorldMatrix(true, false)
        return this.localPoint.setFromMatrixPosition(end.matrixWorld).toArray()
      })
      const power = e.pattern === 'mend' ? h.power : 0
      for (let end of spools) {
        this.beam(carriage, end, 0.043 + 0.044 * power, power > 0.19 ? green : c, 0.46 + 0.32 * power)
        if (power > 0.16) this.point(blend(end, carriage, (t * 2.671) % 1), 0.79, green, power)
      }
    }
    if (q.links && h?.phase > 0.05) {
      const ends = q.links.map((link) => {
        link.updateWorldMatrix(true, false)
        return this.localPoint.setFromMatrixPosition(link.matrixWorld).toArray()
      })
      for (let [j, port] of ends.entries()) {
        this.beam(v, port, 0.096, c, 0.61 * h.phase)
        if (h.power > 0.06) this.beam(port, ends[(j + 1) % ends.length], 0.071, c, 0.8 * h.power * h.phase)
        this.point(port, 1.61 + 1.84 * h.power, c, h.phase * 0.71)
      }
    }
    if (e.kind === 33 && q.relays && h) {
      const center = [n.x, n.y + q.pivot, n.z],
        power = h.expanded ? 0 : 1
      this.point(center, 13.76, 0xff8339, 0.31 + 0.37 * h.wind)
      this.point(center, 7.41, 0xffba55, 0.71)
      const exits = w.hazards.filter((z) => z.source === e.id && z.pattern === 'satellite')
      if (power > 0.03)
        for (const [j, relay] of q.relays.entries()) {
          relay.updateWorldMatrix(true, false)
          const u = this.localPoint.setFromMatrixPosition(relay.matrixWorld).toArray()
          this.arc(center, u, 0.11, 0xb572fa, power * (0.64 + 0.13 * sin(t * 8 + j)), t + j * 0.76, 0.56)
          this.point(u, 3.91, 0xffac41, power * 0.36)
          const pulse =
            exits.length === 1 && Math.hypot(u[0] - exits[0].a[0], u[2] - exits[0].a[1]) < 13
              ? exits[0]
              : exits.length > 1
                ? exits[j]
                : null
          if (!pulse) continue
          const port = this.pt(pulse.a, 0.47)
          const charge = clamp((tick - pulse.start) / (pulse.impact - pulse.start))
          this.arc(u, port, 0.083 + 0.16 * charge, 0xdc8af8, 0.61 + charge * 0.34, t, 0.67)
          this.point(port, 2.31 + 4.19 * charge, hot, 0.93)
          this.ring(pulse.a, 0.61 + charge, 0.17, 0xff8745, 0.93, 0, TAU, 0.27)
        }
    }
    if (e.kind === 32 && q.launch && h) {
      for (const shoe of q.shoes) {
        shoe.updateWorldMatrix(true, false)
        const point = this.localPoint.setFromMatrixPosition(shoe.matrixWorld)
        const xy = [point.x, point.z]
        if (point.y < 1.79) this.ring(xy, 2.67, 2.67, 0x1f1013, 0.33, 0, TAU, 0.084, this.soft)
        if (h.move > 0.19 || h.fire > 0.1) {
          const force = clamp(h.move + h.fire)
          for (let j = 0; j < 6; j++) {
            const step = (t * 1.91 + j * 0.367) % 1
            this.point(
              this.along(xy, 1.81 + step * 1.03, j * 2.396, 0.24 + step * 0.37),
              1.69 * step,
              0x9c7966,
              (1 - step) * force * 0.29
            )
          }
        }
      }
      const rack = q.launch[0],
        gun = q.launch[1]
      rack.updateWorldMatrix(true, false)
      gun.updateWorldMatrix(true, false)
      if (h.phase > 0.39 && h.pattern !== 'bore') {
        q.bore.updateWorldMatrix(true, false)
        const port = this.localPoint.set(0, 0, 6.07).applyMatrix4(q.bore.matrixWorld).toArray()
        this.point(port, 2 + 3.4 * h.wind, c, 0.33 + 0.41 * h.wind)
        if (h.fire > 0.09)
          this.beam(port, plus(port, around(direction(e.aim || e.face), 12, -3.41)), 0.69, hot, h.fire, 0.0)
      }
      if (h.wind > 0.03 || h.fire > 0.1) {
        const d = h.wind + h.fire
        if (['barrage', 'salvo', 'crush'].includes(h.pattern)) {
          for (let j = 0; j < 4; j++) {
            const p = this.localPoint
              .set(j % 2 ? 0.81 : -0.81, j < 2 ? -0.79 : 0.79, 3.1)
              .applyMatrix4(rack.matrixWorld)
              .toArray()
            this.point(p, 1.46 + 1.17 * h.wind, hot, d * 0.67)
          }
        } else
          for (let j = 0; j < 7; j++) {
            const p = this.localPoint
              .set(1.38 * sin((j * TAU) / 7), 1.38 * cos((j * TAU) / 7), 4.69)
              .applyMatrix4(gun.matrixWorld)
              .toArray()
            this.point(p, 1.07 + 1.19 * h.fire, c, 0.71 * d)
          }
      }
    }
    if (e.kind === 34 && q.emitter && h) {
      q.emitter.updateWorldMatrix(true, false)
      const mouth = this.localPoint.set(0, -18.09, 0).applyMatrix4(q.emitter.matrixWorld).toArray()
      const power = Math.max(h.anticipation, h.fire)
      const base = [u[0], n.y + 0.39, u[1]]
      this.point(mouth, 3.51 + power * 3.71, hot, 0.61 + 0.37 * power)
      this.beam(mouth, base, 0.26 + 1.17 * h.fire, 0xffae3e, 0.19 + 0.81 * power, 0.04 + 0.57 * h.fire)
      if (h.fire > 0.01) this.point(base, 8.71 * h.fire, 0xffebba, 0.91)
      if (power > 0.05)
        for (let [j, shutter] of q.ports.entries()) {
          shutter.updateWorldMatrix(true, false)
          const socket = this.localPoint.set(0, -11.91, -4.71).applyMatrix4(shutter.matrixWorld).toArray()
          const k = power * (0.64 + 0.31 * sin(1.67 * j + t * 8))
          this.point(socket, 2.64 * k + 1.31, hot, k)
          if (h.phase < 0.31 || j % 2 === 0) {
            const t0 = blend(socket, mouth, smooth(0.04, 0.9, power))
            this.beam(socket, t0, 0.13 + 0.07 * h.fire, hot, 0.73 * k, 0.16 * k)
            this.point(t0, 1.47, white, k)
          }
        }
      if (h.fire > 0.03) {
        const impact = w.hazards.find(
          (g) => g.source === e.id && g.pattern === e.pattern && g.shape === 'disk'
        )
        if (impact) this.beam(mouth, this.pt(impact.a, 0.14), 0.68, white, 0.84 * h.fire)
      }
    }
    if (e.kind === 35 && q.hull && h) {
      pressureValve(this, q, e, tick, t)
      q.hull.updateWorldMatrix(true, false)
      const world = (x, y, z) => this.localPoint.set(x, y, z).applyMatrix4(q.hull.matrixWorld).toArray()
      const air = 1 - h.phase
      // Sparks stream from the cut end of the port heat exchanger. Use
      // absolute age so they survive seeks without a particle simulation.
      const breach = world(-10.39, 0.41, -21.87)
      const activity = clamp(0.7 + 0.18 * sin(2.19 * t) + 0.21 * sin(11.61 * t)) * (0.55 + 0.44 * air)
      this.point(breach, 4.17, fire, 0.68 * activity)
      for (let j = 0; j < 34; j++) {
        const k = (j * 0.713 + t * (0.537 + 0.021 * (j % 13))) % 1
        const power = activity * (1 - k * k) * smooth(0, 0.067, k)
        const outward = 2.61 + sin(j * 4.62) * 1.64
        const seed = 6.86 + (j % 7)
        const p = world(
          -10.86 - outward * k,
          0.31 + 0.47 * cos(j * 5),
          -21.87 + 0.94 * sin(j * 53.1) - seed * k
        )
        p[1] += 1.64 * sin(k * 4.1) * sin(j * 1.39) - 18.1 * k * k
        if (p[1] < 0.13) continue
        const tail = blend(p, breach, 0.024)
        tail[1] += 0.11 + 0.61 * k * k
        this.beam(p, tail, j % 8 ? 0.039 : 0.106, j % 3 ? hot : fire, 0.79 * power, 0)
        if (j % 6 === 0) this.point(p, 0.64, hot, 0.63 * power)
      }
      if (air > 0.01) {
        for (let s of [-1, 1]) {
          const motor = world(s * 3.11, 1.1, -29.81)
          this.point(motor, 5.1, fire, air * 0.81)
          this.beam(motor, world(s * 3.11, 1.1, -34.31 - h.wind * 3.6), 1.21, hot, 0.36 * air, 0)
          for (let j of [0, 1, 2]) {
            const x = s * 2.39,
              y = j === 1 ? -6.71 : -6.17,
              z = -13.7 + j * 9.2
            const a = world(x, y, z),
              d = world(x, y - 2.17 - h.wind * 1.93, z - 0.71)
            this.beam(a, d, 0.61, hot, 0.46 * air, 0)
            this.point(a, 4.7, fire, 0.63 * air)
          }
        }
        // Four sheathed hoists run from the lift shoe to the underside
        // of the ship. A pressure surge runs up each cable on contact.
        if (q.inductor?.visible) {
          q.inductor.updateWorldMatrix(true, false)
          for (let j = 0; j < 4; j++) {
            const angle = (0.25 + 0.5 * j) * PI
            const pt = this.localPoint
              .set(9.89 * sin(angle), 2.39, 9.89 * cos(angle))
              .applyMatrix4(q.inductor.matrixWorld)
              .toArray()
            const high = world(5.61 * sin(angle), -2.94, 9.94 * cos(angle))
            const f = (t * 0.497 + j * 0.25) % 1
            const light = blend(pt, high, f)
            this.beam(pt, high, 0.143, 0x291c20, 0.96, 0.99, this.soft)
            this.beam(pt, high, 0.047, hot, 0.54 + 1.1 * h.hurt, 0.47 * air)
            this.beam(light, blend(pt, high, Math.max(0, f - 0.31)), 0.107, white, 0.89, 0)
            this.point(light, 1.11, hot, 0.73)
            this.point(pt, 2.01, fire, 0.51 + 0.47 * h.hurt)
          }
        }
      }
      if (h.change > 0.871 && e.change) {
        const f = smooth(0.871, 1, h.change)
        for (let j = 0; j < 27; j++) {
          const a = j * 2.39
          const p = world(9 * sin(a), 0, 16 * cos(a))
          p[1] = 1 + sin(f * PI) * (0.81 + (j % 6) * 0.63)
          this.burst(p, 6, f, hot, 6, 442 + j)
        }
      }
    }
    if (!h) return
    if (q.outlets.length && h.power > 0.03 && !e.break_left) {
      for (let { emitter, patterns } of q.outlets) {
        if (patterns && !patterns.includes(e.pattern)) continue
        emitter.updateWorldMatrix(true, false)
        const point = this.localPoint.setFromMatrixPosition(emitter.matrixWorld).toArray()
        const size = Math.min(e.radius, 5) * (0.83 + 0.61 * h.fire)
        this.point(point, size * 1.38, c, h.power * 0.76)
        if (h.fire > 0.03) this.point(point, size * 0.48, white, h.fire)
      }
    } else if (h.wind > 0.08 || e.break_left) {
      const k = e.break_left ? 0.91 : h.wind,
        dir = direction(e.aim || e.face)
      const p = plus(v, around(dir, e.radius * 0.76, 0))
      this.point(p, Math.min(16, e.radius * (1.39 + k * 1.21)), e.break_left ? blue : c, 0.16 + k * 0.42)
      // Small tools need one compact glint, leaving the moving parts clear.
      if (e.kind >= 12 || e.break_left)
        for (let j = 0; j < 8; j++) {
          const phi = t * 3.15 + j * PI * 0.25
          const point = plus(p, around(phi, (0.09 + k * 0.19) * e.radius, sin(3 * phi) * 0.21 * e.radius))
          this.point(point, 0.51 + k * 1.16, e.break_left ? blue : hot, 0.61)
        }
    }
    if (e.kind === 31) {
      const center = [n.x, n.y + 7.81, n.z]
      this.point(center, 11.6 + 5.731 * h.power, 0xffab31, 0.52 + 0.29 * h.power)
      this.point([n.x, n.y + 3.611, n.z], 17.39, hot, 0.34)
      if (e.pattern === 'collapse')
        for (let j = 0; j < 4; j++) {
          const p = plus(center, around(t * 0.639 + (PI / 2) * j, 4.19, 1.139 * sin(t * 3 + j)))
          this.point(p, 4.71, fire, 0.57 * h.wind)
        }
    }
    if (e.kind === 36 && q.foundry && h) {
      // Thermal spill travels with the articulated housings. The small
      // rivulets drop in world space even when the flying jacket rolls.
      const firebox = (shell, j, r) => {
        shell.updateWorldMatrix(true, false)
        const mouth = (x, y, z) => this.localPoint.set(x, y, z).applyMatrix4(shell.matrixWorld).toArray()
        const pulse =
          0.623 + 0.163 * sin(t * 5.34 + j * 0.76) + 0.11 * sin(7.67 * t + j * 2.32) + h.wind * 0.152
        const axis = j === 1 || j === 3 ? -1 : 1
        const a = mouth(0, 0.119 * r, r * 1.053 * axis)
        this.point(a, 2.24 * r, fire, pulse * 0.536)
        this.point(a, 1.21 * r, hot, pulse * 0.356)
        if (h.change > 0.34) return
        for (let i = 0; i < 6; i++) {
          const u = (i * 0.39 + j * 0.719 + t * (0.91 + 0.37 * cos(i + 5 * j))) % 1
          const p = mouth(r * 0.354 * sin(4 * i + 6 * j), -0.89 * r, 0.831 * r * axis)
          p[1] -= u * u * 6.39
          if (p[1] < 0.18) continue
          const v = plus(p, [0.051, 0.069 + 0.47 * u, 0])
          this.beam(p, v, 0.071, hot, 0.463 * pulse, 0)
          this.point(p, 0.456, fire, pulse)
        }
      }
      firebox(q.foundry, -1, 5.31)
      for (let [i, o] of q.drum.entries()) firebox(o, i, i < 2 ? 3.58 : 2.86)
    }
    if (e.kind === 36 || e.kind === 28 || e.kind === 31 || e.kind === 33 || e.kind === 34) {
      const lit = e.kind === 36 ? hot : q.light
      this.point([n.x, n.y + 0.33, n.z], e.radius * 2.36, lit, 0.34)
      this.point(v, e.radius * 2.84, lit, 0.26)
      if (e.kind === 36 && e.phase === 2)
        for (let j = 0; j < 37; j++) {
          let x = j * 2.39 + t * (0.81 + (j % 3) * 0.44)
          this.point(
            plus(v, around(x, 9 + 4.01 * sin(x + j), sin(j * 0.76 + t * 1.71) * 9.9)),
            j % 3 ? 0.81 : 1.71,
            hot,
            0.66
          )
        }
    }
    if (e.change > 0) {
      const change = h?.change ?? 1 - clamp(e.change / (e.kind >= 20 && e.kind < 38 ? 77 : 32))
      if (e.kind >= 20 && e.kind < 32) disengage(this, q, e, change)
      else if (change > 0.51) this.burst(v, e.radius * 2.02, (change - 0.51) * 2, hot, 63, e.id)
    }
  }
  draw(camera, w, players, foes, s, tick, t, pixels) {
    this.final = w.stage === 'final'
    const pilot = w.team[s.slot]
    this.below = !this.final && lowerLevel(w.team[s.vantage])
    this.eye = camera.position.toArray()
    if (!this.final) {
      this.infrastructure(t)
      vent(this, w, tick)
    }
    this.archive = this.final && s.info.boss === 5
    this.collect(w, s, foes, players)
    for (let h of w.result === 'victory' ? [] : w.hazards) {
      const q = foes.get(h.source)
      if (h.front) {
        refraction(this, h, q, tick, t)
        continue
      }
      this.soft.footprint = this.glow.footprint = Number(!this.final)
      if (!h.haul || tick >= h.haul[2]) this.area(h, tick, hydraulic(q), this.archive)
      if (h.shape === 'pool' || h.shape === 'share') this.valves(h, tick, w.team)
      this.soft.footprint = this.glow.footprint = 0
      if (!q) continue
      if (h.pattern === 'lens') {
        lens(this, h, q, tick, t)
        continue
      }
      if (h.haul) {
        furnaceLink(this, h, w, tick, t, q)
        continue
      }
      const origin = q.root.position
      const muzzle = [origin.x, origin.y + q.pivot, origin.z],
        u = clamp((tick - h.start) / (h.impact - h.start))
      if (q.outlets.length) {
        const active = q.outlets.filter((r) => !r.patterns || r.patterns.includes(h.pattern))
        const discharge = active[h.id % active.length]?.emitter
        if (discharge) {
          discharge.updateWorldMatrix(true, false)
          this.localPoint.setFromMatrixPosition(discharge.matrixWorld).toArray(muzzle)
        }
      }
      const pt = this.pt(h.a, 0.56)
      if (h.pattern === 'tractor' && h.pull > 0) {
        intake(this, h, tick, muzzle)
        continue
      }
      if (powered(this, h, q, w, s.info, tick, t)) continue
      if (q.id >= 20 && q.id < 32 && nightStroke(this, h, q, tick, t, muzzle)) continue
      if (h.sweep) continue
      if (h.pattern === 'tension') {
        tension(this, h, q, tick, t, foes, players, w)
        continue
      }
      if (h.pattern === 'blowdown') continue
      if (h.pattern === 'furnace' && h.port != null) slagRail(this, h, q, tick, t)
      if (h.pattern === 'broadside') {
        broadside(this, h, q, tick, t, foes)
        continue
      }
      if (this.final && release(this, h, q, tick, t, muzzle)) continue
      if (h.guide) {
        sights(this, h, w, tick, t)
        if (h.pattern === 'tripline') {
          tripline(this, h, tick, t)
          continue
        }
        if (h.pattern === 'backfeed') {
          returnArc(this, h, q, w, tick, t)
          continue
        }
        if (h.beam) {
          guidedBeam(this, h, q, tick, t)
          continue
        }
      }
      if (q.launch && h.shape === 'disk' && ['barrage', 'salvo', 'crush', 'bore'].includes(h.pattern)) {
        // The exhaust and flight line meet the same launch tube and
        // impact point. Each projectile uses its own delayed release.
        const origin = q.launch[0]
        origin.updateWorldMatrix(true, false)
        const left = h.id % 2 ? 0.81 : -0.81
        const begin = this.localPoint
          .set(left, h.id % 4 < 2 ? 0.79 : -0.79, 3.07)
          .applyMatrix4(origin.matrixWorld)
          .toArray()
        const k = 1 - (h.impact - tick) / Math.min(24, (h.impact - h.start) * 0.79)
        if (k > 0 && k <= 1) {
          const flight = (u) => {
            const p = blend(begin, pt, u)
            p[1] += 12.4 * sin(PI * u)
            return p
          }
          const head = flight(k),
            tail = flight(Math.max(0, k - 0.044))
          this.beam(tail, head, 0.44, 0x514741, 0.99, 1, this.soft)
          this.point(tail, 2.47, fire, 0.94)
          this.point(tail, 0.91, white, 0.91)
          for (let j = 1; j < 10 && k > j * 0.024; j++) {
            const p = flight(k - j * 0.024)
            this.point(p, 0.39 + 0.16 * j, j > 3 ? 0xc3967d : hot, (1 - j / 10) * 0.46)
          }
        }
        continue
      }
      if (this.archive && ['seeds', 'chains', 'grid', 'wake', 'flood', 'crush'].includes(h.pattern)) {
        heave(this, h, tick, t, origin)
        continue
      }
      if (q.id === 25 && h.pattern === 'surge') {
        this.gust(h, tick)
        continue
      }
      if (headAt(q.id, h)) {
        const { p, y } = lightPath(h, tick)
        const lens = this.pt(p, y)
        const end = this.pt(h.b, 0.443)
        const time = tick - h.impact
        const power = smooth(-17, 0, time)
        if (y > 1) this.point(lens, 1.341 + 1.61 * power, blue, 0.56 + 0.44 * power)
        if (time > -18 && time < 0) {
          this.beam(lens, end, 0.044 + 0.053 * power, hot, 0.23 + 0.49 * power)
          this.point(lens, 1.876 * power, white, 0.94)
        }
        if (time >= 0) {
          this.beam(lens, end, 0.29, white, 0.91)
          this.beam(lens, end, 0.81, red, 0.61)
        }
        continue
      }
      if (
        h.shape === 'line' &&
        !['rush', 'chains', 'hammer', 'barricade', 'lockdown', 'windrow', 'crossing'].includes(h.pattern) &&
        h.impact - tick < 6
      ) {
        const end = h.screen ? this.pt(h.screen[1], 1.43) : this.pt(h.b, 0.74)
        const start =
          q.id === 31 && h.pattern === 'ricochet'
            ? this.pt(h.a, 2.91)
            : Math.hypot(h.a[0] - origin.x, h.a[1] - origin.z) < 3.91
              ? muzzle
              : this.pt(h.a, 0.74)
        this.beam(start, end, 0.089, h.impact > tick ? red : white, 0.81)
        if (h.impact <= tick) this.beam(start, end, 0.47, 0xff9a58, 0.86)
      }
      if (hydraulic(q)) {
        this.water(h, tick, muzzle, pt)
        continue
      }
      if (
        (q.id === 26 &&
          h.shape === 'disk' &&
          ['hammer', 'drill', 'crush', 'compactor'].includes(h.pattern)) ||
        h.pattern === 'slam' ||
        h.pattern === 'tractor' ||
        h.pattern === 'chains'
      )
        continue
      if ((h.shape === 'disk' || h.shape === 'pool') && u > 0.24 && u < 1 && h.pattern !== 'collapse') {
        const f = smooth(0.24, 1, u)
        const v = blend(muzzle, pt, f)
        v[1] += 7.61 * sin(PI * f)
        this.point(v, 2.91, fire, 1)
        this.point(v, 0.79, white, 1)
        this.beam(v, plus(v, [0, 1.34, 0]), 0.31, hot, 0.9, 0)
      }
    }
    for (let [point] of w.supplies) {
      this.point(this.pt(point, 0.72), 2.81, green, 0.87)
      this.ring(point, 1.39, 0.17, green, 0.76)
    }
    const aim = s.aimPoint?.()
    if (aim) {
      const reach = s.info.kits[s.slot][0].reach
      const dx = aim[0] - pilot.pos[0],
        dz = aim[1] - pilot.pos[1],
        d = Math.hypot(dx, dz)
      const near = pilot.pos.map((v, i) => v + (aim[i] - v) * Math.min(1, reach / (d || 1)))
      const color = d > reach ? hot : blue
      const radius = pilot.class === 3 ? s.info.kits[s.slot][0].area : 1.03
      const launcher = players[s.slot].muzzle()
      this.beam(launcher, this.pt(near, 0.29), 0.04, color, 0.39, 0.81)
      for (let i = 0; i < 4; i++)
        this.ring(near, radius, 0.11, color, 0.92, (i * PI) / 2 + 0.24, ((i + 1) * PI) / 2 - 0.24, 0.22)
      this.point(this.pt(near, 0.36), 0.84, color, 0.77)
    }
    players.forEach((q, i) => this.player(q, q.motion ?? w.team[i], i, w, tick, t, s))
    for (let e of w.enemies) {
      let q = foes.get(e.id)
      if (q) this.opponent(q, e, w, tick, t, foes, s.lock, s.info)
    }
    for (let e of this.events) this.showEvent(e, tick + (this.tail || 0) * 30, w)
    for (const { q, e, age, major, parts } of this.scrap || []) {
      if (!major || age < 0) continue
      const radius = Math.max(4, e.radius)
      const pos = q.root.position
      const rng = random(757 * e.id)
      for (let n = 0; n < 8; n++) {
        const offset = rng() * TAU,
          dist = (0.21 + 0.86 * rng()) * radius
        const height = (0.45 + 0.38 * rng()) * q.pivot
        const delay = 0.095 * n + 0.37 * rng()
        const u = (age - delay) / 1.27
        if (u > 0 && u < 1) {
          const center = plus(
            pos.toArray(),
            around(offset, dist, Math.max(1.12, height - 5.2 * delay * delay))
          )
          this.burst(center, Math.min(4.6, radius * 0.52), u, hot, 9, e.id * 10 + n, 0.64)
        }
      }
      let limit = 9
      for (const part of parts) {
        const elapsed = age - part.land
        if (elapsed < 0 || elapsed >= 1.22 || part.size < 0.19) continue
        const center = part.center.clone().addScaledVector(part.velocity, part.land - part.delay)
        center.y = pos.y + 0.17
        const k = part.size
        this.burst(center.toArray(), k * 4.72 + 0.87, elapsed / 1.22, fire, 9, e.id * 17 + limit, 0.38 * k)
        if (elapsed < 0.53)
          this.ring(
            [center.x, center.z],
            0.31 + (k * 7.14 + 1.7) * elapsed,
            0.19,
            hot,
            0.34 * k * (1 - elapsed / 0.53)
          )
        if (--limit === 0) break
      }
      if (age < 1.61)
        this.ring(e.pos, 1 + age * radius * 1.19, 0.29, 0xffcc89, 0.53 * (1 - smooth(0.19, 1.61, age)))
    }
    this.flush(pixels)
  }
  flush(pixels) {
    for (let stream of [this.soft, this.glow, this.dots]) stream.send(pixels)
  }
}
function zeroH() {
  return 0
}
function topSurface(x, z) {
  return Math.max(floorAt(x, z), flood(x, z))
}
function floorUnder(x, z) {
  return Math.max(ground(x, z), flood(x, z))
}
