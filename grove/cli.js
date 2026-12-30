import { build } from 'esbuild'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { resolve, dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright-core'
import { settings, plants } from './core.js'

const root = fileURLToPath(new URL('../', import.meta.url))
const read = (file) => readFileSync(join(root, file), 'utf8')
const options = Object.fromEntries(
  [
    'species',
    'count',
    'seed',
    'variation',
    'profile',
    'wind',
    'cap',
    'resolution',
    'out',
    'recipe',
    'list',
  ].map((k) => [k, { type: 'string' }]),
)
const { values: args } = parseArgs({
  options: { ...options, build: { type: 'boolean' }, force: { type: 'boolean' } },
})
if (args.list != null) {
  for (const item of plants.values())
    if (
      [item.name, item.kind, item.botanicalName]
        .join(' ')
        .toLowerCase()
        .includes(args.list.toLowerCase())
    )
      console.log(item.name + ' / ' + item.kind)
  process.exit(0)
}

const extras = { 'LICENSE.txt': read('LICENSE'), 'IMPORT.txt': read('grove/IMPORT.txt') }
for (const suffix of ['', '.uid']) {
  extras['Godot/src/dynamic_foliage_object.gd' + suffix] = read('grove/runtime/dynamic_foliage_object.gd' + suffix)
  extras['Godot/addons/treegen/impostor.gdshader' + suffix] = read('grove/runtime/impostor.gdshader' + suffix)
}
for (const file of [
  'plugin.cfg',
  'plugin.gd',
  'import.gd',
  'bridge.gd',
  'tree.gd',
  'foliage.gdshader',
  'tree.gd.uid',
  'foliage.gdshader.uid',
  'plugin.gd.uid',
  'import.gd.uid',
  'bridge.gd.uid',
]) {
  extras['Godot/addons/treegen/' + file] = read('plugins/godot/addons/treegen/' + file)
}
const app = await build({
  entryPoints: [join(root, 'grove/app.js')],
  bundle: true,
  write: false,
  minify: true,
  define: { EXTRAS: JSON.stringify(extras) },
})
const html = join(root, 'Grove.html')
writeFileSync(
  html,
  read('grove/index.html').replace('/*BUNDLE*/', () =>
    app.outputFiles[0].text.replaceAll(/<\/script/gi, '<\\/script'),
  ),
)
console.log(html)
if (args.build) process.exit(0)

const { recipe, out, force, ...params } = args
const input = recipe ? JSON.parse(readFileSync(recipe, 'utf8')) : {}
const base =
  input.config ??
  (input.kind === 'treegen-plant'
    ? { species: input.species, seed: input.seed, overrides: input, variation: 0, count: 1 }
    : input)
for (const key of ['count', 'seed', 'variation', 'cap', 'wind', 'resolution'])
  if (key in params) params[key] = Number(params[key])
const config = settings({ ...base, ...params })
const folder = resolve(
  out ?? join(root, 'output', config.species.replace(/[^A-Za-z0-9]+/g, '_') + '_' + config.seed),
)
if (existsSync(folder) && !force)
  throw Error('Output already exists. Pick another --out or use --force to replace matching files.')
const browser = await chromium.launch(
  process.env.GROVE_BROWSER
    ? { executablePath: process.env.GROVE_BROWSER }
    : { channel: process.platform === 'win32' ? 'msedge' : 'chrome' },
)
try {
  const page = await browser.newPage()
  page.on('pageerror', (e) => console.error(e))
  await page.goto(pathToFileURL(html).href + '?cli')
  await page.exposeFunction('writeChunk', (file, data, append) => {
    const target = resolve(folder, file)
    if (!target.startsWith(folder + (process.platform === 'win32' ? '\\' : '/')))
      throw Error('Invalid path')
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, Buffer.from(data, 'base64'), { flag: append ? 'a' : 'w' })
  })
  const result = await page.evaluate(
    async (config) =>
      window.grove.batch(config, async (file, bytes) => {
        for (let i = 0; i < bytes.length; i += 524288) {
          const reader = new FileReader()
          const url = await new Promise((resolve, reject) => {
            reader.onload = () => resolve(reader.result)
            reader.onerror = reject
            reader.readAsDataURL(new Blob([bytes.subarray(i, i + 524288)]))
          })
          await window.writeChunk(file, url.split(',')[1], i > 0)
        }
      }),
    config,
  )
  for (const v of result.variants)
    console.log(
      v.name,
      'Godot',
      v.godot.map((l) => l.triangles),
      'Roblox',
      v.roblox.map((l) => l.triangles),
    )
  console.log(folder)
} finally {
  await browser.close()
}
