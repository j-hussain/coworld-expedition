// Test a full turn around each working axle using a sampled envelope of
// the rotating geometry in the radial/axial plane. The bearings themselves
// intentionally run into the centre, and stems can bend aside.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Group } from 'three'
import { map, elevation } from '../web/ground.js'
import { drumFrame } from '../web/converters.js'
import { driveFrame } from '../web/mills.js'
import { pulley } from '../web/towers.js'
import { feed } from '../web/arcades.js'
import { Form } from '../web/form.js'
import { aqueduct, makeLandmark } from '../web/monuments.js'
import { random } from '../web/form.js'
await elevation(async (file) => new Response(await readFile('public/' + file)))

let overlap = 0,
  samples = 0
for (const desc of map.landmarks) {
  const [kind, x, z, r, h] = desc
  const city = kind === 'keep' && x === 308 && z === 327
  if (!city && !['pump', 'mill', 'pit', 'kiln', 'sluice'].includes(kind)) continue
  const f = city
    ? pulley(r, h)
    : kind === 'kiln'
      ? { radius: r, y: h * 0.701, z: 0 }
      : kind === 'pit'
        ? { radius: r, y: drumFrame(r, h).rise, z: 0 }
        : kind === 'sluice'
          ? { radius: r, y: h * 0.51, z: 0.405 * r }
          : driveFrame(r, h, kind === 'pump')
  const root = makeLandmark(new Group(), {}, desc, [], [], random(735))
  const joint = root.children[0],
    fixed = root.children.at(-1)
  assert.equal(joint.position.y, f.y)
  assert.equal(joint.position.z, f.z)
  function visit(mesh, cy, cz, write) {
    const { position, pigment } = mesh.geometry.attributes
    const p = position.array
    for (let j = 0; j < p.length; j += 9) {
      const material = pigment.array[(j / 3) * 4 + 3]
      if ([5, 6, 19, 20, 21, 22].includes(material)) continue
      const len = (k) => Math.hypot(p[j + k] - p[j], p[j + k + 1] - p[j + 1], p[j + k + 2] - p[j + 2])
      const n = Math.ceil(Math.max(len(3), len(6)) / (f.radius * 0.024)) + 1
      for (let a = 0; a <= n; a++)
        for (let b = 0; b <= n - a; b++) {
          const by = (i) => (p[j + i] * (n - a - b) + p[j + i + 3] * a + p[j + i + 6] * b) / n
          const dx = by(0),
            dy = by(1) - cy,
            dz = by(2) - cz
          const radial = Math.hypot(dx, kind === 'kiln' ? dz : dy) / f.radius
          if (radial < 0.232 || radial > 1.2) continue
          write(Math.floor(radial * 100), (kind === 'kiln' ? dy : dz) / f.radius, dx, dy, dz, material)
          samples++
        }
    }
  }
  const bands = []
  visit(joint.children[0], 0, 0, (k, d) => {
    const span = (bands[k] ??= [Infinity, -Infinity])
    span[0] = Math.min(span[0], d)
    span[1] = Math.max(span[1], d)
  })
  let collisions = 0,
    examples = [],
    nearest = Infinity
  const check = (k, d, x, y, z, m) => {
    if (!bands[k]) return
    const [lo, hi] = bands[k]
    const margin = Math.max(d - hi, lo - d) * f.radius
    nearest = Math.min(nearest, margin)
    if (margin < 0.032) {
      collisions++
      if (examples.length < 2)
        examples.push({
          p: [x, y, z].map((v) => +v.toFixed(2)),
          m,
          k,
          d: +d.toFixed(2),
          lo: +lo.toFixed(2),
          hi: +hi.toFixed(2),
        })
    }
  }
  visit(fixed, f.y, f.z, check)
  if (kind === 'sluice' || city) {
    // Include the full diagonal approaches of the nearby pressure mains,
    // transformed back into local coordinates about this wheel.
    const b = new Form()
    for (const i of city ? [19, 20, 22, 23] : x === 406 ? [18, 21] : [18]) {
      const p = map.landmarks[i]
      aqueduct(b, feed(p, desc), feed(desc, p), 0, true)
    }
    root.updateMatrix()
    const geometry = b.geometry().applyMatrix4(root.matrix.clone().invert())
    visit({ geometry }, f.y, f.z, check)
  }
  if (collisions) console.log(x, z, collisions, examples)
  else console.log(kind, x, z, 'clearance', nearest.toFixed(2))
  overlap += collisions
}
console.log(samples, 'surface samples')
assert.equal(overlap, 0)
