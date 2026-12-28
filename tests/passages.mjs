// Measure how much of a field view is between the lens and the construct.
// Unlike the hull mask this includes near terrain, allies and overhead
// viaducts. The metric is a cue for manual inspection, not a pass threshold.
import { withViewer } from '../tools/inspect.mjs'
import { map } from '../web/ground.js'
import { writeFile } from 'node:fs/promises'
const [file, out] = process.argv.slice(2)
const seats = (process.env.SEATS || '012').split('').map(Number)
const modes = (process.env.MODES || 'track,away').split(',')
const stride = +(process.env.STEP || 45)
await withViewer(
  file,
  { width: 448, height: 252, root: process.env.CLIENT, reflect: false },
  async ({ p, info }) => {
    await p.evaluate(() => {
      const {
        stage: { film },
      } = window.expedition
      const mat = film.scene.children[0].material
      mat.uniforms.follow = { value: 8 }
      mat.fragmentShader = `
      varying vec2 v;
      uniform sampler2D distances;
      uniform vec2 range;
      uniform float follow;
      void main(){
        float depth=texture2D(distances,v).r;
        float d=range.x*range.y/(range.y-depth*(range.y-range.x));
        float gap=follow-d;
        gl_FragColor=vec4(step(1.52,gap),step(3.51,gap),step(.71,gap),1.);
      }
    `
      mat.needsUpdate = true
    })
    const rows = []
    for (let start = 0; start < info.end; start += 5400) {
      const records = await p.evaluate(
        ({ start, stride, seats, modes, landmarks }) => {
          const { s, stage } = window.expedition
          const gl = stage.renderer.getContext(),
            w = gl.drawingBufferWidth,
            h = gl.drawingBufferHeight
          const pixels = new Uint8Array(w * h * 4),
            out = []
          for (let tick = start; tick < Math.min(start + 5400, s.end); tick += stride) {
            s.jump(tick, true)
            if (!s.w.stage.startsWith('day')) continue
            for (let seat of seats) {
              s.slot = seat
              const player = s.w.team[seat]
              if (player.travel || !player.hp) continue
              const [x, z] = player.pos
              let gap = 7.72,
                near
              for (let item of landmarks) {
                const [, u, v, r] = item
                const delta = Math.hypot(x - u, z - v) - r
                if (delta < gap) {
                  gap = delta
                  near = item
                }
              }
              if (!near) continue
              for (let mode of modes) {
                const rig = stage.rig,
                  away = mode === 'away'
                rig.reset(away ? 'track' : mode)
                rig.pitch = 0.214
                rig.zoom = 10.34
                rig.shift = 0
                rig.manual = away ? 5 : 0
                rig.yaw = away ? Math.atan2(near[1] - x, near[2] - z) : -0.51
                if (away) rig.stage = s.w.stage
                s.cut = true
                stage.play(s, tick / 30, 1 / 60)
                const q = stage.players[s.vantage].root.position.clone()
                q.y += 1.16
                q.applyMatrix4(stage.camera.matrixWorldInverse)
                stage.film.u.follow.value = -q.z
                stage.renderer.render(stage.film.scene, stage.film.camera)
                gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
                let count = 0,
                  total = 0,
                  front = 0,
                  tight = 0
                // Central 80% of the width, above the followed unit's base.
                for (let j = Math.floor(h * 0.29); j < h * 0.94; j++)
                  for (let i = Math.floor(w * 0.099); i < w * 0.901; i++) {
                    const k = 4 * (i + w * j)
                    count++
                    if (pixels[k] > 127) total++
                    if (pixels[k + 1] > 127) front++
                    if (pixels[k + 2] > 127) tight++
                  }
                out.push({
                  at: tick,
                  seat,
                  mode,
                  land: near.slice(0, 4),
                  gap,
                  yaw: rig.yaw,
                  pitch: rig.pitch,
                  eye: stage.camera.position.toArray(),
                  depth: -q.z,
                  blocked: total / count,
                  close: front / count,
                  near: tight / count,
                })
              }
            }
          }
          return out
        },
        { start, stride, seats, modes, landmarks: map.landmarks }
      )
      rows.push(...records)
    }
    await writeFile(out, JSON.stringify(rows) + '\n')
    for (let mode of modes) {
      const a = rows.filter((v) => v.mode === mode).sort((a, b) => b.blocked - a.blocked)
      console.log(
        mode,
        a.length,
        'median/p95/p99/worst',
        ...[0.5, 0.95, 0.99, 1].map((q) => a[Math.floor((1 - q) * a.length)]?.blocked.toFixed(3)),
        'over 50%',
        a.filter((v) => v.blocked > 0.5).length
      )
      if (a.length) console.log(a[0].at, a[0].seat, a[0].land)
    }
  }
)
