// Binary transport only. Rules, checkpoints and presentation packets are Rust.
export function post(message) {
  if (window.parent !== window) window.parent.postMessage({ src: 'coworld-replay', ...message }, '*')
}
export function tryOrder(api, read, request) {
  if (!api.trial) throw Error('Order trials require an updated viewer')
  const bytes = new TextEncoder().encode(JSON.stringify(request))
  if (bytes.length > 4096) throw Error('Trial input too large')
  const ptr = api.input(bytes.length)
  new Uint8Array(api.memory.buffer, ptr, bytes.length).set(bytes)
  return read(api.trial())
}
export const limit = 32 * 1024 * 1024
// Bound both transport and decompressed data. Stop consuming a stream before
// any out-of-budget bytes are passed to the game or placed in a single buffer.
export async function readBounded(stream, max = limit) {
  if (!stream) throw Error('Replay is empty')
  const reader = stream.getReader()
  const parts = []
  let total = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      if (value.byteLength > max - total) {
        await reader.cancel().catch(() => {})
        throw Error('Replay exceeds input budget')
      }
      total += value.byteLength
      if (value.byteLength) parts.push(value)
    }
  } finally {
    reader.releaseLock()
  }
  if (total === 0) throw Error('Replay is empty')
  if (parts.length === 1) return parts[0]
  const combined = new Uint8Array(total)
  let offset = 0
  for (let part of parts) {
    combined.set(part, offset)
    offset += part.byteLength
  }
  return combined
}
export async function loadReplay(path) {
  post({ type: 'phase', phase: 'bundle_ready' })
  post({ type: 'phase', phase: 'replay_fetch_start' })
  const [engine, res] = await Promise.all([
    fetch('./rules.wasm')
      .then((r) => r.arrayBuffer())
      .then((x) => WebAssembly.instantiate(x, {})),
    fetch(path),
  ])
  if (!res.ok) throw Error('Replay unavailable (' + res.status + ')')
  const buffer = await readBounded(res.body)
  const gzip = buffer[0] === 31 && buffer[1] === 139
  const zlib = (buffer[0] & 15) === 8 && buffer[0] >> 4 <= 7 && (buffer[0] * 256 + buffer[1]) % 31 === 0
  post({ type: 'phase', phase: 'replay_fetch_end', bytes: buffer.byteLength, compressed: gzip || zlib })
  const bytes =
    gzip || zlib
      ? await readBounded(
          new Blob([buffer]).stream().pipeThrough(new DecompressionStream(gzip ? 'gzip' : 'deflate'))
        )
      : buffer
  const api = engine.instance.exports,
    decoder = new TextDecoder()
  const at = api.input(bytes.length)
  if (!at) throw Error('Unsupported recording size')
  new Uint8Array(api.memory.buffer, at, bytes.length).set(bytes)
  function read(len) {
    let packet = JSON.parse(decoder.decode(new Uint8Array(api.memory.buffer, api.output(), len)))
    if (packet.error) throw Error(packet.error)
    return packet
  }
  const { info, length, results } = read(api.load())
  post({ type: 'phase', phase: 'replay_parsed' })
  let last = -1,
    frame
  let index = null
  return {
    info,
    length,
    results,
    trial(q) {
      return tryOrder(api, read, q)
    },
    journal() {
      return (index ??= read(api.journal()))
    },
    decisions(start, count) {
      return read(api.decisions(start, count))
    },
    at(step) {
      if (last !== step) {
        frame = read(api.seek(step))
        last = step
      }
      return frame
    },
  }
}
