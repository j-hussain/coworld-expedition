// The bend of a weather vane starts at its free edge. Normal bytes store
// distance down the fabric, height across it and length, so transformed,
// batched pieces still meet the pole exactly. The field winds blow ENE.
import { sin, cos, plus, tint, BRASS } from './form.js'

export const pennonVertex = `
  // Compressed sail coordinates. An along-wind oscillation at the end
  // prevents a rigid hinge. Use the same displacement in the shadow pass.
  vec3 sail(vec3 p,vec3 uvw,float t){
    float u=uvw.x, l=uvw.z*21.;
    float wave=dot(p.xz,vec2(.34,.17))+t*(-3.8)+u*5.3;
    float crest=sin(wave)+.251*sin(wave*2.32+uvw.y*.91);
    float force=(.083+.027*cos(t*1.07+p.z*.063))*l*u;
    return vec3(-.36*crest,.421*sin(wave*.74+p.y*.69)+.329*cos(wave),.957*crest)*force;
  }

  // The long curtains remain pinned to their lintel. Trailing folds move
  // along it as well as away, without ever passing through the stonework.
  vec3 drapeSway(vec3 p,vec3 packedCloth,float t){
    vec2 front=(mat3(modelMatrix)*vec3(packedCloth.y,0.,packedCloth.z)).xz;
    vec2 edge=vec2(front.y,-front.x);
    float fall=packedCloth.x*51.;
    float gust=.52+.32*sin(t*.84+p.z*.087)+.16*sin(t*1.4-p.x*.12);
    float wave=dot(p.xz,vec2(.26,.16))+.72*fall-t*3.84;
    float curl=sin(wave)+.18*sin(wave*2.11+p.z*.83+t*.4);
    vec2 q=fall*(front*(.038*curl+.068*gust)+edge*(dot(edge,vec2(.075,.026))+.026*sin(wave*.527))*gust);
    return vec3(q.x,fall*.012*(curl*.71+gust),q.y);
  }
`

// No lettering. A change of weave at the head, a double seam and the
// missing tips of several hems show the direction of the wind in silhouette.
export function pennon(b, anchor, length, height, color, rng, heading = 0.263) {
  const bands = [0, 0.067, 0.47, 0.841, 0.946, 1]
  const hems = bands.map((v, i) => (i === 0 ? 0.82 : i === 5 ? 0.94 : 0.91 + rng() * 0.09))
  const sections = [0, 0.097, 0.146, 0.176, 0.237, 0.321, 0.446, 0.572, 0.669, 0.746, 0.816, 0.921, 1]
  const dir = [cos(heading), 0, sin(heading)]
  const row = (col, t, j) => {
    const h = bands[j],
      q = t * hems[j]
    const r = q + 0.071 * h
    const fall = -h * height - 0.143 * length * q * q
    const extra = sin(r * 8.6 + 1.13) * 0.07 * length * q
    const point = plus(anchor, [
      dir[0] * q * length - dir[2] * extra,
      fall + 0.033 * length * q * sin(r * 6.1),
      dir[2] * q * length + dir[0] * extra,
    ])
    b.point(b.turn(point), [q, h, length / 21], col, 33)
  }
  for (let i = 1; i < sections.length; i++) {
    const a = sections[i - 1],
      d = sections[i]
    for (let j = 0; j < bands.length - 1; j++) {
      if (
        (i === sections.length - 1 && (j === 3 || j === 0)) ||
        (i === sections.length - 2 && j === 3 && length > 3.7)
      )
        continue
      const c =
        i === 2
          ? 0xcaa16b
          : i === 3
            ? 0x693f2b
            : j === 0 || j === 4
              ? tint(color, 0.67)
              : tint(color, 1 + 0.19 * sin(i * 0.82))
      row(c, a, j)
      row(c, d, j)
      row(c, a, j + 1)
      row(c, d, j)
      row(c, d, j + 1)
      row(c, a, j + 1)
    }
  }
}

// Weathered hangings above the old capital. The break through the two
// woven stripes and the extent of the rips follow each panel's own seed.
export function drape(b, p, w, h, col, rng, dir = 0) {
  const bronze = 0x976442,
    clamp = 0x694030,
    thread = 0xd29c57
  b.at(p, dir, () => {
    for (const sign of [-1, 1]) {
      b.beam(
        [sign * 0.415 * w, -0.121 * w, -0.85 * w],
        [sign * 0.415 * w, 0.018 * w, 0],
        0.053 * w,
        0.041 * w,
        clamp,
        BRASS
      )
      b.disk([sign * w * 0.512, 0, 0], 0.076 * w, 0.107 * w, bronze, BRASS, 8, 'x', 0)
    }
    b.disk([0, 0, 0], 0.033 * w, w, clamp, BRASS, 8, 'x', 0)
    const cols = [
      0, 0.054, 0.074, 0.107, 0.167, 0.231, 0.39, 0.491, 0.542, 0.661, 0.79, 0.883, 0.933, 0.956, 1,
    ]
    const rows = [
      0, 0.18, 0.33, 0.65, 1.1, 1.79, 2.63, 3.38, 4.19, 5, 6, 6.69, 7.42, 8, 8.6, 9.25, 9.57, 10,
    ]
    const ends = cols.map((v, i) => 1 - 0.159 * Math.abs(v - 0.5) - rng() * 0.12 - (i === 8 ? 0.112 : 0))
    const shreds = cols.map((v, i) =>
      i === 0 || i === cols.length - 2 ? 15 : rng() > 0.27 ? 17 : rng() > 0.61 ? 12 : 16
    )
    const skip = Math.floor(8 + rng() * 6)
    const e = b.m.elements
    const at = (i, j, c) => {
      const u = cols[j],
        t = rows[i] * 0.1
      const v = t * (1 + (ends[j] - 1) * t * t)
      const ripple = 0.041 * sin(u * 18.9 + t * 5.7) + 0.023 * sin(44 * u - t * 2.3)
      const near = 1 - (1 - t) ** 9
      const x = (u - 0.5 + 0.083 * v * v) * w
      const point = b.turn([x, -v * h, w * (0.018 + near * (0.061 + ripple)) + 0.019 * v * h])
      b.point(point, [Math.min(1, (v * h) / 51), e[8], e[10]], c, 34)
    }
    for (let j = 0; j < cols.length - 1; j++) {
      const mark = j === 2 || j === 11
      for (let i = 0; i < shreds[j]; i++) {
        if ((j === 13 || j === 0) && rng() < 0.11) continue
        const hem = (mark && i !== skip) || i === 1 || (i === 3 && j > 3 && j < 10)
        const base = hem ? thread : col
        const bright = 0.87 + 0.16 * sin(j * 1.71 + i * 0.42) + 0.033 * rng()
        const c = tint(base, bright + (hem ? 0.21 : 0.091))
        const f = tint(base, bright * 0.88)
        at(i, j, c)
        at(i, j + 1, c)
        at(i + 1, j, f)
        at(i + 1, j, f)
        at(i, j + 1, c)
        at(i + 1, j + 1, f)
      }
    }
  })
}
