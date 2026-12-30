import assert from 'node:assert/strict'
import test from 'node:test'
import {
  addKnot,
  closest,
  curvePoints,
  fitKnots,
  handles,
  knotLimit,
  moveKnot,
  removeKnot,
  setKind,
  setLock,
  turnKnots,
} from '../src/branch-curve.js'
import { branchSketch, pointLimit } from '../src/branch-sketch.js'

const bow = Array.from({ length: 20 }, (_, i) => {
  const t = (i + 1) / 20
  return [0.4 * t, 0.3 * Math.sin(2.5 * t), 0.1 * t * t].map((v) => Math.round(v * 1e5) / 1e5)
})
const near = (a, b, tolerance = 2e-5) =>
  assert.ok(Math.hypot(...a.map((v, i) => v - b[i])) < tolerance, a + ' is not ' + b)
const gap = (points, knots) => Math.max(...points.map((p) => closest(knots, p).distance))
const line = (knot) => {
  const [a, b] = [knot.in, knot.out].map((v) => v.map((x) => x / Math.hypot(...v)))
  return a.reduce((sum, v, i) => sum + v * b[i], 0)
}

test('knots follow a drawn stroke and stay among its points', () => {
  const knots = fitKnots(bow)
  assert.ok(knots.length >= 3 && knots.length <= 8)
  assert.ok(gap(bow, knots) <= 0.004)
  const points = curvePoints(knots, pointLimit)
  assert.ok(points.length >= 5 && points.length <= pointLimit)
  for (const { p } of knots.slice(1)) assert.ok(points.some((q) => q.every((v, i) => v === p[i])))
  assert.equal(fitKnots([[0, 1, 0]]).length, 2)
  // A stroke with every knot in use still fits the limit.
  const many = Array.from({ length: knotLimit }, (_, i) => ({ p: [0.02 * i, i % 2 ? 0.3 : 0, 0] }))
  assert.ok(curvePoints(many, pointLimit).length <= pointLimit)
})

test('one knot moves alone, even the tip', () => {
  const knots = fitKnots(bow)
  for (const k of [1, knots.length - 1]) {
    const moved = moveKnot(knots, { k }, [0.1, -0.05, 0.02])
    moved.forEach(({ p }, i) =>
      near(p, i === k ? knots[k].p.map((v, n) => v + [0.1, -0.05, 0.02][n]) : knots[i].p),
    )
  }
})

test('a pull on the curve follows the pointer and leaves the knots in place', () => {
  const knots = fitKnots(bow)
  for (const u of [0.2, 0.5, 0.8]) {
    const spot = addKnot(knots, 1, u)[2].p
    const moved = moveKnot(knots, { i: 1, u }, [0, 0.04, 0.02])
    assert.ok(closest(moved, [spot[0], spot[1] + 0.04, spot[2] + 0.02]).distance < 0.0005)
    moved.forEach(({ p }, i) => near(p, knots[i].p))
  }
})

test('handles are automatic, on one line or free', () => {
  const knots = fitKnots(bow)
  const smooth = moveKnot(knots, { k: 1, side: 'out' }, [0, 0.1, 0])
  assert.equal(smooth[1].kind, 'smooth')
  assert.ok(line(smooth[1]) < -0.9999)
  const corner = moveKnot(setKind(knots, 1, 'free'), { k: 1, side: 'out' }, [0, 0.1, 0])
  near(corner[1].in, handles(knots)[1].in)
  assert.ok(line(corner[1]) > -0.99)
  assert.ok(line(setKind(corner, 1, 'smooth')[1]) < -0.9999)
  assert.deepEqual(setKind(corner, 1, 'auto'), knots)
})

test('both ends have one handle, chosen or not', () => {
  let knots = fitKnots(bow)
  const last = knots.length - 1
  const sides = () => [0, last].map((k) => Object.keys(handles(knots)[k]).join())
  assert.deepEqual(sides(), ['out', 'in'])
  for (const kind of ['smooth', 'free']) {
    knots = setKind(setKind(knots, 0, kind), last, kind)
    assert.deepEqual(sides(), ['out', 'in'])
  }
})

test('a locked knot keeps its place and its handles', () => {
  const locked = setLock(fitKnots(bow), 1, true)
  for (const moved of [
    moveKnot(locked, { k: 2 }, [0.1, 0.1, 0]),
    moveKnot(locked, { i: 1, u: 0.3 }, [0.1, 0.1, 0]),
    moveKnot(locked, { i: 0, u: 0.6 }, [0.1, 0.1, 0]),
  ]) {
    assert.deepEqual(moved[1], locked[1])
    assert.notDeepEqual(moved, locked)
  }
  const both = setLock(locked, 2, true)
  assert.equal(moveKnot(both, { i: 1, u: 0.5 }, [1, 0, 0]), both)
  assert.equal(setLock(locked, 1, false)[1].lock, undefined)
})

test('add and remove points without losing the shape', () => {
  const knots = setKind(fitKnots(bow), 1, 'free')
  const before = curvePoints(knots, pointLimit)
  const added = addKnot(knots, 1, 0.4)
  assert.equal(added.length, knots.length + 1)
  assert.ok(gap(before, added) < 0.0002)
  assert.equal(removeKnot(added, 2).length, knots.length)
})

test('a recipe checks knots and derives the points from them', () => {
  const knots = setLock(setKind(fitKnots(bow), 1, 'free'), 2, true)
  const recipe = (stroke) => ({ branches: [{ id: 1, parent: 0, path: [], t: 0.4, ...stroke }] })
  const clean = branchSketch(recipe({ knots, points: [[1, 1, 1]] }))
  assert.deepEqual(clean.branches[0].points, curvePoints(knots, pointLimit))
  assert.deepEqual(clean.branches[0].knots, knots)
  assert.deepEqual(branchSketch(JSON.parse(JSON.stringify(clean))), clean)
  assert.equal(branchSketch(recipe({ points: bow })).branches[0].knots, undefined)
  for (const wrong of [
    [],
    [{ p: [0, 0, 0] }],
    [{ p: [0.1, 0, 0] }, { p: [1, 0, 0] }],
    [{ p: [0, 0, 0] }, { p: [NaN, 0, 0] }],
    [{ p: [0, 0, 0] }, { p: [1, 0, 0], kind: 'odd' }],
    [{ p: [0, 0, 0] }, { p: [1, 0, 0], kind: 'smooth' }],
    Array.from({ length: knotLimit + 1 }, (_, i) => ({ p: [i / 10, 0, 0] })),
  ])
    assert.throws(() => branchSketch(recipe({ knots: wrong })), /Invalid branch sketch/)
  near(turnKnots(knots, ([x, y, z]) => [-x, y, -z])[1].p, [
    -knots[1].p[0],
    knots[1].p[1],
    -knots[1].p[2],
  ])
})
