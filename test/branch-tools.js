// Real mouse strokes with symmetry, spray and crown shapes, and the same tools
// through WebMCP. Run after npm run build, with CHROME set to Chromium.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { delimiter, isAbsolute, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'

const chrome = process.env.CHROME || 'chromium'
const executablePath = isAbsolute(chrome)
  ? chrome
  : process.env.PATH.split(delimiter)
      .map((dir) => join(dir, chrome))
      .find(existsSync)
if (!executablePath) throw Error('Set CHROME to a Chromium executable')
const browser = await chromium.launch({
  executablePath,
  args: ['--enable-unsafe-swiftshader', '--use-angle=' + (process.env.BRANCH_ANGLE || 'swiftshader')],
})
const errors = []
try {
  const p = await browser.newPage({
    viewport: { width: 1512, height: 932 },
    offline: true,
    reducedMotion: 'reduce',
  })
  p.setDefaultTimeout(30000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 500))
  })
  const out = 'dist/test/branches'
  mkdirSync(out, { recursive: true })
  const wait = () =>
    p.waitForFunction(() => document.getElementById('busy').hidden && !document.body.inert)
  const call = (name, args = {}) =>
    p.evaluate(([name, arg]) => window.treeGenStudio.call('treegen_' + name, arg), [name, args])
  const sketch = async () => (await call('state')).model.branchSketch
  // Opens the tab of a control first, as a person would.
  const reveal = (selector) =>
    p.evaluate((selector) => {
      const name = document.querySelector(selector)?.closest('.pencilSection[data-tab]')?.dataset.tab
      if (name) document.querySelector(`#pencilTabs [data-tab=${name}][aria-selected=false]`)?.click()
    }, selector)
  const button = async (selector) => {
    await reveal(selector)
    await p.locator(selector).click()
    await wait()
  }
  const press = async (key) => {
    await p.keyboard.press(key)
    await wait()
  }
  const slide = async (id, value) => {
    await reveal('#' + id)
    await p.locator('#' + id).evaluate((input, value) => {
      input.value = value
      input.dispatchEvent(new Event('input'))
      input.dispatchEvent(new Event('change'))
    }, value)
    await wait()
  }
  const shot = (name) => p.screenshot({ path: out + '/' + name + '.png' })
  async function stroke(...points) {
    const rect = await p.locator('#viewport canvas[data-engine]').boundingBox()
    const at = ([x, y]) => [rect.x + x * rect.width, rect.y + y * rect.height]
    await p.mouse.move(...at(points[0]))
    await p.mouse.down()
    for (const point of points.slice(1)) await p.mouse.move(...at(point), { steps: 8 })
    await p.mouse.up()
    await wait()
  }
  await p.goto(
    pathToFileURL(resolve('dist/TreeGen.html')).href + '?species=English+Oak&seed=42&view=draw&ground',
  )
  await p.locator('#pencilBar').waitFor()
  await wait()

  // A trunk that grows its own crown, and the handles on that crown.
  await button('#pencilAuto')
  await stroke([0.5, 0.82], [0.5, 0.58], [0.5, 0.21])
  let now = await sketch()
  assert.deepEqual([now.trunk.shoots, now.trunk.foliage], [12, 1])
  await button('[data-branch="0"]')
  await shot('crown-handles')
  const before = now.trunk
  const lift = await p.evaluate(() => {
    // The right handle is the widest green dot of the outline.
    const ink = document.getElementById('branchInk'),
      { data, width, height } = ink.getContext('2d').getImageData(0, 0, ink.width, ink.height)
    let spot = [0, 0]
    for (let y = 0; y < height; y++)
      for (let x = width - 1; x > spot[0]; x--) {
        const i = (y * width + x) * 4
        if (data[i] === 134 && data[i + 1] === 201 && data[i + 2] === 102) spot = [x, y]
      }
    return [spot[0] / width - 0.004, spot[1] / height]
  })
  await stroke(lift, [lift[0] + 0.06, lift[1] + 0.1])
  now = await sketch()
  assert.ok(now.trunk.reach > before.reach + 0.1, 'Wider crown')
  assert.ok(now.trunk.from < 0.3, 'Lower crown')
  await press('Control+z')
  assert.deepEqual((await sketch()).trunk, before)
  await button('#pencilCrown')
  await button('#pencilDeselect')

  // One stroke draws a branch and its mirror image. Edits reach both.
  await button('[data-brush="bare"]')
  await button('[data-mode="mirror"]')
  await stroke([0.5, 0.5], [0.6, 0.44], [0.68, 0.36])
  now = await sketch()
  assert.equal(now.branches.length, 2)
  const ends = now.branches.map((b) => b.points.at(-1))
  assert.ok(ends[0][0] > 0.1 && Math.abs(ends[0][0] + ends[1][0]) < 0.02, 'Mirrored: ' + ends)
  await stroke([0.6, 0.44], [0.62, 0.34])
  now = await sketch()
  assert.deepEqual(
    now.branches.slice(2).map((b) => b.parent),
    [1, 2],
  )
  await button('[data-branch="1"]')
  await slide('pencil-width', 2)
  assert.deepEqual((await sketch()).branches.map((b) => b.width).slice(0, 2), [2, 2])
  await button('#pencilUnlink')
  await slide('pencil-width', 1)
  assert.deepEqual((await sketch()).branches.map((b) => b.width).slice(0, 2), [1, 2])
  await button('#pencilDeselect')
  await button('[data-mode="fan"]')
  await slide('pencilCopies', 5)
  await slide('pencilAngle', 360)
  await stroke([0.5, 0.34], [0.56, 0.31], [0.6, 0.26])
  now = await sketch()
  assert.equal(now.branches.length, 9)
  await button('[data-mode="off"]')
  await shot('symmetry')

  // Spray leaves, spray bare twigs, erase, and undo in single steps.
  const leaves = async () =>
    (await call('sketch')) && p.evaluate(() => document.body.innerText.match(/([\d,]+) leaves/)?.[1])
  await press('s')
  assert.equal(await p.locator('#pencilSpray').getAttribute('aria-pressed'), 'true')
  await stroke([0.6, 0.44], [0.64, 0.41], [0.68, 0.36])
  const green = (await sketch()).sprays
  assert.ok(green.length >= 6 && green.every((d) => !d.bare), 'Sprayed ' + green?.length)
  assert.notEqual(await leaves(), '0')
  await button('[data-spray="twigs"]')
  await stroke([0.4, 0.44], [0.36, 0.41], [0.32, 0.36])
  const both = (await sketch()).sprays
  assert.ok(both.length > green.length && both.slice(green.length).every((d) => d.bare))
  await shot('spray')
  await button('[data-spray="erase"]')
  await stroke([0.4, 0.44], [0.36, 0.41], [0.32, 0.36], [0.3, 0.34])
  const rest = (await sketch()).sprays
  assert.ok(rest.length < both.length && rest.length >= green.length - 4, 'Erased to ' + rest.length)
  assert.equal((await sketch()).branches.length, 9, 'Branches stay')
  await press('Control+z')
  assert.deepEqual((await sketch()).sprays, both)
  await button('#pencilUnspray')
  assert.equal((await sketch()).sprays, undefined)
  await press('b')

  // Crown shapes keep the drawn trunk. Sliders regrow until a branch is edited.
  const { trunk, branches: limbs } = await sketch()
  await button('[data-stencil="umbrella"]')
  now = await sketch()
  assert.ok(now.branches.length > 30)
  assert.deepEqual(now.trunk.points, trunk.points)
  await shot('crown-umbrella')
  await slide('stencil-branches', 24)
  now = await sketch()
  assert.ok(now.branches.length <= 24 + limbs.length)
  for (const { id } of limbs)
    assert.ok(
      now.branches.some((b) => b.id === id && !b.grown),
      'Limb ' + id,
    )
  const shape = (await sketch()).branches.map((b) => b.points)
  await button('[data-foliage="0"]')
  now = await sketch()
  assert.ok(
    now.branches.every((b) => b.foliage === 0),
    'Branches only',
  )
  assert.deepEqual(
    now.branches.map((b) => b.points),
    shape,
  )
  await button('[data-branch="1"]')
  await slide('pencil-width', 1.5)
  const edited = await sketch()
  await slide('stencil-width', 0.6)
  assert.deepEqual(await sketch(), edited, 'Sliders leave edited branches alone')
  await button('#pencilRegrow')
  assert.notDeepEqual(await sketch(), edited)
  await button('#pencilDone')

  // The same tools for agents, with two pictures.
  const picture = (wide) =>
    p.evaluate((wide) => {
      const c = Object.assign(document.createElement('canvas'), { width: 300, height: 300 })
      const g = c.getContext('2d')
      g.fillStyle = '#fff'
      g.fillRect(0, 0, 300, 300)
      g.fillStyle = '#5a4030'
      g.fillRect(143, 100, 14, 190)
      g.fillStyle = '#263'
      g.beginPath()
      g.ellipse(150, 90, wide, 70, 0, 0, 7)
      g.fill()
      return c.toDataURL('image/png')
    }, wide)
  assert.deepEqual(await call('reference', { front: await picture(130), side: await picture(60) }), {
    pictures: ['front', 'side'],
  })
  const drawn = await call('draw', {
    steps: [{ do: 'clear' }, { do: 'crown', shape: 'picture', branches: 40 }],
  })
  assert.ok(drawn.branches.length > 12 && drawn.leaves > 1000)
  await wait()
  const read = await call('sketch')
  assert.deepEqual(
    [read.drawable, read.pictures.length, read.branches.length],
    [true, 2, drawn.branches.length],
  )
  await assert.rejects(call('draw', { steps: [{ do: 'cut', branch: 999 }] }), /No branch 999/)
  assert.equal((await call('sketch')).branches.length, drawn.branches.length)
  await call('history', { action: 'undo' })
  await wait()
  assert.notEqual((await call('sketch')).branches.length, drawn.branches.length)
  await p.locator('#drawBranches').click()
  await p.locator('#pencilBar').waitFor()
  const last = JSON.stringify(await sketch())
  await button('[data-stencil="picture"]')
  await p.waitForFunction(async (last) => {
    const { model, busy } = await window.treeGenStudio.call('treegen_state')
    return !busy && JSON.stringify(model.branchSketch) !== last
  }, last)
  await shot('crown-picture')

  await call('draw', { steps: [{ do: 'leaves', amount: 1 }] })
  await wait()
  // Layers by colour, the heat map and the colours of the picture.
  await button('#referenceSplit')
  await p.locator('.referencePicture').nth(1).waitFor()
  await button('#referenceCompare')
  await p.waitForFunction(() => /\d/.test(document.getElementById('compareParts').textContent))
  await shot('heat-map')
  await button('#referenceCompare')
  const { match } = await call('reference', { compare: true, layers: 'wood' })
  assert.ok(match.front.all > 0.4 && match.front.all <= 1, 'Match ' + JSON.stringify(match))
  const { leaf } = (await call('state')).model
  const seen = await call('reference', { colours: true })
  await wait()
  assert.notEqual(seen.leaf, leaf)
  await slide('look-droop', 0.9)
  assert.equal((await call('state')).model.droop, 0.9)
  await p.evaluate(() => {
    const input = document.getElementById('bark-foot')
    input.value = '#332211'
    input.dispatchEvent(new Event('change'))
  })
  await wait()
  assert.equal((await call('state')).model.barkColours.foot, '#332211')

  // A branch becomes a piece and a card. Both are placed with the mouse.
  await call('draw', {
    steps: [
      { do: 'clear' },
      {
        do: 'trunk',
        points: [
          [0, 0.4, 0],
          [0, 0.95, 0],
        ],
        width: 1.4,
      },
      {
        do: 'branch',
        t: 0.45,
        points: [
          [-0.12, 0.05, 0],
          [-0.28, 0.1, 0],
        ],
      },
    ],
  })
  await wait()
  const pickBranch = async () => {
    await button('[data-branch="1"]')
    await p.locator('#pencilTabs [data-tab=pieces]').click()
  }
  const place = async (height, dx) => {
    await p.locator('#pencilFrame').click()
    await p.waitForTimeout(400)
    const foot = await p.locator('#viewport canvas[data-engine]').boundingBox()
    const y = foot.y + foot.height * height
    let x = foot.x + foot.width / 2 - 60
    // Over wood the pointer no longer turns the view.
    for (let i = 0; i < 20; i++) {
      await p.mouse.move((x += 8), y)
      if (!(await p.locator('#viewport canvas.pencilOrbit').count())) break
    }
    await p.mouse.down()
    await p.mouse.move(x + dx, y - 40, { steps: 4 })
    await p.mouse.wheel(0, 100)
    await p.mouse.up()
    await p.waitForTimeout(200)
    await wait()
  }
  await pickBranch()
  await button('#pieceSave')
  await place(0.27, 120)
  now = await sketch()
  assert.equal(now.branches.length, 2)
  assert.ok(now.branches[1].points.at(-1)[0] > 0.1, 'The piece points to the right')
  await press('Escape')
  await pickBranch()
  await button('#pieceCard')
  await place(0.34, 120)
  await shot('piece-card')
  now = (await call('state')).model
  assert.equal(now.branchCards, 'placed')
  assert.equal(now.branchSketch.sprays.length, 1)
  assert.equal(await p.locator('#pieceList button').count(), 2)
  await shot('pieces')
  await press('Escape')
  await press('Control+z')
  await wait()
  assert.equal((await sketch()).sprays, undefined)
  const card = await call('card', { branch: 1, view: 'top' })
  await call('draw', {
    steps: [
      { do: 'card', t: 0.7, to: [0, 0.1, card.size], card: card.card, turn: card.turn },
      { do: 'place', branch: 1, t: 0.6, to: [0, 0.2, -1], turn: 30, size: 0.7 },
    ],
  })
  await wait()
  now = await sketch()
  assert.deepEqual([now.sprays.length, now.branches.length], [1, 3])

  await p.setViewportSize({ width: 390, height: 844 })
  const bar = await p.locator('#pencilBar').boundingBox()
  assert.ok(bar.x >= 0 && bar.x + bar.width <= 390, 'Toolbar fits a phone')
  await button('#showControls')
  await reveal('#stencilShapes')
  await p.locator('#stencilShapes').scrollIntoViewIfNeeded()
  await shot('crown-mobile')
  assert.deepEqual(errors, [])
  console.log(
    'Automatic crown, crown handles, mirror, fan, spray, erase, crown shapes, pictures and WebMCP drawing passed.',
  )
} finally {
  await browser.close()
}
