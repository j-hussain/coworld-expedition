// The interface remains at browser resolution. Only the 3D render targets
// scale. Manual settings are fixed, with a hard bound on texture allocation.
export const grades = [
  { label: 'Low', width: 1280, pixels: 1100000, ratio: 0.67, grass: 0.55, shadow: 1024, post: 0 },
  { label: 'Medium', width: 1600, pixels: 1750000, ratio: 0.88, grass: 0.82, shadow: 1536, post: 1 },
  { label: 'High', width: 1920, pixels: 2450000, ratio: 1, grass: 1, shadow: 2048, post: 1 },
  { label: 'Ultra', width: 2560, pixels: 4350000, ratio: 1, grass: 1.26, shadow: 2560, post: 1 },
]
export const scales = [
  [0, 'Auto · target 60 fps'],
  [-1, 'Screen pixels'],
  [0.5, '50% of viewport'],
  [0.67, '67% of viewport'],
  [0.83, '83% of viewport'],
  [1, '100% of viewport'],
  [1.33333, '133% of viewport'],
  [1.5, '150% of viewport'],
  [2, '200% of viewport'],
]

export function raster(w, h, dpr, settings, budget = 1, edge = 8192) {
  const g = grades[settings.grade]
  const auto = Math.min(dpr * g.ratio, g.width / w, Math.sqrt(g.pixels / (w * h)))
  const requested =
    settings.scale === -1
      ? dpr
      : settings.scale || Math.min(auto, Math.max(auto * budget, 640 / w, 360 / h))
  const cap = Math.min(edge / w, edge / h, Math.sqrt((3840 * 2160) / (w * h)))
  const scale = Math.min(cap, requested)
  const quantize = cap < requested ? Math.floor : Math.round
  const dimension = (n) => Math.max(1, Math.min(edge, quantize(n * scale + 0.00001)))
  return { width: dimension(w), height: dimension(h), limited: requested > cap + 0.0001 }
}

// Short stalls, swaps to a hidden tab and deliberate slow displays should
// not blur the scene. Look for sustained missed frames, then wait for a long
// stable stretch before attempting to reclaim resolution.
const levels = [1, 0.88, 0.76, 0.66, 0.56]
export class FrameBudget {
  constructor() {
    this.reset()
  }
  get scale() {
    return levels[this.level]
  }
  reset() {
    this.level = 0
    this.probation = 0
    this.retry = 15
    this.clear()
  }
  clear() {
    this.time = 0
    this.frames = 0
    this.slow = 0
    this.fastest = Infinity
    this.bad = 0
    this.good = 0
  }
  sample(ms) {
    if (ms < 1 || !Number.isFinite(ms)) return false
    if (ms > 160) {
      this.clear()
      return false
    }
    this.frames++
    this.slow += Number(ms > 22)
    this.fastest = Math.min(this.fastest, ms)
    this.time += ms
    if (this.time < 1400) return false
    const avg = this.time / this.frames
    const rate = this.slow / this.frames
    const smoothRefresh = avg < 35.5 && this.fastest > 17.5 && avg - this.fastest < 0.5
    const overloaded = !smoothRefresh && (rate > 0.067 || avg > 18.8)
    const comfortable = rate < 0.018 && avg < 17.48
    this.bad = overloaded ? this.bad + 1 : 0
    this.good = comfortable ? this.good + this.time / 1000 : 0
    this.probation = Math.max(0, this.probation - this.time / 1000)
    this.time = 0
    this.frames = 0
    this.slow = 0
    this.fastest = Infinity
    if (this.bad >= 2 && this.level < levels.length - 1) {
      this.level++
      this.retry = this.probation > 0 ? Math.min(120, this.retry * 2) : 15
      this.clear()
      return true
    }
    if (this.good >= this.retry && this.level > 0) {
      this.level--
      this.probation = 9
      this.clear()
      return true
    }
    return false
  }
}
