import { Rig, salts } from './rig.js'
import { emitter, spindle, finder, satellitePlatform } from './observatory.js'
import { shear, irrigator, pollinator, combine, glasshouse } from './cultivation.js'
import { auger, pump, winch, press } from './excavation.js'
import { ward, dispatch, loom, barrier } from './avenues.js'

const workshops = [
  emitter,
  spindle,
  finder,
  shear,
  irrigator,
  pollinator,
  auger,
  pump,
  winch,
  ward,
  dispatch,
  loom,
  satellitePlatform,
  combine,
  press,
  barrier,
  satellitePlatform,
  glasshouse,
  press,
  barrier,
]

export function regional(id, material, affinity) {
  const c = salts[affinity ?? id % 3],
    q = new Rig(id, material, c)
  workshops[id](q, c, id >= 16)
  return q
}
