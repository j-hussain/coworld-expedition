// Keep distances to the four original cuts at each corner of a
// stone. Interpolation across a split fan preserves the line through both
// triangles, even on the inner course where the ends have unequal width.
import { Uint16BufferAttribute } from 'three'
import { Form, WET } from './form.js'

const fan = [0, 1, 3, 3, 1, 2],
  triangle = [0, 1, 2]
export class Paving extends Form {
  jointsMm = []
  slab(points, color) {
    const n = points.length
    const offsets = points.map(([x, , z]) => {
      const v = [65535, 65535, 65535, 65535]
      for (let i = 0; i < n; i++) {
        const [x0, , z0] = points[i],
          [x1, , z1] = points[(i + 1) % n]
        const dx = x1 - x0,
          dz = z1 - z0
        const d = Math.abs((x - x0) * dz - (z - z0) * dx) / Math.hypot(dx, dz)
        v[i] = Math.round(d * 1000)
      }
      return v
    })
    for (const i of n === 3 ? triangle : fan) this.jointsMm.push(...offsets[i])
    if (n === 3) this.tri(...points, color, WET)
    else this.quad(...points, color, WET)
  }
  geometry() {
    const geo = super.geometry()
    geo.setAttribute('cuts', new Uint16BufferAttribute(this.jointsMm, 4))
    this.jointsMm = []
    return geo
  }
}

// The current storm polishes sheltered stone and fills the low courses.
// There is no water in the foundry. Its metal peels off under thermal
// cycling and leaves warm joints. The highland court receives hoarfrost.
export const apronWear = `
 #ifdef APRON
 {
    bool city=surface.x>0.&&surface.z>0.;
    bool mine=surface.x<0.&&surface.z>0.;
    bool field=surface.x>0.&&surface.z<0.;
    vec4 oxide=texture2D(dirt,surface.xz*vec2(.041,.063));
    vec4 grit=texture2D(stones,surface.xz*.79);
    float joint=min(min(vCuts.x,vCuts.y),min(vCuts.z,vCuts.w));
    float distanceToLip=joint+.088*(grit.r-.5)+.043*(tex2.r-.61);
    float exposure=1.-smoothstep(24.,81.,depth);
    float seam=1.-smoothstep(-.004,.062,distanceToLip);
    float bevel=smoothstep(.025,.079,distanceToLip)*(1.-smoothstep(.083,.17,distanceToLip));
    float glaze=.41*oxide.a+.17*grit.a+.27*wash+.15*tex2.a;
    float chip=(1.-smoothstep(.18,.34,grit.r))*(1.-smoothstep(.05,.32,joint));
    float fall=clamp((vLocal.y-.049)*42.,0.,1.);
    float height=glaze-.11*fall-.14*bevel-.036*chip;
    float lo=city?.441:field?.519:.556;
    float level=lo-(city?.086:.037)*night;
    puddle=smoothstep(level-.047,level+.037,height);
    float edge=seam+.53*chip;
    pigment*=.896+.197*oxide.r+.169*(grit.r-.5);
    pigment*=1.+exposure*(.39*bevel-.69*min(1.,edge));
    if(mine){
      float alloy=smoothstep(.53,.83,.61*oxide.a+.32*tex2.r+.17*wash);
      pigment*=mix(vec3(.81,.78,.86),vec3(1.31,.877,.711),alloy);
      ember+=.41*seam*exposure*smoothstep(.63,.76,glaze+.11*grit.a);
      puddle*=.177;
    }else if(city||field){
      float growth=smoothstep(.51,.79,glaze-.071*grit.r+.21*edge+.071*oxide.r);
      vec3 patina=city?vec3(.198,.258,.211):vec3(.451,.339,.087);
      pigment=mix(pigment,patina*(.53+.71*grit.r),growth);
      moss=clamp(growth,0.,1.);
      puddle*=1.-growth;
    }else{
      pigment=mix(pigment,vec3(.697,.711,.781),edge*.32*snow*exposure);
    }
    pigment*=1.-.236*puddle;
    bump=(bump*(.91-.57*puddle)+(.19*grit.gb-.095)*exposure*edge);
    if(!mine&&quality>.5&&depth<32.&&puddle>.01){
      bump+=surfaceWaves(surface.xz,tex2.a,vWorld.y)*puddle*.213;
    }
 }
 #endif`
