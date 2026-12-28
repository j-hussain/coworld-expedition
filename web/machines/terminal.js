import { archive, rootUnit, clampPost, returnSpool } from './vault.js'
import { cinder } from './crucible.js'
import { dreadnought, battery } from './airship.js'
import { sphere } from './containment.js'
import { collective, moduleRig } from './orbit.js'
import { Rig } from './rig.js'
import { tender, screen } from './relief.js'
import { siege } from './siege.js'
export function terminal(id, material) {
  const c =
    id === 51
      ? 0xff9545
      : [
          0xff762a, 0xff9f38, 0xff8d29, 0xff772e, 0xff6821, 0x56ebcc, 0x78cbff, 0xff8531, 0xec73ed,
          0xff9929, 0xff9143, 0x56ebcc, 0xff962e, 0x60e8ff, 0xff912c,
        ][id - 32]
  const q = new Rig(id, material, c)
  if (id === 51) {
    returnSpool(q, c)
    return q
  }
  ;[
    siege,
    collective,
    sphere,
    dreadnought,
    cinder,
    archive,
    moduleRig,
    moduleRig,
    moduleRig,
    battery,
    battery,
    rootUnit,
    tender,
    screen,
    clampPost,
  ][id - 32](q, c, id)
  return q
}
