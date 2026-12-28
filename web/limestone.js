// Water rests across a rising apron in the north-west ward of Monuma.
// Wall runoff follows the masonry. Silt, moss and salt on the pavement
// use the same tide mark, even where the stone courses are interrupted.
export const limestone = `
 #if defined(STATIC_MESH) || defined(TILE) || defined(DECK)
 if(inField>0.&&vWorld.x>21.&&vWorld.z>21.&&
        (f==0.||f==10.||f==9.||f==8.)&&depth<191.){
    float edge=min(vWorld.x,vWorld.z);
    float basin=1.-smoothstep(281.,305.,max(vWorld.x,vWorld.z));
    float level=-.44+2.12*smoothstep(22.,80.,edge);
    float altitude=vWorld.y-level;
    float close=1.-smoothstep(91.,191.,depth);
    float city=smoothstep(24.,49.,edge)*close;
    float salt=basin*(1.-smoothstep(2.6,5.84,altitude));
    vec2 coord=vWorld.xz+vWorld.y*vec2(.369,.192);
    vec4 runoff=texture2D(dirt,coord*vec2(.024,.044));
    vec4 pores=texture2D(stones,coord*.36+vec2(.036*tex2.r));
    float chip=1.-smoothstep(.092,.36,pores.r);
    float seep=.43*runoff.a+.23*tex.a+.23*tex2.a+.17*pores.a;
    float tide=altitude-.931*(seep-.5)-.38*(tex2.r-.41);
    float wet=basin*(1.-smoothstep(-.24,.77,tide));
    float chalk=smoothstep(.28,.74,tide)*(1.-smoothstep(1.,2.24,tide))*salt;
    float herb=smoothstep(.52,.76,seep+.059*salt+.053*chip);
    float lived=city*(.14+.57*wet+.12*chalk+.11*herb);
    vec3 lightStone=vec3(.82,.738,.563);
    vec3 rust=vec3(.43,.29,.19);
    vec3 plant=mix(vec3(.22,.273,.16),vec3(.48,.46,.159),.83*tex.r+.14*pores.r);
    if(an.y>.609){
      // Plates were once cut to a 2 metre grid. Flake the edge inwards,
      // collect lichen along the grout and polish the high portions.
      vec2 block=fract(vWorld.xz*.5);
      float margin=2.*min(min(block.x,block.y),min(1.-block.x,1.-block.y));
      float grout=1.-smoothstep(.015,.16,margin+.067*(tex2.r-.68)+.17*(pores.r-.53));
      float bare=smoothstep(.49,.69,.69*runoff.r+.24*tex.r+.12*chip);
      float stone=f==9.?1.:.17;
      float roughSide=stone*grout;
      float polish=smoothstep(.36,.61,pores.r)*(.31+.69*close);
      float garden=herb*mix(.68,.22,stone)+.67*roughSide*herb;
      vec3 damp=mix(pigment*vec3(.761,.833,.857),vec3(.17,.27,.23),.53*wet);
      vec3 tile=mix(pigment,mix(damp,lightStone*(.49+.62*tex.r),polish),.29+.19*stone);
      tile=mix(tile,rust*(.39+.79*tex.r),bare*.27);
      tile=mix(tile,plant*(.63+.82*pores.r),garden);
      tile*=1.-roughSide*.29-.24*chip;
      tile+=vec3(.077,.073,.062)*polish*stone*(1.-garden);
      pigment=mix(pigment,tile,city);
      puddle=clamp(wet*.82+salt*.14+stone*.18+.19*bare-.56*garden,.0,.91);
      bump+=(pores.gb-.5)*.46*city;
      moss=max(moss,garden*city);
    }else{
      vec2 axis=normalize(vec2(wall.z,-wall.x));
      vec2 flank=vec2(dot(vWorld.xz,axis),vWorld.y);
      vec4 streak=texture2D(dirt,flank*vec2(.177,.019)+.019*tex2.r);
      float run=smoothstep(.51,.82,.51*streak.a+.21*pores.r+.21*tex.r+.15*runoff.r);
      vec3 wallColor=mix(pigment,pigment*vec3(1.27,1.28,1.17),.28+.53*tex.r);
      wallColor+=vec3(.13,.111,.083)*chalk*(.36+.61*pores.r);
      wallColor=mix(wallColor,plant*.79,clamp(run*herb+.39*salt*run,0.,.68));
      wallColor*=1.-.27*run-.13*chip;
      pigment=mix(pigment,wallColor,city);
    }
    pigment*=1.-lived*.37;
    pigment=mix(pigment,pigment*vec3(.53,.68,.63),wet*city*.68);
 }
 #endif`
