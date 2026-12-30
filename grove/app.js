import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { zipSync, strToU8 } from 'fflate'
import { generate, plants, settings, exportVariant } from './core.js'
import { createMeshLOD, planTreeLODs } from '../src/index.js'
import { download } from '../editor/export.js'

const el = (id) => document.getElementById(id)
const message = (s) => (el('status').textContent = s)
const tick = () => new Promise((resolve) => setTimeout(resolve, 10))
const config = () =>
  settings({
    species: el('species').value.trim(),
    profile: el('profile').value,
    overrides: JSON.parse(el('overrides').value),
    ...Object.fromEntries(
      ['seed', 'count', 'resolution', 'cap', 'variation', 'wind'].map((k) => [
        k,
        el(k).valueAsNumber ?? Number(el(k).value),
      ]),
    ),
  })
let display,
  selected = 0
function viewport() {
  const view = el('view')
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
  view.append(renderer.domElement)
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(36, 1, 0.01, 1000)
  const sun = new T.DirectionalLight(0xfff4d9, 2.2)
  sun.position.set(5, 8, 4)
  scene.add(new T.HemisphereLight(0xfffef6, 0xc8c5aa, 1.85), sun)
  const controls = new OrbitControls(camera, renderer.domElement)
  const render = () => renderer.render(scene, camera)
  controls.addEventListener('change', render)
  const resize = () => {
    camera.aspect = view.clientWidth / view.clientHeight
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(2, devicePixelRatio))
    renderer.setSize(view.clientWidth, view.clientHeight, false)
    render()
  }
  new ResizeObserver(resize).observe(view)
  resize()
  let old
  return (tree, c) => {
    if (old) {
      scene.remove(old.model)
      old.model.dispose()
      old.tree.dispose()
    }
    const mode = el('mode').value
    const levels = planTreeLODs(tree, { profile: c.profile, count: 3, system: 'none' }).levels
    const model = createMeshLOD(tree, mode === 'wood' ? 0.12 : levels[Number(mode)].factor)
    if (mode === 'wood' && model.children[0].geometry.index.count) model.children[1].visible = false
    const count = model.children.reduce((n, m) => n + (m.visible ? m.geometry.index.count / 3 : 0), 0)
    el('metrics').textContent =
      (tree.bounds.max.y - tree.bounds.min.y).toFixed(2) +
      ' m tall � ' +
      count.toLocaleString() +
      ' preview triangles'
    scene.add(model)
    old = { tree, model }
    const size = tree.bounds.getSize(new T.Vector3())
    const centre = tree.bounds.getCenter(new T.Vector3())
    const distance = Math.max(size.y, size.x / camera.aspect, size.z / camera.aspect) * 1.95
    controls.target.copy(centre)
    camera.position.copy(centre).add(new T.Vector3(0.35, 0.09, 0.94).multiplyScalar(distance))
    controls.update()
    render()
  }
}

async function preview(index = 0) {
  try {
    const c = config()
    message('Growing preview…')
    await tick()
    selected = Math.min(index, c.count - 1)
    index = selected
    const tree = generate(c, index)
    const item = plants.get(c.species)
    el('name').textContent = item.name
    el('botany').textContent = item.botanicalName
    el('kind').textContent = item.kind + '  /  ' + (index + 1) + ' of ' + c.count
    el('choices').replaceChildren(
      ...Array.from({ length: c.count }, (_, i) => {
        const b = document.createElement('button')
        b.textContent = 'Seed ' + ((c.seed + i) % 1000000)
        b.onclick = () => preview(i)
        if (i === index) b.className = 'active'
        return b
      }),
    )
    display ??= viewport()
    display(tree, c)
    message('Ready to export ' + c.count + (c.count === 1 ? ' variant.' : ' variants.'))
  } catch (e) {
    message(e.message)
  }
}

async function batch(input, emit) {
  const c = settings(input)
  const variants = []
  for (let i = 0; i < c.count; i++) {
    message('Building ' + (i + 1) + ' of ' + c.count + '…')
    await tick()
    const tree = generate(c, i)
    try {
      const { files, report } = await exportVariant(tree, c)
      variants.push(report)
      for (const [file, data] of Object.entries(files)) await emit(file, data)
    } finally {
      tree.dispose()
    }
  }
  const manifest = { config: c, variants }
  for (const [path, data] of Object.entries(EXTRAS)) await emit(path, strToU8(data))
  await emit('manifest.json', strToU8(JSON.stringify(manifest, null, 2)))
  return manifest
}

window.grove = { batch, preview }
if (!location.search.includes('cli')) {
  for (const name of [...plants.keys()].sort()) el('speciesList').append(new Option(name, name))
  el('mode').onchange = el('profile').onchange = () => preview(selected)
  el('variation').oninput = () => (el('amount').value = el('variation').value + '%')
  el('form').onsubmit = (e) => {
    e.preventDefault()
    preview()
  }
  el('new').onclick = () => {
    el('seed').value = Math.floor(Math.random() * 1000000)
    preview()
  }
  el('save').onclick = async () => {
    el('save').disabled = true
    try {
      const c = config(),
        files = {}
      if (c.count > 8 && c.resolution === 512)
        throw Error('For 512 px batches above 8 variants use the command line.')
      const result = await batch(c, (file, data) => {
        files[file] = data
      })
      download(
        new Blob([zipSync(files, { level: 1 })], { type: 'application/zip' }),
        result.variants[0].name + '_family.zip',
      )
      message('Exported ' + c.count + ' variants. See manifest.json for triangle counts.')
    } catch (e) {
      message(e.message)
    } finally {
      el('save').disabled = false
    }
  }
  preview()
}
