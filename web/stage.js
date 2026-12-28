import * as T from 'three'
import { Form, group, cos, sin, clamp, smooth, mix, TAU, BRASS, GLOW, WET } from './form.js'
import { elevation, terrain, ground, floorAt, region, map } from './ground.js'
import { civilWorks, iron, bronze, gold } from './monuments.js'
import { loadRelief } from './relief.js'
import { skyline } from './skyline.js'
import { shutterRing } from './vanes.js'
import { fieldGear } from './fieldgear.js'
import { deployment } from './lift.js'
import { nightWorks } from './nightworks.js'
import { sites } from './sites.js'
import { Lighting, skyParams } from './light.js'
import { canal } from './surface.js'
import { transit } from './flight.js'
import { Shards } from './scrap.js'
import { Traces } from './traces.js'
import { loadSkylight, applySkylight, indexStone } from './skylight.js'
import { Film } from './film.js'
import { Mirror } from './reflect.js'
import { Weather, vapour } from './weather.js'
import { Effects } from './fx.js'
import { chassis } from './chassis.js'
import { service } from './constructs/station.js'
import { aimBody } from './constructs/drive.js'
import { finishCasting, loadCastings } from './constructs/polish.js'
import { loadShells, mill } from './machines/milled.js'
import { machine, machineCount, regionalKind, variants } from './machines/catalog.js'
import { area } from './arenas.js'
import { obstruction } from './cutaway.js'
import { CameraRig, damping, tweenAngle, distance, entryFraction } from './camera.js'

import { grades, FrameBudget, raster } from './quality.js'
export { grades }
const reflection = (object) => object.traverse((child) => child.layers.enable(2))
function dispose(node) {
  node.parent?.remove(node)
  node.traverse((child) => {
    child.geometry?.dispose()
    if (child.userData.ownsMaterial) child.material?.dispose()
  })
}
function createFoe(e, light) {
  const q = machine(e.kind, light.moving, e.affinity)
  mill(q, light.armour)
  reflection(q.root)
  return q
}
function player(id, m, finish) {
  let member = chassis(id, m),
    root = group(null)
  finishCasting(member.body, id, finish)
  root.add(member.body)
  reflection(root)
  return { ...member, root, id }
}
function tilt(node, yaw, x, z, amount) {
  if (amount < 0.01) {
    node.rotation.set(0, yaw, 0)
    return
  }
  const dx = sin(yaw) * 0.83,
    dz = cos(yaw) * 0.83
  const slope = (u, v) =>
    clamp(Math.atan2(floorAt(x + u, z + v) - floorAt(x - u, z - v), 1.66), -0.61, 0.61) * amount
  node.rotation.set(-slope(dx, dz), yaw, slope(dz, -dx), 'YXZ')
}
function pad(parent, mat) {
  const b = new Form(),
    z = 28.47
  b.disk([0, 0.16, z], 2.39, 0.43, iron, BRASS, 56)
  b.ring([0, 0.36, z], 2.37, 0.21, 0.13, bronze, BRASS, 64)
  b.disk([0, 0.39, z], 2.11, 0.06, 0x655958, WET, 48)
  for (let k = 0; k < 3; k++) b.ring([0, 0.43, z], 1.67 + k * 0.22, 0.024, 0.018, gold, BRASS, 48)
  for (let n = 0; n < 54; n++) {
    let a = (n * TAU) / 54
    b.at([0, 0, z], a, () =>
      b.block(
        [0, 0.446, 1.98],
        [0.047, 0.027, n % 3 ? 0.091 : 0.21],
        n % 3 ? bronze : 0xffad4a,
        n % 3 ? BRASS : GLOW
      )
    )
  }
  return b.build(parent, mat)
}
export class Stage {
  constructor(canvas, settings) {
    this.settings = settings
    this.renderer = new T.WebGLRenderer({
      canvas,
      powerPreference: 'high-performance',
      alpha: false,
      antialias: false,
      // Film composites a single full-screen triangle pair to the canvas.
      // Each 3D target retains its own independent depth buffer.
      depth: false,
      stencil: false,
    })
    this.renderer.outputColorSpace = T.LinearSRGBColorSpace
    this.renderer.info.autoReset = false
    const gl = this.renderer.getContext()
    this.edge = Math.min(
      gl.getParameter(gl.MAX_TEXTURE_SIZE),
      gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
      ...gl.getParameter(gl.MAX_VIEWPORT_DIMS)
    )
    this.budget = new FrameBudget()
    this.gpu = gl.getExtension('EXT_disjoint_timer_query_webgl2')
    this.probes = []
    this.gpuMs = null
    this.frame = 0
    this.scene = new T.Scene()
    this.camera = new T.PerspectiveCamera(58, innerWidth / innerHeight, 0.17, 2300)
    this.rig = new CameraRig(this.camera)
    this.foes = new Map()
    this.players = []
    this.pool = []
    this.prepared = new Map()
    this.castOrigin = new T.Vector3()
    this.cursor = new T.Vector3()
    this.film = new Film()
    this.last = -1
    this.oldSlot = -1
    this.visibleRegion = 1
    this.lobbyClass = -1
    this.boss = -1
    this.cover = 1
    this.skyDark = 0
    this.resize()
  }
  resize() {
    const { renderer: r, camera: c, settings: o } = this
    const w = (this.viewWidth = Math.max(1, r.domElement.clientWidth)),
      h = (this.viewHeight = Math.max(1, r.domElement.clientHeight))
    c.aspect = w / h
    c.updateProjectionMatrix()
    this.budget.reset()
    this.rescale()
    if (this.light) this.light.resize(grades[o.grade].shadow)
  }
  rescale() {
    const r = this.renderer
    const { width, height, limited } = raster(
      this.viewWidth,
      this.viewHeight,
      devicePixelRatio,
      this.settings,
      this.budget.scale,
      this.edge
    )
    this.limited = limited
    if (r.domElement.width !== width || r.domElement.height !== height) r.setSize(width, height, false)
  }
  adapt(ms) {
    if (this.settings.scale === 0 && this.budget.sample(ms)) this.rescale()
  }
  async init() {
    const [light] = await Promise.all([
      new Lighting().init(this.scene, grades[this.settings.grade].shadow),
      elevation(),
      loadRelief(),
      loadSkylight(),
      loadCastings(),
      loadShells(),
    ])
    this.light = light
    this.material = light.material
    this.weather = new Weather(this.scene, light)
    this.mirror = new Mirror(light)
    this.fx = new Effects(this.scene)
    this.traces = new Traces(this.scene, light)
    this.people = group(this.scene)
    this.scrap = new Shards(this.people, (q) => this.recycle(q), this.light)
    this.lobby = group(this.scene)
    this.floor = pad(this.lobby, this.material)
    this.path = group(this.scene)
    this.path.visible = false
  }
  buildWorld() {
    if (this.land) return
    const s = this.path,
      mat = this.material
    const motion = [],
      emitters = [],
      flares = []
    const update = terrain(
        s,
        mat,
        this.light.meadow,
        canal(skyParams, this.light.u),
        this.light.terrain,
        this.light.solid
      ),
      props = civilWorks(s, this.light.solid, motion, emitters, flares)
    const works = nightWorks(s, this.light.solid, emitters, flares, this.light.apron)
    s.updateMatrixWorld(true)
    applySkylight(s)
    s.traverse((m) => {
      if (m.userData.permanent) indexStone(m.geometry)
    })
    this.light.survey(this.renderer, s, this.edge)
    this.installations = fieldGear(s, this.light.moving)
    this.shutters = shutterRing(s, this.light.moving, (mesh) => {
      // ANGLE can defer linking until the first real draw. Warm both
      // instanced passes offscreen before the first escort comes into view.
      const renderer = this.renderer
      const previous = renderer.getRenderTarget()
      const original = mesh.material
      try {
        mesh.visible = true
        mesh.count = 1
        renderer.setRenderTarget(this.light.target)
        mesh.material = this.light.depth
        renderer.render(mesh, this.light.shadowCamera)
        renderer.setRenderTarget(this.film.rt)
        mesh.material = original
        renderer.render(mesh, this.camera)
      } finally {
        mesh.visible = false
        mesh.count = 0
        mesh.material = original
        renderer.setRenderTarget(previous)
      }
    })
    this.fx.lighting(flares, emitters)
    skyline(s, mat, emitters, this.light.relief)
    vapour(s, this.light, emitters)
    this.land = (x, z, q, t, w, tick) => {
      update(x, z, q, this.info?.sites)
      props(x, z, q)
      works(x, z, t, w, tick)
      for (let a of motion) a(t)
    }
  }
  primeMachines(info = null, results = null) {
    // Build large rigs during loading. Never request a future encounter.
    // Only recordings already include a complete, verified event history.
    const present = results
      ? new Set(results.timeline.filter((e) => e.kind === 'boss').map((e) => e.enemy))
      : null
    const encountered = info
      ? new Set(
          info.sites
            .filter((s) => s.kind === 'camp' || s.kind === 'field')
            .map(
              (s) => (s.installation ?? (s.kind === 'camp' ? 12 : 16) + region(...s.pos)) * 3 + s.affinity
            )
        )
      : null
    const start = performance.now()
    for (let kind = 12; kind < machineCount; kind++) {
      if (kind >= 32 && !regionalKind(kind)) continue
      if (!regionalKind(kind) && present && !present.has(kind)) continue
      if (kind < 16 && this.settings.grade <= 1) continue
      for (let affinity = 0; affinity < variants(kind); affinity++) {
        const key = kind * 3 + affinity
        if (this.prepared.has(key) || (regionalKind(kind) && encountered && !encountered.has(key))) continue
        const q = createFoe({ kind, affinity }, this.light)
        q.cacheKey = key
        this.prepared.set(key, q)
      }
    }
    this.primeMs = performance.now() - start
  }
  warm() {
    this.buildWorld()
    const x = 72,
      z = -86,
      y = floorAt(x, z),
      quality = grades[this.settings.grade]
    this.land(x, z, quality.grass, 0)
    this.switchScene(true, false)
    this.camera.clearViewOffset()
    this.camera.position.set(x - 4, y + 4.5, z + 8)
    this.camera.lookAt(x, y + 1, z)
    this.camera.updateMatrixWorld()
    this.castOrigin.set(x, y + 2, z)
    this.weather.update(null, 1, 0, 10, this.height, this.camera.position)
    this.weather.wall.visible = true
    this.draw(false, 33, 0)
    this.weather.wall.visible = false
  }
  setup(info) {
    this.buildWorld()
    if (this.info === info) return
    this.info = info
    this.scrap.clear()
    this.previous = null
    for (let q of this.foes.values()) this.recycle(q)
    this.foes.clear()
    this.environment(info.boss)
    if (this.markers) dispose(this.markers)
    this.markers = group(this.path)
    this.mark = sites(this.markers, this.light.solid, info)
    this.players.forEach((q) => {
      dispose(q.root)
      if (q.service) dispose(q.service.root)
    })
    this.focused = -1
    this.players = info.classes.map((id) => {
      const q = player(id, this.light.moving, this.light.partner)
      if (id === 5) {
        q.service = service(this.people, this.light.moving)
        reflection(q.service.root)
      }
      this.people.add(q.root)
      return q
    })
    this.fx.reset()
    this.rig.cut = true
  }
  environment(id) {
    if (id === this.boss) return
    if (this.arena) this.arena.dispose()
    if (this.displayBoss) dispose(this.displayBoss.root)
    this.boss = id
    this.arena = area(this.scene, this.light, id)
    this.displayBoss = createFoe({ kind: 32 + id }, this.light)
    this.lobby.add(this.displayBoss.root)
    this.changeLight = true
  }
  switchScene(path, lobby) {
    this.lobby.visible = lobby
    this.people.visible = !lobby
    this.path.visible = path
    if (this.arena) this.arena.root.visible = !path
    for (let x of [this.fx.dots, this.fx.glow, this.fx.soft]) x.mesh.visible = !lobby
  }
  preview(s, t, dt) {
    this.light.u.followed.value.w = 0
    const id = s.boss
    this.environment(id)
    this.switchScene(false, true)
    const rig = this.rig
    if (this.lobbyClass !== s.classId) {
      if (this.previewPlayer) dispose(this.previewPlayer.root)
      this.previewPlayer = player(s.classId, this.material, this.light.pilot)
      this.lobby.add(this.previewPlayer.root)
      this.lobbyClass = s.classId
      this.classEntered = t
    }
    const detail = s.selectTab === 'boss'
    const p = this.previewPlayer,
      unit = this.displayBoss
    p.root.visible = this.floor.visible = !detail
    p.pose(t, {}, 0, true)
    p.root.position.set(p.id === 2 ? -0.386 : p.id === 3 ? -0.28 : -0.13, 0.44, 28.47)
    p.root.rotation.y =
      [0.744, 0.622, 0.84, 0.696, -0.53, -0.64][p.id] +
      sin(t * 0.49) * 0.11 +
      s.spin +
      1.31 * (1 - smooth(0, 0.61, t - this.classEntered))
    p.root.scale.setScalar([0.86, 0.83, 0.82, 0.86, 0.87, 0.83][p.id])
    unit.root.position.set(0, 0, detail ? 0.21 : -11.31)
    unit.root.rotation.y =
      [0.46, 0.2, 0.1, 0.027, 0.59, 0.53][id] + sin(t * 0.18) * 0.13 + (detail ? s.bossSpin : 0)
    unit.root.scale.setScalar(
      detail
        ? 0.84 *
            [0.94, 0.9, 1, 0.62, 0.95, 0.98][id] *
            Math.min(1, Math.max(0.51, this.camera.aspect / 1.52))
        : [0.77, 0.62, 0.61, 0.55, 0.69, 0.63][id]
    )
    const e = {
      kind: 32 + id,
      id: 0,
      phase: 1,
      charge: 0,
      pattern: null,
      break_left: 0,
      change: 0,
      vulnerable: 0,
    }
    unit.update(e, { tick: t * 30, since: 0, hazards: [] }, t * 30, t, 1, 0)
    this.arena.advance(t)
    rig.muster(t, p.id, id, s.spin, detail)
    if (!detail) {
      let ratio = this.camera.aspect
      const d =
        ratio < 1.03
          ? Math.max(6.1, 3.75 / ratio)
          : [4.83, 5.05, 5.078, 4.55, 4.52, 4.61][p.id] * Math.max(1, 1.57 / ratio)
      this.camera.position.z = 28.47 + d
      this.camera.position.y = 2.012 + sin(t * 0.38) * 0.047
      this.camera.lookAt(0, ratio < 1.03 ? 1.45 : [1.34, 1.474, 1.558, 1.36, 1.54, 1.39][p.id], 28.47)
      this.camera.updateMatrixWorld()
    }
    this.castOrigin.set(0, 2, detail ? 0 : 22)
    let contacts = this.light.u.contacts.value
    contacts[0].set(p.root.position.x, 28.47, detail ? 0 : 1.74)
    contacts[1].set(0, unit.root.position.z, 10.04)
    contacts[2].z = contacts[3].z = 0
    this.visibleRegion = 5 + id
    this.light.u.hot.value.set(
      detail ? 0 : -2.681,
      detail ? 3 : 4.527,
      detail ? 0 : 29.32,
      detail && id === 4 ? 25 : 6.8
    )
    this.weather.update(
      null,
      this.visibleRegion,
      t,
      this.changeLight ? 10 : dt,
      this.height,
      this.camera.position
    )
    this.changeLight = false
    this.film.u.portrait.value = detail ? 0 : 1
    this.film.u.hurt.value = 0
    this.film.u.intensity.value = 1
    this.draw(!!detail, detail ? 41 : 16, detail ? 0.51 : 0.43)
  }
  recycle(q) {
    q.root.visible = false
    this.people.remove(q.root)
    if (q === this.displayBoss) return
    if (q.cacheKey != null) {
      this.prepared.set(q.cacheKey, q)
      return
    }
    if (this.pool.length >= 16) dispose(this.pool.shift().root)
    this.pool.push(q)
  }
  addFoe(e) {
    const key = e.kind * 3 + (regionalKind(e.kind) ? e.affinity : 0)
    let q = this.prepared.get(key)
    if (q) this.prepared.set(key, null)
    else if (e.kind === 32 + this.boss && this.displayBoss) q = this.displayBoss
    else {
      const index = this.pool.findIndex((q) => q.id === e.kind && q.affinity === e.affinity)
      q = index >= 0 ? this.pool.splice(index, 1)[0] : createFoe(e, this.light)
    }
    this.foes.set(e.id, q)
    q.affinity = e.affinity
    q.root.visible = true
    q.root.rotation.set(0, 0, 0)
    q.root.scale.setScalar(1)
    q.placed = false
    this.people.add(q.root)
    return q
  }
  apply(w, next, fraction, tick, t, dt, arrival, cut, presentation = null) {
    const stage = w.stage,
      final = stage === 'final'
    const lift = (x, z) => (final ? 0 : floorAt(x, z))
    if (this.focused !== this.oldSlot) {
      this.focused = this.oldSlot
      this.players.forEach((q, i) =>
        q.root.traverse((m) => {
          if (!m.isMesh) return
          const primary = i === this.focused
          m.material = m.geometry.attributes.ambient
            ? primary
              ? this.light.pilot
              : this.light.partner
            : primary
              ? this.material
              : this.light.moving
        })
      )
    }
    // Dampen orientation only. The render clock never produces game commands.
    for (let [i, p] of w.team.entries()) {
      const q = this.players[i],
        root = q.root
      const from = presentation?.last.team[i] ?? p
      const other = next?.team?.[i] || p
      const local = i === presentation?.slot ? presentation.sample(tick - w.tick) : null
      const k = from.travel || other.travel || distance(from.pos, other.pos) < 11 ? fraction : 0
      const x = local?.x ?? mix(from.pos[0], other.pos[0], k),
        z = local?.z ?? mix(from.pos[1], other.pos[1], k)
      const h = local?.h ?? mix(from.lift, other.lift, k)
      const y = local
        ? local.height - h
        : from.height != null
          ? mix(from.height, other.height, k) - h
          : lift(x, z)
      if (local)
        p = {
          ...p,
          spring: presentation.spring,
          rail: local.rail,
          cast: local.cast,
          guard: local.guard,
          face: local.face,
          velocity: local.velocity,
        }
      if (p.impulse && !local) {
        const [x, z] = p.impulse
        p = { ...p, impulse: [mix(x, other.impulse?.[0] || 0, k), mix(z, other.impulse?.[1] || 0, k)] }
      }
      const flight = transit(local ? p : from, other, k, this.info.step, tick, cut ? null : q.flight, local)
      q.flight = flight
      if (flight) p = { ...p, flight }
      const reset = cut || !q.placed || Math.hypot(root.position.x - x, root.position.z - z) > 9
      aimBody(q, p, tick, dt, reset)
      if (reset || (flight && flight.land <= 2)) root.position.set(x, y + h, z)
      else
        root.position.set(
          x,
          mix(root.position.y, Math.max(y, y + h), h > 0 || p.drop > 0 ? 1 : damping(28, dt)),
          z
        )
      q.placed = true
      tilt(root, q.angle, x, z, final || h > 0.37 ? 0 : [2, 4, 5].includes(q.id) ? 0.37 : 0.91)
      this.light.u.contacts.value[i].set(x, z, 1.61 * (1 - clamp(h / 5)))
      this.light.u.drivers.value[i].set(...p.velocity, y + h, p.class)
      const pose = p.cast
        ? { ...p, cast: { ...p.cast, elapsed: Math.min(p.cast.total, p.cast.elapsed + tick - w.tick) } }
        : p
      let sight = 0
      if (
        p.cast &&
        (p.class === 2 || p.class === 5) &&
        ['primary', 'secondary', 'skill', 'ultimate'].includes(p.cast.op)
      ) {
        const e = w.enemies.find((a) => a.id === p.cast.target)
        const ally = p.cast.ally != null ? w.team[p.cast.ally] : null
        const target = ally || e
        if (target) {
          const centre = Math.min(9.1, ally ? 1.24 : e.hull ? 1.48 : (this.foes.get(e.id)?.pivot ?? 1.2))
          const dy = target.height + centre - (root.position.y + 1.18)
          sight = clamp(
            Math.atan2(dy, Math.max(1, distance(p.pos, target.contact?.[i] ?? target.pos))),
            -0.43,
            0.59
          )
        }
      }
      if (reset) q.volley = null
      q.motion = pose
      q.pose(t, pose, tick, false, sight, q.angle, reset)
      q.service?.update(p.zone, tick, lift)
    }
    for (let [key, q] of this.foes)
      if (!w.enemies.some((e) => e.id === key)) {
        this.foes.delete(key)
        this.recycle(q)
      }
    let largest = 0
    const contact = this.light.u.contacts.value[3]
    contact.z = 0
    for (let e of w.enemies) {
      const q = this.foes.get(e.id) || this.addFoe(e),
        root = q.root
      const other = next?.enemies?.find((a) => a.id === e.id) || e
      const from = presentation?.last.enemies.find((a) => a.id === e.id) ?? e
      const entered = arrival === 1 ? 1 : entryFraction(arrival)
      const x = mix(from.pos[0], other.pos[0], fraction) * entered,
        z = mix(from.pos[1], other.pos[1], fraction) * entered
      const big = e.kind >= 20 && e.kind < 38
      let velocity = 0
      const oldYaw = q.angle
      if (e.kind === 37 && e.phase === 1) q.angle = 0
      else if (entered < 1) q.angle = entered * Math.atan2(e.face[0], e.face[1])
      else if (cut || !q.placed) q.angle = Math.atan2(e.face[0], e.face[1])
      else {
        velocity = clamp(Math.hypot(root.position.x - x, root.position.z - z) / Math.max(0.01, dt * 6))
        let yaw = Math.atan2(other.face[0], other.face[1])
        q.angle = tweenAngle(q.angle, yaw, damping(e.charge > 0 ? 14 : big ? 3.68 : 7.26, dt))
      }
      // Accumulate actual motion, including counter-rotation of the two
      // tracks when a carriage turns in place. No wheel creep while idle.
      if (!cut && q.placed) {
        const turn = q.angle - oldYaw
        q.steering += Math.atan2(sin(turn), cos(turn))
        q.travel +=
          ((x - root.position.x) * sin(q.angle) + (z - root.position.z) * cos(q.angle)) / q.body.scale.x
      } else {
        q.travel = 0
        q.steering = 0
      }
      q.placed = true
      root.position.set(x, from.height != null ? mix(from.height, other.height, fraction) : lift(x, z), z)
      tilt(root, q.angle, x, z, big || final || e.kind === 47 ? 0 : 0.56)
      const rolled = e.kind === 37 ? mix(from.rolled ?? 0, other.rolled ?? 0, fraction) : 0
      q.fx = q.update(e, w, tick, t, arrival, velocity, rolled)
      if (e.tow) {
        // The moving bed continues to be hauled during a stagger.
        root.position.y +=
          0.12 - 3.1 * (1 - smooth(0, 19, tick - e.tow[0])) - 2.3 * smooth(19, 0, e.tow[1] - tick)
      }
      if (e.kind >= 20 && e.kind < 32) root.position.y += deployment(e.kind, tick - w.since, q.tall)
      if (e.radius > largest) {
        contact.set(x, z, e.radius * 1.34)
        largest = e.radius
      }
    }
  }
  // Follow the last pose through release. A hard seek into the few seconds
  // after a night clearance also reconstructs it from the preceding public frame.
  disassemble(s, dt) {
    const { w, tick } = s
    const prev = this.previous
    const forward = prev && w.tick >= prev.tick && w.tick - prev.tick <= 30
    const victory = w.result === 'victory'
    const final = w.stage === 'final'
    if (!forward || (final && prev.stage !== 'final')) {
      this.scrap.clear()
      this.restored = null
    }
    const post = w.stage === 'day2' || w.stage === 'prepare'
    const at = victory ? w.tick : w.since
    let before = forward && prev !== w ? prev : null
    if (
      (post || victory) &&
      tick - at < 105 &&
      s.rec &&
      this.restored !== at &&
      !before?.enemies.some((e) => e.kind >= 20 && e.kind < 38)
    ) {
      before = s.rec.at(Math.max(0, Math.ceil(at / s.info.step) - 1))
    }
    this.restored = post || victory ? at : null
    if (prev !== w && before) {
      const floor = final ? () => 0 : floorAt
      for (const e of before.enemies) {
        const major = e.kind >= 20 && e.kind < 38
        const collapse = major && (post || victory) && tick - at < 105
        const event = w.events.find((k) => k.kind === 'destroy' && k.id === e.id)
        if ((!event && !collapse) || this.scrap.has(e.id)) continue
        let q = this.foes.get(e.id)
        if (!q && !collapse) continue
        if (!q || before !== prev) {
          q = q || this.addFoe(e)
          const [x, z] = e.pos
          q.root.position.set(x, e.height ?? floor(x, z), z)
          q.root.rotation.y = Math.atan2(...e.face)
          q.travel = q.steering = 0
          q.update(e, before, before.tick, before.tick / 30 + (final ? 5 : 0))
        }
        this.foes.delete(e.id)
        this.scrap.detach(q, e, event?.tick ?? at, floor)
      }
    }
    this.previous = w
    this.tail = victory && forward && prev.result === 'victory' ? this.tail + dt : 0
    this.rig.remnant = this.scrap.update(tick + this.tail * 30)
    this.finishing = !!this.rig.remnant?.final && this.tail < 3.14
  }
  play(s, t, dt) {
    let { w, tick, next, info } = s
    if (!this.info || this.info !== info) {
      if (s.rec) this.primeMachines(info, s.results)
      this.setup(info)
    }
    const cut =
      s.cut || w.stage !== this.oldStage || this.oldSlot !== s.vantage || Math.abs(tick - this.last) > 96
    if (cut) {
      this.rig.cut = true
      this.fx.reset()
    }
    this.last = tick
    this.oldStage = w.stage
    this.oldSlot = s.vantage
    let final = w.stage === 'final'
    if (final) this.environment(info.boss)
    this.switchScene(!final, false)
    let arrival = s.phase === 'arrival' ? s.arrival : 1
    this.disassemble(s, dt)
    const pair = next?.stage === w.stage ? next : null
    this.apply(w, pair, clamp((tick - w.tick) / info.step), tick, t, dt, arrival, cut, s.presentation)
    if (s.phase === 'arrival') this.rig.cinematic(info.boss, arrival, this.foes.values().next().value, dt)
    else if (this.rig.remnant?.final && this.rig.mode !== 'overview' && this.rig.manual <= 0)
      this.rig.shutdown(this.rig.remnant)
    else this.rig.play(s, w, this.players, this.foes, t, dt)
    const body = this.players[s.vantage].root.position
    const scale =
      s.phase === 'arrival'
        ? 0
        : this.rig.mode === 'overview'
          ? 1.85
          : this.rig.mode === 'director'
            ? 1.29
            : 1
    this.light.u.followed.value.set(body.x, body.y + 1.34, body.z, this.finishing ? 0 : scale)
    const wall = this.light.u.obstruction.value
    if (final || scale > 1.8) wall.w = 0
    else obstruction(wall, body, this.camera.position)
    let origin = this.rig.at
    if (this.rig.mode === 'overview' && !final) origin = this.rig.look
    let x = origin.x,
      z = origin.z
    let grade = grades[this.settings.grade]
    this.shutters(w, tick, this.foes, cut)
    if (!final) {
      this.installations(w, tick, t)
      this.light.undergrowth(w.hazards, tick, x, z, cut)
      this.land(x, z, grade.grass, t, w, tick)
      this.mark(x, z, w, t, this.players)
    } else this.arena.advance(t, w, tick)
    this.castOrigin.set(x, final ? 4 : floorAt(x, z) + 2, z)
    if (this.rig.mode === 'overview') this.castOrigin.y = origin.y
    this.visibleRegion = final ? info.boss + 5 : region(x, z)
    if (w.profile == null) w.profile = info.profile
    let weather = this.weather.update(
      w,
      this.visibleRegion,
      t,
      cut ? 9 : dt,
      this.height,
      body,
      tick - w.tick,
      origin
    )
    this.skyDark = weather.dark
    let hot = this.light.u.hot.value
    hot.set(0, 0, 0, 0)
    this.light.u.coil.value = 0
    for (let e of w.enemies)
      if (e.kind >= 20 && e.kind < 38) {
        const hotspot = [26, 27, 28, 36].includes(e.kind)
        if (e.kind === 36) this.light.u.coil.value = this.foes.get(e.id)?.fx?.phase ?? 0
        hot.set(e.pos[0], (e.height || 0) + (hotspot ? 4.1 : 6.1), e.pos[1], hotspot ? 31.71 : 14.16)
      }
    const viewed = w.team[s.vantage]
    this.film.u.portrait.value = 0
    this.film.u.hurt.value =
      (!viewed.hp ? 0.19 : viewed.hit ? clamp(1 - (tick - viewed.hit) / 12) * 0.64 : 0) +
      (w.storm.closing && distance(viewed.pos, w.storm.center) > w.storm.radius ? 0.28 : 0)
    this.film.u.intensity.value = s.phase === 'arrival' ? smooth(0, 0.09, s.arrival) : 1
    this.traces.animate(this.players, w, tick, cut)
    this.fx.scrap = this.scrap.list
    this.fx.tail = this.tail
    const overhead = scale > 1.8 && this.settings.cutaway !== false && !this.finishing
    this.fx.survey = overhead
    this.fx.draw(this.camera, w, this.players, this.foes, s, tick, t, this.height)
    let plane = 0,
      shine = final ? 0.63 : 0
    if (!final) {
      const [u, v] = map.night[this.visibleRegion]
      const basin = Math.hypot(x - u, z - v)
      if (basin < 61) {
        plane = ground(u, v) + 0.05
        shine = (1 - smooth(39, 61, basin)) * (this.visibleRegion === 3 ? 0.57 : 0.18 + weather.dark * 0.31)
      } else if (this.visibleRegion === 3 && x + z < 357) {
        plane = -0.44 + 2.12 * smooth(22, 80, Math.min(x, z))
        shine = 0.59 * (1 - smooth(294, 357, x + z)) * smooth(22, 55, Math.min(x, z))
      } else if (Math.min(Math.abs(x), Math.abs(z)) < 43) {
        plane = -3.57
        shine = 0.51 * (1 - smooth(10, 43, Math.min(Math.abs(x), Math.abs(z))))
      }
    }
    const id = overhead ? w.enemies.find((e) => e.kind >= 20 && e.kind < 38)?.id : null
    const machine = this.foes.get(id)?.root
    this.draw(
      final,
      this.rig.mode === 'overview' ? 55 : final ? 46 : 33,
      shine,
      plane,
      machine?.visible ? { machine, players: this.players, follow: this.light.u.followed.value } : null
    )
    s.cut = false
  }
  get height() {
    return this.renderer.domElement.height
  }
  draw(final, range, shine, plane = 0, overhead = null) {
    const r = this.renderer,
      gl = r.getContext()
    let profile = this.settings.profile && this.gpu
    let query
    this.lastProbe = null
    if (profile) {
      // A timer reports a past submission. Associate it with that frame
      // instead of copying the last HUD value into every new sample.
      const dirty = gl.getParameter(this.gpu.GPU_DISJOINT_EXT)
      if (dirty) this.gpuMs = null
      while (
        this.probes.length &&
        (dirty || gl.getQueryParameter(this.probes[0].query, gl.QUERY_RESULT_AVAILABLE))
      ) {
        const q = this.probes.shift()
        if (!dirty) {
          this.gpuMs = gl.getQueryParameter(q.query, gl.QUERY_RESULT) / 1e6
          if (q.frame) q.frame[2] = this.gpuMs
        }
        gl.deleteQuery(q.query)
      }
      if (this.probes.length < 8) {
        query = gl.createQuery()
        gl.beginQuery(this.gpu.TIME_ELAPSED_EXT, query)
      }
    }
    r.info.reset()
    this.light.shade(r, this.scene, this.castOrigin, range)
    this.mirror.draw(
      r,
      this.scene,
      this.camera,
      plane,
      this.settings.grade >= 2 && this.settings.reflect ? shine : 0
    )
    this.film.draw(r, this.scene, this.camera, grades[this.settings.grade].post, overhead, this.light.u)
    if (query) {
      gl.endQuery(this.gpu.TIME_ELAPSED_EXT)
      this.lastProbe = { query, frame: null }
      this.probes.push(this.lastProbe)
    }
    this.frame++
  }
}
