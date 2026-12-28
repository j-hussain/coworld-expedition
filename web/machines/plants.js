import { Rig, salts } from './rig.js'
import { turbine } from './turbine.js'
import { gantry } from './gantry.js'
import { regulator } from './floodgate.js'
import { scanner } from './scanner.js'

export function installation(id, material, affinity) {
  const light = salts[affinity ?? id % 3]
  const q = new Rig(id, material, light)
  const build = [scanner, turbine, gantry, regulator][id - 47]
  build(q, light)
  return q
}
