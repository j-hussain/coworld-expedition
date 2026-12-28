// A short, bounded record of contact with the ground. Only observed
// trajectories contribute. A cut clears dust and tread impressions together.
import * as T from 'three'
import { random, rgb, smooth } from './form.js'
import { deck, pavement, region, flood } from './ground.js'

const printVS = `
 attribute vec4 imprint;
 varying vec4 uvAge;
 uniform float tick;
 void main(){
   uvAge=vec4(imprint.xy,tick-imprint.z,imprint.w);
   vec4 p=viewMatrix*vec4(position,1.);
   gl_Position=projectionMatrix*p;
   if(uvAge.z>204.)gl_Position=vec4(2.,2.,2.,1.);
 }`
const printFS = `
 varying vec4 uvAge;
 uniform sampler2D dirt;
 uniform float night;
 void main(){
   float x=abs(uvAge.x);
   float l=uvAge.y;
   float band=floor(uvAge.w);
   float tread=fract(uvAge.w);
   vec4 mark=texture2D(dirt,vec2(uvAge.x*.129,l*.77));
   float u=fract((l+x*.049)*(tread>.65?5.95:8.69));
   float sole=1.-smoothstep(.34,.43,abs(u-.5));
   float rim=smoothstep(.67,.94,x+(mark.r-.55)*.28);
   float edge=1.-smoothstep(.74,.99,x+(mark.a-.47)*.22);
   float gouge=.18+.42*sole+.25*(1.-smoothstep(.54,.76,x));
   float opacity=(1.-smoothstep(39.,179.,uvAge.z))*edge*clamp(.21+gouge*(mark.r+.3),0.,1.);
   vec3 powder=vec3(.143,.226,.33);
   vec3 shade=band<.5?powder:band<1.5?vec3(.264,.111,.039):vec3(.082,.067,.091);
   float intensity=band<.5?.54:band<1.5?.43:band<2.5?.48:.291;
   vec3 col=mix(shade,vec3(.74,.677,.596),rim*.51+.071*mark.g);
   gl_FragColor=vec4(col*(1.-night*.47),opacity*intensity);
 }`
const dustVS = `
 attribute vec4 source,motion,ink;
 uniform float tick,night;
 varying vec3 uvAge;
 varying vec4 color;
 varying float spray;
 void main(){
   bool water=motion.w<0.;
   float duration=water?max(.01,2.*motion.y/9.81):.8667;
   float seconds=clamp((tick-source.w)/30.,0.,duration);
   float age=seconds/duration;
   vec3 spot=source.xyz+motion.xyz*age*(1.4-.53*age);
   if(water){
     // Initial velocities are in metres per second. Terminate each sheet
     // at contact with the surface. The wake continues on the water mesh.
     spot=source.xyz+seconds*motion.xyz;
     spot.y-=4.905*seconds*seconds;
   }
   vec4 p=viewMatrix*vec4(spot,1.);
   if(water){
     vec2 v=(mat3(viewMatrix)*(motion.xyz-vec3(0.,9.81*seconds,0.))).xy;
     vec2 heading=v/(.01+length(v));
     float width=-motion.w*(1.+.39*age);
     vec2 line=heading*position.y*(width+.017*length(v));
     p.xy+=line+vec2(-heading.y,heading.x)*position.x*width;
   }else{
     p.xy+=position.xy*motion.w*(.37+age*.79);
   }
   float theta=source.w*1.762+.16*age;
   float s=sin(theta),c=cos(theta);
   uvAge=vec3(mat2(c,s,-s,c)*position.xy,age);
   if(water)uvAge.xy=position.xy;
   float opacity=water?(1.-smoothstep(.54,1.,age)):smoothstep(0.,.17,age)*(1.-smoothstep(.23,1.,age));
   color=vec4(ink.rgb*(1.-.43*night),ink.w*opacity);
   spray=water?1.:0.;
   color.a*=smoothstep(1.21,3.87,-p.z)*(1.-smoothstep(26.,67.,-p.z));
   gl_Position=projectionMatrix*p;
   if(age>=1.||color.a<.006)gl_Position=vec4(2.,2.,2.,1.);
 }`
const dustFS = `
 uniform sampler2D dirt;
 varying vec3 uvAge;
 varying vec4 color;
 varying float spray;
 void main(){
   vec2 v=uvAge.xy;
   if(spray>.5){
     vec2 point=vec2(v.x*(1.+.23*v.y),v.y);
     float drop=1.-smoothstep(.23,.89,dot(point,point));
     float glint=(1.-smoothstep(.0,.44,length(v-vec2(.21,.27))));
     gl_FragColor=vec4(color.rgb*(.87+.47*glint),drop*color.a);
     return;
   }
   vec4 deposit=texture2D(dirt,v*.112+uvAge.z*.096);
   float mist=texture2D(dirt,v*.317-uvAge.z*.051).r;
   float volume=smoothstep(.07,.74,deposit.a*.76+mist*.43+.167-length(v)*.67);
   float soft=volume*(1.-smoothstep(.61,.988,length(v)));
   gl_FragColor=vec4(color.rgb*(.78+.46*deposit.r),color.a*soft);
 }`
const TRACKS = 610,
  PLUMES = 777
const wheel = [0.47, 0, -1, 0.698, -1, -1]
const baseTint = [0x9fb1c8, 0xad7842, 0x84695c, 0x908378, 0x816b5d, 0xb8dfef].map((c) =>
  rgb(c).map((v) => v / 255)
)
function dynamic(n, size) {
  return new T.BufferAttribute(new Float32Array(n * size), size).setUsage(T.DynamicDrawUsage)
}
export class Traces {
  constructor(scene, lighting) {
    const now = (this.now = { value: 0 })
    const uniforms = { tick: now, night: lighting.u.night, dirt: lighting.u.dirt }
    const mesh = (g, vertexShader, fragmentShader, order) => {
      const mat = new T.ShaderMaterial({
        uniforms,
        vertexShader,
        fragmentShader,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        forceSinglePass: true,
      })
      const m = new T.Mesh(g, mat)
      m.frustumCulled = false
      m.renderOrder = order
      scene.add(m)
      return m
    }
    const ground = new T.BufferGeometry()
    this.pos = dynamic(TRACKS * 6, 3)
    this.band = dynamic(TRACKS * 6, 4)
    ground.setAttribute('position', this.pos)
    ground.setAttribute('imprint', this.band)
    this.marks = mesh(ground, printVS, printFS, 46)
    const air = new T.InstancedBufferGeometry(),
      quad = new T.PlaneGeometry(2, 2)
    air.attributes = quad.attributes
    air.index = quad.index
    air.instanceCount = PLUMES
    for (const attr of ['source', 'motion', 'ink']) {
      const a = new T.InstancedBufferAttribute(new Float32Array(4 * PLUMES), 4).setUsage(T.DynamicDrawUsage)
      air.setAttribute(attr, a)
      this[attr] = a
    }
    this.puffs = mesh(air, dustVS, dustFS, 96)
    this.clear()
  }
  clear() {
    this.cursor = this.head = 0
    this.lastPath = this.lastCloud = -1e5
    this.paths = [null, null, null]
    this.band.array.fill(-1000)
    this.source.array.fill(-1000)
    this.band.needsUpdate = this.source.needsUpdate = true
  }
  stripe(a, b, half, kind) {
    // Four corners follow the actual relief, even at a crest or bridge.
    const offset = (p, k) => {
      const x = p.x + p.v * k,
        z = p.z - p.u * k
      const h = deck(x, z)
      const y = Math.max(pavement(x, z), h > p.y + 1.1 ? -Infinity : h) + 0.091
      return [x, y, z]
    }
    const l = offset(a, a.side - half),
      r = offset(a, a.side + half)
    const u = offset(b, b.side - half),
      v = offset(b, b.side + half)
    if (
      Math.max(Math.abs(l[1] - u[1]), Math.abs(r[1] - v[1]), Math.abs(l[1] - r[1]), Math.abs(u[1] - v[1])) >
      0.97
    )
      return
    let i = this.cursor * 6
    this.cursor = (this.cursor + 1) % TRACKS
    const place = (p, x, point) => {
      this.pos.setXYZ(i, ...point)
      this.band.setXYZW(i, x, p.travel, p.at, kind)
      i++
    }
    place(a, -1, l)
    place(a, 1, r)
    place(b, -1, u)
    place(b, -1, u)
    place(a, 1, r)
    place(b, 1, v)
    this.lastPath = b.at
    this.pos.needsUpdate = this.band.needsUpdate = true
  }
  add(q, p, slot, tick, final) {
    const { x, y, z } = q.root.position
    const prior = this.paths[slot],
      width = wheel[p.class]
    if (!p.hp || p.travel || p.lift > 0.37 || p.drop > 0.42) {
      this.paths[slot] = null
      return
    }
    if (!prior) {
      this.paths[slot] = { x, y, z, at: tick, travel: 0, u: 0, v: 0 }
      return
    }
    const dx = x - prior.x,
      dz = z - prior.z,
      length = Math.sqrt(dx * dx + dz * dz)
    if (length < 0.29 && tick - prior.at < 5.7) return
    const next = (this.paths[slot] = {
      x,
      y,
      z,
      at: tick,
      travel: prior.travel + length,
      u: dx / (length || 1),
      v: dz / (length || 1),
    })
    if (length > 3.6 || length < 0.093 || tick - prior.at > 9) return
    const u = next.u,
      v = next.v
    const wet = final ? -Infinity : flood(x, z)
    const water = wet > y + 0.021
    const biome = water ? 5 : final ? 4 : region(x, z)
    const h = baseTint[biome]
    const pace = Math.min(21, (length * 30) / Math.max(0.95, tick - prior.at))
    const dust = smooth(1.5, 11, pace) * (water ? 1 : biome === 3 ? 0.55 : 1)
    if (!final && !water && width >= 0 && prior.u * u + prior.v * v > 0.47) {
      const groove = p.class === 3 ? 0.23 : p.class === 1 ? 0.093 : 0.139
      if (p.class === 1) {
        prior.side = next.side = 0
        this.stripe(prior, next, groove, biome + 0.1)
      } else
        for (const s of [-1, 1]) {
          prior.side = next.side = s * width
          this.stripe(prior, next, groove, biome + (p.class === 3 ? 0.8 : 0.4))
        }
    }
    if (dust < 0.04) return
    const rng = random(771 + 673 * slot + Math.floor(tick * 7))
    for (let s of [-1, 1]) {
      const side = width > 0 ? width : width < 0 ? 0.38 : 0.1
      if (water) {
        const count = Math.ceil((4.67 + Math.min(1, length) * 4.2) * (0.41 + dust * 0.69))
        for (let j = 0; j < count; j++) {
          // Distribute each fan along the observed step, including when
          // viewing a recording at several times normal speed.
          const i = this.head
          const k = (j + rng()) / count
          const back = 0.23 + k * length
          const along = (0.56 + rng() * 1.96) * dust
          const outward = s * (0.614 + rng() * 2.16) * dust
          const height = (0.8 + 2.06 * rng()) * (0.47 + 0.53 * dust)
          const r = s * (side + 0.063 + rng() * 0.16)
          this.source.setXYZW(
            i,
            x + v * r - u * back,
            wet + 0.024,
            z - u * r - v * back,
            tick - (tick - prior.at) * k
          )
          this.motion.setXYZW(
            i,
            v * outward - u * along,
            height,
            -u * outward - v * along,
            -(0.012 + 0.036 * rng())
          )
          this.ink.setXYZW(i, ...h, (0.31 + 0.54 * rng()) * dust)
          this.head = (this.head + 1) % PLUMES
        }
        continue
      }
      const i = this.head
      const r = s * (side + 0.114 * rng())
      const run = 0.67 * (0.63 + rng() * 0.79) * dust
      const wind = s * (0.136 + rng() * 0.482) * dust
      this.source.setXYZW(i, x + v * r - u * 0.32, Math.max(y, wet) + 0.09, z - u * r - v * 0.32, tick)
      this.motion.setXYZW(
        i,
        v * wind - u * run,
        (0.21 + 0.54 * rng()) * dust,
        -u * wind - v * run,
        0.87 * (0.62 + 0.73 * rng()) * (0.63 + 0.47 * dust)
      )
      const ratio = width >= 0 ? 0.49 : 0.32
      this.ink.setXYZW(i, ...h, ratio * (0.67 + 0.53 * rng()) * dust)
      this.head = (this.head + 1) % PLUMES
    }
    this.lastCloud = tick
    this.source.needsUpdate = this.motion.needsUpdate = this.ink.needsUpdate = true
  }
  animate(players, w, tick, cut) {
    if (cut || tick < this.now.value || tick > this.now.value + 36) this.clear()
    this.now.value = tick
    const final = w.stage === 'final'
    for (let i = 0; i < 3; i++) this.add(players[i], w.team[i], i, tick, final)
    this.marks.visible = !final && tick - this.lastPath < 182
    this.puffs.visible = tick - this.lastCloud < 27
  }
}
