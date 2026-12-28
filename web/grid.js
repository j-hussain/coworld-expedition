// Power links are part of the surveyed site record. A camp has one
// incoming line. A field installation has two independent return lines.
import { PI, sin, cos } from './form.js'
import { floorAt } from './ground.js'
export function connections(info, site) {
  if (site?.grid != null) return [info.sites[site.grid]]
  if (site?.installation >= 47) return info.sites.filter((s) => s.grid === site.id)
  return []
}
export const liveLine = (w, s, t) =>
  w.stage.startsWith('day') && !w.cleared.includes(s.id) && !w.cleared.includes(t.id)
export function relay(s, i = 0) {
  const camp = s.kind === 'camp'
  const angle = camp ? s.id * 0.71 + PI / 6 : s.id + PI / 4 + i * PI
  const radius = camp ? 13.71 : 14.29
  const x = s.pos[0] + sin(angle) * radius,
    z = s.pos[1] + cos(angle) * radius
  return { foot: [x, floorAt(x, z), z], aperture: [x, floorAt(x, z) + 6.42, z], yaw: angle + PI }
}
