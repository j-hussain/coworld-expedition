import * as T from 'three'
const vertexShader = `
varying vec2 v;
void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}
`
const common = `
varying vec2 v;
uniform sampler2D picture,distances,relief,profile;
uniform vec3 team[3];
uniform vec2 texel;
uniform float overlay;
uniform vec2 unit,range;
uniform float enabled,intensity,hurt,portrait;
float linear(float d){
  return range.x*range.y/(range.y-d*(range.y-range.x));
}
float sampleDepth(vec2 p){return linear(texture2D(distances,p).r);}
vec4 indirect(vec2 uv,float depth){
    float ao=0.;
    vec3 glow=vec3(0.);
    float radius=clamp(32./depth,2.,18.);
    float rad=.04+.012*depth;
    vec2 d=vec2(.56,.83);
    for(int j=0;j<5;j++){
      vec2 offset=d*unit*(radius+float(j)*.88);
      // This term reaches zero at 70 metres. Distant mountains and the
      // sky can skip ten depth lookups per pixel without changing the grade.
      if(depth<70.){
        float a=depth-sampleDepth(uv+offset),b=depth-sampleDepth(uv-offset);
        ao+=clamp((a+b)/rad-.1,0.,1.)*(1.-smoothstep(rad,rad*9.,max(abs(a),abs(b))));
      }
      vec3 c=texture2D(picture,uv+d*unit*(4.+float(j)*1.8)).rgb;
      glow+=c*smoothstep(.82,1.,max(c.r,max(c.g,c.b)));
      d=mat2(.309,.951,-.951,.309)*d;
    }
    return vec4(glow,ao*(1.-smoothstep(22.,70.,depth)));
}`
const spread = `${common}
// Integrate in light space along the camera ray, stopping at the first
// opaque surface. The 2x2 interleave is spatial and never changes in time.
// Gates, ridges and the aqueducts all occlude the same column of air.
uniform highp sampler2DShadow sunDepth;
uniform mat4 cameraRay, lightRotation;
uniform vec3 lightEye, toSun, scatter;
void main(){
    float depth=sampleDepth(v);
    vec4 light=indirect(v,depth)*.2;
    light.rgb*=.4;
    if(scatter.r>.001 && depth>5.){
      vec3 ray=(cameraRay*vec4(v*2.-1.,1.,1.)).xyz;
      float span=length(ray);
      float reach=min(108.,depth*span);
      ray/=span;
      vec3 delta=(lightRotation*vec4(ray,0.)).xyz*(.5*reach/8.);
      float jitter=dot(mod(floor(gl_FragCoord.xy),2.),vec2(.5,.25))+.125;
      vec3 p=lightEye+delta*jitter;
      float openSky=0.;
      for(int i=0;i<8;i++){
         openSky+=texture(sunDepth,p);
         p+=delta;
      }
      float mu=max(0.,dot(ray,toSun));
      float column=smoothstep(4.,102.,reach)*(.13+.51*mu*mu*mu);
      light.rgb+=scatter*column*(.125*openSky);
    }
    gl_FragColor=light;
}`
const fragmentShader = `${common}
uniform sampler2D environment;
float value(vec3 c){return dot(c,vec3(.233,.659,.108));}
// Subpixel edge filter. A local luminance bound keeps bright instrument
// marks intact at night and prevents dark fringes against the sky.
vec3 finishEdges(vec2 p,vec3 c){
   vec2 w=unit*.71;
   vec3 a=texture2D(picture,p-w).rgb,b=texture2D(picture,p+w).rgb;
   vec3 d=texture2D(picture,p+vec2(-w.x,w.y)).rgb,e=texture2D(picture,p+vec2(w.x,-w.y)).rgb;
   float x=value(c),y=value(a),z=value(b),u=value(d),v=value(e);
   float lo=min(x,min(min(y,z),min(u,v)));
   float hi=max(x,max(max(y,z),max(u,v)));
   float spread=hi-lo;
   vec3 mean=.25*(a+b+d+e);
   // Preserve brushwork in low contrast regions. Reconstruct only across
   // a silhouette, along the local tangent, with a bounded two-tap kernel.
   float blend=smoothstep(.051,.21,spread);
   if(blend<.01)return c+clamp(.173*(c-mean),-.011,.011);
   vec2 slope=vec2(y+v-z-u,y+u-z-v);
   vec2 dir=unit*slope*(.96/max(.06,max(abs(slope.x),abs(slope.y))));
   vec3 soft=.5*(texture2D(picture,p-dir).rgb+texture2D(picture,p+dir).rgb);
   float granular=smoothstep(.26,.78,abs(x-value(mean))/spread);
   return mix(c,mix(soft,mean,.58*granular),.69*blend);
}
void main(){
  vec2 uv=v;
  vec3 base=texture2D(picture,uv).rgb;
  float depth=(overlay>.5||portrait>0.)?sampleDepth(uv):0.;
  if(enabled>.5){
    base=finishEdges(uv,base);
    vec4 lighting=texture2D(environment,uv);
    base*=1.-.343*lighting.a;
    base+=lighting.rgb*.163*(1.-.64*base);
  }
  // The top camera sees the true silhouette, with the height of each
  // part controlling transparency. Separate depth prevents nested ribs
  // from adding their alpha until the pilot is hidden again.
  if(overlay>.5){
    float z=texture2D(profile,uv).r;
    if(z<.999999){
      float gap=depth-linear(z);
      if(gap>-.07){
        vec3 part=texture2D(relief,uv).rgb;
        float near=1.;
        for(int i=0;i<3;i++){
          vec2 d=(team[i].xy-uv)/unit;
          near=min(near,smoothstep(.29,1.,length(d)/team[i].z));
        }
        float top=smoothstep(2.3,12.7,gap);
        float ghost=.42+.48*(1.-top);
        vec2 k=texel*1.27;
        vec4 adjacent=vec4(texture2D(profile,uv+vec2(k.x,0)).r,texture2D(profile,uv-vec2(k.x,0)).r,
                    texture2D(profile,uv+vec2(0,k.y)).r,texture2D(profile,uv-vec2(0,k.y)).r);
        float rim=step(.999999,max(max(adjacent.r,adjacent.g),max(adjacent.b,adjacent.a)));
        vec3 plateColor=mix(part,vec3(.21,.177,.143)+vec3(.51,.47,.37)*value(part),top*.17);
        base=mix(base,plateColor,near*ghost);
        base=mix(base,vec3(1.,.827,.59),rim*(.31+.21*top)*near);
      }
    }
  }
  if(portrait>0.&&depth>6.9){
    // Keep the selected chassis sharp against the far end of the hangar.
    float farField=smoothstep(6.9,25.,depth);
    float focus=smoothstep(6.9,14.,depth);
    vec2 d=vec2(.757,.654);
    vec3 blur=base;
    for(int i=1;i<=14;i++){
      float radius=sqrt(float(i))*1.18*focus;
      blur+=texture2D(picture,uv+d*unit*radius).rgb;
      d=mat2(-.7374,.6755,-.6755,-.7374)*d;
    }
    base=mix(base,blur/15.,focus);
    base=mix(base,vec3(.095,.107,.153)+vec3(.097,.051,.03)*max(0.,uv.y-.32),.32*farField);
  }
  float edge=dot(v-.5,v-.5);
  float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  // Split the darks toward blue ink. Preserve coloured warning lights,
  // compress the highest whites and keep the shoulder warm.
  float tone=value(base);
  float mid=smoothstep(.08,.46,tone)*(1.-smoothstep(.58,.95,tone));
  base+=(base-tone)*(.059*mid-.021);
  base+=.057*mid+.076*(tone-.32);
  base+=vec3(-.006,.013,.033)*(1.-smoothstep(.077,.417,tone));
  base+=vec3(.021,.006,-.018)*smoothstep(.35,.96,tone);
  base=max(base,vec3(.035,.046,.08));
  base*=1.-vec3(.006,.017,.033)*smoothstep(.68,1.,tone);
  base*=1.-edge*.35;
  base+=.0038*(noise-.5);
  base=mix(base,vec3(.83,.074,.03),smoothstep(.045,.47,edge)*hurt);
  gl_FragColor=vec4(base*intensity,1.);
}`
export class Film {
  constructor() {
    this.rt = new T.WebGLRenderTarget(4, 4, { depthTexture: new T.DepthTexture(4, 4) })
    this.scene = new T.Scene()
    this.camera = new T.Camera()
    let v = (value) => ({ value })
    this.u = {
      cameraRay: v(new T.Matrix4()),
      lightRotation: v(new T.Matrix4()),
      lightEye: v(new T.Vector3()),
      scatter: v(new T.Vector3()),
      toSun: v(new T.Vector3()),
      sunDepth: v(null),
      picture: v(this.rt.texture),
      distances: v(this.rt.depthTexture),
      unit: v(new T.Vector2()),
      range: v(new T.Vector2()),
      enabled: v(1),
      intensity: v(1),
      hurt: v(0),
      portrait: v(0),
    }
    this.detail = new T.WebGLRenderTarget(4, 4, { depthTexture: new T.DepthTexture(4, 4) })
    this.point = new T.Vector3()
    this.spreadTarget = new T.WebGLRenderTarget(4, 4, { depthBuffer: false })
    this.spreadScene = new T.Scene()
    this.u.environment = v(this.spreadTarget.texture)
    Object.assign(this.u, {
      relief: v(this.detail.texture),
      profile: v(this.detail.depthTexture),
      texel: v(new T.Vector2()),
      overlay: v(0),
      team: v(Array.from({ length: 3 }, () => new T.Vector3())),
    })
    let plane = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        uniforms: this.u,
        vertexShader,
        fragmentShader,
        depthTest: false,
        depthWrite: false,
      })
    )
    plane.frustumCulled = false
    this.scene.add(plane)
    const bounce = new T.Mesh(
      plane.geometry,
      new T.ShaderMaterial({
        uniforms: this.u,
        vertexShader,
        fragmentShader: spread,
        depthTest: false,
        depthWrite: false,
      })
    )
    bounce.frustumCulled = false
    this.spreadScene.add(bounce)
  }
  draw(renderer, scene, camera, quality, overhead, sky) {
    const { width, height } = renderer.domElement
    this.rt.setSize(width, height)
    this.u.unit.value.set(1 / width, 1 / height)
    this.u.range.value.set(camera.near, camera.far)
    this.u.enabled.value = quality
    this.u.overlay.value = overhead ? 1 : 0
    if (overhead) {
      const { machine, players, follow } = overhead
      const factor = Math.min(1, 1536 / width, 1024 / height)
      // Quantise this secondary target so automatic resolution changes
      // never allocate a full second 4K framebuffer.
      this.detail.setSize(Math.ceil(width * factor), Math.ceil(height * factor))
      this.u.texel.value.set(1 / this.detail.width, 1 / this.detail.height)
      renderer.setRenderTarget(this.detail)
      const old = follow.w
      follow.w = 0
      try {
        renderer.render(machine, camera)
      } finally {
        follow.w = old
      }
      const unit = camera.projectionMatrix.elements[5] * height * 0.5
      players.forEach((p, i) => {
        const v = this.point.copy(p.root.position)
        v.y += 1.31
        v.applyMatrix4(camera.matrixWorldInverse)
        const radius = Math.max(14, (6.83 * unit) / Math.max(1, -v.z))
        v.applyMatrix4(camera.projectionMatrix)
        this.u.team.value[i].set(0.5 + 0.5 * v.x, 0.5 + 0.5 * v.y, radius)
      })
      machine.visible = false
    }
    renderer.setRenderTarget(this.rt)
    try {
      renderer.render(scene, camera)
    } finally {
      if (overhead) overhead.machine.visible = true
    }
    if (quality) {
      // Keep the same daylight model across Auto resolution steps. Sample
      // the broad glow, shafts and occlusion at half scale between 720p
      // and 1080p. The colour, edge and cutaway passes stay at full size.
      const area = width * height
      const budget = Math.min(960 * 540, Math.max(640 * 360, area * 0.25))
      const spreadScale = Math.min(0.75, Math.sqrt(budget / area))
      this.spreadTarget.setSize(Math.ceil(width * spreadScale), Math.ceil(height * spreadScale))
      this.u.cameraRay.value.extractRotation(camera.matrixWorld).multiply(camera.projectionMatrixInverse)
      this.u.lightRotation.value.copy(sky.sunVP.value)
      this.u.toSun.value.copy(sky.sunDir.value)
      this.u.lightEye.value
        .copy(camera.position)
        .applyMatrix4(sky.sunVP.value)
        .multiplyScalar(0.5)
        .addScalar(0.5)
      this.u.sunDepth.value = sky.sunMap.value
      const day = sky.inField.value * (1 - sky.night.value)
      this.u.scatter.value.copy(sky.sunlight.value).multiplyScalar(day * day)
      renderer.setRenderTarget(this.spreadTarget)
      renderer.render(this.spreadScene, this.camera)
    } else if (this.spreadTarget.width > 4) {
      // Release the secondary allocation on a quality or size change.
      this.spreadTarget.setSize(4, 4)
    }
    renderer.setRenderTarget(null)
    renderer.render(this.scene, this.camera)
  }
}
