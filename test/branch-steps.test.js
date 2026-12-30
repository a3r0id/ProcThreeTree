import assert from 'node:assert/strict'
import test from 'node:test'
import { branchSketch, createTree, crownShapes, drawTree, fillCrown, grow, rules } from '../src/index.js'
import { crownDefaults } from '../src/branch-fill.js'
import { branchLimit, sprayLimit } from '../src/branch-sketch.js'
import { linked } from '../src/branch-symmetry.js'
import { scaffold } from '../editor/branches/space.js'

const oak = { species: 'English Oak', seed: 4, resolution: 128 }
const trunk = [
  [0.02, 0.3, 0],
  [-0.02, 0.6, 0.01],
  [0, 0.92, 0],
]
const arm = [
  [0.15, 0.06, 0.02],
  [0.3, 0.16, 0.05],
]
const near = (a, b, e = 2e-4) =>
  a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < e, `${a} is not ${b}`))
// Tips of all strokes in tree height units, following their parents.
function tips(sketch) {
  const { wood } = grow({ ...rules(oak), branchSketch: sketch })
  const { height } = wood.branchLayout
  return [...scaffold(wood).handles.values()].map((a) => a.line.at(-1).clone().divideScalar(height))
}

test('mirroring and fanning place whole forks around their stem', () => {
  const upright = [[0, 0.9, 0]]
  const pair = drawTree(null, [
    { do: 'trunk', points: upright },
    { do: 'branch', t: 0.5, points: arm, mode: 'mirror' },
  ])
  assert.equal(pair.branches.length, 2)
  // The mirror image lies on the other side at the same height.
  near(pair.branches[1].points.at(-1), [-0.3, 0.16, -0.05])
  for (const [count, angle, step] of [
    [5, 360, 72],
    [4, 90, 30],
  ]) {
    const { branches } = drawTree(null, [
      { do: 'trunk', points: upright },
      { do: 'branch', t: 0.5, points: arm, mode: 'fan', count, angle },
    ])
    assert.equal(branches.length, count)
    const turns = branches
      .map(({ points }) => (Math.atan2(points[1][2], points[1][0]) * 180) / Math.PI)
      .sort((a, b) => a - b)
    for (let i = 1; i < count; i++) assert.ok(Math.abs(turns[i] - turns[i - 1] - step) < 0.1)
    for (const { points } of branches) assert.ok(Math.abs(points[1][1] - 0.16) < 1e-4)
  }
})

test('linked copies follow edits and new twigs until they are unlinked', () => {
  let sketch = drawTree(null, [
    { do: 'trunk', points: [[0, 0.9, 0]] },
    { do: 'branch', t: 0.5, points: arm, mode: 'fan', count: 3 },
    { do: 'branch', parent: 2, t: 0.6, points: [[0.05, 0.1, 0]] },
  ])
  assert.equal(sketch.branches.length, 6)
  assert.deepEqual(new Set(sketch.branches.slice(3).map((b) => b.parent)), new Set([1, 2, 3]))
  assert.equal(linked(sketch, 5).length, 2)
  sketch = drawTree(sketch, [{ do: 'change', branch: 3, width: 2, points: [[0, 0.2, 0.2]] }])
  for (const id of [1, 2, 3]) {
    const [x, y, z] = sketch.branches[id - 1].points[0]
    assert.equal(sketch.branches[id - 1].width, 2)
    near([Math.hypot(x, z), y], [0.2, 0.2])
  }
  sketch = drawTree(sketch, [
    { do: 'unlink', branch: 1 },
    { do: 'change', branch: 1, width: 0.5 },
  ])
  assert.deepEqual(
    sketch.branches.slice(0, 3).map((b) => b.width),
    [0.5, 2, 2],
  )
  // A copy outlives its original.
  const cut = drawTree(null, [
    { do: 'trunk', points: [[0, 0.9, 0]] },
    { do: 'branch', t: 0.5, points: arm, mode: 'mirror' },
    { do: 'cut', branch: 1 },
  ])
  assert.deepEqual([cut.branches.length, cut.branches[0].copy], [1, undefined])
})

test('every crown shape fills its outline with drawn branches', () => {
  for (const shape of crownShapes) {
    const { width, from } = crownDefaults[shape]
    const sketch = branchSketch(fillCrown(null, { shape, seed: 5 }))
    assert.ok(sketch.branches.length > 35 && sketch.branches.length <= 60, shape)
    assert.deepEqual(sketch, branchSketch(fillCrown(null, { shape, seed: 5 })), 'Same seed')
    const all = tips(sketch).slice(1)
    const wide = Math.max(...all.map((p) => Math.hypot(p.x, p.z)))
    assert.ok(wide < width / 2 + 0.06 && wide > (width / 2) * 0.7, `${shape} is ${wide} wide`)
    assert.ok(Math.min(...all.map((p) => p.y)) > from - 0.08, shape)
    assert.ok(Math.max(...tips(sketch).map((p) => p.y)) > 0.8, shape)
  }
  const { branches } = fillCrown(null, { shape: 'column', lean: 0.5, branches: 20 })
  assert.ok(branches.length <= 20)
  assert.throws(() => fillCrown(null, { shape: 'star' }), /crown shape/)
  assert.throws(() => fillCrown(null, { width: 9 }), /width/)
})

test('a crown keeps the drawn trunk and grows around it', () => {
  const drawn = {
    trunk: {
      points: [
        [0.2, 0.4, 0],
        [0.3, 0.8, 0],
      ],
    },
    branches: [],
  }
  const sketch = branchSketch(fillCrown(branchSketch(drawn), { shape: 'round' }))
  assert.deepEqual(sketch.trunk.points, drawn.trunk.points)
  const all = tips(sketch).slice(1)
  assert.ok(Math.abs(all.reduce((sum, p) => sum + p.x, 0) / all.length - 0.27) < 0.08)
  const bare = createTree({ ...oak, branchSketch: fillCrown(null, { shape: 'vase', foliage: 0 }) })
  assert.equal(bare.stats.leaves, 0)
  assert.ok(bare.stats.triangles > 20000)
  bare.dispose()
})

test('two pictures give the crown its width and its depth', () => {
  // A trunk with two separate pads, the lower one on the left. Seen from the
  // side the tree is half as deep.
  const grid = (narrow) => {
    const cell = 0.01,
      cols = 120,
      rows = 100
    const data = new Uint8Array(cols * rows)
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const x = (c + 0.5) * cell - 0.6,
          y = (r + 0.5) * cell
        const pad = (mx, my, w, h) => ((x - mx) / (w * narrow)) ** 2 + ((y - my) / h) ** 2 < 1
        const low = narrow === 1 ? -0.3 : 0
        data[r * cols + c] =
          Math.abs(x) < 0.03 && y < 0.8
            ? 1
            : pad(low, 0.5, 0.25, 0.08) || pad(0.1 * (narrow === 1), 0.85, 0.35, 0.12)
              ? 1
              : 0
      }
    return { cols, rows, cell, x: -0.6, y: 0, data }
  }
  const sketch = branchSketch(
    fillCrown(null, { picture: { front: grid(1), side: grid(0.5) }, branches: 80 }),
  )
  const all = tips(sketch).slice(1)
  assert.ok(all.length > 20)
  assert.ok(
    all.some((p) => p.x < -0.42 && Math.abs(p.y - 0.5) < 0.1),
    'Lower pad',
  )
  assert.ok(
    all.some((p) => p.x > 0.3 && p.y > 0.75),
    'Upper pad',
  )
  assert.deepEqual(
    all.filter((p) => p.y > 0.62 && p.y < 0.7).map((p) => p.toArray()),
    [],
    'Gap between the pads',
  )
  assert.ok(Math.max(...all.map((p) => Math.abs(p.z))) < 0.22, 'Depth from the side picture')
  assert.throws(
    () => fillCrown(null, { picture: { front: { ...grid(1), data: new Uint8Array(12000) } } }),
    /no tree/,
  )
})

test('sprayed shoots stay on their stems and never move an attachment', () => {
  const base = drawTree(null, [
    { do: 'trunk', points: trunk },
    { do: 'branch', t: 0.5, points: arm, shoots: 4 },
    { do: 'branch', parent: 1, t: 0.5, points: [[0.05, 0.1, 0]] },
  ])
  const sprayed = drawTree(base, [
    { do: 'spray', branch: 1, count: 30 },
    { do: 'spray', from: 0.7, count: 20, bare: true },
  ])
  assert.equal(sprayed.sprays.length, 50)
  const plain = grow({ ...oak, branchSketch: base }),
    leafy = grow({ ...oak, branchSketch: sprayed })
  assert.ok(leafy.leaves > plain.leaves)
  const [a, b] = [plain, leafy].map(({ wood }) => scaffold(wood))
  // Shoots are no hosts, so the skeleton that strokes attach to is unchanged.
  assert.equal(a.limbs.length, b.limbs.length)
  a.limbs.forEach((limb, i) => assert.deepEqual(limb.line, b.limbs[i].line))
  // Erasing one shoot leaves the leaves of its neighbours alone.
  const wood = drawTree(base, [{ do: 'spray', branch: 1, count: 30, bare: true }])
  assert.equal(grow({ ...oak, branchSketch: wood }).leaves, plain.leaves)
  assert.deepEqual(drawTree(sprayed, [{ do: 'cut', branch: 1 }]).sprays.length, 20)
  assert.equal(drawTree(sprayed, [{ do: 'erase' }]).sprays, undefined)
  const copied = drawTree(sprayed, [{ do: 'copy', branch: 1, mode: 'mirror' }])
  assert.equal(copied.sprays.length, 80)
  const none = drawTree(sprayed, [{ do: 'leaves', amount: 0 }])
  assert.equal(grow({ ...oak, branchSketch: none }).leaves, 0)
  // A spray on a generated tree is kept without any drawn stroke.
  assert.equal(
    rules({ ...oak, branchSketch: drawTree(null, [{ do: 'spray', count: 3 }]) }).branchSketch.sprays
      .length,
    3,
  )
  assert.throws(
    () =>
      drawTree(null, [
        { do: 'spray', count: sprayLimit },
        { do: 'spray', count: 1 },
      ]),
    /Step 2.*spray count/,
  )
})

test('steps report what is wrong and leave the drawing alone', () => {
  const sketch = drawTree(null, [{ do: 'trunk', points: trunk }])
  const before = JSON.stringify(sketch)
  for (const [steps, message] of [
    [[], /1 to 200/],
    [[{ do: 'paint' }], /Step 1: Unknown step paint/],
    [[{ do: 'cut', branch: 3 }], /No branch 3/],
    [[{ do: 'branch', t: 0.5, points: arm, colour: 1 }], /Unknown value colour/],
    [[{ do: 'branch', parent: 8, t: 0.5, points: arm }], /No branch 8/],
    [[{ do: 'crown', shape: 'picture' }], /reference picture/],
    [[{ do: 'branch', t: 0.5, points: arm, mode: 'fan', count: 40 }], /count/],
  ])
    assert.throws(() => drawTree(sketch, steps), message)
  const many = Array.from({ length: branchLimit / 12 }, (_, i) => ({
    do: 'branch',
    t: 0.05 * (i + 1),
    points: arm,
    mode: 'fan',
    count: 12,
  }))
  const full = drawTree(sketch, many)
  assert.equal(full.branches.length, branchLimit)
  assert.throws(() => drawTree(full, [{ do: 'copy', branch: 1 }]), /Not enough room/)
  assert.equal(JSON.stringify(sketch), before)
})
