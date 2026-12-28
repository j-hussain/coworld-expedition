import names from '../../data/names.json' with { type: 'json' }
export const n = names
export const colors = ['#8feadb', '#f7c57a', '#adc8ff']
export const affinities = ['#ff8d53', '#8adcea', '#efd180']
// Read the same channel assignments and timing window as external players.
export function channel(info, p, key) {
  const native = info.native?.[p.class]
  if (key > 3 || (key === 1 && p.class === 5)) return null
  return key === 1 || key === 2 ? native : (p.gear.find((id) => id < 3) ?? native)
}
export function conductive(s, e, i) {
  const rule = s.info.coupling
  return (
    rule &&
    !e.break_left &&
    e.state[i] > rule.residue - rule.window &&
    e.state_by[i] < 3 &&
    e.state_by[i] !== s.vantage &&
    i !== s.info.native[s.w.team[s.vantage].class]
  )
}
export const regions = n.regions
export const order = Object.keys(n.stages)
export const buttons = ['primary', 'secondary', 'skill', 'ultimate', 'dodge', 'jump', 'repair']
export const bindings = ['LMB', 'E', 'Q', 'R', 'Space', 'X', 'C']
export const glyphs = [
  'ram',
  'brace',
  'intercept',
  'wall',
  'cut',
  'shear',
  'dash',
  'rotary',
  'shot',
  'charged',
  'mark',
  'pierce',
  'shell',
  'mortar',
  'wave',
  'bomb',
  'arc',
  'induce',
  'combine',
  'overload',
  'bolt',
  'link',
  'station',
  'rebuild',
]
export const classMark = (i) => 'class' + i
export const sigil = (cls, ability) => glyphs[cls * 4 + ability]
export const $ = (selector) => document.querySelector(selector)
export const id = (s) => document.getElementById(s)
export const kitCount = (n) => n + (n === 1 ? ' kit' : ' kits')
export const two = (i) => String(i).padStart(2, '0')
export function duration(ticks) {
  const s = Math.floor(Math.max(ticks, 0) / 30)
  return two(Math.floor(s / 60)) + ':' + two(s % 60)
}
export function scrub(value) {
  return String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  )
}
export const label = (el, txt) => {
  txt = String(txt)
  if (el.textContent !== txt) el.textContent = txt
}
export const fill = (el, f) => (el.style.transform = 'scaleX(' + Math.min(1, Math.max(0, f)) + ')')
export function markup(el, text) {
  if (el._content !== text) {
    el.innerHTML = text
    el._content = text
  }
}
const marks = {
  brand:
    'M16 2 19 8 16 29 13 8ZM9 8 11 14 13 26 3 13ZM23 8 21 14 19 26 29 13ZM6 7Q9 4 12 4M20 4Q23 4 26 7M2 17 10 27M30 17 22 27',
  class0: 'M16 2 28 7 26 21 16 30 6 21 4 7ZM10 8V19L16 25 22 19V8M10 16 16 10 22 16M16 10V21',
  class1: 'M4 4 12 8 26 26 17 21ZM28 4 20 8 6 26 15 21ZM3 18 9 25M29 18 23 25M16 5V10',
  class2: 'M16 2 23 16 16 30 9 16ZM16 8V24M5 8 2 16 5 24M27 8 30 16 27 24M3 16H11M21 16H29',
  class3:
    'M4 9 9 5H23L28 9V23L23 27H9L4 23ZM10 11 16 8 22 11V21L16 24 10 21ZM10 12 5 9M22 12 27 9M10 20 5 23M22 20 27 23M16 13V19',
  class4:
    'M16 2 20 7 16 14 12 7ZM5 23 7 16 14 17 11 24ZM27 23 25 16 18 17 21 24ZM12 27Q16 30 20 27M5 12Q5 8 10 6M27 12Q27 8 22 6M16 20V25',
  class5:
    'M16 3 21 16 16 29 11 16ZM8 7Q1 16 8 25M24 7Q31 16 24 25M5 4Q-4 16 5 28M27 4Q36 16 27 28M16 11V21',
  boss0: 'M2 11 10 7H22L30 11 27 20H5ZM9 19 4 27H1M23 19 28 27H31M16 10 21 14 16 18 11 14ZM25 5V10',
  boss1:
    'M16 1 22 10 16 25 10 10ZM10 10 16 14 22 10M16 14V25M4 12 7 16 4 21 1 16ZM28 12 31 16 28 21 25 16ZM13 29H19',
  boss2:
    'M16 3a13 13 0 1 1-.01 0M4 13 12 17 24 14 27 9M10 4 16 8 19 15 23 23M4 19 12 23 24 20 29 15M13 24 18 29',
  boss3:
    'M1 14 7 11 22 10 31 13 22 18 9 21 5 19ZM4 15 11 16 27 13M10 11V6H14V10M18 10V4H21V10M12 21V28M17 20V25M7 20V24',
  boss4: 'M3 10 28 7 30 20 5 24ZM8 7 11 26M13 7 16 25M19 6 22 24M24 5 27 23M5 17 29 13M4 5 1 9M28 27 31 23',
  boss5:
    'M7 28V10L16 4 25 10V28M11 26V13L16 10 21 13V26M16 15V22M1 24 10 19 6 10 1 8M28 29 22 18 29 10 26 5M2 29 10 24 18 29 30 22',
  ram: 'M4 4 16 12 28 4 24 16 16 21 8 16ZM6 21 16 28 26 21',
  brace: 'M16 3 27 7 25 21 16 29 7 21 5 7ZM16 6V23',
  intercept: 'M4 22 14 12 20 18 29 9M9 5 17 5 27 15V22M3 17 9 11M9 26 15 20',
  wall: 'M4 7V23L16 28 28 23V7L16 3ZM11 8V22M21 8V22M16 6V26',
  cut: 'M3 29 9 18 29 3 17 22ZM9 28 25 28',
  shear: 'M3 28 7 15 22 3 13 17ZM12 29 18 17 29 9 24 20Z',
  dash: 'M2 16 28 7 22 20 8 26 17 16ZM2 23 8 21',
  rotary: 'M16 5Q4 6 4 19Q13 20 16 5ZM16 27Q28 26 28 13Q19 12 16 27ZM25 9 19 6M7 23 13 26',
  shot: 'M3 24 23 4M8 29 28 9M7 25 24 8M14 6H6V14M26 18V26H18',
  charged: 'M2 29 22 4H28V10L3 30M3 21 4 12 13 3M11 29 20 28 29 19',
  mark: 'M16 5a11 11 0 1 1-.01 0M16 1V10M16 22V31M1 16H10M22 16H31M14 16H18',
  pierce: 'M2 27 27 2 24 14ZM13 24H21L28 17M9 3H16L3 16M4 30 30 4',
  shell: 'M11 20 16 12 21 20 16 26ZM5 7 8 13M16 3V9M27 7 24 13M5 24 16 30 27 24',
  mortar: 'M1 26Q16 -14 30 26M7 26Q21 -10 25 26M20 23 25 28 30 23',
  wave: 'M2 19Q16 34 30 19M4 14Q16 27 28 14M7 9Q16 19 25 9M16 4V10',
  bomb: 'M4 18 14 8 9 21ZM14 15 27 2 22 18ZM17 26 29 14 24 27ZM2 25H9L12 29',
  arc: 'M2 19 11 10 15 23 21 7 24 20 30 13M6 25 14 28M18 4 10 5',
  induce: 'M3 16Q12-2 26 10L15 16 26 22Q12 34 3 16ZM10 16H30',
  combine: 'M15 17 5 10 8 4 20 16 10 28 4 21ZM24 5 29 16 24 27M11 16H25',
  overload: 'M17 2 6 18H15L13 30 27 13H17ZM7 4 2 13M23 28 30 19',
  bolt: 'M6 26 17 9 21 13 26 5 30 9 11 28ZM4 17 12 6',
  link: 'M10 7H6L2 16 6 25H11L15 18M22 7H26L30 16 26 25H22L17 12M8 16H24',
  station: 'M4 10 16 3 28 10 16 17ZM4 15 16 22 28 15M4 21 16 28 28 21M16 11V26',
  rebuild: 'M4 19 9 10 16 15 23 10 28 19 16 27ZM12 5 16 11 20 5M3 26 8 29M29 26 24 29',
  dodge: 'M4 6 15 16 4 26M14 6 25 16 14 26',
  repair: 'M5 25 17 13 16 7 20 3 25 3 21 8 24 11 29 7 29 12 25 16 19 15 7 27Z',
  jump: 'M5 20 16 7 27 20M10 26 16 19 22 26',
  help: 'M16 2a14 14 0 1 1-.01 0M11 11C11 3 26 7 20 14L16 18V20M16 24V25',
  gear: 'M16 3 28 10V22L16 29 4 22V10ZM16 11a5 5 0 1 1-.01 0M16 3V7M16 25V29M4 10 8 12M28 10 24 12M4 22 8 20M28 22 24 20',
  muted: 'M3 12H9L16 6V26L9 20H3ZM22 13 29 20M29 13 22 20',
  sound: 'M3 12H9L16 6V26L9 20H3ZM21 10Q27 16 21 22M25 6Q34 16 25 26',
  expand: 'M3 11V4H11M21 4H29V11M29 21V28H21M11 28H3V21',
  map: 'M3 8 12 4 21 8 29 4V24L21 28 12 24 3 28ZM12 4V24M21 8V28',
  pack: 'M4 10 16 4 28 10V22L16 28 4 22ZM4 10 16 17 28 10M16 17V28M10 7 22 13',
  turn: 'M7 12C-6 19 11 26 25 21 32 19 31 14 23 12M21 17 26 21 22 26M16 5V17',
  next: 'M4 16H28M19 7 28 16 19 25',
  prev: 'M28 16H4M13 7 4 16 13 25',
  exit: 'M7 7 25 25M7 25 25 7',
  play: 'M9 5 27 16 9 27Z',
  pause: 'M10 5V27M22 5V27',
  back: 'M11 6 3 15 14 16M4 14a12 12 0 1 1 4 11',
  eye: 'M2 16Q16-5 30 16 16 37 2 16ZM16 11a5 5 0 1 1-.01 0',
  lock: 'M9 4 4 9V13M23 4 28 9V13M4 19V23L9 28M28 19V23L23 28M16 10 22 16 16 22 10 16Z',
  cache: 'M4 12 16 6 28 12 16 19ZM4 12V22L16 28 28 22V12M16 19V28',
  camp: 'M4 22 16 4 28 22M4 28 16 10 28 28M12 27H20',
  field: 'M3 9 16 3 29 9 26 24 16 29 6 24ZM10 16 16 10 22 16 16 22Z',
  patrol: 'M4 8 16 22 28 8M4 15 16 29 28 15M14 8H18',
  rail: 'M4 27 27 4M11 4H27V20M4 16V4H9M28 24V28H16',
  cinematic:
    'M2 6H30V26H2ZM2 11H30M2 21H30M7 6V11M13 6V11M19 6V11M25 6V11M7 21V26M13 21V26M19 21V26M25 21V26',
  trace: 'M3 25H29M4 19L10 13 15 18 21 7 28 11M4 5V25',
  signal: 'M16 4 25 13 16 26 7 13ZM16 10V16M5 27H27',
  storm: 'M2 10 14 3 27 9 30 17 19 27 8 26 4 16 13 9 21 12 22 18 14 21 11 16',
  day: 'M3 24H29M7 20A9 9 0 0 1 25 20M16 2V7M4 7 8 11M28 7 24 11M9 28H23',
  night: 'M16 3A13 13 0 1 0 29 16Q20 22 16 15 12 10 16 3ZM21 3 28 10M26 3 29 6',
  ok: 'M3 16 12 25 29 7',
  linkout: 'M5 15V27H25V19M12 19 27 4M16 4H27V15',
}
export function icon(key, cls = '') {
  return `<svg class="mark ${cls}" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${marks[key] || marks.brand}"/></svg>`
}
export function tool(key, title, glyph = key) {
  return `<button type="button" class="tool" data-cmd="${key}" title="${title}" aria-label="${title}">${icon(glyph)}</button>`
}
export const keycap = (key, txt = '') => `<kbd>${key}</kbd>${txt}`
export function rail(cls = '') {
  return `<div class="bar ${cls}"><i></i></div>`
}
