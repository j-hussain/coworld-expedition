// Cut a short gameplay reel from public replay files in the shipping viewer.
// Each step paints one thirtieth of a second. The gameplay input is immutable.
// Requires ffmpeg and ffprobe (libx264, AAC). No downloaded film or audio.
import { spawn, execFileSync } from 'node:child_process'
import { readFile, mkdir, writeFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { withViewer } from './inspect.mjs'

const args = process.argv.slice(2)
const height = Number(args[1] ?? 1080)
const width = (height * 16) / 9
const quality = Number(process.env.CRF ?? 18)
const dir = path.resolve(args[0] ?? 'build/reel')
const id = args[2] || 'all'
const cuts = JSON.parse(await readFile('tools/reel.json', 'utf8'))
const catalogue = JSON.parse(await readFile('evidence/replays/catalogue.json', 'utf8'))
const fps = 30
const rate = 48000
const preroll = 15
const client = process.env.CLIENT || 'build/client'
const digest = (data) => createHash('sha256').update(data).digest('hex')
const entry = digest(await readFile(path.join(client, 'index.html')))
if (height % 2 || width % 2 || !Number.isFinite(quality)) throw Error('Invalid encoding options')
await mkdir(dir, { recursive: true })

// Draw through the same canvas, DOM, camera, rules and synthesiser used in play.
// Override just the browser's clocks so slow readbacks don't drop game time.
async function frameClock({ frames, fps, rate, preroll, slate, endCard }) {
  const native = requestAnimationFrame.bind(window)
  const queue = new Map()
  let ticket = 1
  window.requestAnimationFrame = (fn) => {
    queue.set(ticket, fn)
    return ticket++
  }
  window.cancelAnimationFrame = (k) => queue.delete(k)
  const start = await new Promise((done) => native(done))
  let i = 0
  Object.defineProperty(performance, 'now', { value: () => start + (i * 1000) / fps })
  let sound
  window.AudioContext = function () {
    sound = new OfflineAudioContext(2, ((frames + preroll) * rate) / fps, rate)
    Object.defineProperties(sound, {
      currentTime: { get: () => Math.max(0, i - 1) / fps },
      state: { get: () => 'running' },
    })
    return sound
  }
  dispatchEvent(new PointerEvent('pointerdown'))
  if (!sound) throw Error('Gameplay audio missing')
  const { s } = window.expedition
  const at = s.playhead
  s.paused = false
  // Editorial text is limited to clean landscape shots. No generated
  // imagery or changes to the game camera, simulation or event clock.
  const card = document.createElement('section')
  if (slate) {
    card.style.cssText =
      'pointer-events:none;position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;justify-content:flex-end;padding:0 7vw 8vh;background:linear-gradient(transparent 48%,#090e1cd4);color:ivory;opacity:0'
    const kicker = document.createElement('span')
    kicker.style.cssText = 'font:700 1.03vw var(--sans);letter-spacing:.31em;color:#fbdba0'
    kicker.textContent = slate[0]
    const title = document.createElement('span')
    title.style.cssText = 'font:500 4.22vw var(--title);letter-spacing:-.02em;margin-top:.48vw'
    title.textContent = slate[1]
    if (endCard) {
      card.style.cssText += ';align-items:center;justify-content:center;padding:0;background:#080e1caa'
      title.style.cssText =
        'font:600 6.7vw var(--title);letter-spacing:.22em;text-transform:uppercase;padding-left:.22em'
    }
    card.append(kicker, title)
    document.body.appendChild(card)
  }
  window.paintNext = () =>
    new Promise((resolve, reject) =>
      native(() => {
        try {
          ++i
          const frame = i - preroll - 1
          if (slate)
            card.style.opacity = String(Math.max(0, Math.min(1, frame / 19, (frames - frame) / 15)))
          if (endCard && frame >= frames - 16)
            document.body.style.opacity = String((frames - frame - 1) / 15)
          const callbacks = Array.from(queue.values())
          queue.clear()
          if (!callbacks.length) throw Error('Frame loop stopped')
          for (const fn of callbacks) fn(performance.now())
          if (s.error) throw Error(s.error)
          const drift = Math.abs(s.playhead - Math.min(s.end, at + i))
          if (drift > 0.001) throw Error('Replay timing drift ' + drift)
          s.playhead = Math.round(s.playhead)
          resolve([s.phase, s.tick, s.playhead, s.slot])
        } catch (e) {
          reject(e)
        }
      })
    )
  window.mix = async () => {
    const buffer = await sound.startRendering()
    const trim = (preroll * rate) / fps
    const data = new Float32Array(2 * (buffer.length - trim))
    for (let c = 0; c < 2; ++c) {
      const src = buffer.getChannelData(c)
      for (let i = 0; i < buffer.length - trim; i++) {
        const gain = Math.min(1, i / (rate * 0.028), (buffer.length - trim - i - 1) / (rate * 0.084))
        data[2 * i + c] = src[trim + i] * gain
      }
    }
    const bytes = new Uint8Array(data.buffer)
    const chunks = []
    for (let i = 0; i < bytes.byteLength; i += 16384)
      chunks.push(String.fromCharCode(...bytes.subarray(i, i + 16384)))
    return btoa(chunks.join(''))
  }
}

function assertCut(c) {
  if (
    !/^[a-z0-9-]+$/.test(c.name) ||
    !/^[a-z0-9-]+$/.test(c.take) ||
    !/^[\p{L}0-9 ,·.'’–-]{1,95}$/u.test(c.title) ||
    !Number.isInteger(c.at) ||
    c.at <= preroll ||
    !Number.isInteger(c.frames) ||
    c.frames < 1 ||
    c.frames > 660 ||
    ![0, 1, 2].includes(c.seat)
  )
    throw Error('Bad cut ' + c.name)
}

const base = ['-nostdin', '-hide_banner', '-loglevel', 'error', '-y']
function encode(target) {
  const proc = spawn(
    'ffmpeg',
    [
      ...base,
      '-f',
      'image2pipe',
      '-vcodec',
      'mjpeg',
      '-framerate',
      String(fps),
      '-i',
      'pipe:0',
      '-vf',
      'scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709:flags=accurate_rnd+bilinear,format=yuv420p',
      '-c:v',
      'libx264',
      '-threads',
      '4',
      '-preset',
      'medium',
      '-profile:v',
      'high',
      '-crf',
      String(quality),
      '-colorspace',
      'bt709',
      '-color_primaries',
      'bt709',
      '-color_trc',
      'bt709',
      '-g',
      '60',
      '-sc_threshold',
      '0',
      '-video_track_timescale',
      '90000',
      target,
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] }
  )
  const done = once(proc, 'exit')
  return { proc, done }
}
function levels(audio) {
  const samples = new Float32Array(audio.buffer, audio.byteOffset, audio.length / 4)
  let squares = 0,
    peak = 0
  for (const v of samples) {
    squares += v * v
    peak = Math.max(peak, Math.abs(v))
  }
  if (!(peak > 0.00001) || !Number.isFinite(squares)) throw Error('Bad sound')
  const db = (ratio) => +(20 * Math.log10(ratio)).toFixed(2)
  return { peak_db: db(peak), rms_db: db(Math.sqrt(squares / samples.length)) }
}
function inspect(filename) {
  return JSON.parse(
    execFileSync('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'stream=codec_name,width,height,nb_frames,duration,sample_rate,channels,r_frame_rate:format=duration,size',
      '-of',
      'json',
      filename,
    ])
  )
}

async function shot(c, clip, replay, settings) {
  const start = Date.now()
  return await withViewer(replay, { width, height, root: client }, async ({ p, move, version }) => {
    await move({ ...c, at: c.at - preroll - 1 })
    await p.evaluate(frameClock, {
      frames: c.frames,
      fps,
      rate,
      preroll,
      slate: c.slate,
      endCard: c.endCard,
    })
    if (c.pack) {
      await p.keyboard.press('i')
      await p.evaluate(() => {
        const { s } = window.expedition
        if (s.open !== 'pack') throw Error('Equipment missing')
        s.paused = false
      })
    }
    if (c.clean) await p.keyboard.press('u')
    const { proc, done } = encode(clip + '.mp4')
    let first, last, code
    const phases = new Set()
    try {
      for (let i = -preroll; i < c.frames; i++) {
        const [phase, tick, playhead, slot] = await p.evaluate(() => window.paintNext())
        if (i < 0) continue
        if (playhead !== c.at + i && phase !== 'end') throw Error('Unexpected cut position')
        first ??= Math.round(tick)
        last = Math.round(tick)
        phases.add(phase)
        if (slot !== c.seat && c.mode !== 'director') throw Error('Seat mismatch')
        const frame = await p.screenshot({ type: 'jpeg', quality: 97, timeout: 12000 })
        if (!proc.stdin.write(frame)) await once(proc.stdin, 'drain')
        if (i === 0 || i === Math.floor(c.frames / 2) || i === c.frames - 1)
          await writeFile(clip + '-' + i + '.jpg', frame)
      }
    } finally {
      proc.stdin.end()
      code = (await done)[0]
    }
    if (code !== 0) throw Error('Encoder exit ' + code)
    const data = Buffer.from(await p.evaluate(() => window.mix()), 'base64')
    if (data.length !== (8 * c.frames * rate) / fps) throw Error('Audio length')
    await writeFile(clip + '.f32', data)
    const info = inspect(clip + '.mp4')
    if (
      +info.streams[0].nb_frames !== c.frames ||
      info.streams[0].width !== width ||
      info.streams[0].height !== height
    )
      throw Error('Video length or dimensions')
    const saved = {
      ...settings,
      first,
      last,
      phases: [...phases],
      browser: version,
      ...levels(data),
      video: digest(await readFile(clip + '.mp4')),
      audio: digest(data),
    }
    await writeFile(clip + '.json', JSON.stringify(saved, null, 2) + '\n')
    console.log(
      c.name,
      c.frames,
      saved.phases.join('/'),
      saved.rms_db + ' dB',
      ((Date.now() - start) / 1000).toFixed(1) + ' s'
    )
    return saved
  })
}

const digestSource = digest(await readFile(new URL(import.meta.url)))
const rows = []
const names = new Set()
for (const c of cuts) {
  assertCut(c)
  if (names.has(c.name)) throw Error('Duplicate clip')
  names.add(c.name)
  if (id !== 'all' && id !== c.name) continue
  const clip = path.join(dir, c.name)
  const key = 'sample-' + c.take
  const replay = 'evidence/replays/' + key + '.replay'
  const hash = digest(await readFile(replay))
  if (!catalogue.samples.some((s) => s.key === key && s.digest === hash))
    throw Error('Unverified replay ' + key)
  const settings = { entry, source: digestSource, hash, width, height, fps, quality, rate, cut: c }
  const expected = Object.entries(settings)
  let row
  if (!process.env.REDO) {
    try {
      const saved = JSON.parse(await readFile(clip + '.json', 'utf8'))
      if (
        expected.every(([k, v]) => JSON.stringify(saved[k]) === JSON.stringify(v)) &&
        saved.audio === digest(await readFile(clip + '.f32')) &&
        saved.video === digest(await readFile(clip + '.mp4'))
      )
        row = saved
    } catch (e) {
      if (e.code !== 'ENOENT') throw e
    }
  }
  rows.push(row ?? (await shot(c, clip, replay, settings)))
}

if (!rows.length) throw Error('No matching cuts')

async function finish() {
  const title = 'Expedition · Recorded play'
  const meta = [';FFMETADATA1', 'title=' + title]
  const clips = []
  const tracks = []
  let n = 0
  for (const { cut: c } of rows) {
    meta.push('[CHAPTER]', 'TIMEBASE=1/' + fps, 'START=' + n, 'END=' + (n + c.frames), 'title=' + c.title)
    n += c.frames
    clips.push('file ' + c.name + '.mp4')
    tracks.push(await readFile(path.join(dir, c.name + '.f32')))
  }
  const mix = Buffer.concat(tracks)
  const audio = levels(mix)
  // Same gain for the entire reel, no added sounds.
  const gain = Math.max(-12, Math.min(12, -1.5 - audio.peak_db))
  await writeFile(path.join(dir, 'air.f32'), mix)
  await writeFile(path.join(dir, 'chapters.txt'), meta.join('\n') + '\n')
  await writeFile(path.join(dir, 'sequence.txt'), clips.join('\n') + '\n')
  execFileSync(
    'ffmpeg',
    [
      ...base,
      '-f',
      'concat',
      '-safe',
      '1',
      '-i',
      'sequence.txt',
      '-f',
      'f32le',
      '-ac',
      '2',
      '-ar',
      String(rate),
      '-i',
      'air.f32',
      '-f',
      'ffmetadata',
      '-i',
      'chapters.txt',
      '-map',
      '0:v:0',
      '-map',
      '1:a:0',
      '-map_metadata',
      '2',
      '-map_chapters',
      '2',
      '-c:v',
      'copy',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-af',
      'volume=' + gain.toFixed(3) + 'dB',
      '-movflags',
      '+faststart',
      'expedition.mp4',
    ],
    { cwd: dir }
  )
  const movie = path.join(dir, 'expedition.mp4')
  const info = inspect(movie)
  const [video, sound] = info.streams
  if (
    +video.nb_frames !== n ||
    Math.abs(+video.duration - n / fps) > 0.001 ||
    Math.abs(+sound.duration - n / fps) > 0.002 ||
    video.r_frame_rate !== fps + '/1' ||
    +sound.sample_rate !== rate ||
    sound.channels !== 2
  )
    throw Error('Invalid final stream')
  const report = {
    title,
    settings: { width, height, fps, rate, quality, entry, source: digestSource, browser: rows[0].browser },
    frames: n,
    bytes: (await stat(movie)).size,
    sha256: digest(await readFile(movie)),
    sound: { ...audio, gain_db: +gain.toFixed(3) },
    clips: rows.map((r, i) => ({
      start_frame: rows.slice(0, i).reduce((n, r) => n + r.cut.frames, 0),
      ...r.cut,
      first_tick: r.first,
      last_tick: r.last,
      phases: r.phases,
      replay_sha256: r.hash,
    })),
  }
  await writeFile(path.join(dir, 'expedition.json'), JSON.stringify(report, null, 2) + '\n')
  console.log('Assembled', rows.length, 'cuts,', video.duration, 'seconds,', report.bytes, 'bytes')
}
if (id === 'all') await finish()
