// Precipia. One wind vector from the high saddle drives both the packed
// snow streaks and the powder blowing off them. Work in world space so the
// patterns join across slopes, whether they fall on paving or scree.
import { sin, cos, TAU, tint, dye, ROCK } from './form.js'

export const frost = `
     if(inField>0.&&vWorld.x<0.&&vWorld.z<0.&&(land||f==8.||f==9.||f==0.||spur)){
       float cliff=spur?smoothstep(.16,.94,n.y+.44*(wash-.46)):smoothstep(.56,.95,n.y);
       float cold=smoothstep(36.,108.,vWorld.y);
       float snowLine=smoothstep(6.,79.,min(-vWorld.x,-vWorld.z)+12.*(wash-.5));
       float shelf=texture2D(stones,uv*.0091+vWorld.y*.0021).a;
       float deep=texture2D(dirt,uv*.036).a;
       float load=.67*cold+.23*shelf+.34*deep+.31*wash+.13*cliff+.083*tex.r;
       float cover=smoothstep(.871,1.143,load);
       snow=cover*(.09+.91*cliff)*(f==9.?.69:1.);
       vec3 ice=vec3( .542,.609,.682)*(.829+.224*tex.r+.168*deep);
       if(spur){
         float leached=smoothstep(.13,.71,n.y+.64*wash+.57*shelf-.47);
         snow*=leached;
         float salt=smoothstep(.51,.93,wash+.18*deep);
         pigment*=.79+.403*deep;
         pigment=mix(pigment,pigment*vec3(.87,1.11,1.16),salt);
       }
       if(land||f==9.){
         // Exposed grey strata. Slivers of rock emerge from the snow on
         // the windward lip. A softer pink-brown bed is visible below.
         vec2 fetch=mat2(.943,-.334,.334,.943)*vWorld.xz;
         vec2 face=vec2(fetch.x*.036,fetch.y*.023+vWorld.y*.137);
         vec4 slab=texture2D(stones,face+vec2(.086*deep,.113*wash-.059*tex.r));
         float fleck=smoothstep(.35,.66,.51*tex.a+.29*deep+.22*slab.r);
         float shoulder=smoothstep(.36,.64,.41*slab.a+.39*deep+.21*wash);
         float lamina=smoothstep(.56,.83,.69*slab.r+.43*slab.a-.08*deep);
         vec3 slate=mix(vec3(.211,.209,.236),vec3(.394,.394,.403),shoulder);
         slate=mix(slate,vec3(.495,.374,.291),smoothstep(.56,.81,slab.a)*fleck);
         slate*=.62+.38*slab.r+.216*tex.r+.263*lamina;
         pigment=mix(pigment,slate,(land?.596:.228)*snowLine);
         // Striated sastrugi. Varying the direction near a ridge keeps
         // either octave of the pattern from repeating in the distance.
         vec2 streak=vec2(fetch.x*.047,fetch.y*.174+vWorld.y*.028+.49*deep+.151*shelf);
         vec4 rake=texture2D(dirt,streak);
         vec4 fine=texture2D(stones,streak*vec2(3.42,4.27)+.072*rake.a);
         float closeField=1.-smoothstep(32.,128.,depth);
         float lip=smoothstep(.38,.66,.662*rake.a+.33*fine.a+.051*wash);
         float edge=1.-smoothstep(.059,.39,slab.r+.156*wash);
         float gorge=(1.-cliff)*smoothstep(.072,.412,1.-n.y);
         float bare=smoothstep(.4,.679,.32*slab.a+.51*slab.r+.26*wash+.18*rake.a);
         float wind=smoothstep(.34,.62,.46*rake.a+.24*deep+.33*fine.r);
         float thin=smoothstep(.36,.61,.4*slab.r+.31*rake.a+.326*deep+.044*tex.r);
         float drift=.94*cold+.276*wind+.17*bare+.22*cliff-.24*gorge;
         snow=max(snow*(.829+.169*thin),smoothstep(1.05,1.42,drift)*(land?1.:.72));
         snow*=1.-.174*edge-.091*(1.-bare);
         ice*=.751+.103*rake.r+.093*lip+.043*fine.r+.106*thin+.067*slab.r;
         ice=mix(ice*vec3(.83,.96,1.1),ice,smoothstep(.19,.54,deep+.19*wind));
         float relief=(.51-rake.b)*.48+(.5-fine.b)*.169;
         n=normalize(n+vec3(-.334,0.,.943)*relief*snow*closeField);
         vec2 ledges=vec2(slab.g,slab.b)-.5;
         n=normalize(n+vec3(ledges.x,.23*ledges.y,ledges.y)*(1.-snow)*.499*closeField);
       }
       snow*=snowLine;
       pigment=mix(pigment,ice,snow);
       pigment=mix(pigment,pigment*vec3(.75,.88,1.09),cold*(1.-cliff)*.67);
     }
`

// Broken slate tapers into the hill. Each edge sits on the same triangles
// as the terrain. A narrow ridge replaces the flat cut of old paving blocks.
export function talus(b, x, z, w, rng, grade) {
  const angle = 0.82 + rng() * 1.31,
    tx = sin(angle),
    tz = cos(angle)
  const length = (0.88 + 0.49 * rng()) * w,
    width = (0.39 + 0.45 * rng()) * w
  const h = w * (0.231 + 0.316 * rng())
  const col = dye(0x514f56, 0x8b8281, rng())
  const point = (u, v, y) => {
    const a = x + tx * u * length + tz * v * width,
      c = z + tz * u * length - tx * v * width
    return [a, grade(a, c) + y, c]
  }
  const n = 5 + Math.floor(2 * rng()),
    base = []
  for (let k = 0; k < n; k++) {
    const p = ((k + rng() * 0.32) * TAU) / n
    base.push(point(sin(p), cos(p), -0.11 * h - 0.038))
  }
  const left = point(-0.19 - 0.38 * rng(), -0.21, h)
  const right = point(0.29 + 0.36 * rng(), 0.14, h * (0.34 + 0.59 * rng()))
  const key = Math.floor(n / 2) + 1
  for (let i = 1; i <= n; i++) {
    const peak = i <= key ? right : left
    b.tri(base[i - 1], base[i % n], peak, tint(col, 0.49), ROCK, tint(col, 0.51), tint(col, 1.19))
  }
  b.tri(base[0], left, right, col, ROCK, tint(col, 1.09), col)
  b.tri(base[key], right, left, col, ROCK, col, tint(col, 1.13))
}
