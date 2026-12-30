import test from 'node:test'
import assert from 'node:assert/strict'
import { generate, settings, recipe } from '../grove/core.js'
import { enginePack } from '../editor/engine-pack.js'

test('seed-only variations change wood geometry, even at fixed dimensions', () => {
  const input = settings({ resolution: 128, variation: 0 })
  const a = generate(input)
  const b = generate(input, 1)
  assert.equal(a.recipe.branches, b.recipe.branches)
  assert.equal(a.recipe.height, b.recipe.height)
  const wood = (t) => t.children[0].geometry.attributes.position.array
  assert.notDeepEqual(wood(a), wood(b))
  a.dispose()
  b.dispose()
})
test('standalone regeneration matches the batch member byte for byte', () => {
  const c = settings({ resolution: 128, seed: 413 })
  const a = generate(c, 1),
    b = generate({ ...c, seed: 414 })
  const lod = { profile: 'mobile', count: 3, system: 'none', collision: 'trunk' }
  assert.deepEqual(enginePack(a, lod), enginePack(b, lod))
  a.dispose()
  b.dispose()
})
test('reject silent fallback and unsafe caps, wrap consecutive seeds', () => {
  assert.throws(() => settings({ species: 'Unknown oak' }))
  assert.throws(() => settings({ cap: 20001 }))
  assert.equal(recipe(settings({ seed: 999999 }), 1).seed, 0)
})
