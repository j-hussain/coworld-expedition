// Framebuffer regression measurement for same-rules render builds.
// node tools/compare-frames.mjs replay baseline-client candidate-client out [height]
import { withViewer, cuts } from './inspect.mjs'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
const [file, before, after, out, height = '720'] = process.argv.slice(2)
const options = { height: +height, width: Math.round((+height * 16) / 9) }
const old = new Map(),
  differences = []
await mkdir(out, { recursive: true })
for (const [idx, root] of [before, after].entries()) {
  await withViewer(file, { ...options, root }, async ({ p, move, info }) => {
    const selected = process.env.SCENES?.split(',')
    for (const shot of cuts(info)) {
      if (selected && !selected.includes(shot.name)) continue
      await move(shot)
      const { raw, jpeg } = await p.evaluate(() => {
        const { stage, s } = window.expedition
        s.cut = true
        const t = s.tick / 30 + (s.w.stage === 'final' ? (s.phase === 'arrival' ? s.arrival : 1) * 5 : 0)
        for (let i = 0; i < 30; i++) stage.play(s, t, 1 / 60)
        const context = stage.renderer.getContext(),
          width = context.drawingBufferWidth,
          height = context.drawingBufferHeight
        const buf = new Uint8Array(width * height * 4)
        context.readPixels(0, 0, width, height, context.RGBA, context.UNSIGNED_BYTE, buf)
        const chunks = []
        for (let i = 0; i < buf.length; i += 8192)
          chunks.push(String.fromCharCode(...buf.subarray(i, i + 8192)))
        return {
          raw: btoa(chunks.join('')),
          jpeg: context.canvas.toDataURL('image/jpeg', 0.96).split(',')[1],
        }
      })
      const curr = Buffer.from(raw, 'base64')
      await writeFile(path.join(out, shot.name + '-' + idx + '.jpg'), Buffer.from(jpeg, 'base64'))
      if (!idx) {
        old.set(shot.name, curr)
        continue
      }
      const prev = old.get(shot.name)
      if (!prev || prev.length !== curr.length) throw Error('Mismatched viewport or cut')
      let sum = 0,
        max = 0,
        large = 0,
        small = 0
      for (let i = 0; i < curr.length; i += 4) {
        let a = 0
        for (let j = i; j < i + 3; j++) {
          const diff = Math.abs(curr[j] - prev[j])
          sum += diff
          a = Math.max(a, diff)
        }
        if (a > 1) small++
        if (a > 8) large++
        max = Math.max(max, a)
      }
      const s = curr.length / 4
      const result = { name: shot.name, mae: sum / (3 * s), max, pixels: s, gt1: small, gt8: large }
      differences.push(result)
      console.log(shot.name, result.mae.toFixed(3), max, small, large)
      old.delete(shot.name)
    }
  })
}
await writeFile(
  path.join(out, 'comparison.json'),
  JSON.stringify({ before, after, options, differences }, null, 2) + '\n'
)
