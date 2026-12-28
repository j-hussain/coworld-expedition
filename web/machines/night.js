import { Rig } from './rig.js'
import { telescopeBoss, transiter, triad } from './observatory.js'
import { harvester, reservoir, regulator } from './cultivation.js'
import { digger, hoist, blast } from './excavation.js'
import { exchange } from './relay.js'
import { barricade, tram } from './avenues.js'

export function night(id, material, affinity) {
  const c = [
    0xffad51, 0x68caff, 0xffac51, 0xffb743, 0x51bcff, 0x86dcdc, 0xff7324, 0xffac4e, 0xff4c18, 0xffb957,
    0x6fffe8, 0xff8f27,
  ][id - 20]
  const q = new Rig(id, material, c)
  ;[
    telescopeBoss,
    transiter,
    triad,
    harvester,
    reservoir,
    regulator,
    digger,
    hoist,
    blast,
    barricade,
    tram,
    exchange,
  ][id - 20](q, c)
  return q
}
