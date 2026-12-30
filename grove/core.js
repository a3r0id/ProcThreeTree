import { createTree, createMeshLOD, planTreeLODs, rules, speciesCatalog } from '../src/index.js'
import { enginePack } from '../editor/engine-pack.js'
import { robloxMesh, triangleLimit } from '../editor/roblox-mesh.js'
import { glb } from '../editor/export.js'
import { plantProject } from '../editor/projects.js'
import { strToU8 } from 'fflate'
import { WebGLRenderer } from 'three'
import { bakeImpostor } from '../src/impostor.js'

let renderer
function captureRing(tree) {
  renderer ??= new WebGLRenderer({ alpha: true })
  const atlas = bakeImpostor(renderer, tree, {
    system: 'ring', grid: 4, tile: 128, padding: 6, pivot: 'trunk', supersample: 2,
  })
  try {
    const pixels = new Uint8Array(atlas.size ** 2 * 4)
    renderer.readRenderTargetPixels(atlas.target, 0, 0, atlas.size, atlas.size, pixels)
    if (!pixels.some((v, i) => i % 4 === 3 && v > 0)) throw Error('Empty tree atlas')
    return { pixels, radius: atlas.radius, center: atlas.center }
  } finally {
    atlas.dispose()
  }
}

export const defaults = {
  species: 'English Oak',
  seed: 413,
  count: 3,
  variation: 12,
  resolution: 256,
  cap: 18000,
  wind: 0.78,
  profile: 'mobile',
  overrides: {},
}
export const plants = new Map(speciesCatalog.map((item) => [item.name, item]))
export function settings(input) {
  const c = { ...defaults, ...input }
  if (!c.overrides || Array.isArray(c.overrides) || typeof c.overrides !== 'object')
    throw Error('Recipe overrides must be a JSON object.')
  if (!plants.has(c.species)) throw Error('Select an exact species from the list.')
  for (const [key, min, max] of [
    ['seed', 0, 999999],
    ['count', 1, 32],
    ['variation', 0, 30],
    ['cap', 2, triangleLimit],
  ]) {
    if (!Number.isInteger(c[key]) || c[key] < min || c[key] > max)
      throw Error(key + ' must be an integer from ' + min + ' to ' + max)
  }
  if (!['mobile', 'game'].includes(c.profile) || ![128, 256, 512].includes(c.resolution))
    throw Error('Invalid profile or resolution')
  if (!Number.isFinite(c.wind) || c.wind < 0 || c.wind > 2) throw Error('Wind must be between 0 and 2.')
  return c
}

// Each seed stands alone. Generating seed 415 directly reproduces member 3 of 413–415.
export function recipe(config, index) {
  const seed = (config.seed + index) % 1000000
  const base = { ...config.overrides, species: config.species, seed, resolution: config.resolution }
  const preset = rules(base)
  let state = seed
  function vary(value, strength = 1) {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return value * (1 + ((state / 2147483648 - 1) * strength * config.variation) / 100)
  }
  vary(1) // Mix neighboring seeds before drawing dimensions.
  if (plants.get(config.species).kind === 'tree') {
    const height = vary(preset.height)
    Object.assign(base, {
      height,
      radius: vary((preset.radius * height) / preset.height, 0.45),
      branches: Math.round(vary(preset.branches)),
      forks: Math.round(vary(preset.forks)),
      spread: vary(preset.spread),
      lift: vary(preset.lift),
      twist: vary(preset.twist),
      bend: vary(preset.bend),
      irregularity: vary(preset.irregularity),
    })
  }
  return base
}

export function generate(config, index = 0) {
  const tree = createTree(recipe(config, index))
  if (tree.recipe.species !== config.species) throw Error('Unexpected species fallback')
  return tree
}

export function nameFor(tree) {
  return (
    tree.recipe.species.normalize('NFKD').replace(/[^a-zA-Z0-9]+/g, '_') +
    '_' +
    String(tree.recipe.seed).padStart(6, '0')
  )
}

function stats(bytes, offset) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  return JSON.parse(
    new TextDecoder().decode(
      bytes.subarray(offset, offset + view.getUint32(offset === 8 ? 4 : 12, true)),
    ),
  )
}

// The native exporter splits oversized MeshParts. Also enforce a total budget,
// measured again on the final indexed GLB after hidden faces have been removed.
async function robloxLevels(tree, cap, save) {
  const levels = []
  let factor = 1
  if (tree.stats.triangles > cap) {
    const details = [Math.max(0.1, (96 * cap) / tree.stats.triangles)]
    factor = planTreeLODs(tree, { system: 'none', count: 1, details }).levels[0].factor
  }
  for (let attempt = 0; attempt < 22 && levels.length < 3; attempt++) {
    const model = factor === 1 ? tree : createMeshLOD(tree, factor)
    let mesh
    try {
      mesh = robloxMesh(model)
      const previous = levels.at(-1)?.triangles ?? Infinity
      if (mesh.triangles <= cap && mesh.triangles < previous) {
        const bytes = new Uint8Array(await glb(mesh))
        const doc = stats(bytes, 20)
        const parts = doc.meshes.map((m) =>
          m.primitives.reduce((sum, p) => sum + doc.accessors[p.indices].count / 3, 0),
        )
        const triangles = parts.reduce((a, b) => a + b, 0)
        if (
          !Number.isInteger(triangles) ||
          triangles < 1 ||
          triangles > cap ||
          parts.some((n) => n > triangleLimit)
        )
          throw Error('Invalid GLB triangle count')
        if (triangles < previous) {
          const file = nameFor(tree) + '_LOD' + levels.length + '.glb'
          save(file, bytes)
          levels.push({ file, triangles, parts, factor })
        }
      }
    } finally {
      mesh?.dispose()
      if (model !== tree) model.dispose()
    }
    if (factor <= 0.0001 || levels.at(-1)?.triangles <= 2) break
    factor = Math.max(0.0001, factor * (levels.length ? 0.32 : 0.75))
  }
  if (!levels.length)
    throw Error('No intact mesh fits ' + cap + ' triangles. Increase the cap or simplify the recipe.')
  return levels
}

export async function exportVariant(tree, config) {
  const name = nameFor(tree)
  const files = {}
  const lod = { profile: config.profile, count: 3, system: 'none', collision: 'trunk' }
  const ring = plants.get(config.species).kind === 'tree' ? captureRing(tree) : null
  const pack = enginePack(tree, lod, { strength: config.wind }, ring)
  const meta = stats(pack, 8)
  files['Godot/trees/' + name + '.treegen'] = pack
  files['Recipes/' + name + '.json'] = strToU8(JSON.stringify(plantProject(tree.recipe, lod), null, 2))
  const levels = await robloxLevels(tree, config.cap, (file, bytes) => {
    files['Roblox/' + name + '/' + file] = bytes
  })
  const report = {
    name,
    seed: tree.recipe.seed,
    sourceTriangles: tree.stats.triangles,
    heightMetres: meta.height,
    godot: meta.levels.map((l) => ({
      below: l.below,
      triangles: l.parts.reduce((n, p) => n + p.i / 3, 0),
    })),
    colliders: meta.capsules.length,
    ...(ring && { impostor: { views: 16, tile: 128, triangles: 2 } }),
    roblox: levels,
  }
  return { files, report }
}
