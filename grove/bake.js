import { spawnSync } from 'node:child_process'
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from 'node:fs'
import { join, resolve, dirname, basename } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'

// Use the editor importer in a disposable project. Ship only packed scenes and
// their two runtime dependencies, so the destination needs no editor plugin.
const [destination, ...packs] = process.argv.slice(2)
if (!packs.length) throw Error('Usage: node grove/bake.js destination pack [more packs]')
const root = fileURLToPath(new URL('../', import.meta.url))
const exe =
  process.env.GODOT_BIN ||
  (process.platform === 'win32' ? 'C:/Godot/4.7/Godot_v4.7-rc3_win64_console.exe' : 'godot')
const stage = mkdtempSync(join(tmpdir(), 'grove-'))
process.on('exit', () => {
  if (dirname(stage) === resolve(tmpdir()) && basename(stage).startsWith('grove-')) {
    rmSync(stage, { recursive: true, force: true, maxRetries: 3 })
  }
})
const addon = 'addons/treegen'
const trees = 'trees'
const target = resolve(destination)
for (const folder of [stage, target]) {
  for (const dir of [addon, trees, 'src']) mkdirSync(join(folder, dir), { recursive: true })
}
writeFileSync(
  join(stage, 'project.godot'),
  'config_version=5\n[application]\nconfig/name="Grove"\n[editor_plugins]\nenabled=PackedStringArray("res://addons/treegen/plugin.cfg")\n',
)
const source = join(root, 'plugins/godot', addon)
for (const file of readdirSync(source)) {
  copyFileSync(join(source, file), join(stage, addon, file))
}
const names = new Set()
const driver = 'src/dynamic_foliage_object.gd'
for (const file of [driver, addon + '/impostor.gdshader']) {
  for (const suffix of ['', '.uid'])
    copyFileSync(join(root, 'grove/runtime', basename(file) + suffix), join(stage, file + suffix))
}
for (const pack of packs) {
  const folder = join(pack, 'Godot', trees)
  for (const file of readdirSync(folder).filter((f) => f.endsWith('.treegen'))) {
    if (names.has(file)) throw Error('Duplicate variant: ' + file)
    names.add(file)
    copyFileSync(join(folder, file), join(stage, trees, file))
  }
}
if (!names.size) throw Error('No .treegen assets')
const run = spawnSync(exe, ['--headless', '--path', stage, '--import'], { encoding: 'utf8' })
if (run.error) throw run.error
if (run.status !== 0 || run.stderr.includes('ERROR:')) throw Error(run.stderr + run.stdout)
for (const suffix of ['', '.uid'])
  copyFileSync(join(stage, driver + suffix), join(target, driver + suffix))
for (const file of ['tree.gd', 'foliage.gdshader', 'impostor.gdshader']) {
  for (const suffix of ['', '.uid'])
    copyFileSync(join(stage, addon, file + suffix), join(target, addon, file + suffix))
}
for (const name of names) {
  const remap = readFileSync(join(stage, trees, name + '.import'), 'utf8')
  const path = remap.match(/^path="res:\/\/(\.godot\/imported\/[^"]+\.scn)"/m)?.[1]
  if (!path) throw Error('Godot did not import ' + name)
  copyFileSync(join(stage, path), join(target, trees, name.replace(/\.treegen$/, '.scn')))
}
copyFileSync(join(root, 'LICENSE'), join(target, 'TreeGen-LICENSE.txt'))
console.log('Packed ' + names.size + ' scenes in ' + target)
