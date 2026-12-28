// Iron filings and entrained ash in the rising hot air, drawn as ragged
// ribbons in world space. Depth at the camera and the leading edge of
// every ribbon both fade, preserving visibility in the narrow melee range.
import * as T from 'three'
import { PI, TAU, random } from '../form.js'

const liftShader = `
  uniform float t, broken, intake;
  attribute vec4 coil;
  attribute float height;
  varying vec2 ribbon;
  varying float energy;
  varying float opacity;
  varying float heat;
  void main(){
    float u=uv.x;
    float side=uv.y*2.-1.;
    float level=height+u*coil.y;
    float theta=coil.x+u*coil.z+level*.062+t*coil.w;
    float swirl=sin(u*7.73+t*.83+coil.x)+.71*sin(u*13.11-t*1.06);
    float radius=4.6+level*.49+swirl*1.37;
    radius+=5.3*smoothstep(22.,45.,level);
    radius+=(intake-1.)*4.1;
    radius+=1.41*side;
    radius*=1.036+.24*sin(coil.x*4.6)+.24*intake;
    float h=level+side*min(8.1,1.4+level*.26)+sin(u*4.11+t*.2+coil.x)*1.07;
    float stage=smoothstep(.11,.9,broken);
    vec3 pos=vec3(radius*sin(theta),h,radius*cos(theta));
    pos.x+=h*h*.0031;
    vec4 v=modelViewMatrix*vec4(pos*vec3(stage,.11+.89*stage,stage),1.);
    opacity=smoothstep(5.6,16.6,-v.z)*smoothstep(.0,.16,u)*(1.-smoothstep(.69,.99,u))*stage;
    opacity*=smoothstep(-.4,3.6,h)*(1.-smoothstep(37.,58.,h))*(.48+.17*intake)*(.52+.61*smoothstep(8.,21.,h));
    ribbon=vec2(u*2.63-t*.297+height*.33,side*.298+t*.061);
    energy=side;
    heat=coil.x;
    gl_Position=projectionMatrix*v;
  }`
const fragment = `
  uniform sampler2D field;
  varying vec2 ribbon;
  varying float energy,opacity,heat;
  void main(){
    vec4 a=texture2D(field,ribbon);
    vec4 b=texture2D(field,ribbon*vec2(.36,1.32));
    float mask=.43*a.r+.26*a.a+.31*b.a;
    float edge=abs(energy+.22*(b.r-.49));
    float ash=smoothstep(.203,.766,mask-.459*edge);
    float hot=smoothstep(.45,.81,sin(heat*29.)) *
      smoothstep(.44,.87,a.a+.37*a.r-.31*edge);
    vec3 c=mix(vec3(.013,.011,.026),vec3(.345,.256,.242),smoothstep(.17,.91,b.a));
    float filament=1.-smoothstep(.02,.161,abs(energy+.29*b.r-.27));
    c+=hot*vec3(1.41,.326,.033)+filament*vec3(1.19,.369,.137)*smoothstep(.34,.76,mask);
    c+=vec3(.364,.183,.091)*smoothstep(.49,.71,a.a);
    c*=.77+1.04*smoothstep(.53,.81,mask);
    float alpha=opacity*ash*(1.-smoothstep(.69,.99,edge))*.957;
    gl_FragColor=vec4(c,alpha);
  }`

export function updraft(q) {
  const random1 = random(44822)
  const geometry = new T.InstancedBufferGeometry()
  const sheet = new T.PlaneGeometry(1, 1, 54, 4)
  geometry.index = sheet.index
  geometry.attributes = sheet.attributes
  const coils = [],
    heights = []
  for (let i = 0; i < 26; i++) {
    const h = (i / 26) ** 1.34
    const angle = random1() * TAU
    const length = 7.13 + random1() * 13
    const arc = (0.63 + random1() * 1.36) * PI
    const speed = 1.26 + random1() * 0.76 - h * 0.62
    coils.push(angle, length, arc, speed)
    heights.push(0.27 + 36 * h)
  }
  geometry.instanceCount = heights.length
  geometry.setAttribute('coil', new T.InstancedBufferAttribute(new Float32Array(coils), 4))
  geometry.setAttribute('height', new T.InstancedBufferAttribute(new Float32Array(heights), 1))
  const uniforms = {
    field: q.material.uniforms.dirt,
    t: { value: 0 },
    broken: { value: 0 },
    intake: { value: 0 },
  }
  const mesh = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      uniforms,
      vertexShader: liftShader,
      fragmentShader: fragment,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      forceSinglePass: true,
    })
  )
  mesh.userData.ownsMaterial = true
  mesh.frustumCulled = false
  mesh.renderOrder = 69
  q.root.add(mesh)
  q.actions.push((a) => {
    mesh.visible = a.change > 0.107
    uniforms.broken.value = a.change
    uniforms.t.value = a.t
    uniforms.intake.value = a.wind
  })
}
