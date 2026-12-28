// Translucent water sits between opaque masonry and the attack markers.
// Depth comes from the same elevation survey used to place the ground.
import * as T from 'three'
import { valleyAir } from './air.js'
import { shoreMap } from './ground.js'

const vertex = `
 varying vec3 w,sheet,current;
 attribute vec4 pigment;
 uniform float clockTime;
 void main(){
   sheet=pigment.xyz*2.-1.;
   current=normal;
   w=position;
   w.y+=.013*sin(1.19*w.x+.77*clockTime)+.019*sin(1.11*w.z-1.418*clockTime);
   gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
 }`
const fragment = `
 varying vec3 w,sheet,current;
 uniform sampler2D dirt,shore,mirror;
 uniform mat4 mirrorVP;
 uniform float shine,waterLevel;
 uniform vec3 contacts[4];
 uniform vec4 drivers[3];
 void main(){
   vec3 ray=cameraPosition-w;
   float dist=length(ray);
   vec3 view=ray/dist;
   vec2 p=w.xz;
   float bed=texture2D(shore,(p*.5+240.5)/481.).r*10.-5.;
   bool field=p.x>23.&&p.y< -23.;
   float submerged=field?.24:max(0.,w.y-bed);
   float farAway=smoothstep(26.,124.,dist);
   float time=clockTime;
   float seconds=time*.27;
   vec4 a=texture2D(dirt,p*vec2(.033,.057)+seconds*vec2(-.068,.031));
   vec4 b=texture2D(dirt,p.yx*vec2(.064,-.021)+seconds*vec2(-.051,.014)+a.ga*.007);
   // Crosswind ripples sit over the lower frequency currents. Attenuate
   // their slopes at a grazing angle to preserve a coherent skyline.
   vec2 gradient=((a.gb-.5)+(b.bg-.5)*.83)*.51;
   vec2 wave=vec2(dot(p,vec2(.79,.52))*2.17-time*1.56,
                  dot(p,vec2(-.27,.89))*1.81+time*1.37);
   gradient+=sin(wave+a.ar*3.9)*vec2(.013,.018)*(1.-farAway);
   float noise=a.a*.68+b.r*.32;
   vec4 bubbles=texture2D(dirt,p*vec2(.172,.241)+vec2(-time*.038,time*.047));
   vec2 small=texture2D(dirt,p*vec2(.116,.259)-time*.043).gb-.5;
   gradient+=small*.24;
   float foam=0.,contact=0.;
   // Each hull displaces the surface in the direction it travelled.
   // Evaluate the outgoing crests in metres, independent of screen scale.
   for(int i=0;i<3;i++){
     vec2 d=p-contacts[i].xy;
     float r=length(d);
     float reach=(1.-smoothstep(2.2,7.,r))*(1.-smoothstep(.05,.62,drivers[i].z-w.y));
     if(reach<=.001)continue;
     vec2 velocity=drivers[i].xy;
     float speed=length(velocity);
     vec2 heading=velocity/(.001+speed);
     float moving=smoothstep(.4,5.,speed);
     float forward=dot(d,heading);
     float across=abs(dot(d,vec2(heading.y,-heading.x)));
     float rear=clamp(-forward,0.,7.);
     float aft=smoothstep(.18,1.4,rear);
     float wake=across-.391*rear-.66+(bubbles.a-.46)*(.18+.064*rear);
     float radius=r-1.;
     float surge=mix(radius,wake,aft*moving);
     float tide=sin(surge*9.34-time*5.11+noise*2.11);
     float weight=reach*(1.-smoothstep(.06,2.21,abs(surge)))*(.29+.71*moving);
     float crest=smoothstep(.52,.97,tide+.69*noise-.21);
     float lip=1.-smoothstep(.051,.426,abs(surge+.12*noise));
     foam+=weight*(.47*crest+.92*lip)*smoothstep(.29,.836,noise*.37+bubbles.a*.54+.22*bubbles.r+small.x);
     gradient+=d/(.03+r)*weight*(tide*.147+lip*.039);
     contact=max(contact,(1.-smoothstep(.89,2.76,r))*reach);
   }
   if(field){
     // Follow the measured direction of fall. Cross-fading two short
     // samples advects foam without ever stretching it around bends.
     float tilt=abs(current.z);
     vec2 flow=current.xy*(-current.z*1.9);
     vec2 points=p*.094;
     float phase=fract(time*.281);
     vec4 rise=texture2D(dirt,points-flow*phase);
     vec4 ebb=texture2D(dirt,points-flow*fract(phase+.5));
     vec4 streak=mix(ebb,rise,1.-abs(2.*phase-1.));
     float bank=smoothstep(.76,.98,abs(sheet.z));
     foam+=smoothstep(.51,.69,.51*streak.a+.24*streak.r+.25*noise)*(.097+.97*tilt+.21*bank);
     gradient+=sheet.xy+(streak.gb-.5)*(.22+.38*tilt);
     noise=.54*noise+.46*streak.a;
   }
   gradient*=.69+.31*smoothstep(.02,.43,view.y);
   vec3 n=normalize(vec3(gradient.x,1.,gradient.y));
   vec3 reflected=reflect(-view,n);
   vec3 sky=dome(reflected);
   float power=max(0.,dot(sunDir,reflected));
   float fresnel=pow(1.-clamp(dot(view,n),0.,1.),3.);
   vec3 deep=mix(vec3(.093,.317,.298),vec3(.017,.125,.158),smoothstep(.17,1.32,submerged));
   vec3 base=deep*(.48+.49*noise+.21*a.r)*(1.-.48*night);
   float edge=1.-smoothstep(.027,.249,.067*noise+submerged);
   vec3 environment=sky*(.38+.221*fresnel);
   if(shine>.01&&abs(w.y-waterLevel)<.35){
     vec4 projected=mirrorVP*vec4(w,1.);
     vec2 uv=projected.xy/projected.w*.5+.5;
     float bound=smoothstep(.0,.071,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)));
     vec2 offset=(gradient+small*.13)*(.081+.038*fresnel)*(1.-.49*farAway);
     vec3 bounced=texture2D(mirror,uv+offset).rgb;
     environment=mix(environment,bounced,bound*clamp(2.12*shine,0.,1.));
   }
   vec3 color=mix(base,environment,.36+.514*fresnel);
   color+=sunlight*(.71*pow(power,197.)+.13*pow(power,38.));
   float lens=abs(a.a-b.a)+.14*abs(a.r-b.r);
   float caustic=1.-smoothstep(.01,.084,lens);
   float shoal=1.-smoothstep(.16,1.17,submerged);
   color+=vec3(.127,.222,.149)*caustic*shoal*(1.-fresnel)*(1.-farAway)*(1.-night);
   foam+=edge*smoothstep(.32,.76,noise+a.g-.5)*.62;
   foam+=.24*edge*smoothstep(.49,.81,bubbles.a+caustic*.17);
   color=mix(color,mix(cream,vec3(.746,.926,.939),.726)*(1.-night*.343),clamp(foam,0.,.89));
   float alpha=(.44+.32*fresnel+.132*smoothstep(.0,.32,submerged))*(1.-.62*contact);
   alpha+=.33*foam+.21*farAway;
   if(field){
     // Reduce the ochre transmitted through the very shallow supply runs.
     color=mix(color,base+.21*environment,(.26+.21*(1.-fresnel))*(1.-.84*min(1.,foam)));
     color*=1.-.34*smoothstep(.83,1.,abs(sheet.z));
     alpha+=.196;
   }
   // Aerial views pick up the cloud bank through the reflected light.
   // Broad wind shear gives the high view relief even when small ripples
   // have integrated into a single pixel.
   vec3 vWorld=w;
   float depth=dist;
   ${valleyAir}
   float longWave=texture2D(dirt,p*vec2(.018,.006)-seconds*vec2(.014,.002)).a;
   color=mix(color,mix(fillLight,cream,.38)*(.44+.63*longWave),(.11+.21*longWave)*farAway);
   color=mix(color,haze,fog*(.78+.13*farAway));
   gl_FragColor=vec4(color,clamp(alpha,.13,.952));
 }`

export function canal(params, uniforms) {
  const material = new T.ShaderMaterial({
    uniforms: { ...uniforms, shore: { value: shoreMap() } },
    vertexShader: vertex,
    fragmentShader: params + fragment,
    transparent: true,
    depthWrite: false,
    forceSinglePass: true,
    side: T.DoubleSide,
  })
  return material
}
