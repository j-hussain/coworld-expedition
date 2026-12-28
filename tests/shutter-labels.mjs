import { withViewer } from '../tools/inspect.mjs'
import { readFile } from 'node:fs/promises'
const [file, shots, index, height = '900'] = process.argv.slice(2)
const points = JSON.parse(await readFile(shots, 'utf8'))[Number(index)]
let hidden = 0,
  targets = 0
await withViewer(file, { width: Math.round((+height * 16) / 9), height: +height }, async ({ p, move }) => {
  for (const point of points) {
    await move(point)
    await p.waitForTimeout(55)
    const q = await p.evaluate(() => {
      const { stage, s } = window.expedition
      const plates = [...document.querySelectorAll('.tag.foe.armored')].map((el) => [
        el.style.visibility,
        el.textContent.trim().slice(0, 20),
        el.box,
      ])
      const nearby = []
      for (const e of s.w.enemies.filter((e) => e.vanes)) {
        const model = stage.foes.get(e.id)
        const v = model.root.position.clone()
        const pos = v.clone()
        v.y += Math.min(model.tall + 0.37, e.radius * 2.16 + 2.6)
        v.project(stage.camera)
        pos.y += model.pivot
        pos.project(stage.camera)
        if (pos.z < 1 && Math.abs(pos.x) < 0.83 && Math.abs(pos.y) < 0.83 && e.aggro) {
          nearby.push([
            e.kind,
            ...v.toArray().map((x) => +x.toFixed(2)),
            +pos.x.toFixed(2),
            +pos.y.toFixed(2),
            e.charge,
          ])
        }
      }
      const blockers = [
        ...document.querySelectorAll(
          '#crew,#mission,#danger,#orders,#directive,#loads,#brief,#prompt,.tag.foe:not(.armored)'
        ),
      ]
        .filter((e) => !e.style.visibility && e.getBoundingClientRect().height > 1)
        .map((e) => [
          e.id || e.innerText.slice(0, 11),
          ...['left', 'top', 'width', 'height'].map((k) => Math.round(e.getBoundingClientRect()[k])),
        ])
      return { tick: s.w.tick, plates, nearby, blockers }
    })
    if (q.nearby.length) {
      targets++
      if (!q.plates.find((x) => !x[0])) {
        console.log('hidden', JSON.stringify(q))
        hidden++
      }
    }
  }
})
console.log(JSON.stringify({ file, height, hidden, targets }))
if (process.env.STRICT && (hidden || !targets)) process.exitCode = 1
