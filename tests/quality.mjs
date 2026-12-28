import assert from 'node:assert/strict'
import { grades, raster, scales, FrameBudget } from '../web/quality.js'
const size = (grade, scale = 0, budget = 1, dpr = 1, x = 3840, y = 2160) =>
  raster(x, y, dpr, { grade, scale }, budget)
assert.deepEqual(size(2), { width: 1920, height: 1080, limited: false })
assert.deepEqual(size(3), { width: 2560, height: 1440, limited: false })
assert.deepEqual(size(2, 1.33333, 1, 1, 1920, 1080), { width: 2560, height: 1440, limited: false })
assert.deepEqual(size(2, -1, 1, 2, 1920, 1080), { width: 3840, height: 2160, limited: false })
assert.deepEqual(size(3, 2), { width: 3840, height: 2160, limited: true })
let dimensions = 0
for (let [grade] of grades.entries()) {
  for (let [scale] of scales) {
    for (let dpr of [1, 1.25, 1.5, 2, 3]) {
      for (let [x, y] of [
        [1, 1],
        [360, 668],
        [683, 520],
        [1512, 982],
        [1920, 1080],
        [3024, 1964],
        [6144, 3460],
        [11000, 1150],
      ]) {
        const a = size(grade, scale, 1, dpr, x, y)
        const b = size(grade, scale, 0.56, dpr, x, y)
        assert(a.width > 0 && a.height > 0 && a.width * a.height <= 3840 * 2160)
        assert(a.width <= 8192 && a.height <= 8192)
        assert(a.width >= b.width && a.height >= b.height)
        if (scale !== 0) assert.deepEqual(a, b, 'manual choice changed')
        dimensions++
      }
    }
  }
}
const budget = new FrameBudget()
const window = (n, fn) => Array.from({ length: n }, (_, k) => budget.sample(fn(k))).filter(Boolean).length
for (let rate of [60, 144, 30, 50]) {
  assert.equal(
    window(700, (k) => 1000 / rate + 0.1 * Math.sin(k)),
    0
  )
}
assert.equal(
  window(260, (i) => (i % 119 === 0 ? 122 : 16.67)),
  0
)
assert.equal(
  window(410, (i) => (i % 3 === 0 ? 33.33 : 16.67)),
  3
)
assert.equal(budget.scale, 0.66)
assert.equal(
  window(1000, () => 16.66),
  1
)
assert.equal(budget.scale, 0.76)
assert.equal(
  window(130, (i) => (i % 2 ? 33.33 : 16.67)),
  1
)
assert.equal(budget.retry, 30)
assert.equal(
  window(1220, () => 16.67),
  0
)
assert.equal(budget.scale, 0.66)
budget.reset()
assert.equal(budget.scale, 1)
console.log(dimensions, 'display configurations, fixed sizing, cadence, recovery and hysteresis passed')
