// node tools/routes.mjs path/to/A/replay path/to/B/replay comparison.html
// node tools/routes.mjs --example [--check]
import { readFile, writeFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import { openEpisode } from './episode-reader.mjs'
import { routesModel } from './routes-model.mjs'
import assert from 'node:assert/strict'

const args = process.argv.slice(2)
const example = args[0] === '--example'
if (
  example
    ? args.length > 2 || (args.length === 2 && args[1] !== '--check')
    : args.length !== 3 || !args[2].endsWith('.html')
) {
  throw Error('Specify two recordings and a fresh output.html or use --example [--check]')
}
const [fileA, fileB, out] = example
  ? [
      'runs/panel35a/0198/seat0/solo/replay',
      'runs/panel35a/0198/seat0/crew/replay',
      'evidence/studies/routes.html',
    ]
  : args
const first = routesModel(await openEpisode(fileA))
const second = routesModel(await openEpisode(fileB))
const text = (p) => readFile(p, 'utf8')
const names = JSON.parse(await text('data/names.json'))
const { bridges, causeways, night } = JSON.parse(await text('data/geography.json'))
const pack = (data) => gzipSync(data, { level: 9 }).toString('base64')
const payload = {
  names: {
    title: names.title,
    classes: names.classes,
    enemies: names.enemies,
    regions: names.regions,
    stages: names.stages,
  },
  bridges,
  causeways,
  night,
  landscape: pack(await readFile('build/client/elevation.bin')),
  data: pack(JSON.stringify([first, second])),
  example,
}
if (example) {
  assert.equal(first.seed, 4264500698)
  assert.equal(first.seed, second.seed)
  assert.equal(first.score, 1)
  assert.equal(second.score, Math.fround(0.8882))
}
const source = await text('tools/routes.html')
const inline = async (file) => {
  const code = await text(file)
  if (/<\/script/i.test(code)) throw Error(file + ' contains closing script tag')
  return code
}
// The launcher's study page reuses the exact replay parser from the game.
// The standalone version requires no scripts or requests outside this file.
const client = [
  ...(example
    ? [
        await inline('web/replay.js'),
        await inline('tools/routes-model.mjs'),
        "globalThis.studyReplay = async ticket => routesModel(await loadReplay('/samples/' + ticket))",
      ]
    : []),
  await inline('tools/routes-view.mjs'),
].join('\n')
const html = source
  .replace('/*MODEL*/', () => JSON.stringify(payload).replaceAll('<', '\\u003c'))
  .replace('/*CLIENT*/', () => client)
if (example && args[1] === '--check') assert.equal(html === (await text(out)), true, 'Comparison differs')
else await writeFile(out, html, { flag: example ? 'w' : 'wx', mode: 0o600 })
console.log(out, Buffer.byteLength(html), 'bytes. Checksums', first.checksum, second.checksum)
