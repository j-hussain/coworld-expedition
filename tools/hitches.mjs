// Diagnostic only. Function wrappers and browser profiling perturb timing.
// Use the unmodified timing run for reported performance numbers.
// node tools/hitches.mjs replay shots output [height] [scene] [seconds]
// Set COLD=1 to measure the first traversal, without first visiting the ending.
import { withViewer } from './inspect.mjs'
import { readFile, writeFile } from 'node:fs/promises'

const [file, shots, out, height = '1080', scene = 'camp', duration = '5'] = process.argv.slice(2)
const options = {
  width: Math.round((height * 16) / 9),
  height: +height,
  scale: 1,
  grade: 2,
  profile: process.env.QUERIES !== '0',
  flags: process.env.UNCAP ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : [],
}
if (process.env.CLIENT) options.root = process.env.CLIENT
const shot = JSON.parse(await readFile(shots, 'utf8')).find((q) => q.name === scene)
await withViewer(file, options, async ({ p, move, info }) => {
  if (!shot) throw Error('No scene named ' + scene)
  if (!process.env.COLD) await move({ at: info.end - 1 })
  await move(shot)
  await p.waitForTimeout(640)
  const result = await p.evaluate(async (ms) => {
    const exp = window.expedition
    const { s, stage } = exp
    const gl = stage.renderer.getContext()
    const samples = []
    const geometry = [],
      longTasks = []
    const observer = new PerformanceObserver((list) => {
      for (const task of list.getEntries())
        longTasks.push({ start: Math.round(task.startTime - zero), duration: task.duration })
    })
    let zero = performance.now()
    observer.observe({ entryTypes: ['longtask'] })
    let count = 0,
      lastCount = -1
    function watch(object, name, key = name, threshold = 7) {
      const fn = object[name]
      if (typeof fn !== 'function') return
      object[name] = function (...args) {
        const t = performance.now()
        const value = fn.apply(this, args)
        const cost = performance.now() - t
        if (cost > threshold)
          samples.push({
            frame: count,
            tick: Math.round(s.tick * 100) / 100,
            key,
            start: Math.round(t - zero),
            bytes: name === 'bufferData' ? (args[1]?.byteLength ?? args[1]) : undefined,
            program:
              name === 'renderBufferDirect' ? [args[2]?.name, args[4]?.name, args[4]?.type] : undefined,
            pos: s.w?.team[s.slot]?.pos,
            upload:
              name === 'bufferSubData'
                ? [args[2].byteLength, args[2].BYTES_PER_ELEMENT, args[4]]
                : undefined,
            cost: +cost.toFixed(2),
            programs: stage.renderer.info.programs.length,
          })
        return value
      }
    }
    for (const name of ['update', 'updateReplay']) watch(s, name)
    for (const name of ['play', 'draw', 'apply', 'land', 'rigs', 'place']) watch(stage, name, name, 17)
    for (const k of ['fx', 'mirror', 'film', 'light', 'weather', 'traces']) {
      for (const f of ['draw', 'update', 'shade', 'animate']) watch(stage[k], f, k + '.' + f)
    }
    for (const name of ['render', 'setRenderTarget', 'renderBufferDirect']) watch(stage.renderer, name)
    for (const name of [
      'drawArrays',
      'drawElements',
      'drawElementsInstanced',
      'drawArraysInstanced',
      'bindBuffer',
      'getShaderParameter',
      'getShaderInfoLog',
      'getAttribLocation',
      'getActiveAttrib',
      'bindVertexArray',
      'vertexAttribPointer',
      'getError',
      'viewport',
      'getBufferSubData',
      'readPixels',
      'bufferSubData',
      'bufferData',
      'bindTexture',
      'useProgram',
      'fenceSync',
      'flush',
      'getQueryParameter',
      'getParameter',
      'getProgramParameter',
      'getActiveUniform',
      'shaderSource',
      'linkProgram',
      'texImage2D',
      'texSubImage2D',
      'texStorage2D',
      'getUniformLocation',
      'deleteVertexArray',
      'clear',
      'uniform1i',
      'uniform3f',
      'uniformMatrix4fv',
      'renderbufferStorage',
    ])
      watch(gl, name)
    exp.frames.length = 0
    let id
    const clock = () => {
      count = exp.frames.length
      const n = stage.renderer.info.memory.geometries
      if (n !== lastCount) {
        geometry.push({
          frame: count,
          at: Math.round(s.tick * 10) / 10,
          total: n,
          programs: stage.renderer.info.programs.length,
          models: [...stage.foes.keys()],
          near: s.w.enemies.map((e) => [e.id, e.kind]),
        })
        lastCount = n
      }
      id = requestAnimationFrame(clock)
    }
    zero = performance.now()
    clock()
    s.paused = false
    exp.enabled = true
    await new Promise((r) => setTimeout(r, ms))
    cancelAnimationFrame(id)
    exp.enabled = false
    s.paused = true
    observer.disconnect()
    return { samples, frames: exp.frames, geometry, longTasks }
  }, duration * 1000)
  await writeFile(
    out,
    JSON.stringify({ file, scene, shot, cold: !!process.env.COLD, options, ...result }, null, 2)
  )
  console.log(result.frames.length, 'frames', result.frames.filter((q) => q[0] > 40).length, 'over 40ms')
  for (const { frame, tick, key, cost, programs } of result.samples
    .filter((s) => s.cost > 40)
    .slice(0, 34)) {
    console.log(frame, tick, key, cost, programs)
  }
})
