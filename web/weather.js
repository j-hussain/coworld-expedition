import * as T from 'three'
import { map, ground } from './ground.js'
import { group, TAU, random, clamp, smooth, mix, rgb } from './form.js'

// Alpha is formed by two advected octaves of the project's mineral texture.
// No sprite atlas or panoramic backdrop.
const vapourVS = `
  uniform float t,settle;
  uniform vec2 trailDir;
  attribute vec4 bed;
  attribute vec4 flow;
  attribute vec4 ink;
  varying vec2 xy;
  varying vec4 color;
  varying float key;
  void main(){
    bool oneShot=settle>=0.;
    float age=oneShot?clamp((settle-flow.x)*flow.y,0.,1.):fract(flow.x+t*flow.y);
    float swell=bed.w*(.31+age*.91);
    vec3 p=bed.xyz;
    if(oneShot)p.xz+=flow.z*vec2(cos(flow.w),sin(flow.w))*(1.-(1.-age)*(1.-age));
    else p.xz+=age*age*flow.z*trailDir;
    p.x+=sin(flow.x*211.+t*.37)*swell*.23;
    p.y+=age*(oneShot?bed.w*.69:flow.w);
    p.z+=cos(flow.x*154.+t*.29)*swell*.36;
    vec4 q=modelViewMatrix*vec4(p,1.);
    vec2 offset=position.xy;
    float a=age*2.5+flow.x*71.;
    xy=mat2(cos(a),sin(a),-sin(a),cos(a))*offset;
    key=flow.x*42.+age;
    color=ink;
    color.a*=smoothstep(0.,.14,age)*(1.-smoothstep(.36,1.,age))*smoothstep(.14,1.7,-q.z/swell)*(1.-smoothstep(221.,452.,-q.z));
    if(color.a<=0.){ gl_Position=vec4(2.,2.,2.,1.); return; }
    q.xy+=offset*swell;
    gl_Position=projectionMatrix*q;
  }`
const vapourFS = `
  uniform sampler2D noiseField;
  varying vec2 xy;
  varying vec4 color;
  varying float key;
  void main(){
    vec2 uv=xy*.161+vec2(key*.084,key*.22);
    vec4 a=texture2D(noiseField,uv);
    vec4 b=texture2D(noiseField,uv*2.77);
    float layer=a.w*.62+b.w*.16+a.x*.22;
    float dist=length(xy);
    float wisps=clamp(layer*1.9-.31-dist*.7,0.,1.)*(1.-smoothstep(.45,1.,dist));
    gl_FragColor=vec4(color.rgb*(.61+.77*layer),color.a*wisps);
  }`
export function vapour(parent, light, emitters, wind = 0.6, trail = [1, 0]) {
  const geo = new T.InstancedBufferGeometry()
  const q = new T.PlaneGeometry(2, 2)
  geo.index = q.index
  geo.attributes = q.attributes
  let beds = [],
    flows = [],
    inks = [],
    rng = random(21433)
  const wake = emitters[0]?.land != null
  for (let { p, scale: w, hot = true, count = 14, dye = 0x262027, land } of emitters) {
    for (let j = 0; j < count; j++) {
      const base = hot && j % 5 === 0
      const width = w * (0.85 + rng() * 0.73),
        alpha = base ? 0.19 : 0.48
      beds.push(p[0] + (rng() - 0.5) * w * 0.73, p[1] - w * 0.13, p[2] + (rng() - 0.5) * w * 0.63, width)
      if (wake)
        flows.push(
          land + rng() * 0.211,
          0.41 + rng() * 0.29,
          w * (1.16 + rng() * 1.21),
          (TAU * (j + rng())) / count
        )
      else
        flows.push(
          (j + rng()) / count,
          0.038 + rng() * 0.063,
          (base ? 1.7 : 5.8) * w * wind,
          (base ? 1 : 3.66 + rng() * 2) * w
        )
      inks.push(...rgb(base ? 0xff611a : dye).map((n) => n / 255), alpha)
    }
  }
  geo.instanceCount = beds.length / 4
  for (let [attr, values] of [
    ['bed', beds],
    ['flow', flows],
    ['ink', inks],
  ])
    geo.setAttribute(attr, new T.InstancedBufferAttribute(new Float32Array(values), 4))
  const mesh = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      uniforms: {
        settle: { value: wake ? 0 : -1 },
        t: light.u.clockTime,
        noiseField: light.u.dirt,
        trailDir: { value: new T.Vector2(...trail) },
      },
      vertexShader: vapourVS,
      fragmentShader: vapourFS,
      transparent: true,
      depthWrite: false,
    })
  )
  mesh.userData.ownsMaterial = true
  mesh.frustumCulled = false
  mesh.renderOrder = 68
  parent.add(mesh)
  return mesh
}

const weatherVS = `
 attribute vec3 seed;
 uniform float time,pixels,danger,activity;
 uniform float heat;
 varying float a;
 varying float fire;
 void main(){
   vec3 range=vec3(73.,34.,73.);
   vec3 v=seed*range-cameraPosition-vec3(36.,17.,36.);
   // Keep one stable trajectory per grain. Fade between banks of
   // soot, descending powder and faster storm streaks. A change in
   // weather must never multiply a velocity delta by the whole replay.
   float species=fract(seed.z*371.91);
   float ash=step(.63,species);
   float streak=1.-step(.24,species);
   float weight=mix((1.-heat)*1.43,1.51*heat,ash);
   weight=mix(weight*(1.-.49*danger),2.5*danger,streak);
   vec3 motion=vec3(1.13+.49*ash+streak*4.,-.57+1.41*ash-streak*1.77,.17+.93*streak);
   v+=motion*time*(.65+.71*fract(seed.y*673.0));
   v+=vec3(sin(time*.63+seed.x*98.),sin(time*.92+seed.z*817.),sin(time*.27+seed.x*8.))*1.21;
   vec3 rel=mod(v,range)-range*.5;
   vec4 q=viewMatrix*vec4(cameraPosition+rel,1.);
   fire=step(.81,fract(seed.y*482.));
   a=(.21+fire*.58)*(.42+.53*fract(seed.z*731.))*(1.-smoothstep(17.,35.,length(rel)))*smoothstep(1.1,3.6,-q.z)*activity*weight;
   a*=1.-smoothstep(13.,16.9,abs(rel.y));
   if(a<=.001){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}
   gl_Position=projectionMatrix*q;
   gl_PointSize=clamp(pixels*(.021+.018*fire+.019*danger)/-q.z,1.,11.);
 }`
const weatherFS = `
 uniform vec3 tint;
 varying float a,fire;
 void main(){
   vec2 uv=gl_PointCoord-.5;
   float opacity=a*(1.-smoothstep(.03,.25,dot(uv,uv)));
   gl_FragColor=vec4(tint*(.77+.44*fire),opacity);
 }`
function airborne(parent, lighting) {
  let geo = new T.BufferGeometry(),
    rng = random(72922)
  let points = Array.from({ length: 7896 }, rng)
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setAttribute('seed', geo.attributes.position)
  const uniform = (value) => ({ value })
  const u = {
    time: lighting.u.clockTime,
    pixels: uniform(1080),
    danger: lighting.u.storm,
    heat: uniform(0),
    tint: uniform(new T.Vector3(1, 0.74, 0.37)),
    activity: uniform(0.91),
  }
  let mesh = new T.Points(
    geo,
    new T.ShaderMaterial({
      vertexShader: weatherVS,
      fragmentShader: weatherFS,
      transparent: true,
      depthWrite: false,
      uniforms: u,
    })
  )
  mesh.frustumCulled = false
  mesh.renderOrder = 162
  parent.add(mesh)
  const ash = rgb(0xff843f),
    pollen = rgb(0xffcf77),
    snow = rgb(0xc9dbeb),
    spray = rgb(0xc3ddca),
    storm = rgb(0xb39cdb)
  return (region, dark, viewport, point) => {
    u.pixels.value = viewport
    const field = region < 4 && point
    const east = field ? smooth(-78, 78, point.x) : Number(region === 1 || region === 10)
    const south = field ? smooth(-78, 78, point.z) : Number(region === 2 || region === 5 || region === 9)
    const heat = (1 - east) * south
    const garden = east * (1 - south)
    for (let i = 0; i < 3; i++) {
      const base = mix(mix(snow[i], pollen[i], east), mix(ash[i], spray[i], east), south)
      u.tint.value.setComponent(i, mix(base, storm[i], smooth(0.42, 0.93, dark)) / 255)
    }
    u.activity.value = 0.66 + heat * 0.58 + garden * 0.29 + dark * 0.41
    u.heat.value = heat
  }
}
// The public radius follows a quadratic through the remainder of the
// day. Reconstruct only the fractional interval to the next observation,
// including on a camera that predicts the local pilot by one decision.
export function frontRadius(storm, offset) {
  const { radius, remaining } = storm
  if (!storm.closing || remaining <= 0 || radius <= 45) return radius
  const t = Math.max(0, 1 - clamp(offset, 0, 3) / remaining)
  return 45 + (radius - 45) * t * t
}

// The low bank meets the local floor. Sampling one closed ring also keeps
// a high spectator camera from turning the whole wall bright red.
export function frontMesh() {
  const wall = new T.CylinderGeometry(1, 1, 1, 768, 1, true)
  const shore = new T.BufferAttribute(new Float32Array(wall.attributes.position.count), 1)
  shore.setUsage(T.DynamicDrawUsage)
  wall.setAttribute('shore', shore)
  return wall
}
export function traceFront(mesh, center, radius) {
  const { position, shore } = mesh.attributes
  const n = position.count / 2
  const heights = shore.array
  for (let i = 0; i < n; i++) {
    const x = center.x + radius * position.getX(i)
    const z = center.y + radius * position.getZ(i)
    heights[i] = heights[i + n] = ground(x, z)
  }
  shore.needsUpdate = true
}

const stormVS = `
 attribute float shore;
 varying float altitude;
 varying vec3 w;
 varying vec2 coord;
 uniform vec2 center;
 uniform float radius;
 void main(){
   coord=uv;
   // Climb with the eye. The lower edge stays below the contour, the
   // upper one above the last wisp, even in a full-map spectator view.
   float lower=min(-36.,cameraPosition.y-30.);
   float upper=max(240.,cameraPosition.y+198.);
   w=vec3(position.x*radius+center.x,mix(lower,upper,uv.y),position.z*radius+center.y);
   altitude=w.y-shore;
   gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
 }`
const stormFS = `
 varying float altitude;
 varying vec3 w;
 varying vec2 coord;
 uniform float radius,time,dispersal;
 uniform vec2 center;
 uniform vec4 followed;
 uniform sampler2D field;
 uniform vec3 fill,haze;
 float lightning(vec2 p){
   float v=texture2D(field,p*.47+floor(time*9.)*.005).a;
   float n=texture2D(field,p*.061).a;
   return (v-.5)*.16+(n-.5);
 }
 void main(){
   float d=length(w-cameraPosition);
   if(altitude>=187.7||d>=681.){gl_FragColor=vec4(0.);return;}
   float a=coord.x*6.28318530718;
   vec2 bank=vec2(sin(a),cos(a));
   float h=altitude-3.7;
   // Five full turns at the night court. Project additional detail from
   // the radial displacement in metres, continuously as the front travels.
   // Rounding a radius-dependent repeat count here would pop every fold.
   vec2 fieldPos=dispersal>0.?vec2(0.):bank*(radius-45.);
   vec2 fold=mat2(.0107,.0061,-.0054,.0083)*fieldPos;
   vec2 uv=vec2(coord.x*5.,(w.y-24.*dispersal)*.0061)+fold;
   vec4 n=texture2D(field,uv+vec2(time*.018,time*.042));
   float rim=texture2D(field,uv*vec2(1.8,1.)-vec2(time*.129,time*.24)).a;
   float wave=texture2D(field,uv*vec2(2.,.39)+vec2(h*.004,time*.15)).a;
   float cloud=n.a*.71+rim*.29;
   float fierce=clamp(cloud*.71+wave*.35,0.,1.);
   vec3 base=mix(vec3(.065,.032,.14),mix(fill,haze,.63),.63*cloud);
   base=mix(base,mix(fill,haze,.73),smoothstep(.32,.76,fierce)*.57);
   float fork=0.;
   vec2 q=vec2(coord.x*6.+fold.x*1.91,w.y*.021);
   float pulse=fract(time*.483+floor(coord.x*9.)*.17);
   if(pulse>.81){
     float hit=lightning(q);
     float seg=abs(fract(q.x*.5+hit*.41+floor(time*.483)*.731)-.5);
     fork=(1.-smoothstep(.001,.014,seg))*(1.-smoothstep(.82,.97,pulse));
   }
   float curtain=pow(wave,4.)*1.34;
   float vortex=texture2D(field,vec2(coord.x*9.+fold.y*2.+h*.0027+time*.034,h*.036+time*.023)).a;
   float hem=1.-smoothstep(-2.,5.,h+.71+vortex*4.);
   float threads=texture2D(field,uv*vec2(5.,.32)+time*vec2(.37,.28)).r;
   float rail=pow(max(.0,wave+threads*.27-.19),5.);
   vec3 col=base+vec3(.65,.63,.89)*(fork+.23*curtain+.64*rail);
   col+=vec3(.24,.031,.047)*hem;
   float high=1.-smoothstep(.0,34.,h);
   float mass=smoothstep(.27,.73,vortex*.54+wave*.27+n.a*.19);
   float alpha=.024+.161*mass+.071*high+.29*hem+.66*fork+.24*rail;
   float front=smoothstep(47.,108.,radius);
   if(front>0.&&dispersal==0.){
      // Rolling low cloud gathers on the outside and strips of pale
      // discharge travel up its edge. Preserve sight of trapped allies.
      vec2 bands=vec2(coord.x*17.,altitude*.037)+fold.yx*3.6;
      float roll=texture2D(field,bands+vec2(.21*cloud-time*.078,-time*.24+.68*wave)).a;
      float bottom=1.-smoothstep(.6,9.8,altitude+3.4*(roll-.6));
      float crosswind=wave*.31+vortex*.18+roll*.38+rim*.13;
      float line=1.-smoothstep(.016,.095,abs(crosswind-.639));
      float curtain=smoothstep(.22,.76,crosswind+.071*bottom);
      vec3 low=mix(vec3(.121,.058,.173),vec3(.57,.19,.157),bottom*.93);
      low=mix(low,vec3(.622,.484,.695),curtain*.77);
      col=mix(col,low,.66*front);
      col+=front*(vec3(.47,.48,.83)*(fork+.19*line*rail)+vec3(.86,.35,.144)*bottom*(.12+.44*line)*curtain);
      alpha+=front*(.037+.27*curtain+.144*bottom+.054*line);
   }
   float dissipation=(1.-smoothstep(62.,184.,h))*(1.-smoothstep(284.,681.,d));
   // If a spectator boom extends through the storm, thin the near side
   // above the subject. Keep the boundary at ground level and the far wall.
   float across=dot(w.xz-center,cameraPosition.xz-w.xz)/max(1.,radius);
   float enters=smoothstep(-.45,2.5,across);
   float above=smoothstep(.5,7.5,w.y-followed.y);
   float inside=1.-smoothstep(.1,5.,distance(followed.xz,center)-radius);
   dissipation*=1.-.96*enters*above*inside;
   if(dispersal>0.){
      float clear=smoothstep(.01,.59,dispersal);
      float edge=smoothstep(-.63,.26,(fierce-.5)*1.1+(h-84.*dispersal)*.013);
      float streak=smoothstep(.38,.77,threads*.42+vortex*.38+wave*.20);
      col=mix(col,mix(vec3(.96,.64,.43),vec3(1.41,1.34,1.18),streak),.48+.5*clear);
      streak*=.71+.39*wave;
      alpha=(.21*mass+.14*hem+.11*high*streak+.08*rail+.19*streak)*mix(1.,edge,clear);
      dissipation*=1.-smoothstep(.31,1.,dispersal);
   }
   gl_FragColor=vec4(col,clamp(alpha*dissipation*(.56+.44*smoothstep(3.,19.,d)),0.,.91));
 }`
export class Weather {
  constructor(scene, light) {
    this.g = group(scene)
    this.flecks = airborne(this.g, light)
    this.light = light
    const c = light.u
    const uniforms = {
      dispersal: { value: 0 },
      center: c.stormCenter,
      followed: c.followed,
      radius: c.stormRadius,
      time: c.clockTime,
      field: c.dirt,
      fill: c.fillLight,
      haze: c.horizon,
    }
    this.wall = new T.Mesh(
      frontMesh(),
      new T.ShaderMaterial({
        uniforms,
        vertexShader: stormVS,
        fragmentShader: stormFS,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        forceSinglePass: true,
      })
    )
    this.wall.position.set(0, 0, 0)
    this.wall.frustumCulled = false
    this.wall.renderOrder = 67
    this.lastCenter = new T.Vector2()
    this.lastRadius = -1
    this.g.add(this.wall)
  }
  update(w, r, time, dt, pixels, cam, offset = 0, origin = cam) {
    let s = w?.storm,
      closing = s?.closing && w.stage !== 'final'
    const clear = w?.stage === 'day2' || w?.stage === 'prepare'
    const elapsed = clear ? Math.max(0, time - w.since / 30) : Infinity
    const end = w?.profile === 'fixture' ? 2.5 : 5.4
    const opening = elapsed < end
    this.wall.visible = !!closing || opening
    this.wall.material.uniforms.dispersal.value = 0
    let dark = 0,
      distance = 0
    if (closing) {
      let [x, z] = s.center
      const radius = frontRadius(s, offset)
      distance = Math.hypot(cam.x - x, cam.z - z) - radius
      let window = { fixture: 10, compact: 79 }[w.profile] || 135
      let progress = w.stage.startsWith('night') ? 1 : clamp(1 - s.remaining / (30 * window))
      dark = clamp(smooth(-0.025, 0.94, progress) * 0.97 + smooth(-68, 16, distance) * 0.24)
      this.light.u.stormCenter.value.set(x, z)
      this.light.u.stormRadius.value = radius
    }
    // The world is immediately safe. Only air and light are changing.
    // A new day's storm.center already points to the *next* site. The
    // crew regroups within 54 m of the old court on the change of stage.
    const recede = clamp(elapsed / end)
    if (opening) {
      const [x, z] = w.team[0].pos
      const d = (p) => (p[0] - x) ** 2 + (p[1] - z) ** 2
      const center = w.profile === 'fixture' ? s.center : map.night.reduce((a, b) => (d(a) < d(b) ? a : b))
      this.light.u.stormCenter.value.set(...center)
      this.light.u.stormRadius.value = 45 + 171 * recede * recede + 17 * recede
      this.wall.material.uniforms.dispersal.value = Math.max(0.001, recede)
    }
    if (this.wall.visible) {
      const c = this.light.u.stormCenter.value,
        radius = this.light.u.stormRadius.value
      if (this.lastRadius !== radius || !this.lastCenter.equals(c)) {
        traceFront(this.wall.geometry, c, radius)
        this.lastCenter.copy(c)
        this.lastRadius = radius
      }
    }
    const sunrise = clear ? 1 - smooth(end, { fixture: 10, compact: 46 }[w.profile] || 76, elapsed) : 0
    const twilight = opening ? 1 - smooth(-0.07, 0.91, recede) : dark
    this.flecks(r, dark, pixels, w ? origin : null)
    this.light.set(r, dark, time, dt, twilight, sunrise, w ? origin : null)
    return { dark, distance }
  }
}
