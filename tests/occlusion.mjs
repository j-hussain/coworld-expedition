// Rasterize the followed hull twice, with and without the real scene depth.
// This estimates opaque occlusion, including slope, grass and large machines.
// Effects, overlays and interference by the HUD need a separate visual pass.
import { withViewer } from '../tools/inspect.mjs'
import { writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { map } from '../web/ground.js'
const [file, out] = process.argv.slice(2)
const stride = Number(process.env.STEP || 210)
const seat = Number(process.env.SEAT ?? 1)
const modes = process.env.MODES?.split(',') || ['track', 'director']
const height = Number(process.env.HEIGHT || 360),
  width = Math.round((height * 16) / 9)
await withViewer(file, { width, height, reflect: false, root: process.env.CLIENT }, async ({ p, info }) => {
  const rows = []
  await p.evaluate(() => {
    const { stage } = window.expedition
    const Material = stage.light.pilot.constructor
    window.mask = new Material({
      side: 2,
      vertexShader:
        'void main(){vec4 w=modelMatrix*vec4(position,1.);gl_Position=projectionMatrix*viewMatrix*w;gl_Position.z-=.000015*gl_Position.w;}',
      fragmentShader: 'void main(){gl_FragColor=vec4(1.);}',
    })
  })
  for (let start = Number(process.env.BEGIN || 0); start < info.end; start += stride * 42) {
    rows.push(
      ...(await p.evaluate(
        ({ start, stride, modes, seat, landmarks, extra }) => {
          const { stage, s } = window.expedition
          const r = stage.renderer,
            rt = stage.film.rt
          const mask = window.mask
          const pixels = new Uint8Array(rt.width * rt.height * 4)
          const results = []
          const capture = (subject, depth) => {
            r.clear(true, depth, false)
            r.render(subject, stage.camera)
            r.readRenderTargetPixels(rt, 0, 0, rt.width, rt.height, pixels)
            let sum = 0
            for (let k = 0; k < pixels.length; k += 4) if (pixels[k] > 128) sum++
            return sum
          }
          const end = Math.min(s.end, start + stride * 42)
          for (let i = start; i < end; i += extra || stride) {
            s.jump(i, true)
            s.slot = seat
            if (s.phase === 'arrival' || !s.w.team[seat].hp) continue
            const [x, z] = s.w.team[seat].pos
            const day = s.w.stage.startsWith('day')
            const close = day && landmarks.some(([, u, v, r]) => (u - x) ** 2 + (v - z) ** 2 < (r + 4) ** 2)
            if (extra && i % stride && !close) continue
            for (let mode of modes) {
              s.cut = true
              const rig = stage.rig
              rig.reset(mode)
              rig.pitch = 0.214
              rig.zoom = 10.34
              rig.shift = 0
              rig.yaw = -0.51
              stage.play(s, i / 30, 1 / 60)
              const root = stage.players[s.vantage].root
              const meshes = []
              root.traverseVisible((m) => {
                if (m.isMesh && !m.material.transparent) {
                  meshes.push([m, m.material])
                  m.material = mask
                }
              })
              r.setRenderTarget(rt)
              r.autoClear = false
              const seen = capture(root, false),
                full = capture(root, true)
              r.autoClear = true
              r.setRenderTarget(null)
              for (let [m, mat] of meshes) m.material = mat
              results.push({
                at: i,
                seat,
                mode,
                place: close ? 'pier' : day ? 'field' : 'fight',
                xyz: [x, z],
                full,
                seen,
                fraction: seen / Math.max(1, full),
              })
            }
          }
          return results
        },
        { start, stride, modes, seat, landmarks: map.landmarks, extra: +process.env.EXTRA || 0 }
      ))
    )
  }
  if (out) await writeFile(out, JSON.stringify(rows) + '\n')
  assert(
    rows.every((q) => q.full > 0),
    'Empty control mask'
  )
  for (const key of ['field', 'pier', 'fight'])
    for (const mode of modes) {
      const a = rows
        .filter((q) => q.place === key && q.mode === mode)
        .sort((a, b) => a.fraction - b.fraction)
      if (!a.length) continue
      console.log(
        key,
        mode,
        a.length,
        'samples. Worst tick',
        a[0].at,
        'Visible fraction min p1 p10 p50',
        [0, 0.01, 0.1, 0.5].map((k) => a[Math.floor(a.length * k)].fraction.toFixed(3)).join(' '),
        'below 50%',
        a.filter((q) => q.fraction < 0.5).length
      )
    }
  if (process.env.STRICT) assert(rows.every((v) => v.fraction > 0.42))
})
