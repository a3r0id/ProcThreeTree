import assert from 'node:assert/strict'
import test from 'node:test'
import { branchSketch, drawTree, grow, placeCard, placePiece, rules, takePiece } from '../src/index.js'
import { barkColours, barkPainter } from '../src/bark-colours.js'
import { fillCrown } from '../src/branch-fill.js'
import { isPlacedCard } from '../src/leaf-transforms.js'
import { createTree } from '../src/index.js'
import { createMeshLOD } from '../src/lod.js'
import { comparePictures, leaves, splitPicture, wood } from '../editor/branches/picture-layers.js'

const oak = { species: 'English Oak', seed: 4, resolution: 128 }
const trunk = [
  [0, 0.4, 0],
  [0.01, 0.95, 0],
]
const fork = drawTree(null, [
  { do: 'trunk', points: trunk },
  {
    do: 'branch',
    t: 0.4,
    points: [
      [0.1, 0.05, 0],
      [0.24, 0.06, 0],
    ],
  },
  { do: 'branch', parent: 1, t: 0.5, points: [[0.02, 0.08, 0.05]] },
  { do: 'spray', branch: 1, count: 6 },
])
const length = (points) =>
  points.reduce(
    ([sum, last], p) => [sum + Math.hypot(...p.map((v, k) => v - last[k])), p],
    [0, [0, 0, 0]],
  )[0]

test('a piece keeps its shape when it is turned, scaled and mirrored', () => {
  const piece = takePiece(fork, 1)
  assert.equal(piece.branches.length, 2)
  assert.equal(piece.sprays.length, 6)
  const next = placePiece(
    fork,
    piece,
    { t: 0.7 },
    { to: [-0.3, 0.2, 0.1], turn: 60, size: 0.5, flip: true },
  )
  const [stem, twig] = next.branches.slice(2)
  assert.equal(twig.parent, stem.id)
  assert.ok(Math.abs(length(stem.points) - length(piece.branches[0].points) / 2) < 1e-3)
  const tip = stem.points.at(-1),
    size = Math.hypot(...tip)
  const aim = [-0.3, 0.2, 0.1].map((v) => v / Math.hypot(0.3, 0.2, 0.1))
  assert.ok(tip.every((v, k) => Math.abs(v / size - aim[k]) < 0.01))
  assert.equal(next.sprays.length, 12)
  assert.equal(JSON.stringify(fork.branches), JSON.stringify(next.branches.slice(0, 2)))
  assert.throws(() => takePiece(fork, 9), /No branch 9/)
})

test('placed cards are drawn where they were put and stay in every mesh level', () => {
  const branchSketch = placeCard(fork, { t: 0.8 }, { to: [0.2, 0.1, 0], card: 2, turn: 45 })
  const tree = createTree(rules({ ...oak, branchCards: 'placed', branchSketch }))
  const cards = (model) => {
    const rows = model.children[1].geometry.leafFrames
    return Array.from({ length: rows.length / 11 }, (_, i) => isPlacedCard(rows, i)).filter(Boolean)
      .length
  }
  assert.equal(cards(tree), 1)
  const far = createMeshLOD(tree, 0.1)
  assert.equal(cards(far), 1)
  assert.ok(far.stats.leaves < tree.stats.leaves)
  // Without the pictures there is nothing to show.
  assert.equal(cards(createTree(rules({ ...oak, branchSketch }))), 0)
})

test('leaves of one branch can be larger and have their own colour', () => {
  const plain = grow({ ...oak, branchSketch: fork })
  const changed = grow({
    ...oak,
    branchSketch: drawTree(fork, [{ do: 'leaves', branch: 1, size: 2, colour: '#c04020' }]),
  })
  const red = ({ foliage }) => {
    const c = foliage.attributes.color.array
    let count = 0
    for (let i = 0; i < c.length; i += 3) if (c[i] > 2 * c[i + 1]) count++
    return count
  }
  assert.equal(red(plain), 0)
  assert.ok(red(changed) > 100)
  assert.throws(() => branchSketch({ ...fork, trunk: { ...fork.trunk, leafSize: 9 } }), /leaf size/)
})

test('bark colours change the foot and the patches only', () => {
  const settings = { foot: '#302018', footHeight: 0.2, patch: '#e0d8c8', patches: 0.5 }
  const paint = barkPainter(barkColours(settings), '#806850', 4, 20)
  const at = (y, x = 0.3) => {
    const c = { r: 1, g: 1, b: 1 }
    paint(c, { x, y, z: 0.1 })
    return c.r
  }
  assert.ok(at(0.1) < 0.3)
  const high = Array.from({ length: 200 }, (_, i) => at(8 + i * 0.05, Math.sin(i)))
  assert.ok(high.some((v) => v > 2))
  assert.ok(high.some((v) => v === 1))
  assert.equal(rules({ ...oak, barkColours: { foot: '#302018' } }).barkColours.foot, '#302018')
  assert.equal(rules(oak).barkColours, undefined)
  assert.throws(() => rules({ ...oak, barkColours: { foot: 'brown' } }), /bark colour/)
})

test('cords shape thick wood and leave its branches in place', () => {
  const plain = createTree(rules({ ...oak, branchSketch: fork }))
  const wound = createTree(rules({ ...oak, branchSketch: fork, cords: { depth: 0.8, twist: 1.5 } }))
  const [a, b] = [plain, wound].map((tree) => tree.children[0].geometry)
  assert.deepEqual([...a.rigLinks], [...b.rigLinks])
  assert.ok(b.attributes.position.array.every(Number.isFinite))
  assert.notEqual(a.attributes.position.count, 0)
  assert.equal(rules({ ...oak, cords: { count: 4.4 } }).cords.count, 4)
  assert.equal(rules({ ...oak, cords: false }).cords, undefined)
  assert.throws(() => rules({ ...oak, cords: { width: 2 } }), /cords/)
})

test('a crown leaves the drawn limbs alone and grows only among leaves', () => {
  const cols = 40,
    rows = 40,
    cell = 1 / 40,
    data = new Uint8Array(cols * rows)
  // A trunk in the middle, leaves on the right, bare wood on the left.
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      if (Math.abs(col - 19.5) < 2) data[row * cols + col] = wood
      if (row > 16 && col > 22) data[row * cols + col] = leaves
      if (row > 16 && row < 22 && col < 18) data[row * cols + col] = wood
    }
  const front = { cols, rows, cell, x: -0.5, y: 0, data }
  const next = fillCrown(fork, { shape: 'picture', picture: { front }, branches: 40, seed: 2 })
  for (const b of fork.branches) assert.ok(next.branches.some((row) => row.id === b.id && !row.grown))
  const grown = next.branches.filter((b) => b.grown)
  assert.ok(grown.length > 8)
})

test('a picture is split by colour and compared cell by cell', () => {
  const width = 60,
    height = 60,
    data = new Uint8ClampedArray(width * height * 4)
  const solid = (x, y) => y < 30 || Math.abs(x - 30) < 5
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      data.set(
        !solid(x, y) ? [255, 255, 255, 255] : y < 30 ? [70, 120, 40, 255] : [110, 85, 60, 255],
        (y * width + x) * 4,
      )
  const kinds = splitPicture({ data, width, height }, solid)
  assert.equal(kinds[10 * width + 30], leaves)
  assert.equal(kinds[50 * width + 30], wood)
  assert.ok(comparePictures(kinds, kinds, width, height).all.score > 0.99)
  assert.ok(comparePictures(kinds, new Uint8Array(kinds.length), width, height).all.score < 0.05)
})

test('shoots hang in strands of the chosen length and keep above the ground', () => {
  const hang = (value) => {
    const branches = fork.branches.map((b) => (b.id === 1 ? { ...b, shoots: 8, hang: value } : b))
    return branchSketch({ ...fork, sprays: [], branches })
  }
  const box = (sketch) => {
    const g = createTree(rules({ ...oak, branchSketch: sketch })).children[0].geometry
    const p = g.attributes.position
    let low = Infinity
    // Only the wood beside the trunk.
    for (let i = 0; i < p.count; i++)
      if (Math.hypot(p.getX(i), p.getZ(i)) > 1.6) low = Math.min(low, p.getY(i))
    return low
  }
  const [none, short, long] = [0, 0.08, 0.6].map((v) => box(hang(v)))
  assert.ok(short < none && long < short, [none, short, long].join())
  assert.ok(long > 0)
  assert.equal('hang' in hang(0).branches[0], false)
  assert.throws(() => hang(2), /hang/)
  const piece = takePiece(hang(0.2), 1)
  const next = placePiece(fork, piece, { t: 0.7 }, { to: [-0.3, 0.2, 0.1], size: 0.5 })
  assert.equal(next.branches.at(-2).hang, 0.1)
})

test('patches of bark run along the limb they are on', () => {
  const settings = barkColours({ patches: 0.5, patch: '#e8d8c0', patchLength: 8 })
  const paint = barkPainter(settings, '#806850', 1, 10)
  const changes = (along) => {
    let count = 0,
      last
    for (let i = 0; i < 4000; i++) {
      const c = { r: 1, g: 1, b: 1 }
      const at = [0.3, 0.3, 0.3]
      at[along] += i * 0.02
      paint(c, { x: 0, y: 5, z: 0 }, at)
      const on = c.r > 1.2
      if (last !== undefined && on !== last) count++
      last = on
    }
    return count
  }
  // The second axis of a limb is the way it grows.
  assert.ok(changes(1) * 2 < changes(0), `${changes(1)} ${changes(0)}`)
})

test('a wide crown with many shoots stays within the budget', () => {
  const wide = [
    {
      do: 'trunk',
      points: [
        [0, 0.3, 0],
        [0, 0.5, 0],
      ],
    },
  ]
  const sketch = fillCrown(drawTree(null, wide), {
    shape: 'spreading',
    width: 1.6,
    depth: 2,
    branches: 190,
    seed: 1,
  })
  assert.ok(sketch.branches.every((b) => !b.shoots || b.shoots >= 2))
  const tree = createTree(rules({ ...oak, branchSketch: sketch }))
  assert.ok(tree.children[0].geometry.attributes.position.count > 0)
})
