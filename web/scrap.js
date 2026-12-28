// When the authority reports destruction, the last visible pose breaks at
// its real joints. These copies borrow the buffers until their source can
// return to the machine pool. No remnant has collision, aim or simulation.
import * as T from 'three'
import { vapour } from './weather.js'
import { TAU, sin, cos, clamp, random } from './form.js'

const rotate = new T.Quaternion(),
  point = new T.Vector3()
const extent = new T.Vector3(),
  v = new T.Vector3()
const halfGravity = 10.6

// Same GPU program as an intact machine. Only the wear parameter differs.
function fragmentMaterial(source, erosion) {
  return new T.ShaderMaterial({
    defines: source.defines,
    side: source.side,
    vertexShader: source.vertexShader,
    fragmentShader: source.fragmentShader,
    uniforms: { ...source.uniforms, erosion },
  })
}

function cast(piece, center, velocity, lift, gravity, limit) {
  const ground = piece.ground
  const offset = Math.max(0, center.y - ground)
  const air = (lift + Math.sqrt(lift * lift + 4 * gravity * offset)) / (2 * gravity)
  const rebound = clamp((gravity * 2 * air - lift) * 0.141, 0.63, 2.63)
  const time = Math.min(air, limit)
  const bounce = clamp(limit - air, 0, rebound / gravity)
  point.copy(center).addScaledVector(velocity, time + bounce * 0.53)
  const high = offset + time * (lift - gravity * time)
  point.y = ground + Math.max(0, high) + bounce * (rebound - gravity * bounce)
  return time + bounce * 0.62
}

// Form emits unindexed triangles. Slice only marked panels, preserving the
// original attributes, milling and colours. The normal draw stays batched.
function panels(geometry) {
  if (!geometry.userData.joints) return [geometry]
  let start = 0
  return geometry.userData.joints.map((end) => {
    const slice = new T.BufferGeometry()
    for (const [name, a] of Object.entries(geometry.attributes)) {
      const item = a.itemSize
      const sub = a.array.subarray(start * item, end * item)
      slice.setAttribute(name, new T.BufferAttribute(sub, item, a.normalized))
    }
    start = end
    return slice
  })
}

export class Shards {
  constructor(parent, release, light) {
    this.light = light
    this.parent = parent
    this.release = release
    this.list = []
  }
  has(id) {
    return this.list.some((a) => a.e.id === id)
  }
  remove(k) {
    const unit = this.list[k]
    this.list.splice(k, 1)
    this.parent.remove(unit.assembly)
    for (const mat of unit.surfaces.values()) mat.dispose()
    if (unit.cloud) {
      unit.cloud.geometry.dispose()
      unit.cloud.material.dispose()
    }
    for (const part of unit.parts) if (part.owned) part.shard.geometry.dispose()
    this.release(unit.q)
  }
  clear() {
    while (this.list.length) this.remove(this.list.length - 1)
  }
  detach(q, e, tick, floor) {
    const root = q.root
    const major = e.kind >= 20 && e.kind < 38,
      final = major && e.kind >= 32
    const special = major || (e.kind >= 12 && e.kind < 20) || (e.kind >= 47 && e.kind < 51)
    const life = final ? 4.37 : major ? 3.49 : special ? 1.91 : 1.31
    const rng = random(e.id * 349 + 51)
    const erosion = { value: 0 },
      surfaces = new Map(),
      assembly = new T.Group()
    const parts = []
    root.updateWorldMatrix(true, true)
    root.traverseVisible((mesh) => {
      if (!mesh.isMesh || mesh.isInstancedMesh) return
      const g = mesh.geometry
      // Vapour sheets and the rotating ash column are bound to driven
      // mechanisms. Only rigid surfaces can be cast off as fragments.
      if (g.isInstancedBufferGeometry || !g.hasAttribute('pigment') || mesh.material.transparent) return
      for (const surface of panels(g)) snap(mesh, surface)
    })
    function snap(mesh, g) {
      if (!g.boundingBox) g.computeBoundingBox()
      if (g.boundingBox.isEmpty()) return
      const material = mesh.material
      if (!surfaces.has(material)) surfaces.set(material, fragmentMaterial(material, erosion))
      const shard = new T.Mesh(g, surfaces.get(material))
      shard.layers.mask = mesh.layers.mask
      assembly.add(shard)
      const local = g.boundingBox.getCenter(new T.Vector3())
      const center = local.clone().applyMatrix4(mesh.matrixWorld)
      const rotation = new T.Quaternion()
      mesh.matrixWorld.decompose(point, rotation, shard.scale)
      const widths = g.boundingBox.getSize(extent).multiply(shard.scale)
      const narrow = Math.min(Math.abs(widths.x), Math.abs(widths.y), Math.abs(widths.z))
      const radius = widths.length() * 0.5
      const size = clamp(radius / (major ? 8 : 2))
      const axis = new T.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize()
      const dir =
        center.distanceToSquared(root.position) < 0.1
          ? rng() * TAU
          : Math.atan2(center.x - root.position.x, center.z - root.position.z) + (rng() - 0.5) * 1.37
      const speed = (0.83 + 2.1 * rng()) * (major ? 2.27 : 1.37) * (1 - 0.79 * size)
      const velocity = new T.Vector3(sin(dir) * speed, 0, cos(dir) * speed)
      const lift = (major ? 1.43 : 1) * (0.74 + rng() * 4.12) * (1 - size * 0.97)
      const gravity = halfGravity * (major ? 1 : 1.36)
      const sample = point
        .copy(center)
        .addScaledVector(
          velocity,
          clamp(Math.sqrt(Math.abs(center.y - root.position.y) / gravity), 0.24, 1.66)
        )
      const ground = Math.min(
        center.y,
        floor(sample.x, sample.z) + Math.min(radius * 0.58, 0.42 * narrow + radius * 0.08)
      )
      const spin = (rng() * 3.84 + 1.54) * (1 - 0.89 * size) * (rng() < 0.5 ? 1 : -1)
      const delay = rng() * (major ? 0.244 : 0.07)
      const land =
        delay + (lift + Math.sqrt(lift * lift + 4 * gravity * (center.y - ground))) / (2 * gravity)
      const owned = g !== mesh.geometry
      if (owned) {
        velocity.multiplyScalar(2.1)
        axis.y *= 0.43
        axis.normalize()
      }
      parts.push({
        shard,
        center,
        local,
        rotation,
        velocity,
        lift,
        axis,
        spin,
        ground,
        gravity,
        delay,
        land,
        size,
        owned,
      })
    }
    this.parent.remove(root)
    this.parent.add(assembly)
    if (this.list.length >= 12) this.remove(0)
    // Each dust fan starts at the impact time of a falling assembly.
    let cloud
    if (major && this.light) {
      const picked = parts
        .filter((b) => b.size > 0.169)
        .sort((a, b) => b.size - a.size)
        .slice(0, 11)
      const dye = final
        ? [0x8a6859, 0x715b73, 0x767580, 0x887178, 0x523a35, 0x8c825e][e.kind - 32]
        : 0x826d69
      const plumes = picked.map((part) => {
        const p = part.center.clone().addScaledVector(part.velocity, part.land - part.delay)
        p.y = q.root.position.y + 0.54
        return {
          p: p.toArray(),
          scale: 2.71 * part.size + 1.22,
          land: part.land,
          count: 9,
          dye,
          hot: false,
        }
      })
      if (plumes.length) cloud = vapour(assembly, this.light, plumes)
    }
    this.list.push({ assembly, q, e, tick, life, parts, erosion, surfaces, cloud, age: 0, major, final })
  }
  update(tick) {
    let cut = null
    for (let i = this.list.length - 1; i >= 0; i--) {
      const unit = this.list[i]
      const age = (unit.age = (tick - unit.tick) / 30)
      if (age >= unit.life || age < -0.1) {
        this.remove(i)
        continue
      }
      if (unit.major) cut = unit
      if (unit.cloud) unit.cloud.material.uniforms.settle.value = Math.max(0, age)
      unit.erosion.value = 0.001 + 0.999 * clamp(age / unit.life)
      for (const b of unit.parts) {
        const duration = Math.max(0, age - b.delay)
        const { shard } = b
        const spin = cast(b, b.center, b.velocity, b.lift, b.gravity, duration)
        rotate.setFromAxisAngle(b.axis, b.spin * spin)
        shard.quaternion.copy(rotate).multiply(b.rotation)
        v.copy(b.local).multiply(shard.scale).applyQuaternion(shard.quaternion)
        shard.position.copy(point).sub(v)
        shard.layers[unit.erosion.value < 0.62 ? 'enable' : 'disable'](1)
      }
    }
    return cut
  }
}
