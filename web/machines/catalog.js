import { regional } from './regional.js'
import { night } from './night.js'
import { terminal } from './terminal.js'
import { installation } from './plants.js'

export const firstPlant = 47,
  spool = 51,
  machineCount = spool + 1
export const fieldPlant = (id) => id >= firstPlant && id < spool
export const regionalKind = (id) => id < 20 || fieldPlant(id)
export const variants = (id) => (regionalKind(id) ? 3 : 1)
export const shifts = (id) => (id >= 16 && id < 38) || fieldPlant(id)

export function machine(id, mat, affinity) {
  const build = id < 20 ? regional : id < 32 ? night : fieldPlant(id) ? installation : terminal
  return build(id, mat, affinity)
}
