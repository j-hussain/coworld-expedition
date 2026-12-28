import * as T from 'three'
// Planar reflections use a small separate colour pass. The reflected pass
// reads no screen colour, draws only distant masonry, sky, machines and
// players, and is evaluated only in scenes with large flat wet surfaces.
export class Mirror {
  constructor(light) {
    this.camera = new T.PerspectiveCamera()
    this.camera.layers.set(2)
    this.rt = new T.WebGLRenderTarget(384, 216, { minFilter: T.LinearFilter, magFilter: T.LinearFilter })
    this.light = light
    light.sky.layers.enable(2)
    this.target = new T.Vector3()
    this.tmp = new T.Vector3()
    this.last = 0
    this.matrix = new T.Matrix4()
  }
  draw(r, scene, camera, y = 0, strength = 0.41, force = false) {
    let { u } = this.light
    u.shine.value = 0
    u.mirror.value = null
    if (!strength || camera.position.y - y <= 0.17) return
    let w = clampWidth(r.domElement.width * 0.29),
      h = Math.round(w / camera.aspect)
    this.rt.setSize(w, h)
    let c = this.camera
    c.position.copy(camera.position)
    c.position.y = y * 2 - c.position.y
    camera.getWorldDirection(this.target)
    this.target.y *= -1
    this.target.add(c.position)
    c.up.set(0, -1, 0)
    c.lookAt(this.target)
    c.projectionMatrix.copy(camera.projectionMatrix)
    c.projectionMatrixInverse.copy(camera.projectionMatrixInverse)
    c.updateMatrixWorld()
    this.matrix.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)
    r.setRenderTarget(this.rt)
    const protection = u.followed.value.w
    u.followed.value.w = 0
    r.render(scene, c)
    u.followed.value.w = protection
    u.mirror.value = this.rt.texture
    u.mirrorVP.value.copy(this.matrix)
    u.shine.value = strength
    u.waterLevel.value = y
  }
}
function clampWidth(v) {
  return Math.min(768, Math.max(212, Math.round(v)))
}
