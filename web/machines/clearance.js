// A steel jacket has a very different clearance with its flues vertical,
// horizontal or inverted. Bin the actual casting once. After each hinge
// moves, project the nearest corner of each occupied cell on the deck
// normal. Bounds enclose every triangle, including chamfers and staples.
function supports(geometry, n = 5) {
  if (!geometry.boundingBox) geometry.computeBoundingBox()
  const { min, max } = geometry.boundingBox
  const step = (lo, hi) => n / Math.max(0.0001, hi - lo)
  const dx = step(min.x, max.x),
    dy = step(min.y, max.y),
    dz = step(min.z, max.z)
  const boxes = new Array(n * n * n)
  const buf = geometry.getAttribute('position').array
  for (let i = 0; i < buf.length; i += 3) {
    const x = buf[i],
      y = buf[i + 1],
      z = buf[i + 2]
    const u = Math.min(n - 1, Math.floor((x - min.x) * dx))
    const v = Math.min(n - 1, Math.floor((y - min.y) * dy))
    const w = Math.min(n - 1, Math.floor((z - min.z) * dz))
    const index = u + v * n + w * n * n
    const box = boxes[index]
    if (!box) {
      boxes[index] = [x, x, y, y, z, z]
      continue
    }
    if (x < box[0]) box[0] = x
    if (x > box[1]) box[1] = x
    if (y < box[2]) box[2] = y
    if (y > box[3]) box[3] = y
    if (z < box[4]) box[4] = z
    if (z > box[5]) box[5] = z
  }
  return Float32Array.from(boxes.flat())
}

export function clearDeck(group, level = 0.2) {
  // Each group here carries a single rigid casting followed by optional
  // smoke sheets. The hinges are parented directly to an upright chassis.
  const cells = (group.userData.deck ??= supports(group.children[0].geometry))
  group.updateWorldMatrix(true, false)
  const m = group.matrixWorld.elements
  const x = m[1],
    y = m[5],
    z = m[9]
  const u = x < 0 ? 1 : 0,
    v = y < 0 ? 3 : 2,
    w = z < 0 ? 5 : 4
  let bottom = Infinity
  for (let i = 0; i < cells.length; i += 6) {
    bottom = Math.min(bottom, x * cells[i + u] + y * cells[i + v] + z * cells[i + w])
  }
  const lift = level - (m[13] + bottom)
  // Ease across the stop instead of changing velocity in one video frame.
  if (lift <= -0.5) return
  group.position.y += (lift >= 0.5 ? lift : 0.5 * (0.5 + lift) ** 2) / group.parent.matrixWorld.elements[5]
}
