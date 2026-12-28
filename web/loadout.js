import reference from '../data/reference.json' with { type: 'json' }
import { channel } from './ui/marks.js'

// Public, pre-deployment statistics baked by the Rust survey binary.
// Live roles always use their actual seat's announced kit.
export const nextLevel = (level) => reference.xp[level - 1]
export const weakness = (boss) => reference.weakness[boss]
export const maxIntegrity = (role) => reference.integrity[role]
export const sec = (x) => Number((x / reference.hz).toFixed(2)) + ' s'

export const energyCost = (base, p, key) =>
  p.cost?.[key] ??
  base.cost +
    (key === 0 && p.gear.includes(10)
      ? 3
      : key === 4
        ? (p.gear.includes(5) ? 5 : 0) - (p.gear.includes(3) ? 8 : 0)
        : 0)
export const cooldown = (base, p, key) =>
  key === 2 && p.gear.includes(7) ? Math.floor(base.cd * 0.75) : base.cd

export function specification(s, p, key) {
  const live = s.w?.team[s.slot] === p
  const info = live ? s.info : reference
  const base = info.kits[live ? s.slot : p.class][key]
  const installed = (id) => p.gear.includes(id)
  const wind =
    key === 1 && installed(8)
      ? Math.max(Math.floor((base.wind * 2) / 3), 1)
      : key === 6 && installed(6)
        ? Math.floor(base.wind / 2)
        : base.wind
  const cd = cooldown(base, p, key)
  const cost = energyCost(base, p, key)
  return { ...base, wind, cd, cost, tone: channel(info, p, key), total: wind + base.active + base.recovery }
}
