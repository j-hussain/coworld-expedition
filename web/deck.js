// Wear follows the actual split blocks in arenas.js. Return the signed
// distance to the nearest course in metres, even at a change of radius.
// The polar slabs have straight chords between every pair of joints.
export const courses = `
 #if defined(DECK) || defined(APRON)
 uniform vec4 drivers[3];
 vec2 courses(vec2 point){
   if(court==3.||court==4.){
     float radius=length(point);
     if(radius<2.52)return vec2(2.70-radius,8.);
     float ring=max(0.,floor((radius-2.62)/4.13));
     float r=2.71+ring*4.13;
     float stepAngle=2.*PI/(12.+4.*floor(r*.285+.5));
     float t=fract((atan(point.x,point.y)-.217*ring)/stepAngle);
     // Absolute distance to the facet, avoiding a curved bright line
     // across the middle of the large innermost slabs.
     float scale=cos(stepAngle*.5);
     float f=radius*cos((t-.5)*stepAngle)-r*scale;
     return abs(vec2(min(f,4.13*scale-f),radius*stepAngle*min(t,1.-t)));
   }
   vec2 size=vec2(court==5.?2.91:court==1.?6.14:3.87,court==2.?2.47:court==1.?4.16:3.06);
   vec2 tile=point/size;
   tile.x-=.51*(1.-mod(floor(tile.y),2.));
   return abs(fract(tile+.5)-.5)*size;
 }

 // A thin sheet collects on lower blocks. Armour and wheels kick
 // crests out behind them and briefly break up the reflection.
 vec2 surfaceWaves(vec2 point,float noise,float level){
   vec2 waves=vec2(0.);
   for(int i=0;i<3;i++){
     vec2 radial=point-contacts[i].xy;
     float d2=dot(radial,radial);
     if(d2>17.||drivers[i].z-level>.6)continue;
     vec2 v=drivers[i].xy;
     float speed=length(v);
     float d=sqrt(d2);
     float rear=dot(-radial,v)/(.04+speed);
     float fade=(1.-smoothstep(1.1,4.1,d))*(1.-smoothstep(.01,.55,drivers[i].z-level));
     fade*=smoothstep(.12,4.8,speed)*smoothstep(-1.44,.89,rear);
     float crest=d-.59*rear+.38*noise;
     waves+=radial/(.6+d)*sin(crest*13.-clockTime*9.)*fade;
   }
   return waves;
 }
 #endif`
export const weathered = `
 #ifdef DECK
 if(f==9.&&court>=0.&&abs(surface.y)<.27&&an.y>.95){
    vec2 edges=courses(surface.xz);
    vec4 wet=texture2D(dirt,surface.xz*.035);
    vec4 grain=texture2D(dirt,surface.xz*1.41);
    float split=min(edges.x,edges.y);
    float joint=split+.079*(grain.a-.48)+.036*(tex2.r-.48);
    float bevel=1.-smoothstep(.029,.157,joint);
    float bed=1.-smoothstep(.023,.079,joint);
    float crack=1.-smoothstep(.14,.37,tex.r+.23*(tex2.a-.5));
    float drift=.51*wet.a+.28*wash+.12*tex2.a+.09*grain.r;
    float exposed=1.-smoothstep(28.,97.,depth);
    float salt=smoothstep(.44,.91,tex2.r*.41+.59*wet.r+.21*grain.r);
    pigment*=1.+exposed*(.284*bevel-.67*bed-.346*crack+.31*(grain.r-.5));
    pigment*=.69+.36*wet.r+.137*salt+.22*tex2.a;
    float basin=drift-surface.y*3.41-.092*bevel-.049*crack;
    float threshold=court==1.?.509:court==3.?.465:court==5.?.553:.538;
    puddle=smoothstep(threshold-.04,threshold+.026,basin);
    vec3 stain=mix(vec3(.99,.72,.53),vec3(.39,.458,.41),smoothstep(.25,.81,tex2.a));
    if(court==4.){
       // Soot and sintered scale build along the furnace tracks.
       stain=mix(vec3(.38,.29,.31),vec3(1.17,.59,.31),salt);
       puddle*=.114;
       ember+=.36*bed*smoothstep(.56,.69,wet.a+.084*tex2.r);
    }else if(court==3.){
       stain=mix(vec3(.51,.302,.33),vec3(1.1,.66,.24),salt);
    }else if(court==1.||court==2.){
       stain=mix(vec3(.371,.32,.42),vec3(.94,.7,.4),salt);
    }
    float powder=smoothstep(.49,.76,drift+.21*bevel+.17*crack)*(.261+.47*bevel);
    pigment*=mix(vec3(1.),stain,powder);
    pigment*=1.-.22*puddle;
    if(court==5.){
       float deposit=wet.a*.74+grain.a*.33+.14*grain.r+.22*tex2.r;
       moss=(1.-smoothstep(.015,.25,joint))*smoothstep(.48,.76,deposit);
       moss=max(moss,.91*smoothstep(.95,1.08,deposit));
       pigment*=.63+.43*wet.r+.21*smoothstep(.54,.67,tex.a);
       pigment=mix(pigment,mix(vec3(.079,.106,.017),vec3(.33,.335,.045),
                  smoothstep(.29,.73,grain.r+.15*wet.r)),moss);
       puddle*=1.-moss;
    }
    bump*=.82+.42*(bevel+.41*crack)-.571*puddle;
    if(puddle>.01&&depth<32.&&quality>.5){
       bump+=surfaceWaves(surface.xz,tex2.a,0.)*puddle*.19;
    }
 }
 #endif`
