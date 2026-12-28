// All bearings and weather estimates come from the same public fields
// available to a remote pilot. The estimate assumes departure now.
import { regions } from './marks.js'
import { region } from '../ground.js'
import { distance } from '../camera.js'
import { clamp } from '../form.js'
const compass = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
export function crossing(info, w, site) {
  const d = distance(site.pos, site.to)
  const direction = Math.atan2(site.to[0] - site.pos[0], site.pos[1] - site.to[1])
  const bearing = compass[(Math.round((direction * 4) / Math.PI) + 8) % 8]
  const zone = regions[region(...site.to)]
  const seconds = +(site.launch_ticks / info.hz).toFixed(1)
  const remaining = w.storm.remaining - site.launch_ticks
  const radius = 45 + (info.profile === 'fixture' ? 65 : 1175) * clamp(remaining / info.closing_ticks) ** 2
  const unsafe = distance(w.storm.center, site.to) > radius
  const alert = unsafe ? 'Landing in storm' : remaining <= 0 ? 'Night landing' : ''
  const title = bearing + ' · ' + zone
  return { zone, bearing, seconds, radius, unsafe, alert, title, distance: Math.round(d) }
}
