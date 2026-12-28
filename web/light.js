import * as T from 'three'
import { pennonVertex } from './pennons.js'
import { sediment, sedimentMap } from './sediment.js'
import { frost } from './frost.js'
import { valleyAir } from './air.js'
import { limestone } from './limestone.js'
import { apronWear } from './apron.js'
import { courses, weathered } from './deck.js'
import { clamp, smooth, mix, rgb } from './form.js'

// Pigment, horizon haze, high cloud, lower cloud, direct light, sky fill, fog length.
const light = [
  [0x102a50, 0xd9ebff, 0xfff2db, 0x475879, 0xffe3c9, 0x99bce2, 260],
  [0x134459, 0xffd695, 0xffefc7, 0x4b5b76, 0xffd793, 0x97b4ca, 243],
  [0x252137, 0xff8953, 0xffc680, 0x392837, 0xffa660, 0x8990ad, 176],
  [0x113d5e, 0xffd9ae, 0xffefd3, 0x455275, 0xffe1b0, 0x9bbdd6, 256],
  [0x101324, 0x80658a, 0xb59dbb, 0x211c37, 0xd8c9ff, 0x7981af, 126],
  [0x1b2944, 0xd18283, 0xf1b9ae, 0x3f3757, 0xffb182, 0x949ec9, 177],
  [0x171b3a, 0xb886b5, 0xe095aa, 0x302444, 0xffbf82, 0xaba2c6, 182],
  [0x243246, 0xabb5c3, 0xb6c4d1, 0x283040, 0xefd6bd, 0x89a3ca, 207],
  [0x302354, 0xfda18a, 0xffb59b, 0x322440, 0xffb778, 0xb0a2c8, 229],
  [0x3d2434, 0xf57c4e, 0xffad77, 0x371e2b, 0xff924d, 0xb49187, 119],
  [0x486064, 0xf7e5c2, 0xfffae0, 0x435d63, 0xffedc7, 0xb7dbd4, 193],
]
// The same closure reaches very different air masses over the four works.
// A common red-violet edge always marks the mechanically dangerous boundary.
const nights = [
  [0x10152e, 0x6d659a, 0xabbbe5, 0x201c3e, 0xd7d8ff, 0x777fb0, 153],
  [0x171735, 0xd5715b, 0xe5a988, 0x302339, 0xf7bb95, 0x8e82a8, 159],
  [0x140f21, 0xac4229, 0xd66f43, 0x301829, 0xff8d62, 0x998194, 119],
  [0x111931, 0x3e7190, 0x92b4e1, 0x242545, 0xb8cbff, 0x7391bd, 147],
]
// Very low light through the first break in each local cloud deck.
// The fixed sun and its terrain shadow keep the same bearing.
const dawns = [
  [0x382e52, 0xff976c, 0xffdfa3, 0x453955, 0xffb68a, 0xb9aace, 224],
  [0x234461, 0xffae5c, 0xffdfac, 0x52334c, 0xffbd7e, 0xb6a2c6, 239],
  [0x402544, 0xf5825b, 0xffdf94, 0x4a2a3d, 0xffb06a, 0xba9fa9, 161],
  [0x185074, 0xffb9a0, 0xffd2a1, 0x513862, 0xffb97f, 0xabc7e1, 287],
]
function uniform(value) {
  return { value }
}
// A single sky over the spillways. Interpolate light in metres, including
// during seeks and flights, independently of the mechanical region labels.
function climates(table) {
  return table.map((row) => [...row.slice(0, 6).flatMap((color) => rgb(color).map((n) => n / 255)), row[6]])
}
const daySky = climates(light),
  nightSky = climates(nights),
  dawnSky = climates(dawns)
export function climate(index, point, sunrise, twilight, out) {
  if (index >= 4 || !point) {
    out.set(daySky[index])
    return
  }
  const { x, z } = point
  const east = smooth(-86, 86, x + 11 * Math.sin(z * 0.023))
  const south = smooth(-84, 84, z - 13 * Math.sin(x * 0.017))
  for (let i = 0; i < 19; i++) {
    const pick = (p) => mix(mix(p[0][i], p[1][i], east), mix(p[2][i], p[3][i], east), south)
    out[i] = mix(mix(pick(daySky), pick(dawnSky), sunrise), pick(nightSky), twilight)
  }
}
export const skyParams = `
 uniform vec3 zenith,horizon,cream,cloudBase,sunlight,fillLight,sunDir;
 uniform float fogDepth,clockTime,night,storm,inField,court,coil;
 uniform sampler2D skyField;
 const float PI=3.14159265359;
 vec3 dome(vec3 rd){
   float up=max(0.,rd.y);
   float nearSun=max(0.,dot(rd,sunDir));
   vec3 air=mix(horizon,zenith,min(1.,pow(up,.61)*1.32));
   air+=sunlight*(.20*pow(nearSun,8.)+.18*pow(nearSun,46.)+.90*smoothstep(.9994,.9997,nearSun));
   vec3 offset=normalize(rd+vec3(.19*sin(clockTime*.0043),0.,.12*cos(clockTime*.0049)));
   float q=sqrt(asin(clamp(offset.y,0.,1.))*.63662);
   vec2 uv=vec2(atan(offset.x,offset.z)*.159155,q);
   // A fractured solar collector far above the survey. Project the ray
   // onto the tilted, faceted rail before laying the clouds over it.
   // Its broken shadow also appears in water through this shared dome.
   float rail=dot(rd,vec3(.303,.913,-.273))-.29;
   if(inField>0. && abs(rail)<.056 && up>.065){
     float station=atan(rd.x,rd.z)*15.278875;
     float bay=floor(station);
     float seam=abs(fract(station)-.5);
     float fracture=fract(bay*.618);
     float joint=1.-smoothstep(.421,.49,seam);
     float panel=abs(rail+.008-.006*fracture);
     float bank=1.-smoothstep(.009,.011,panel);
     float cables=1.-smoothstep(.0006,.0021,abs(panel-.015));
     float spine=1.-smoothstep(.001,.003,abs(rail-.003));
     float fin=1.-smoothstep(.008,.012,seam*.14);
     float girder=fin*(1.-smoothstep(.021,.041,abs(rail)));
     float visible=smoothstep(.065,.226,up)*(.86-.22*night);
     float broken=smoothstep(.13,.31,fracture);
     float shade=max(.47*cables,max(.54*spine,max(girder,.8*bank*joint)*broken));
     air=mix(air,mix(zenith,cloudBase,.39)*.51,.64*visible*shade);
     float glint=1.-smoothstep(.0004,.0017,abs(rail-.005));
     air+=cream*visible*broken*joint*(.23*glint+.12*bank*fracture);
   }
   if(court==4.&&coil>0.){
      vec2 roll=textureLod(skyField,uv+vec2(.031*clockTime,.07),0.).gb;
      uv.x+=coil*(.31*q*q+clockTime*.019+roll.x*.026);
      uv.y+=coil*(roll.y-.51)*.091;
   }
   vec3 sky=textureLod(skyField,uv,0.).rgb;
   if(inField>.5){
     // A higher colder layer travels at a different speed, visible only
     // through the gaps in the main deck and reflected in the water.
     float cirrus=textureLod(skyField,uv*vec2(1.,.76)+vec2(.32-.00039*clockTime,.148),1.).g;
     air=mix(air,mix(fillLight,cream,.61),.27*cirrus);
   }
   // The sky texture contains light transport, not final colour.
   // Pick out the hot faces of the banks and leave blue in the gaps.
   float edge=clamp(.80*sky.g+.37*sky.b+.057*smoothstep(.23,.49,sky.g),0.,1.);
   float veil=(1.-night)*inField*smoothstep(.11,.38,up)*.083;
   sky.r*=1.-veil;
   edge*=1.-veil*.67;
   vec3 clouds=cloudBase*sky.r+(cream-cloudBase)*edge+sunlight*(pow(nearSun,6.)*.49*edge);
   if(inField>.5){
     float lining=sky.g*(1.-sky.r)*3.2;
     clouds+=sunlight*(.46*lining+.085*sky.b);
     clouds+=horizon*sky.r*.24*(1.-smoothstep(.0,.39,up));
   }
   if(court==3.){
      // The last warm band of sun sits below a violet cloud deck.
      float cold=smoothstep(.183,.64,up);
      float ember=pow(nearSun,13.);
      vec3 rimLight=mix(vec3(.983,.422,.291),vec3(.44,.314,.59),cold);
      clouds=cloudBase*(.79+.217*sky.b)*sky.r+(rimLight-cloudBase)*edge
           +vec3(.98,.643,.284)*ember*edge*.94;
      air=mix(air,vec3(.251,.182,.371),.21*cold);
   }
   if(court==4.){
     float belt=smoothstep(.44,.71,sky.g+.41*sky.b);
     float flare=smoothstep(.1,.61,up)*coil;
     clouds+=vec3(.331,.367,.216)*edge*(.37+.83*belt)+vec3(.66,.26,.073)*flare*belt;
   }
   float k=smoothstep(-.025,.089,rd.y);
   air=air*(1.-sky.r*k)+clouds*k;
   air=mix(air,horizon,pow(1.-up,9.)*.91);
   air+=cream*.069*smoothstep(.32,.64,edge)*(1.-smoothstep(.64,.83,edge))*k;
   if(court==1.||court==3.){
     // Behind the viaducts the lowest cloud layer catches light from
     // the same bank of spray that obscures the valley floor.
     float band=1.-smoothstep(.052,.39,up);
     vec3 scatter=mix(horizon,fillLight,.38)+sunlight*pow(nearSun,5.)*.21;
     air=mix(air,scatter,band*(.64-.24*edge));
   }
   air+=sunlight*(.32*pow(nearSun,95.)+1.15*smoothstep(.9993,.99975,nearSun))*(1.-sky.r*.68);
   // A soft shoulder holds the detail in sunlit cumulus and bright aureoles.
   vec3 highlight=max(air-.74,vec3(0.));
   return min(air,vec3(.74))+highlight/(1.+3.09*highlight);
 }`
const atlas = `
 uniform sampler2D fronds;
 vec2 frondUV(vec2 local,float f){
   vec2 tile=vec2(mod(f-19.,2.),floor((f-19.)*.5));
   return (tile+local*.981+.009)*.5;
 }
`
const materialVS = `
 attribute vec4 pigment;
 #ifdef APRON
 attribute vec4 cuts;
 varying vec4 vCuts;
 #endif
 #if defined(CASTING) || defined(MACHINED)
 attribute vec3 edge;
 attribute float ambient;
 varying vec3 seam;
 varying vec2 access;
 #endif
 varying vec4 vPigment;
 varying vec3 vWorld,vLocal,vN;
 #ifdef ARTICULATED
 varying vec3 vRestN;
 #endif
 varying vec4 vLight;
 uniform float clockTime;
 uniform mat4 shadowVP;
 #ifdef MEADOW
 uniform vec3 contacts[4];
 uniform vec4 swath[8];
 uniform vec4 swathEnd[8];
 uniform int swathCount;
 // Ground clearance for the physical silhouette and imminent impacts.
 // Bend individual stalks rather than deleting entire clumps of grass.
 void bend(inout vec3 world,float h){
   vec2 offset=vec2(0.);
   float press=0.;
   for(int i=0;i<4;i++){
     vec3 p=contacts[i];
     vec2 d=world.xz-p.xy;
     float r=max(.01,p.z);
     float dr=dot(d,d);
     float amount=1.-smoothstep(.38*r*r,1.82*r*r,dr);
     offset+=d*amount*inversesqrt(dr+.37);
     press=max(press,amount);
   }
   for(int i=0;i<8;i++){
     if(i>=swathCount)break;
     vec4 a=swath[i],b=swathEnd[i];
     vec2 d=world.xz-a.xy;
     float gap=0.;
     if(b.w<0.){
       float t=clamp(dot(d,b.xy)*-b.w,0.,1.);
       d-=b.xy*t;
     }else if(b.w>0.){
       if(dot(b.xy,d)<b.z*length(d)-.37)continue;
     }else gap=b.z;
     float bias=length(d);
     float dist=max(bias-a.z,gap>0.?gap-bias:-a.z);
     float strength=a.w*(1.-smoothstep(-.08,1.02,dist));
     offset+=d*strength/(bias+.31)*.69;
     press=max(press,strength);
   }
   world.xz+=h*offset/(.83+.65*length(offset));
   world.y-=h*press*.883;
 }
 #endif
 ${pennonVertex}
 void main(){
   vPigment=pigment;
   #ifdef APRON
   vCuts=cuts*.001;
   #endif
   #if defined(CASTING) || defined(MACHINED)
   #ifdef MACHINED
   seam=edge*.0005;
   #else
   seam=edge*.0001;
   #endif
   access=vec2(floor(ambient/16.),mod(ambient,16.))/15.;
   #endif
   vLocal=position;
   #ifdef ARTICULATED
   vRestN=normal;
   #endif
   vec4 world=vec4(position,1.);
   vec3 n=normal;
   #ifdef USE_INSTANCING
    world=instanceMatrix*world;
    n=mat3(instanceMatrix)*n;
   #endif
   world=modelMatrix*world;
   float f=floor(pigment.w*255.+.5);
   #ifdef FOLIAGE
   bool sprig=f>=19.&&f<=22.;
   if(sprig){
     float breeze=sin(clockTime*2.43+world.x*.37+world.z*.43)+.25*sin(clockTime*4.61+world.x*2.3);
     float k=normal.y*normal.y;
     float amount=f==21.?.103:f==22.?.083:.091;
     world.x+=breeze*k*amount;
     world.z+=breeze*k*amount*.39;
     if(f==21.){
       world.x+=k*(.19+.14*sin(world.z*.144+world.x*.153-clockTime*1.83));
       vec2 d=cameraPosition.xz-world.xz;
       world.y-=(1.-smoothstep(.74,3.14,dot(d,d)))*k*2.1;
     }
   }
   #endif
   if(f==33.){
      world.xyz+=sail(world.xyz,normal,clockTime);
      n=vec3(-.32,.11,.938);
   }
   if(f==34.){
     world.xyz+=drapeSway(world.xyz,normal,clockTime);
     n=vec3(normal.y,.066,normal.z);
   }
   if(f==15.||f==5.||f==6.){
     float fetch=world.x*.143+world.z*.116-clockTime*1.83;
     float gust=.5+.5*sin(fetch+.63*sin(world.z*.23-clockTime*.72));
     float wave=sin(clockTime*2.48-world.x*.34-world.z*.38)*(.61+.57*gust)+.21*sin(clockTime*4.+world.x*2.3)+.71*gust;
     float amp=f==15.?max(0.,position.y)*.192:(f==6.?min(.24,abs(position.z)*.15):.046);
     if(f==15.){
      vec3 d=cameraPosition-world.xyz;
      world.y-=(1.-smoothstep(.6,2.9,dot(d.xz,d.xz)))*max(0.,position.y)*1.7;
     }
     world.x+=wave*amp;
     world.z+=wave*amp*.35;
   }
   #ifdef MEADOW
   #ifdef USE_INSTANCING
     vec2 dm=world.xz-cameraPosition.xz;
     if(dot(dm,dm)<3844.)bend(world.xyz,max(0.,world.y-instanceMatrix[3].y));
   #endif
   #endif
   if(f==13.){
     world.y+=sin(world.x*1.4+clockTime)*.022+sin(world.z*3.+clockTime*1.8)*.016;
   }
   vWorld=world.xyz;
   #ifdef ARTICULATED
   mat3 basis=mat3(modelMatrix);
   vN=normalize(basis*(n/max(vec3(.00000001),vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2])))));
   #else
   vN=normalize(mat3(modelMatrix)*n);
   #endif
   #ifdef FOLIAGE
   if(sprig)vN=normal;
   #endif
   vLight=shadowVP*world;
   gl_Position=projectionMatrix*viewMatrix*world;
 }`
const materialFS =
  skyParams +
  atlas +
  `
 #ifdef APRON
 varying vec4 vCuts;
 #endif
 #if defined(CASTING) || defined(MACHINED)
 varying vec3 seam;
 varying vec2 access;
 #endif
 varying vec4 vPigment;
 varying vec3 vWorld,vLocal,vN;
 #ifdef ARTICULATED
 varying vec3 vRestN;
 #endif
 varying vec4 vLight;
 uniform sampler2D stones,dirt,mirror,runoffMap;
 uniform highp sampler2DShadow shadowField;
 uniform highp sampler2DShadow sunMap;
 uniform mat4 sunVP;
 uniform vec2 sunPixel;
 uniform float shine,waterLevel;
 uniform mat4 mirrorVP;
 uniform float shadowStep,quality;
 uniform vec3 contacts[4];
 uniform vec4 followed;
 uniform vec4 obstruction;
 uniform vec4 hot;
 uniform float erosion;
 uniform vec2 stormCenter;
 uniform float stormRadius;
 ${courses}
 // Hardware depth comparison supplies four bilinear samples per tap.
 // Bias from the geometric slope, since the smooth normal of a hillside
 // can tilt away from the face which actually cast the shadow.
 uniform float depthScale;
 float cover(vec3 n){
   vec3 p=vLight.xyz*.5+.5;
   float inside=1.-smoothstep(.43,.498,max(abs(p.x-.5),abs(p.y-.5)));
   vec3 normal=cross(dFdx(vWorld),dFdy(vWorld));
   float cosine=abs(dot(normal,sunDir))*inversesqrt(max(dot(normal,normal),1e-24));
   float slope=sqrt(max(.0,1.-cosine*cosine))/max(.023,cosine);
   // The moving, high resolution map follows the group. A fixed outer
   // map catches long shadows from ridges and towers on the opposite bank.
   float distant=1.;
   if(inField>0.&&sunPixel.x>0.){
     vec3 q=(sunVP*vec4(vWorld,1.)).xyz*.5+.5;
     if(max(abs(q.x-.5),abs(q.y-.5))<.499){
       float bias=min(14.,1.03+2.56*slope)*.839*sunPixel.x;
       vec2 stepSun=sunPixel*vec2(.63,.46);
       float face=q.z-bias;
       float sun=texture(sunMap,vec3(q.xy+stepSun,face))
                +texture(sunMap,vec3(q.xy-stepSun,face));
       distant=.294+.353*sun;
     }
   }
   if(inside<=.001||p.z>1.||p.z<0.)return distant;
   float z=p.z-.000054-depthScale*min(34.,.38+1.97*slope);
   vec2 s=shadowStep*vec2(.37,.92);
   vec2 u=vec2(s.y,-s.x);
   #ifdef MEADOW
   // A stalk is barely a texel wide at the edge of the near cascade.
   // The hardware's bilinear comparison already spans four blockers.
   float v=4.*texture(shadowField,vec3(p.xy,z));
   #else
   float v=texture(shadowField,vec3(p.xy+s,z))
          +texture(shadowField,vec3(p.xy-s,z))
          +texture(shadowField,vec3(p.xy+u,z))
          +texture(shadowField,vec3(p.xy-u,z));
   #endif
   return min(distant,mix(1.,v*.25,inside));
 }
 void main(){
   float pigmentType=floor(vPigment.w*255.+.5);
   #ifdef TILE
   // A single soil type per height-field tile. Let GLSL drop the other
   // material branches without losing any lighting or storm effects.
   const float f=TILE;
   #elif defined(MEADOW)
   // Both instanced stems and seed heads use the same blade shader.
   // Keep their atlas index for the four places that need it.
   const float f=15.;
   #else
   float f=pigmentType;
   #endif
   vec3 eye=cameraPosition-vWorld;
   float depth=length(eye);
   vec3 view=eye/depth;
   #ifdef CUTAWAY
   // Sightline to the followed construct. Project a tapered capsule in
   // world space, so walls sweep past without pinching the camera boom.
   if(followed.w>0.){
     vec3 aim=followed.xyz-cameraPosition;
     float axis=length(aim);
     float z=dot(-eye,aim)/axis;
     float gap=axis-z;
     #ifdef STATIC_MESH
       float near=.027;
       bool obstructs=vWorld.y>followed.y-1.26-min(3.8,gap*.51);
     #else
       float near=-.09;
       bool obstructs=true;
     #endif
     #ifdef STATIC_MESH
     if(obstruction.w>.001){
       vec2 plane=normalize(obstruction.xy-followed.xz);
       float back=dot(vWorld.xz-followed.xz,plane);
       float rim=length(vWorld.xz-obstruction.xy)-obstruction.z;
       float wall=obstruction.w*smoothstep(-.52,.64,back)
                 *(1.-smoothstep(.32,1.86,rim));
       if(wall>.001){
         float noise=fract(52.982*(fract(dot(gl_FragCoord.xy,vec2(.06711,.005837)))));
         if(noise<wall)discard;
       }
     }
     #endif
     if(obstructs&&gap>near){
       float width=followed.w*(2.37+.28*min(10.,gap)+.41*max(0.,gap-6.));
       #ifdef STATIC_MESH
       // Keep the pier beside a pilot solid. A few metres down the
       // boom, widen to clear a wall or roof in front of the lens.
       // Only cut a local opening from the high overview camera.
       float aperture=smoothstep(.06,5.1,gap);
       float cone=min(.793,.669*followed.w);
       width=max(1.76+followed.w*(.286*gap+.38*max(0.,gap-6.)),
                 (.116+.84*aperture)*cone*z);
       if(followed.w>1.8)width=min(width,3.21+.274*gap);

       #endif
       #ifdef CASTING
       // Keep a second construct legible beside the pilot and progressively
       // clear it as it falls back into the immediate foreground.
       width=followed.w*(.73+smoothstep(.79,5.4,gap)*(.35+.126*min(gap,5.)));
       width=max(width,.141*z*smoothstep(1.,3.,gap));
       #endif
       #ifndef STATIC_MESH
         // In overhead view, cut a narrow sightline to the pilot instead
         // of fading an entire working machine beside the pilot.
         if(followed.w>1.8)width=min(width,1.78+.059*gap);
       #endif
       float radius=length(eye+aim*(z/axis));
       float edge=smoothstep(.70,1.,radius/width)*smoothstep(.46,2.9,depth);
       if(edge<1.){
         float threshold=fract(52.982*(fract(dot(gl_FragCoord.xy,vec2(.06711,.005837)))));
         if(edge<=threshold)discard;
       }
     }
   }
   #endif
   vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.);
   vec3 pigment=vPigment.xyz;
   if(f==35.){
     float stock=smoothstep(.45,.83,pigment.r);
     pigment=pigment.r*mix(vec3(1.04,.555,.389),vec3(.98,.907,.746),stock);
   }
   bool sprig=false;
   #ifdef FOLIAGE
   sprig=pigmentType>=19.&&pigmentType<=22.;
   if(sprig){
     vec4 sampleMask=texture2D(fronds,frondUV(vN.xy,pigmentType));
     float minimum=mix(.38,pigmentType==21.?.131:.325,smoothstep(5.,60.,depth));
     if(sampleMask.a<minimum)discard;
     float leafValue=sampleMask.r;
     n=normalize(vec3(.058+vN.x-.5,.54+leafValue*.58,.36-vN.y*.66));
     pigment*=pigmentType==21.?.33+leafValue*.76:.38+leafValue*.91;
   }
   #endif
   float lit=cover(n);
   float ndl=dot(n,sunDir);
   float rough=.9;
   float reflectivity=.02;
   bool craft=false;
   #ifdef ARTICULATED
     craft=f>=24.&&f<=26.;
   #endif
   bool iron=f==1.||f==11.||f==26.;
   bool hull=f==2.||iron||f==7.||f==28.||craft;
   #ifdef MEADOW
   // The meadow contains blades (15), seed heads (21) and flower sprays (22).
   const bool living=true;
   #else
   bool living=f==5.||f==15.||sprig;
   #endif
   bool land=f==4.||f==10.;
   bool spur=f==31.;
   float wash=0.,snow=0.,slag=0.,ember=0.;
   // Project courses, pitting and runoff before articulation so the
   // texture stays attached when a whole tower moves, opens or falls.
   #ifdef ARTICULATED
   vec3 surface=vLocal, wall=vRestN;
   #else
   vec3 surface=hull?vLocal:vWorld, wall=vN;
   #endif
   float moss=0.,puddle=-1.;
   if(depth<233.&&f!=3.&&!living&&f!=14.&&f!=16.&&f!=30.){
     vec3 an=abs(wall);
     vec2 uv=an.y>max(an.x,an.z)?surface.xz:an.x>an.z?surface.zy:surface.xy;
     if(hull)uv=surface.xz+surface.y*vec2(.63,.79);
     if(land)uv=vWorld.xz;
     float sc=craft?.94:hull?.26:spur?.058:f==8.?.031:f==9.?.127:.081;
     if(f==35.) {
       uv=vPigment.gb*vec2(1.,.41);
       sc=1.;
     }
     vec4 tex=texture2D(stones,uv*sc);
     vec4 tex2=texture2D(dirt,uv*(land?.078:sc*3.18));
     if(land)tex=tex2;
     wash=tex.a;
     float a=land?.53:hull?.16:f==8.?.57:.36;
     pigment*=1.+(tex.r-.5)*a+(tex2.r-.5)*.15+(wash-.5)*.11;
     if(f==35.){
       // Long, broken mineral seams wrap around the trunk. At grazing
       // angles fade out the narrow ridges before they start to shimmer.
       float knot=tex.a*.61+tex2.r*.39;
       float grain=vPigment.g*23.+.96*knot+.27*tex2.a;
       float phase=fract(grain);
       float width=min(1.,fwidth(grain));
       float seam=1.-smoothstep(.014,.135+.13*width,abs(phase-.48));
       float salt=smoothstep(.51,.76,.59*tex2.a+.41*tex.r);
       float curl=smoothstep(.51,.63,phase)*(1.-smoothstep(.63,.88,phase));
       pigment*=.79+.323*knot+.35*salt+(.23*curl-.56*seam)*(1.-smoothstep(.12,.56,width));
       pigment=mix(pigment,pigment*vec3(.42,.63,.36),smoothstep(.57,.79,.43*tex.r+.57*tex.a)*.77);
     }
     if(f==0.||f==8.)pigment*=mix(vec3(.72,.77,.62),vec3(1.),smoothstep(.05,.25,wash));
     if(land){
       float band=texture2D(dirt,uv*.012).a;
       pigment*=.70+.52*band;
       pigment=mix(pigment,pigment*vec3(.87,.69,.54),smoothstep(.60,.83,tex.a)*.6);
     }
     if(spur){
       // Bedding and iron seams remain continuous through the whole spur.
       // The second projection follows the fall of water over those beds.
       vec3 p=vWorld;
       vec2 stone=vec2(p.x*.81+p.z*.818,p.y-.17*p.x+.13*p.z);
       vec4 bed=texture2D(stones,stone*vec2(.023,.129));
       vec2 worn=stone+vec2(.19*bed.a,.36*bed.a+.12*tex2.r);
       vec4 rift=texture2D(stones,worn*vec2(.149,.038));
       vec4 strata=texture2D(dirt,worn*vec2(.026,.314));
       float joint=(1.-smoothstep(.13,.42,bed.r))+.43*(1.-smoothstep(.15,.46,rift.r));
       float dark=smoothstep(.23,.71,rift.a+.32*bed.a-.14*tex.a);
       float band=smoothstep(.42,.74,strata.a+.22*(bed.r-.55));
       pigment*=.69+.46*dark+.21*band-.283*joint+.31*(bed.r-.5);
       pigment=mix(pigment,pigment*vec3(1.35,1.15,.83),band*max(0.,.97-dark));
       wash=.46*strata.a+.37*wash+.17*rift.a;
       vec2 stoneN=vec2(rift.g-.5,(bed.b-.5)*.8+(strata.b-.5)*.27);
       vec3 bump=vec3(stoneN.x,stoneN.y,stoneN.x);
       n=normalize(n+bump*.8);
       if(inField>0.&&p.x>0.&&p.z<0.){
         float dry=smoothstep(.49,.79,.61*n.y+.73*wash);
         pigment=mix(pigment,vec3(.57,.347,.106)*(.73+.54*tex.r),dry);
       }
     }
     ${frost}
     if(inField>0.&&vWorld.x<-19.&&vWorld.z>19.&&(land||f==8.||spur)){
       float kilnZone=smoothstep(19.,68.,min(-vWorld.x,vWorld.z)+8.*(wash-.5));
       vec3 alluvial=pigment;
       // Fine warm seams between dark fused platelets appear near the old
       // crucibles. Pockets of dry mineral ash settle on the upper terraces.
       float hot=1.-smoothstep(6.,23.,vWorld.y);
       float sheet=texture2D(stones,vWorld.xz*.011).a;
       vec4 fault=texture2D(stones,vWorld.xz*.042);
       float ash=smoothstep(.46,.84,sheet*.62+wash*.54+.09*(1.-hot));
       slag=hot*smoothstep(.39,.71,1.-sheet*.53-wash*.39);
       pigment=mix(pigment,pigment*vec3(.62,.61,.69),slag);
       pigment=mix(pigment,vec3(.56,.51,.49)*(.52+.49*tex.r),ash*.68);
       ember=slag*pow(max(0.,1.-fault.r*1.68),3.)*smoothstep(.21,.73,fault.a);
       pigment*=.89+.21*fault.r;
       if(land){
         // The mine was cut radially in three passes. Pale bands of ash
         // drift into the old steps. Lower terraces have vitrified seams.
         vec2 radius=vWorld.xz-vec2(-280.,253.);
         float r=length(radius);
         float grade=smoothstep(.011,.141,1.-n.y);
         float lip=smoothstep(.19,.73,grade+.19*fault.a);
         float depthBand=.31*vWorld.y+.18*r+.71*fault.a+.37*wash;
         vec2 terrace=vec2(.038*(vWorld.x+.43*vWorld.z),depthBand*.184);
         vec4 stripe=texture2D(stones,terrace);
         vec4 oxide=texture2D(dirt,vec2(.097*depthBand,.047*(vWorld.z-.61*vWorld.x)));
         float ironBed=smoothstep(.35,.69,.42*stripe.a+.32*fault.a+.26*oxide.a+.09*grade);
         float mineral=smoothstep(.59,.86,wash*.69+sheet*.53+.12*(tex.r-.5));
         float bed=smoothstep(.35,.54,.75*stripe.r+.19*oxide.a+.06*tex.r);
         float clinker=smoothstep(.24,.81,.41*sheet+.37*oxide.a+.31*stripe.a);
         vec3 shale=vec3(.213,.201,.211)+vec3(.21,.111,.051)*ironBed;
         vec3 dust=mix(vec3(.49,.369,.301),vec3(.63,.582,.547),mineral);
         vec3 face=mix(shale,dust,bed*.41*mineral+.17*ash);
         float relief=.64+.39*bed+.28*oxide.r+.135*(tex.r-.5);
         pigment=mix(pigment,face*relief,.41+.47*lip);
         pigment*=.68+.39*clinker+.22*fault.r;
         float seam=(1.-smoothstep(.13,.36,stripe.r))*lip;
         float rust=smoothstep(.33,.84,ironBed*.36+mineral*.57+.16*fault.a);
         pigment=mix(pigment,pigment*vec3(1.22,1.12,1.04),rust);
         pigment*=1.-.31*seam;
         vec2 downhill=radius/max(r,1.);
         vec2 cut=downhill*((stripe.b-.5)*.68+(oxide.g-.5)*.39)*lip;
         n=normalize(n+vec3(cut.x,0.,cut.y));
         ember+=.38*seam*slag*clinker;
         // Fused iron breaks in broad, angular flakes on the flat beds.
         // Ash catches on the upwind edges. Fresh seams survive only
         // near the converter at the bottom of the excavation.
         vec2 apron=vWorld.xz*mat2(.137,.081,-.073,.109);
         vec4 glaze=texture2D(stones,apron+.029*oxide.bg);
         float closeField=1.-smoothstep(42.,113.,depth);
         float flake=smoothstep(.31,.69,glaze.r+.18*(oxide.r-.5));
         float split=(1.-smoothstep(.13,.316,glaze.r))*closeField;
         float crust=smoothstep(.37,.71,.42*sheet+.51*glaze.a+.19*stripe.a);
         float chalk=smoothstep(.53,.79,tex.a*.34+oxide.a*.43+.31*sheet+.16*grade);
         float assay=smoothstep(.26,.72,clinker)*(1.-.62*lip);
         vec3 coke=mix(vec3(.111,.097,.118),vec3(.253,.233,.238),crust);
         coke*=.69+.53*flake+.25*tex.r;
         pigment=mix(pigment,coke,assay*.57);
         vec3 soot=vec3(.691,.661,.631)*(.47+.33*glaze.r+.34*tex.r);
         pigment=mix(pigment,soot,chalk*.69);
         pigment*=1.-.53*split+.137*closeField*(flake-.61);
         n=normalize(n+vec3(glaze.g-.5,0.,glaze.b-.5)*closeField*.659);
         float fresh=hot*(1.-smoothstep(71.,117.,r))*(1.-chalk)*smoothstep(.2,.66,glaze.a);
         ember+=.86*fresh*split;
         slag=max(slag,.32*clinker*(1.-mineral));
       }
       pigment=mix(alluvial,pigment,kilnZone);
       ember*=kilnZone;
       slag*=kilnZone;
     }
     if(f==23.){
       // Leached limestone with damp oxide flaking off the undercuts.
       float leach=smoothstep(.47,.87,tex.a*.66+tex2.r*.34);
       float wear=texture2D(dirt,vec2(uv.x*.14,uv.y*.026)).a;
       pigment*=.749+.26*tex2.r+.29*wear;
       pigment=mix(pigment,pigment*vec3(.56,.64,.47),leach*.73);
     }
     if(craft){
       // Narrow fractures in ivory glaze and water stains on the fittings.
       float vein=1.-smoothstep(.17,.40,tex.r);
       pigment*=1.04-.116*vein;
       if(f==26.)pigment=mix(pigment,vec3(.17,.245,.21),smoothstep(.63,.96,wash+.16*(tex2.r-.5))*.85);
     }
     if(f==1.||f==2.){
       pigment=mix(pigment,iron?vec3(.18,.23,.19):vec3(.36,.26,.18),smoothstep(.72,.90,wash+.15*(tex2.r-.5))*.64);
       pigment+=vec3(.09,.065,.028)*(1.-smoothstep(.26,.48,tex.r));
     }
     vec2 bump=(tex.gb-.5)*.88+(tex2.gb-.5)*.34;
     #ifdef APRON
     ${apronWear}
     #else
     ${limestone}
     #endif
     ${sediment}
     ${weathered}
     vec3 perturbed=an.y>max(an.x,an.z)?vec3(bump.x,0.,bump.y):an.x>an.z?vec3(0.,bump.y,bump.x):vec3(bump,0.);
     n=normalize(n+perturbed*(craft?.19:iron?.46:1.)*(1.-snow*.56)*(1.-smoothstep(52.,133.,depth)));
     ndl=dot(n,sunDir);
     rough=iron?.38+wash*.3:f==2.?.41+wash*.15:f==7.?.19:f==9.?.26+wash*.45:.8;
     if(craft)rough=f==24.?.42:f==25.?.19:.25+wash*.38;
     reflectivity=craft?(f==26.?.45:.20):iron?.54:f==2.?.29:f==7.?.58:f==9.?.48:.05;
     if(puddle>=0.){
       reflectivity=.241+.34*puddle;
       rough=.67-.481*puddle;
     }
   }
   if(f==0.&&depth<207.&&abs(wall.y)<.78){
     // Cut stone courses run horizontally even on a rotated retaining wall.
     // A separate vertical field carries runoff across the joints.
     vec2 plane=normalize(vec2(wall.z,-wall.x));
     float side=dot(surface.xz,plane)*.207;
     vec2 course=vec2(side,surface.y*.397);
     float erode=texture2D(dirt,course*.29).r;
     course.x+=.5*mod(floor(course.y),2.);
     course+=(erode-.52)*.043;
     vec2 edge=abs(fract(course+.5)-.5);
     float radius=min(edge.y,edge.x*1.92);
     float bevel=clamp(fwidth(radius),.001,.044);
     float crack=(1.-smoothstep(.003,.021+bevel,radius))*.025/(.025+bevel);
     float lip=smoothstep(.013,.039,radius)*(1.-smoothstep(.038,.063,radius));
     float cloud=texture2D(stones,floor(course)*.0153).a;
     vec4 patina=texture2D(dirt,vec2(side*.61,surface.y*.0113));
     float run=patina.a;
     float strength=1.-smoothstep(46.,204.,depth);
     // Spalled horizontal bedding, rain below the copper flashings and
     // colonies of lichen along shaded joints. The mortar stays in world space.
     float scale=smoothstep(.39,.76,run+.48*(erode-.5)+.13*crack);
     float rind=smoothstep(.66,.87,.72*patina.a+.33*patina.r+.23*lip);
     float dust=smoothstep(.41,.8,.54*cloud+.69*wash);
     vec3 stain=mix(vec3(.60,.569,.512),vec3(.68,.746,.62),dust);
     pigment*=1.+strength*((cloud-.51)*.51+lip*.20-crack*.57+.39*(patina.r-.51));
     pigment*=mix(stain,vec3(1.05,1.03,1.),.43+.57*scale);
     pigment=mix(pigment,vec3(.175,.249,.192)*(.64+.41*erode),rind*strength*.69);
     pigment+=vec3(.089,.081,.062)*dust*lip*strength;
   }
   reflectivity+=.121*slag+.061*snow;
   reflectivity*=1.-moss;
   vec3 diffuse=fillLight*(.48+.25*n.y)+vec3(.11,.085,.083)*max(0.,-n.y);
   if(inField>.5&&!hull){
     // Warm reflected ground light under cornices, cool skylight on
     // upward faces. Give the shadow planes a different colour temperature.
     float sky=.5+.5*n.y;
     vec3 bounce=mix(vec3(.164,.09,.057),fillLight*.68,sky);
     diffuse=bounce+vec3(.057,.047,.031)*(1.-night);
   }
   float daylight=1.-night*.46;
   if(depth>11.){
     vec2 weather=(vWorld.xz-vWorld.y*(sunDir.xz/sunDir.y))*.0027+clockTime*vec2(-.00116,.00044);
     float shadow=texture2D(dirt,weather).a;
     float cloud=.44+.56*smoothstep(.27,.53,shadow);
     daylight*=mix(1.,cloud,smoothstep(11.,38.,depth));
   }
   // Broad falloff into the terminator on stone. Keep the specular
   // profiles of the machined parts independent from the field.
   float keyFace=.82*max(0.,ndl)+.18*smoothstep(-.07,.36,ndl);
   diffuse+=sunlight*daylight*lit*keyFace;
   #ifdef STATIC_MESH
   if(inField>0. && (f==0.||f==8.)){
     // Cool granite, sun-bleached mill masonry, iron and civic travertine.
     vec2 ward=smoothstep(vec2(-67.),vec2(67.),vWorld.xz);
     vec3 glaze=mix(mix(vec3(.89,1.06,1.17),vec3(1.25,1.18,1.06),ward.x),
                    mix(vec3(.84,.90,.98),vec3(1.25,1.21,1.13),ward.x),ward.y);
     pigment*=glaze;
     diffuse+=vec3(.095,.082,.061)*max(0.,n.y+.28)*daylight;
   }
   #endif
   if(living){
     float transmitted=max(0.,-dot(view,sunDir));
     diffuse=fillLight*.48+sunlight*(.34+.21*max(ndl,0.)+.31*transmitted)*lit*daylight;
     if(f==15.||f==21.){
       float blade=clamp(vLocal.y*1.66,0.,1.);
       float breeze=sin(vWorld.x*.143+vWorld.z*.116-clockTime*1.83+.63*sin(vWorld.z*.23-clockTime*.72));
       float sweep=.81+.19*smoothstep(-.54,.72,breeze);
       // Warm seed heads against the cooler shadow band in each swath.
       float grain=blade*smoothstep(.12,.72,breeze)*daylight;
       float head=pigmentType==21.?1.:0.;
       pigment=mix(pigment,vec3(.99,.833,.52),(.217+.19*head)*grain);
       pigment=mix(pigment,vec3(.325,.328,.149),.24*(1.-blade));
       if(vWorld.z>0.&&vWorld.x>0.)pigment*=vec3(.85,.91,.96);
       diffuse=(fillLight*.42+vec3(.13,.084,.038)+daylight*(.14+.67*lit+.29*transmitted)*sunlight*vec3(.97,1.06,1.04))*(.45+blade*.82)*sweep;
       diffuse*=vec3(.98,.955,.79)*(.97+.17*sweep)*(pigmentType==21.?.891:.752);
       diffuse*=1.-.35*smoothstep(.06,.83,night);
     }else if(sprig)diffuse+=(.06+.13*lit)*cream*daylight;
   }
   vec3 reflected=reflect(-view,n);
   float glint=pow(max(0.,dot(reflected,sunDir)),mix(115.,9.,rough));
   float rim=pow(1.-max(.001,abs(dot(n,view))),3.);
   vec3 col=pigment*diffuse;
   col+=vec3(.81,.24,.021)*ember+vec3(.078,.116,.15)*snow*(1.-night*.79);
   if(hull){
     vec3 bounce=pigment*vec3(.12,.084,.052)*max(0.,-n.y);
     col+=bounce+cream*(.095+.29*lit)*rim*max(0.,n.y+.61)+pigment*.071;
     if(f==2.)col+=pigment*.09;
   }
   if(f==23.)col+=pigment*.18+cream*.051*rim;
   if(spur)col+=pigment*.077+fillLight*.063*rim;
   col+=reflectivity*(glint*sunlight*1.32*lit+cream*(.15+.58*rim)*max(0.,reflected.y));
   #ifdef ARTICULATED
   if(craft){
     // A broad reflection of the horizon interrupted by high narrow strips
     // of sky. Use view angle for the colour shift of the layered inlay.
     float facing=abs(dot(n,view));
     float strip=pow(max(0.,dot(reflected,vec3(-.54,.74,.40))),32.);
     float horizon=1.-smoothstep(.01,.21,abs(reflected.y-.23));
     float roll=smoothstep(-.37,.62,reflected.y);
     vec3 skyTint=mix(vec3(.6,.69,.82),cream,.31);
     vec3 bands=skyTint*(.21*roll+.17*horizon+.33*strip)+vec3(.12,.072,.031)*(1.-roll);
     col+=bands*(f==26.?pigment*.83+.22:vec3(.17))*(.68+.65*lit);
     col+=pigment*vec3(.13,.138,.154)*(.57+.46*facing);
     col+=vec3(.83,.78,.72)*pow(max(0.,dot(reflected,vec3(.73,.36,-.58))),65.)*.46;
     if(f==25.){
       float angle=1.82*facing+vLocal.y*1.46+vLocal.x*1.26+wash*.48;
       vec3 nacre=vec3(.68,.69,.67)+cos(angle*5.6+vec3(.41,2.09,4.16))*.18;
       col=mix(col,nacre*(.44+.46*lit+.18*rim),.69);
     }
   }
   #endif
   #ifdef STATIC_MESH
   if(f==7.&&inField>0.){
     // Faded panes under the lintels catch reflected bands of the horizon.
     float reveal=smoothstep(-.06,.24,reflected.y);
     vec3 glass=mix(zenith*.72,mix(horizon,fillLight,.63),reveal);
     float dust=.42+.58*smoothstep(.12,.62,wash);
     col=mix(col,glass*(.42+.34*lit),(.24+.56*rim)*dust);
     col+=cream*(.103+.29*glint)*(1.-smoothstep(.016,.128,abs(reflected.y-.146)))*dust;
   }
   #endif
   if(f==11.)col+=vec3(.29,.31,.34)*(.28+rim);
   #ifdef CASTING
   if(craft||f==1.||f==11.||f==2.){
     float alloy=f==26.||f==1.||f==11.?1.:0.;
     float ao=gl_FrontFacing?access.x:access.y;
     float visible=smoothstep(.02,.99,ao);
     float skyLight=.31+.69*ao;
     float key=lit*daylight*(.64+.36*visible);
     // A narrow ground edge on a change of finish catches a small piece
     // of sky. In the distance the line integrates into the parent plate.
     float along=min(min(seam.x,seam.y),seam.z);
     float pixel=clamp(fwidth(along),.00057,.06);
     float lip=1.-smoothstep(.0014,.0051+pixel*.56,along);
     lip*=min(1.,.0073/pixel);
     float facing=clamp(dot(n,view),0.,1.);
     float fresnel=pow(1.-facing,4.);
     float lightEdge=(.34+.66*skyLight)*(.43+.57*key);
     vec2 patina=vLocal.xy+vLocal.z*vec2(.63,.9);
     vec4 grit=texture2D(dirt,patina*.422);
     float scratches=texture2D(stones,patina*vec2(.893,.54)+grit.gb*.009).r;
     float wear=smoothstep(.22,.66,grit.r+lip*.25-.12*wash);
     vec3 cut=mix(vec3(.93,.81,.62),vec3(.91,.646,.33),alloy);
     vec3 paint=mix(pigment,cut,lip*wear*.36);
     paint*=mix(vec3(.78,.741,.688),vec3(1.),.49*visible+.51*wear);
     paint*=.972+.073*scratches;
     vec3 skyTint=mix(fillLight,vec3(.88,.894,.938),.35);
     vec3 ambientLight=skyTint*(.39+.207*n.y)+vec3(.116,.083,.054)*(1.-n.y);
     vec3 shade=ambientLight*skyLight+sunlight*key*(.079+.61*keyFace);
     float gloss=.48+.52*wear;
     float band=1.-smoothstep(.017,.314,abs(reflected.y-.25));
     float broad=pow(max(0.,dot(reflected,normalize(vec3(-.61,.75,.32)))),15.);
     float strip=pow(max(0.,dot(reflected,normalize(vec3(.76,.4,-.66)))),77.);
     vec3 skyEnv=skyTint*(.46*smoothstep(-.32,.73,reflected.y)+.73*band);
     skyEnv+=vec3(.18,.125,.108)*(1.-smoothstep(-.31,.0,reflected.y));
     skyEnv+=cream*(.99*broad+.838*strip)*(.59+.41*key);
     float reflectedSun=pow(max(0.,dot(reflected,sunDir)),mix(47.,127.,gloss));
     skyEnv+=sunlight*reflectedSun*1.48*key;
     vec3 ceramic=paint*shade+skyEnv*skyLight*(.068+.269*fresnel)*gloss;
     vec3 metal=paint*(shade*.66+skyEnv*skyLight*(.38+.341*gloss))
       +skyEnv*skyLight*(.051+.096*fresnel);
     col=mix(ceramic,metal,alloy);
     if(f==25.){
       float phase=facing*9.17+vLocal.y*7.31+vLocal.x*6.37+4.54*grit.a;
       vec3 nacre=vec3(.773,.749,.721)+cos(phase+vec3(.413,2.51,4.61))*.154;
       col=mix(col,nacre*(shade*.57+.27*skyLight)+skyEnv*.23*skyLight,.85);
     }
     float roll=pow(1.-facing,3.);
     col+=skyTint*roll*(.076+.12*gloss)*lightEdge;
     col+=mix(cream,cut,.67)*lip*(.061+.322*wear)*lightEdge;
     col+=paint*.109*(.41+.59*skyLight);
     // Compress isolated highlights without pushing mid-tones into white.
     vec3 excess=max(vec3(0.),col-.76);
     col=min(vec3(.76),col)+excess/(1.+excess*3.43);
   }
   #endif

   #ifdef MACHINED
   if(hull||f==0.||f==8.||f==23.||f==35.){
     float openSky=gl_FrontFacing?access.x:access.y;
     float occlusion=1.-smoothstep(.021,.99,openSky);
     float surfaceLight=(.59+.41*openSky)*(.88+.12*lit);
     float shade=1.-(.56-.16*lit*max(0.,ndl))*occlusion;
     col*=mix(vec3(.968,.96,.989),vec3(1.),openSky)*shade;
     // Broken enamel accumulates on old chamfers. Reflect a cold sliver of
     // sky in deep spaces, warmer light on open horizontal plates.
     float margin=min(min(seam.x,seam.y),seam.z);
     float pixel=clamp(fwidth(margin),.0008,.124);
     float lip=(1.-smoothstep(.0034,.0161+pixel*.59,margin))*min(1.,.022/pixel);
     float lipShade=(1.-smoothstep(.009,.062+pixel*.61,margin))*(1.-lip);
     vec2 sheet=vLocal.xy+.731*vLocal.z*vec2(.54,1.07);
     vec4 wear=texture2D(dirt,sheet*.328);
     vec4 crack=texture2D(stones,sheet*vec2(.235,.095)+wear.rg*.047);
     float edgeLight=smoothstep(.211,.761,.61*wear.a+.39*crack.r+.179*wash);
     float deposit=lipShade*(1.-.61*edgeLight);
     vec3 lightMetal=mix(vec3(.49,.575,.672),vec3(.921,.689,.443),.32+.48*lit);
     vec3 chrome=mix(lightMetal,cream,.29+.38*rim);
     col*=1.-deposit*(hull?.244:.167);
     col+=lip*surfaceLight*(.28+.72*edgeLight)*chrome*(hull?.61:.23);
     if(hull){
       float alloy=iron?1.:0.;
       float high=smoothstep(.38,.92,reflected.y);
       float fresnel=pow(1.-clamp(dot(n,view),0.,1.),4.);
       float white=pow(max(0.,dot(reflected,normalize(vec3(.431,.561,-.64)))),38.);
       float haze=1.-smoothstep(.024,.277,abs(reflected.y-.146));
       float streaks=texture2D(stones,vec2(sheet.x*1.41,sheet.y*.073)+wear.gb*.017).a;
       float run=smoothstep(.376,.819,.48*streaks+.65*wear.r+.23*occlusion);
       vec3 dust=mix(vec3(.421,.233,.138),vec3(.712,.541,.362),run);
       col*=mix(vec3(1.),dust,.15*run*run*(1.-.47*high));
       vec3 cool=mix(fillLight,vec3(.66,.738,.94),.62);
       vec3 glass=cool*(high*.29+.41*haze)+cream*(.249*rim+.458*white)+sunlight*lit*glint*.623;
       float gather=(.569+.431*crack.r)*(.666+.334*(1.-run));
       col+=glass*surfaceLight*(.14+.43*fresnel+.31*alloy)*gather;
       col+=chrome*(.04+.16*alloy)*surfaceLight*(1.-smoothstep(.01,.10,abs(reflected.y-.33)));
       col+=pigment*(.112+.073*max(0.,n.y))*openSky;
       vec3 excess=max(vec3(0.),col-.829);
       col=min(col,vec3(.829))+excess/(1.+excess*2.84);
     }
   }
   #endif
   if(f==6.)col+=pigment*.29;
   if(f==33.||f==34.){
     vec3 cloth=cross(dFdx(vWorld),dFdy(vWorld));
     float sun=abs(dot(normalize(cloth),sunDir));
     float light=.24+min(1.,lit*daylight)*(.47+.31*sun);
     col=pigment*(.61*fillLight+sunlight*light+vec3(.13,.086,.049));
     if(f==34.){
       float wear=texture2D(dirt,vec2(vLocal.x+vLocal.z,vLocal.y)*vec2(.34,.052)).a;
       float faded=smoothstep(.52,.91,wear*.66+wash*.61);
       vec3 sunbleach=mix(col,vec3(.421,.348,.247)*(.441+.56*light),.471*faded);
       col=sunbleach*vec3(.71,.83,.84)*(.83+.37*wear);
     }
   }
   if(f==13.){
     vec3 reflection=normalize(reflected+vec3(n.x*.41,0.,n.z*.39));
     vec3 reflectSky=dome(reflection)*.86;
     float foam=texture2D(dirt,vWorld.xz*.065+vec2(0.,clockTime*.024)).r;
     
     col=mix(pigment*(.58+.5*lit),reflectSky*(.5+.44*lit),.15+rim*.55)+glint*.54+smoothstep(.67,.89,foam)*.21;
   }
   if(shine>0.&&abs(vWorld.y-waterLevel)<.29&&(f==9.||f==13.)){
      vec4 mirrored=mirrorVP*vec4(vWorld,1.);
      vec2 uv=mirrored.xy/mirrored.w*.5+.5;
      float edge=smoothstep(0.,.13,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)));
      float pool=smoothstep(.21,.73,wash+texture2D(dirt,vWorld.xz*.021).a-.48);
      if(f==13.)pool=1.;
      float k=shine*edge*(.39+.66*rim)*(.17+.83*pool)*(1.-moss);
      if(puddle>=0.){
         pool=puddle;
         k=shine*edge*(.45+.72*rim)*(.111+.99*pool)*(1.-moss);
      }
      vec3 bounce=texture2D(mirror,uv+n.xz*(.021+.033*pool)).rgb;
      col=mix(col,bounce*(.73+.27*pool),k)+.14*k*bounce;
   }
   if(f==17.||f==18.){
     float fallstep=.25+.75*smoothstep(.2,.83,1.-abs(n.y));
     vec2 coord=(vWorld.xz*.011+vec2(.031,.045)*vWorld.y);
     if(abs(n.y)<.81)coord=vec2(vWorld.x*.11+vWorld.z*.12,vWorld.y*.01);
     if(f==18.||f==17.&&abs(n.y)<.81)coord=vec2(atan(vWorld.x,vWorld.z)*14.483,vWorld.y*.0101);
     vec2 delta=vec2(.014,.124)*clockTime;
     vec4 a=texture2D(dirt,coord+delta);
     vec4 b=texture2D(stones,coord*1.83+delta*1.37);
     float layer=.51*a.a+.29*b.r+.2*a.r;
     if(f==17.){
       vec3 rock=vec3(.36,.103,.041)*(a.r+.43);
       col=mix(rock,vec3(1.21,.19,.013),smoothstep(.39,.56,layer+fallstep*.089))+vec3(.42,.51,.17)*smoothstep(.47,.67,layer);
     }else{
       float thread=texture2D(dirt,vec2(coord.x*2.39,coord.y*.44)+delta*.61).r;
       float foam=1.-smoothstep(.07,8.1,vWorld.y-1.96*thread);
       col=mix(vec3(.133,.347,.301),vec3(.88,.94,.872),smoothstep(.237,.82,layer+thread*.54-.293+foam*.19));
       col*=.735+.21*thread+.151*lit;
     }
   }
   if(f==9.)col+=.09*horizon*rim;
   if(hot.w>0.){
     vec3 delta=hot.xyz-vWorld;
     float e=clamp(1.-length(delta)/hot.w,0.,1.);
     col+=vec3(1.,.43,.13)*e*e*(.1+max(0.,dot(n,normalize(delta))))*.79;
   }
   if(!hull&&f!=3.&&depth<90.){
     for(int i=0;i<4;i++){
       vec3 p=contacts[i];
       float k=distance(p.xy,vWorld.xz)/max(.01,p.z);
       col*=.61+.39*smoothstep(.25,1.,k);
     }
   }
   #ifdef ARTICULATED
   if(f==29.){
      // White-hot channels in a cooling slag crust. Local flow follows
      // the aperture as each discharge tube turns on its bearings.
      vec2 q=vLocal.xz*.229+vec2(.019,.097)*vLocal.y;
      vec4 d=texture2D(dirt,q*.71+clockTime*vec2(.027,-.071));
      vec4 a=texture2D(stones,q*.87+.136*d.a+clockTime*vec2(.053,.063));
      float exposed=smoothstep(.32,.71,d.a*.57+a.a*.47+.15*a.r);
      float channel=1.-smoothstep(.041,.46,a.r);
      col=vec3(.449,.058,.017)+pigment*(.48+.82*exposed)+vec3(.54,.51,.179)*channel;
      col+=vec3(.19,.083,.023)*sin(d.r*4.+clockTime*2.11);
   }
   #endif
   if(f==28.){
      // Brine behind thick fluted glass. The moving surface and light
      // streaks stay in local space when the chamber tilts.
      vec2 p=vLocal.xz;
      float level=vLocal.y+.131*sin(p.x*2.13+clockTime*2.41)+.087*cos(p.y*4.7+clockTime*2.7);
      float k=1.-smoothstep(.81,1.13,level);
      float glint=pow(max(0.,dot(reflected,normalize(vec3(-.3,.44,.69)))),19.);
      float stream=texture2D(dirt,p*.061+vec2(.016*clockTime,.11*vLocal.y-.093*clockTime)).a;
      float band=.031+max(0.,stream-.41)*.81+.046*sin(level*39.);
      col=mix(col*.67+vec3(.031,.11,.163),vec3(.029,.18,.237)+pigment*(.31+band)*1.46,k);
      col+=vec3(.41,.84,.96)*(glint*.68+.36*rim+1.-smoothstep(.001,.097,abs(level-.91)));
   }
   if(f==27.){
      // Neutral-density glass absorbs the scene except at grazing angles.
      // Its reflection picks up a single narrow line of the moving sky.
      float stripe=1.-smoothstep(.005,.087,abs(reflected.y+.17));
      float fresnel=pow(1.-abs(dot(n,view)),3.);
      col=vec3(.012,.011,.033)+vec3(.18,.112,.197)*fresnel
         +vec3(.071,.079,.17)*stripe*(.13+.54*fresnel);
   }
   if(f==32.){
     // Down-flowing metal in fixed spillways. The hotter core slips
     // behind the skin of the stream, also at replay speed.
     vec2 uv=vec2(vWorld.x*.178+vWorld.z*.259,vWorld.y*.056);
     vec4 red=texture2D(stones,uv+vec2(0.,clockTime*.307));
     vec4 skin=texture2D(dirt,uv*vec2(.56,.39)+vec2(0.,clockTime*.078)+red.gb*.031);
     float temp=smoothstep(.23,.71,.63*red.r+.44*skin.a);
     vec3 glow=mix(vec3(.77,.123,.019),vec3(1.35,.91,.22),temp);
     col=mix(glow,pigment,.34)+vec3(.26,.062,.0)*skin.r;
     col*=.961+.076*sin(clockTime*1.67+vWorld.x*.21+skin.a);
   }
   if(f==3.||f==14.){
      float energy=f==14.?(.84+.18*sin(clockTime*3.+vWorld.y*3.+vWorld.x*13.)):1.;
      col=(pigment*1.38+vec3(.045))*energy;
   }
   ${valleyAir}
   if(f==16.||f==30.){
      // Foothills and crests share world projections. The angular density
      // of the mesh and the camera's heading never enter the rock pattern.
      vec2 strata=vec2(vWorld.x*.0097+vWorld.z*.0042-vWorld.y*.0027,
         -vWorld.x*.0031+vWorld.z*.0075+vWorld.y*.0093);
      vec4 crags=texture2D(stones,strata);
      float scree=texture2D(dirt,vec2(vWorld.x-.72*vWorld.z,vWorld.y)*vec2(.044,.022)+crags.a*.061).r;
      float rock=.45*crags.a+.18*crags.r+.37*scree;
      float frosty=f==16.?1.:vPigment.b;
      float island=clamp((vWorld.y+85.*frosty-135.)*.00295,0.,1.);
      float steep=clamp(n.y,0.,1.);
      float load=smoothstep(1.07,1.32,.42*island+.146*frosty+.494*steep+.91*rock);
      if(f==16.)load=smoothstep(1.05,1.31,.28*island+.37*steep+rock+.25);
      float ao=f==16.?.68:vPigment.g;
      float exposure=f==16.?1.:vPigment.r;
      vec3 stone=mix(vec3(.225,.159,.163),vec3(.183,.189,.227),frosty);
      vec3 ice=mix(vec3(.53,.53,.59),vec3(.8,.84,.88),rock);
      vec3 direct=sunlight*(max(0.,ndl)*.68+.06)*exposure*daylight;
      vec3 bounce=fillLight*(.24+.48*ao)*(.62+.37*steep);
      col=mix(stone*(.58+.84*rock),ice,load)*(direct+bounce+.037*steep);
      // Aerial perspective separates the near spurs from the far divide.
      float height=smoothstep(31.,276.,vWorld.y);
      float farSide=smoothstep(241.,1196.,depth);
      float below=exp(-abs(.013*(vWorld.y-76.)-1.64*(dust-.51)));
      haze=mix(haze,mix(zenith,fillLight,.54+.17*farSide),height*.51);
      fog=clamp(.34+.40*farSide+.09*(1.-height)+.23*below+.14*night,.15,.94);
      if(inField>.5){
        float snowline=smoothstep(56.,360.,vWorld.y+62.*(rock-.5));
        float sunward=clamp(.59-.58*n.x-.49*n.z,0.,1.);
        vec3 rimLight=mix(fillLight,cream,.81)*(.12+.49*sunward);
        col+=rimLight*snowline*(.36+.38*frosty)*(.29+.71*exposure)*daylight;
        haze=mix(haze,mix(horizon,fillLight,.57),.24+.12*farSide);
        fog+=.16*below*(1.-fog);
      }
      if(court==1.||court==3.){
         // Two scales of exposed rock on the edge of the suspended
         // works. Use height above the local basin, not the main map.
         float crest=smoothstep(9.,76.,vWorld.y+38.*(dust-.5));
         float back=smoothstep(202.,391.,length(vWorld.xz));
         float dusk=clamp(.57+.29*rock+.11*max(0.,ndl),.48,1.);
         vec3 granite=mix(zenith,cloudBase,.43)+col*(.43+.23*back);
         col=mix(col,granite*dusk,crest);
         haze=mix(haze,mix(zenith,cream,.224+.139*back),.63*crest);
         fog=mix(fog,.35+.31*back,.87*crest);
      }
   }
   haze+=sunlight*(.032*phase*phase);
   if(storm>0.){
      float outside=distance(vWorld.xz,stormCenter)-stormRadius;
      float edge=smoothstep(-4.,14.,outside);
      float wake=1.-smoothstep(4.,46.,outside);
      vec3 stormCol=mix(zenith,vec3(.37,.11,.33),wake*.64);
      col=mix(col,stormCol,edge*(.12+.16*wake));
      float arc=texture2D(dirt,vWorld.xz*.057+clockTime*.013).a;
      if(land||living||f==9.)col+=vec3(.34,.089,.131)*smoothstep(.51,.78,arc)*edge*wake*max(0.,n.y);
      if(land||living||f==9.)col+=vec3(.73,.28,.31)*(1.-smoothstep(.035,.74,abs(outside)));
      haze+=vec3(.021,.004,.036)*storm;
   }
   if(depth>60.&&vWorld.y<69.){
     float strata=texture2D(dirt,vWorld.xy*.0036+vWorld.z*.0049+vec2(clockTime*.00074,0.)).a;
     float groundMist=exp(-abs(vWorld.y-10.+strata*19.)*.056);
     fog=mix(fog,.944,groundMist*smoothstep(57.,163.,depth)*.49);
   }
   #ifdef STATIC_MESH
   if(court==2.){
      // Sample an advected cloud bank on the line of sight, at a fixed
      // distance from the island. Keep its folds continuous from one
      // arch to the next, including where mountains overlap the pillars.
      float radius=length(vWorld.xz);
      if(radius>70.){
        float mantle=smoothstep(70.,118.,radius);
        vec3 ray=vWorld-cameraPosition;
        ray/=max(length(ray.xz),.01);
        float along=dot(cameraPosition.xz,ray.xz);
        float stepToCloud=sqrt(max(0.,along*along+8464.-dot(cameraPosition.xz,cameraPosition.xz)))-along;
        vec3 locus=cameraPosition+ray*min(stepToCloud,length(vWorld.xz-cameraPosition.xz));
        vec2 flow=locus.xz*mat2(.0041,.0031,-.0038,.0079)+vec2(clockTime*.0019,0.);
        vec2 edge=texture2D(dirt,flow+vec2(.011,.009)*locus.y).ar;
        float puffs=texture2D(dirt,flow*4.87+vec2(-.021,.027)*locus.y+.47*edge.x).a;
        float wave= .68*edge.x+.16*edge.y+.16*puffs;
        float low=exp(-abs(locus.y+2.+24.*(wave-.51))*.081);
        float high=exp(-abs(locus.y-19.+15.*(wave-.51))*.19);
        float bank=smoothstep(.27,.61,wave);
        float nearCloud=low*(.69+.31*bank)+.47*high*bank;
        float farCloud=exp(-abs(.11*(vWorld.y-29.)+3.71*(dust-.51)));
        float cloud=clamp(mantle*nearCloud+smoothstep(116.,208.,radius)*farCloud*.59,0.,.98);
        fog=mix(fog,.981,cloud);
        haze=mix(haze,vec3(.729,.799,.856)*(.87+.21*wave+.071*bank),cloud);
        col*=1.-.217*mantle*(1.-high);
      }
   }
   if(court==0.){
      float band=exp(-.128*abs(vWorld.y-2.+9.21*(dust-.5)))*smoothstep(51.,89.,length(vWorld.xz));
      haze=mix(haze,vec3(.823,.418,.529),.38*band);
      fog=mix(fog,.93,.79*band);
   }
   if(court==5.&&depth>18.){
      // Thin curtains of spray pick up shafts of light in the clearing.
      // Project the moving canopy onto a plane normal to the sun.
      vec3 halfway=mix(cameraPosition,vWorld,.64);
      vec2 frame=halfway.xz-halfway.y*(sunDir.xz/sunDir.y);
      vec2 field=frame*vec2(.009,.019)+vec2(clockTime*.0011,.711);
      float gap=texture2D(dirt,field).a*.69+texture2D(dirt,field*2.17).a*.31;
      float scatter=smoothstep(.496,.787,gap+.063*dust);
      float power=smoothstep(18.,96.,depth)*(1.-smoothstep(89.,306.,depth));
      col+=cream*power*(.034+.257*scatter);
      haze=mix(haze,vec3(.761,.934,.868),power*(.069+.21*scatter));
   }
   if(court==1.||court==3.){
      float range=length(vWorld.xz);
      float vert=vWorld.y+3.8-12.6*(dust-.51);
      float layer=exp(-.063*abs(vert));
      float ledge=smoothstep(51.,76.,range);
      float pressure=(.88*layer+.167*smoothstep(132.,310.,range))*ledge;
      float air=clamp(pressure+.17*valley*ledge,0.,1.);
      vec3 mist=court==1.?vec3(.83,.667,.848):vec3(.949,.761,.712);
      // Limit the high-density band to the foot of the grandstands.
      // Distant crests above the clouds remain legible.
      haze=mix(haze,mist,air);
      fog+=air*(.956-fog);
   }
   if(court==4.){
      // The refractory terraces open directly over a bath of molten ore.
      float rise=exp(-.056*abs(vWorld.y+4.3-12.*(dust-.5)));
      float air=rise*smoothstep(52.4,79.,length(vWorld.xz));
      haze=mix(haze,vec3(1.02,.485,.276),.79*air);
      fog+=air*(.879-fog);
      col+=vec3(.58,.141,.013)*air*(.26+.689*max(0.,-n.y));
   }
   #endif
   #if defined(FOLIAGE) && defined(ARTICULATED)
   if(erosion>0.){
      // Hot fracture lips cool to iron. The last material loss happens
      // in part space so the torn edges stay attached through a tumble.
      vec2 uv=vec2(vLocal.x+.53*vLocal.z,vLocal.y-.32*vLocal.z)*.069;
      vec4 dust=texture2D(dirt,uv);
      float gap=.68*dust.a+.21*dust.r+.11*texture2D(dirt,uv*5.7).a;
      float cut=1.04*smoothstep(.31,1.,erosion);
      // Let a pilot run through spent material without a solid wall
      // immediately over the shoulder. Keep the far section intact.
      float dist=distance(vWorld,followed.xyz);
      float room=(1.-smoothstep(2.8,6.2,dist))*smoothstep(.024,.32,erosion);
      cut=mix(cut,1.07,room);
      if(gap<cut)discard;
      float hot=(1.-smoothstep(0.,.13,gap-cut))*smoothstep(.31,.49,erosion);
      float initial=(1.-smoothstep(.015,.139,erosion))*(.03+.39*gap);
      col=min(vec3(.74),col)*(.71-.36*smoothstep(.17,.78,erosion))+
          vec3(1.36,.54,.166)*(initial+hot*.69);
   }
   #endif
   gl_FragColor=vec4(mix(col,haze,fog),1.);
 }`
const skyVS = `
 varying vec3 dir;
 void main(){
   dir=position;
   gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;
 }`
const skyFS =
  skyParams +
  `
 varying vec3 dir;
 void main(){
   vec3 d=normalize(dir);
   vec3 col=dome(d);
   vec3 moon=normalize(vec3(.37,.37,-.8));
   float z=length(d-moon);
   float halo=.41*exp(-z*5.)+.13*exp(-z*14.);
   if(night>0.){
     float map=z<.055?textureLod(skyField,d.xy*3.4+.48,0.).g:0.;
     float silver=1.-smoothstep(.053,.055,z);
     col+=night*vec3(.49,.56,.74)*((1.+.51*map)*silver+halo);
   }
   gl_FragColor=vec4(col,1.);
 }`
export class Lighting {
  async init(scene, size = 1536) {
    const load = new T.TextureLoader()
    const [stones, dirt, cloud, fronds, runoff] = await Promise.all([
      ...['oxide.webp', 'scree.webp', 'clouds.webp', 'fronds.png'].map((key) =>
        load.loadAsync('./assets/' + key)
      ),
      sedimentMap(),
    ])
    stones.wrapS = stones.wrapT = dirt.wrapS = dirt.wrapT = cloud.wrapS = T.RepeatWrapping
    stones.anisotropy = 2
    dirt.anisotropy = 2
    this.shadowCamera = new T.OrthographicCamera(-42, 42, 42, -42, 0.2, 245)
    this.shadowCamera.layers.set(1)
    this.depth = new T.ShaderMaterial({
      side: T.DoubleSide,
      colorWrite: false,
      uniforms: { fronds: uniform(fronds), sailTime: uniform(0) },
      vertexShader: `
       attribute vec4 pigment;
       varying vec3 leaf;
       uniform float sailTime;
       ${pennonVertex}
       void main(){
         leaf=vec3(normal.xy,pigment.w*255.);
         vec4 world=vec4(position,1.);
         #ifdef USE_INSTANCING
          world=instanceMatrix*world;
         #endif
         if(abs(leaf.z-33.5)<.91){
           world=modelMatrix*world;
           world.xyz+=leaf.z<33.5?sail(world.xyz,normal,sailTime):drapeSway(world.xyz,normal,sailTime);
           gl_Position=projectionMatrix*viewMatrix*world;
         }else gl_Position=projectionMatrix*modelViewMatrix*world;
       }`,
      fragmentShader:
        atlas +
        `
       varying vec3 leaf;
       void main(){
         float f=floor(leaf.z+.5);
         if(f>=19.&&f<=22.&&texture2D(fronds,frondUV(leaf.xy,f)).a<.49)discard;
         gl_FragColor=vec4(1.);
       }`,
    })
    this.target = new T.WebGLRenderTarget(size, size, {
      format: T.RedFormat,
      depthTexture: new T.DepthTexture(size, size),
      minFilter: T.NearestFilter,
      magFilter: T.NearestFilter,
    })
    const depth = this.target.depthTexture
    depth.compareFunction = T.LessEqualCompare
    depth.minFilter = depth.magFilter = T.LinearFilter
    this.right = new T.Vector3()
    this.vertical = new T.Vector3()
    this.u = {
      erosion: uniform(0),
      depthScale: uniform(0.00017),
      fronds: uniform(fronds),
      clockTime: uniform(0),
      stones: uniform(stones),
      dirt: uniform(dirt),
      runoffMap: uniform(runoff),
      skyField: uniform(cloud),
      sunDir: uniform(new T.Vector3(-0.54, 0.45, -0.71).normalize()),
      sunMap: uniform(this.target.depthTexture),
      sunVP: uniform(new T.Matrix4()),
      sunPixel: uniform(new T.Vector2()),
      shadowVP: uniform(new T.Matrix4()),
      shadowField: uniform(this.target.depthTexture),
      shadowStep: uniform(1 / size),
      quality: uniform(1),
      shine: uniform(0),
      court: uniform(-1),
      coil: uniform(0),
      waterLevel: uniform(0),
      mirrorVP: uniform(new T.Matrix4()),
      mirror: uniform(null),
      swath: uniform(Array.from({ length: 8 }, () => new T.Vector4())),
      swathEnd: uniform(Array.from({ length: 8 }, () => new T.Vector4())),
      swathCount: uniform(0),
      drivers: uniform(Array.from({ length: 3 }, () => new T.Vector4())),
      obstruction: uniform(new T.Vector4(0, 0, 0, 0)),
      followed: uniform(new T.Vector4(0, 0, 0, 0)),
      contacts: uniform(Array.from({ length: 4 }, () => new T.Vector3(0, 0, 0))),
      hot: uniform(new T.Vector4()),
      night: uniform(0),
      storm: uniform(0),
      stormCenter: uniform(new T.Vector2()),
      stormRadius: uniform(0),
      inField: uniform(0),
      fogDepth: uniform(200),
    }
    this.climate = new Float32Array(19)
    this.colors = ['zenith', 'horizon', 'cream', 'cloudBase', 'sunlight', 'fillLight']
    for (let key of this.colors) this.u[key] = uniform(new T.Vector3())
    const standard = {
      vertexShader: materialVS,
      fragmentShader: materialFS,
      uniforms: this.u,
      side: T.DoubleSide,
    }
    this.material = new T.ShaderMaterial({ ...standard, defines: { ARTICULATED: 1, DECK: 1 } })
    this.pilot = new T.ShaderMaterial({ ...standard, defines: { ARTICULATED: 1, CASTING: 1 } })
    this.partner = new T.ShaderMaterial({
      ...standard,
      defines: { ARTICULATED: 1, CASTING: 1, CUTAWAY: 1 },
    })
    this.moving = new T.ShaderMaterial({ ...standard, defines: { CUTAWAY: 1, FOLIAGE: 1, ARTICULATED: 1 } })
    this.armour = new T.ShaderMaterial({
      ...standard,
      defines: { ARTICULATED: 1, FOLIAGE: 1, MACHINED: 1, CUTAWAY: 1 },
    })
    const fixed = (tile) => new T.ShaderMaterial({ ...standard, defines: { TILE: tile.toFixed(1) } })
    this.terrain = [fixed(4), fixed(10)]
    this.relief = fixed(30)
    this.apron = [new T.ShaderMaterial({ ...standard, defines: { APRON: 1, TILE: '9.0' } }), fixed(1)]
    this.meadow = new T.ShaderMaterial({ ...standard, defines: { FOLIAGE: 1, MEADOW: 1 } })
    this.solid = new T.ShaderMaterial({ ...standard, defines: { CUTAWAY: 1, STATIC_MESH: 1, FOLIAGE: 1 } })
    this.sky = new T.Mesh(
      new T.SphereGeometry(1, 40, 18),
      new T.ShaderMaterial({
        vertexShader: skyVS,
        fragmentShader: skyFS,
        uniforms: this.u,
        depthWrite: false,
        side: T.BackSide,
      })
    )
    this.sky.frustumCulled = false
    this.sky.renderOrder = 50
    scene.add(this.sky)
    return this
  }
  undergrowth(hazards, tick, x, z, cut) {
    // After impact the stems spring back over half a second. Live attacks
    // always take precedence over these short-lived displacements.
    if (cut || !(tick >= this.lastBend && tick - this.lastBend < 12)) this.bent = new Map()
    this.lastBend = tick
    const press = (h, recovery) => {
      if (count === 8) return
      const strength = smooth(0, 0.42, (tick - h.start) / Math.max(1, h.impact - h.start)) * 0.94
      if (strength * recovery <= 0.001) return
      let [u, v] = h.a
      const line = h.shape === 'line',
        fan = h.shape === 'fan'
      const dx = h.b[0] - u,
        dz = h.b[1] - v
      const length = line ? Math.max(0.001, dx * dx + dz * dz) : 0
      const near = line ? clamp(((x - u) * dx + (z - v) * dz) / length) : 0
      if ((u + near * dx - x) ** 2 + (v + near * dz - z) ** 2 > (h.radius + 42) ** 2) return
      const pressure = strength * recovery
      this.u.swath.value[count].set(u, v, h.radius, pressure)
      const end = this.u.swathEnd.value[count]
      if (line) end.set(dx, dz, 0, -1 / length)
      else if (fan) end.set(h.b[0], h.b[1], h.inner, 1)
      else end.set(0, 0, h.shape === 'ring' ? h.inner : 0, 0)
      count++
    }
    let count = 0
    for (const h of hazards) {
      press(h, 1)
      this.bent.set(h.id, { h, at: tick })
    }
    for (const [key, record] of this.bent) {
      const delta = tick - record.at
      if (delta >= 15) this.bent.delete(key)
      else if (delta > 0) press(record.h, 1 - smooth(0, 15, delta))
    }
    this.u.swathCount.value = count
  }
  set(sceneIndex, storm, time, dt, twilight = storm, sunrise = 0, point = null) {
    const u = this.u
    const k = 1 - Math.exp(-dt * 2.7)
    // A break in the cloud canopy over the flooded archive lights
    // the front of its massive stone gates from the side.
    if (sceneIndex === 10) u.sunDir.value.set(0.67, 0.64, 0.48).normalize()
    else if (sceneIndex === 7) u.sunDir.value.set(-0.59, 0.37, 0.67).normalize()
    else if (sceneIndex === 8) u.sunDir.value.set(0.413, 0.228, -0.91).normalize()
    else u.sunDir.value.set(-0.54, 0.45, -0.71).normalize()
    const darkness = sceneIndex < 4 ? twilight : 0
    climate(sceneIndex, point, sunrise, darkness, this.climate)
    for (let n = 0; n < this.colors.length; n++) {
      const v = u[this.colors[n]].value
      for (let j = 0; j < 3; j++) v.setComponent(j, mix(v.getComponent(j), this.climate[n * 3 + j], k))
    }
    u.fogDepth.value = mix(u.fogDepth.value, this.climate[18], k)
    u.inField.value = sceneIndex < 4 ? 1 : 0
    u.court.value = sceneIndex - 5
    u.clockTime.value = time % 3000
    this.depth.uniforms.sailTime.value = u.clockTime.value
    u.night.value = mix(u.night.value, darkness, k)
    u.storm.value = sceneIndex < 4 ? storm : 0
  }
  // A shared directional map for all four regions. Draw only the fixed
  // parts, before hiding distant tiles. These meshes borrow the original
  // buffers and are released immediately after the draw.
  survey(renderer, root, edge) {
    const w = Math.min(edge, 3072),
      h = Math.floor(w * 0.6171875)
    const target = (this.sunTarget = new T.WebGLRenderTarget(w, h, {
      format: T.RedFormat,
      depthTexture: new T.DepthTexture(w, h, T.UnsignedShortType),
      minFilter: T.NearestFilter,
      magFilter: T.NearestFilter,
    }))
    const depth = target.depthTexture
    depth.compareFunction = T.LessEqualCompare
    depth.minFilter = depth.magFilter = T.LinearFilter
    const center = new T.Vector3(0, 68, 0)
    const camera = new T.OrthographicCamera(-696, 696, 430, -430, 1, 1661)
    camera.position.copy(center).addScaledVector(new T.Vector3(-0.54, 0.45, -0.71).normalize(), 831)
    camera.lookAt(center)
    camera.updateMatrixWorld()
    const scene = new T.Scene()
    root.updateMatrixWorld(true)
    root.traverse((mesh) => {
      if (!mesh.userData.permanent) return
      const proxy = new T.Mesh(mesh.geometry, this.depth)
      proxy.matrixAutoUpdate = false
      proxy.matrix.copy(mesh.matrixWorld)
      scene.add(proxy)
    })
    const previous = renderer.getRenderTarget()
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    renderer.setRenderTarget(previous)
    scene.clear()
    this.u.sunVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    this.u.sunMap.value = depth
    this.u.sunPixel.value.set(1 / w, 1 / h)
  }
  shade(renderer, scene, origin, radius) {
    let camera = this.shadowCamera
    camera.left = -radius
    camera.right = radius
    camera.top = radius
    camera.bottom = -radius
    camera.position.copy(origin).addScaledVector(this.u.sunDir.value, 123)
    camera.lookAt(origin)
    // Snap the light-space centre to the shadow map grid. World-space
    // detail remains still between texel crossings as the camera travels.
    const unit = (2 * radius) / this.target.width
    this.u.depthScale.value = unit / (camera.far - camera.near)
    this.right.set(1, 0, 0).applyQuaternion(camera.quaternion)
    this.vertical.set(0, 1, 0).applyQuaternion(camera.quaternion)
    for (let basis of [this.right, this.vertical]) {
      const offset = basis.dot(origin)
      camera.position.addScaledVector(basis, Math.round(offset / unit) * unit - offset)
    }
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    this.u.shadowVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    scene.overrideMaterial = this.depth
    renderer.setRenderTarget(this.target)
    renderer.render(scene, camera)
    scene.overrideMaterial = null
  }
  resize(size) {
    if (this.target.width !== size) {
      this.target.setSize(size, size)
      this.u.shadowStep.value = 1 / size
    }
  }
}
