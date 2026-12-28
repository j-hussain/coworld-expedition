// The ends of the four working terraces descend into a cold lake of cloud.
// Share *all* 1,920 survey edges with the field, down to the last two metres.
// The outer ring crosses below the inner rim of the distant mountain mesh.
import * as T from 'three'
import { ground } from './ground.js'
import { sin, cos, mix, clamp, smooth } from './form.js'

const shelves = [0, 2, 5, 7, 12, 17, 26, 39, 76, 157, 232, 308]
const rim = (edge, x, z) =>
  [
    [x, -z],
    [z, x],
    [-x, z],
    [-z, -x],
  ][edge]
export function escarpment() {
  const position = [],
    pigment = [],
    index = []
  const row = shelves.length
  for (let edge = 0; edge < 4; edge++)
    for (let i = 0; i < 480; i++) {
      const [x, z] = rim(edge, i * 2 - 480, 480)
      const height = ground(x, z)
      const frost = clamp(0.39 - (x + z) * 0.00174)
      const joint =
        sin(0.037 * x + 0.022 * z) + 0.67 * cos(0.113 * z - 0.156 * x) + 0.41 * sin(x * 0.17 + z * 0.144)
      const ledge = sin(1.08 * x + 0.45 * z) * 0.42 + cos(x * 0.34 - z * 0.43) * 0.57
      const gully = 1 - smooth(8, 41, Math.min(Math.abs(x), Math.abs(z)))
      for (const [j, d] of shelves.entries()) {
        const k = position.length / 3
        const weight = smooth(0, 11, d)
        const run = d * (1 + 0.072 * joint + 0.054 * ledge * weight)
        const fall = smooth(1, 51 + joint * 11 + ledge * 9, run)
        const valley = smooth(59, 172, run)
        const hill =
          sin(0.031 * x + 0.016 * z + run * 0.079) * 9 + sin(0.064 * z - 0.071 * x + run * 0.12) * 4
        const low = -51 + hill + 11 * joint + 4 * ledge
        const delta = smooth(31, 191, x) * smooth(146, 241, z)
        const drop = smooth(175, 260, d)
        let y = mix(height + weight * (0.89 * ledge - 2.8), low, fall)
        y += valley * (19 + 6 * joint + 6 * ledge)
        // The old flood channel exits the shelf at all four compass points.
        y = mix(y, height - d * 0.43, gully * (1 - smooth(4, 31, d)))
        // Monuma's sluices drop into deeper water. Move the sharp contact
        // out from the old quay and submerge the surviving level benches.
        const relief = 0.61 * sin(0.017 * x + 0.04 * z) + 0.39 * cos(0.076 * x - 0.024 * z)
        const lip = mix(height, 4.71 + relief * 6.9, smooth(2, 16, d)) + 0.47 * ledge
        const terrace = mix(lip, -48 + 8 * joint, smooth(8, 36 + 13 * relief, d))
        y = mix(y, terrace, delta * smooth(0, 11, d))
        y = mix(y, -143, drop)
        const spread = 1 + run / 480
        position.push(x * spread, y, z * spread)
        const tone = clamp(0.64 + 0.18 * joint + 0.05 * ledge + 0.3 * valley)
        pigment.push(220 * tone, 184 * tone, 255 * frost, 30)
        if (j === row - 1) continue
        const next = (k + row) % (row * 1920)
        index.push(k, next, k + 1, k + 1, next, next + 1)
      }
    }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  geometry.setAttribute('pigment', new T.Uint8BufferAttribute(pigment, 4, true))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}
const vertexShader = `
 varying vec3 p;
 void main(){
   p=position;
   gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`
const fragmentShader = `
 uniform vec3 zenith,horizon,fillLight,cream,sunlight,cloudBase,sunDir;
 uniform float clockTime,night;
 uniform sampler2D dirt;
 varying vec3 p;
 void main(){
   vec2 q=p.xz;
   vec3 view=p-cameraPosition;
   vec2 roll=vec2(-.613,.167)*clockTime;
   vec2 uv=(q+roll)*.0039;
   vec4 stratum=texture2D(dirt,uv);
   vec2 shift=(stratum.gb-.5)*.15;
   float current=texture2D(dirt,uv*2.09+shift+roll*.0016).a;
   float density=texture2D(dirt,uv*5.13+shift+current*.047).a;
   float air=smoothstep(.18,.88,.49*stratum.a+.345*current+.165*density);
   vec3 bottom=mix(cloudBase,fillLight,.51);
   vec3 bank=mix(bottom,mix(cream,fillLight,.59),air*.639);
   float shine=pow(max(.0,dot(normalize(view),sunDir)),5.);
   vec3 haze=mix(mix(zenith,fillLight,.65),horizon,.21-.14*night);
   bank+=sunlight*(.24*shine+.042*smoothstep(.51,.84,air));
   gl_FragColor=vec4(mix(bank,haze,.42*smoothstep(92.,563.,length(view))),1.);
 }`
export function basin(parent, relief) {
  parent.add(new T.Mesh(escarpment(), relief))
  if (!relief.uniforms) return
  // Opaque top to the distant low cloud. Depth rejects pixels behind
  // terrain and lowers per-fragment cost in normal play.
  const surface = new T.PlaneGeometry(1638, 1638)
  surface.rotateX(-Math.PI / 2)
  surface.translate(0, -23, 0)
  parent.add(
    new T.Mesh(
      surface,
      new T.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: relief.uniforms,
      })
    )
  )
}
