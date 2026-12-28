import * as T from 'three'

// RG8 data in survey coordinates. A neutral texel keeps the underlying
// regional material available on browsers without streaming gzip.
export async function sedimentMap(request = fetch) {
  const size = 1920
  if (typeof DecompressionStream === 'undefined') {
    const neutral = new T.DataTexture(new Uint8Array([255, 64]), 1, 1, T.RGFormat)
    neutral.needsUpdate = true
    return neutral
  }
  const response = await request('./assets/sediment.bin')
  if (!response.ok || !response.body) throw Error('Missing drainage record')
  const bytes = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  if (bytes.byteLength !== size * size * 2) throw Error('Incomplete drainage record')
  const map = new T.DataTexture(new Uint8Array(bytes), size, size, T.RGFormat)
  map.minFilter = map.magFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

export const sediment = `
 #ifdef TILE
 if(land&&depth<114.){
   // Paths collect iron dust in the deep wheel grooves. The intervening
   // strip is raised, dry and grassier. Let windblown snow fill the grooves.
   vec2 earth=texture2D(runoffMap,vWorld.xz/960.+.5).rg;
   vec4 chips=texture2D(dirt,mat2(.222,.201,-.209,.228)*vWorld.xz);
   vec4 shale=texture2D(stones,vWorld.xz*vec2(.214,.163)+.037*chips.a);
   float close=1.-smoothstep(48.,114.,depth);
   float scatter=.60*(chips.a-.5)+.19*(shale.r-.5)+.48*(tex.r-.5);
   float lane=7.969*earth.x+scatter;
   float road=(1.-smoothstep(1.56,3.4,lane))*smoothstep(11.,25.,min(abs(vWorld.x),abs(vWorld.z)));
   float rut=abs(lane-1.04);
   float bed=road*(1.-smoothstep(.035,.341,rut))*smoothstep(.08,.49,shale.a);
   float rim=road*smoothstep(.16,.28,rut)*(1.-smoothstep(.29,.46,rut));
   float seep=smoothstep(.28,.72,earth.y-.36*scatter+.19*(wash-.5));
   float pebble=smoothstep(.51,.727,chips.r+.16*(tex.a-.5));
   float vein=1.-smoothstep(.113,.38,shale.r);
   float exposed=close*(1.-snow*.76);
   vec3 base=pigment;
   vec3 clay=mix(vec3(.238,.183,.137),vec3(.53,.393,.242),shale.a);
   vec3 loam=mix(base,clay,.32*road);
   loam=mix(loam,loam*vec3(.51,.56,.61),seep*.74+bed*.23);
   vec3 gravel=mix(vec3(.369,.296,.226),vec3(.589,.576,.514),shale.a);
   loam=mix(loam,gravel,pebble*(.33+.54*road)*(1.-bed));
   loam*=.95+.51*(chips.r-.48)+.27*(shale.r-.45)-.51*vein-.28*bed+.192*rim;
   pigment=mix(base,loam,exposed);
   bump+=exposed*((chips.gb-.5)*(.62+.32*pebble)+(shale.gb-.5)*.54);
   float damp=seep*(.34+.43*bed+.13*rim)*(1.-pebble);
   if(damp>.07) puddle=max(puddle,exposed*damp);
 }
 #endif
`
