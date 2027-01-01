import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { withClient } from './mcp-client.mjs'
import { analyze } from '../dist/core/index.js'
import { decodeBatch } from '../dist/stellar/decode.js'
import replay from '../fixtures/testnet-6481194.json' with { type: 'json' }

const capture = process.argv.includes('--evidence')
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const url = server.resolvedUrls.local[0]
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
let browser
try {
  browser = await chromium.launch(
    { args: ['--enable-unsafe-swiftshader'], ...(process.platform === 'win32' && existsSync(chrome) ? { executablePath: chrome } : {}) },
  )
  const context = await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'] })
  const errors = []
  const docsPage = await context.newPage()
  for (const width of [390, 1280]) {
    await docsPage.setViewportSize({ width, height: 840 })
    await docsPage.goto(new URL('/docs', url).href)
    await docsPage.getByRole('heading', { name: 'Find your first conflict' }).waitFor({timeout:5000})
    assert.equal(await docsPage.locator('nav a').count(), 9)
    assert.equal(await docsPage.locator('.brand img').getAttribute('src'), '/collide.svg')
    assert.equal(await docsPage.locator('link[rel=icon]').getAttribute('href'), '/collide.svg')
    assert(await docsPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await docsPage.getByRole('searchbox').fill('mcpServers')
    await docsPage.getByRole('link', { name: 'MCP for coding agents' }).click({timeout:3000})
    await docsPage.reload()
    assert.equal(new URL(docsPage.url()).hash, '#mcp')
    await docsPage.locator('#mcp button').first().click({timeout:3000})
    assert.deepEqual(JSON.parse(await docsPage.evaluate(() => navigator.clipboard.readText())).mcpServers.collide,
      { command: 'npx', args: ['--yes', '@collide-official/cli@0.1.0', 'mcp'] })
  }
  await docsPage.close()
  await context.route('**/*', (route) => {
    if (route.request().url().startsWith(url)) return route.continue()
    errors.push(route.request().url())
    return route.abort()
  })
  const page = await context.newPage()
  page.on('pageerror', (error) => {
    errors.push(error.message)
    console.error(error)
  })
  page.setDefaultTimeout(5000)
  const button = (name) => page.getByRole('button', { name, exact: true }).first()
  const trace = []
  const record = async (action) => {
    const snapshot = await page.evaluate(() => ({
      elapsedMs: performance.now(),
      source: document.querySelector('.source').innerText,
      metrics: document.querySelector('.metrics').innerText,
      notice: document.querySelector('.notice')?.innerText,
      nodes: [...document.querySelectorAll('.node')].map((el) => [el.innerText, el.title]),
      pairs: [...document.querySelectorAll('.cause')].map((el) => [
        el.getAttribute('aria-label'),
        el.innerText,
      ]),
      inspector: document.querySelector('#inspector').innerText,
    }))
    trace.push({ action, ...snapshot })
  }
  const metrics = async (expected) =>
    assert.deepEqual(await page.locator('.metric strong').allTextContents(), expected.map(String))
  const shot = async (name) => {
    await page.evaluate(() => document.fonts.ready)
    assert(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'Page overflow: ' + name,
    )
    if (capture) await page.screenshot({ path: 'docs/p2/' + name + '.png', fullPage: true })
  }
  await page.setViewportSize({ width: 1440, height: 1000 })
  const example = await withClient((call) => call('analyze_batch', { source: { kind: 'example' } }), url)
  assert.equal(example.url, url + '?example=6470855')
  // Exercise the real WebGL layer first, then run the full regression suite without WebGL.
  const sky = await context.newPage()
  sky.on('pageerror', (error) => { console.error(sky.url(), error.stack); errors.push(error.message) })
  // Count GPU submissions between clears, including instanced geometry.
  await sky.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype
    const clear = gl.clear
    gl.clear = function (...args) {
      window.draws = 0
      return clear.apply(this, args)
    }
    for (const method of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
      const draw = gl[method]
      gl[method] = function (...args) {
        window.draws++
        return draw.apply(this, args)
      }
    }
  })
  const scripts = []
  sky.on('request', request => {
    if (request.resourceType() === 'script') scripts.push(new URL(request.url()).pathname)
  })
  const chunks = () => scripts.map(path => path.split('/').pop().split('-')[0]).sort()
  await sky.goto(url + '#puzzle')
  await sky.getByRole('heading', { name: 'Scheduling puzzle' }).waitFor()
  assert.deepEqual(chunks(), ['Puzzle', 'index'])
  scripts.length = 0
  await sky.goto(url + '?example=6470855#voting')
  await sky.locator('.comparison').waitFor()
  assert.deepEqual(chunks(), ['Voting', 'index', 'load'])
  scripts.length = 0
  await sky.emulateMedia({ reducedMotion: 'reduce' })
  await sky.setViewportSize({ width: 1440, height: 900 })
  await sky.getByRole('link', { name: 'Analyze' }).click()
  const reasons = sky.locator('.reason')
  await reasons.first().waitFor()
  assert.deepEqual(chunks(), ['Scene'])
  scripts.length = 0
  await sky.reload()
  await reasons.first().waitFor()
  assert.deepEqual(chunks(), ['Scene', 'index'])
  const setup = sky.getByRole('button', { name: 'Get started' })
  const dialog = sky.getByRole('dialog', { name: 'Get started' })
  const setupAction = name => dialog.getByRole('button', { name, exact: true }).click()
  await setup.click()
  await setupAction('Exclude Balance')
  assert.equal(await dialog.locator('line').count(), 3)
  await setupAction('Restore Balance')
  assert.equal(await dialog.locator('line').count(), 6)
  await setupAction('Compare')
  await setupAction('Try saved Testnet votes')
  const matrix = sky.frameLocator('iframe[title="Conflict comparison"]')
  await matrix.getByText('6 removed', { exact: true }).waitFor()
  assert.equal(await matrix.locator('svg').count(), 2)
  await setupAction('Choose other files')
  await dialog.getByLabel('Before').setInputFiles('fixtures/captures/partitioned-votes.json')
  await dialog.getByLabel('After').setInputFiles('fixtures/captures/global-votes.json')
  await setupAction('Compare files')
  await matrix.getByText('6 added', { exact: true }).waitFor()
  await matrix.getByText('vote0 · +3 / −0 peers', { exact: true }).click()
  await matrix.getByText('New peers · vote1, vote2, vote3', { exact: true }).waitFor()
  await setupAction('CLI')
  await setupAction('Copy profile')
  assert.equal(await sky.evaluate(() => navigator.clipboard.readText()), 'npx --yes @collide-official/cli@0.1.0 profile')
  const downloaded = sky.waitForEvent('download')
  await dialog.getByRole('link', { name: 'Download preview' }).click()
  const file = await downloaded
  assert.equal(file.suggestedFilename(), 'collide-preview.tgz')
  assert(readFileSync(await file.path()).equals(readFileSync('dist/collide-preview.tgz')))
  await setupAction('Close setup')
  console.log('Cold route and deferred renderer requests passed.')
  assert.equal(await sky.locator('canvas').count(), 1)
  const skyButton = (name) => sky.getByRole('button', { name, exact: true })
  const docsLink = sky.getByRole('link', { name: 'Docs', exact: true })
  const repoLink = sky.getByRole('link', { name: 'GitHub', exact: true })
  assert.equal(await docsLink.getAttribute('href'), '/docs')
  assert.equal(await repoLink.getAttribute('href'), 'https://github.com/rafliad/Collide')
  assert(await repoLink.locator('svg').isVisible())
  assert.equal(await sky.getByRole('button', { name: 'Guide' }).count(), 0)
  const inspector = sky.locator('#inspector')
  const fullViewport = () => sky.waitForFunction(() => {
    const rect = document.querySelector('canvas')?.getBoundingClientRect()
    return rect?.width === innerWidth && rect.height === innerHeight && !rect.x && !rect.y
  })
  await fullViewport()
  assert.equal(await inspector.isVisible(), false)
  assert.equal(await reasons.count(), 6)
  assert.equal(await sky.locator('#arrival').isVisible(), false)
  assert.equal(await sky.locator('.brand img').getAttribute('src'), '/collide.svg')
  const draws = await sky.evaluate(() => window.draws)
  assert(draws > 0 && draws <= 20, 'Recorded galaxy draw calls: ' + draws)
  // Click the planet below its label, away from its incident lines.
  const overview = await reasons.first().boundingBox()
  const label = await sky.locator('.star-label').filter({ hasText: '91291' }).first().boundingBox()
  await sky.mouse.click(label.x + label.width / 2, label.y + label.height / 2 + 48)
  await inspector.getByText('Call footprint').waitFor({ timeout: 5000 })
  assert.match(await inspector.locator('summary code').first().innerText(), /^9129166/)
  await skyButton('Reset view').click()
  await inspector.waitFor({ state: 'hidden' })
  await sky.waitForFunction(({ x, y }) => {
    const badge = document.querySelector('.reason').getBoundingClientRect()
    return Math.hypot(badge.x - x, badge.y - y) < 1
  }, overview, { timeout: 5000 })
  // The first recorded segment is nearly horizontal in the initial overview.
  // Pick the canvas 22px to the right of its cause badge, outside the HTML button.
  const firstBadge = await reasons.first().boundingBox()
  await sky.mouse.click(firstBadge.x + firstBadge.width / 2 + 22, firstBadge.y + firstBadge.height / 2)
  await sky.getByText('Contributing keys (1)').waitFor({timeout:5000})
  await skyButton('Reset view').click()
  await skyButton('Data').click()
  await sky.getByLabel('Recent Testnet ledger').waitFor()
  await sky.keyboard.press('Escape')
  await skyButton('Table / 2D').click()
  await skyButton('Table').click()
  assert.equal(await sky.locator('.pairs tbody tr').count(), 6)
  await skyButton('Close map').click()
  await reasons.filter({ hasText: '3' }).first().click()
  await sky.getByText('Contributing keys (3)').waitFor()
  await skyButton('Close inspector').click()
  await inspector.waitFor({ state: 'hidden' })
  await skyButton('Inspector').click()
  await sky.getByText('Contributing keys (3)').waitFor()
  await sky.locator('#inspector button').filter({ hasText: 'Balance' }).click()
  await sky.getByRole('button', { name: 'Exclude key', exact: true }).click()
  await sky.waitForFunction(() => document.querySelectorAll('.reason').length === 3)
  assert.deepEqual(await reasons.allTextContents(), ['2', '2', '2'])
  if (process.argv.includes('--galaxy-evidence')) {
    await sky.screenshot({ path: 'docs/galaxy/excluded.png' })
  }
  await reasons.first().click()
  await sky.getByText('Contributing keys (2)').waitFor()
  assert.equal(await sky.locator('#inspector .entry').filter({ hasText: 'Reserve' }).count(), 2)
  await sky.getByRole('button', { name: 'Reset', exact: true }).click()
  await sky.waitForFunction(() => document.querySelectorAll('.reason').length === 6)
  await sky.getByRole('button', { name: 'Reset view' }).click()
  await sky.setViewportSize({ width: 390, height: 844 })
  assert(await docsLink.isVisible())
  assert(await repoLink.locator("svg").isVisible())
  assert(await repoLink.evaluate(el => el.getBoundingClientRect().right <= innerWidth))
  await fullViewport()
  assert(Number.parseFloat(await setup.evaluate(el => getComputedStyle(el).fontSize)) >= 12)
  await setup.click()
  await setupAction('MCP')
  assert(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth))
  await setupAction('Copy remote MCP URL')
  assert.equal(await sky.evaluate(() => navigator.clipboard.readText()), 'https://collide.rafliad.site/mcp')
  await setupAction('Copy MCP configuration')
  assert.deepEqual(JSON.parse(await sky.evaluate(() => navigator.clipboard.readText())).mcpServers.collide,
      { command: 'npx', args: ['--yes', '@collide-official/cli@0.1.0', 'mcp'] })
  await sky.keyboard.press('Escape')
  await dialog.waitFor({ state: 'hidden' })
  await reasons.filter({ hasText: '3' }).first().click()
  await inspector.waitFor()
  assert((await inspector.boundingBox()).y > 300)
  await sky.keyboard.press('Escape')
  await inspector.waitFor({ state: 'hidden' })
  await sky.emulateMedia({ reducedMotion: 'no-preference' })
  const waitForOrbit = async () => {
    const box = await reasons.first().boundingBox()
    await sky.waitForFunction(({ x, y }) => {
      const now = document.querySelector('.reason').getBoundingClientRect()
      return Math.hypot(now.x - x, now.y - y) > 3
    }, box)
  }
  await waitForOrbit()
  await skyButton('Pause orbits').click()
  await skyButton('Resume orbits').waitFor()
  await sky.waitForTimeout(300)
  const frozen = await reasons.first().boundingBox()
  await sky.waitForTimeout(300)
  assert.deepEqual(await reasons.first().boundingBox(), frozen)
  await skyButton('Resume orbits').click()
  await waitForOrbit()
  // Simulate a renderer arriving after the normal fade starts.
  const { promise: gate, resolve: releaseScene } = Promise.withResolvers()
  await sky.route('**/Scene-*.js', async route => {
    await gate
    await route.continue()
  })
  await sky.goto(url, { waitUntil: 'domcontentloaded' })
  await sky.waitForFunction(() => performance.now() > 2700)
  assert.equal(await sky.locator('#arrival:not(.leaving)').isVisible(), true)
  releaseScene()
  await reasons.first().waitFor()
  await sky.locator('#arrival').waitFor({ state: 'detached' })
  assert.equal(await sky.locator('#root').evaluate(root => root.inert), false)
  // Exercise the complete one-counter graph with WebGL enabled.
  await sky.emulateMedia({ reducedMotion: 'reduce' })
  await sky.setViewportSize({ width: 1200, height: 620 })
  await sky.getByRole('link', { name: 'Voting' }).click()
  await sky.getByRole('button', { name: /One counter/ }).click()
  await sky.getByRole('link', { name: 'Analyze' }).click()
  await sky.locator('.star-label').filter({ hasText: 'Count-7-0' }).waitFor()
  await fullViewport()
  assert.deepEqual(await sky.locator('.metric strong').allTextContents(), ['100', '4950', '0', '1'])
  // The outermost vote is directly on the left of the overview.
  await sky.mouse.click(328, 346)
  await inspector.getByText('Call footprint').waitFor({ timeout: 5000 })
  await skyButton('Reset view').click()
  await inspector.waitFor({ state: 'hidden' })
  await sky.close()
  console.log('WebGL reduced-motion pair, Balance exclusion, Reserve causes and reset passed.')

  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : getContext.call(this, type, ...args)
    }
  })
  await page.goto(example.url, {waitUntil:'commit'})
  await button('Skip intro').click()
  await page.locator('#arrival').waitFor({state:'detached'})
  await page.reload()
  assert.equal(await page.locator('#arrival').isVisible(), false)
  await page.getByText(/3D unavailable/).waitFor()
  if (process.argv.includes('--galaxy-evidence')) {
    await page.screenshot({ path: 'docs/galaxy/fallback.png' })
  }
  await page.locator('.metric').first().waitFor()
  await metrics([34, 6, 30, 3])
  await metrics([example.nodes, example.conflictingPairs, example.isolated, example.contestedKeys])
  assert.equal(await page.locator('.node').count(), 4)
  assert.equal(await page.locator('.link').count(), 6)
  await shot('desktop')
  await page.setViewportSize({ width: 390, height: 844 })
  await shot('mobile')
  await page.locator('.isolates summary').click()
  assert.equal(await page.locator('.isolates button').count(), 30)
  await page.locator('.isolates summary').click()
  await page.locator('.node').first().click()
  await page.getByText('Call footprint').waitFor()
  await page.locator('.cause').filter({ hasText: '3' }).first().click()
  await page.getByText('Contributing keys (3)').waitFor()
  assert.equal(await page.locator('.W').count(), 6)
  await button('Copy call ID').click()
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /^[a-f0-9]{64}$/)
  await shot('pair')
  await page.setViewportSize({ width: 1440, height: 1000 })
  await button('Table').press('Enter')
  await page.locator('.pairs button').first().press('Enter')
  await page.getByText('Contributing keys (1)').waitFor()
  await button('Graph').click()
  await page.locator('.rank tbody button').nth(1).click()
  assert.equal(await page.locator('.node.active').count(), 3)
  await page.locator('.rank tbody button').first().click()
  await record('Select first ranked key')
  await button('Exclude key').click()
  await metrics([34, 3, 31, 2])
  await record('Exclude key')
  assert.deepEqual(await page.locator('.node.active strong').allTextContents(), ['A', 'C', 'D'])
  assert.match(trace[1].notice, /both Reserve keys/)
  await shot('excluded')
  await button('Reset').click()
  await metrics([34, 6, 30, 3])
  await record('Reset')
  assert.deepEqual(trace[0].pairs, trace[2].pairs)
  if (capture) await writeFile('docs/p2/trace.json', JSON.stringify(trace, null, 2) + '\n')
  await shot('reset')
  await button('Import JSON').click()
  await page.getByLabel('Choose JSON file').setInputFiles('fixtures/testnet-6481194.json')
  const rows = page.locator('.rank tbody button')
  await rows.nth(79).waitFor({ timeout: 30000 })
  await metrics([58, 65, 20, 80])
  const ranked = analyze(decodeBatch(replay).calls).hotspots
  const names = await rows.allTextContents()
  assert.equal(new Set(names).size, 80)
  await page.setViewportSize({ width: 390, height: 844 })
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  if (process.argv.includes('--review-evidence'))
    await page.locator('.rank').screenshot({ path: 'docs/review/after.png' })
  for (const suffix of ['PC2lAAAAAQ==', 'AwAAAAAAAAAA']) {
    const matches = ranked.filter(({ key }) => key.endsWith(suffix))
    assert.equal(matches.length, 2)
    for (const item of matches) {
      const index = ranked.indexOf(item)
      const tag = await rows.nth(index).locator('code').innerText()
      await rows.nth(index).click()
      assert.equal(await page.locator('#inspector summary code').first().innerText(), tag)
      await button('Copy key').click()
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), item.key)
      await button('Exclude key').click()
      assert((await page.locator('.notice').innerText()).includes(tag))
      assert.deepEqual(await rows.allTextContents(), names.filter((_, i) => i !== index))
      await button('Reset').click()
      assert.deepEqual(await rows.allTextContents(), names)
    }
  }
  console.log('80 unique keys, four clipboard checks and stable exclusions passed at 390px.')
  await page.setViewportSize({ width: 1440, height: 1000 })
  for (const [layout, pairs, keys] of [['global', 4950, 1], ['partitioned', 1200, 4]]) {
    await button('Import JSON').click()
    await page.getByLabel('Choose JSON file').setInputFiles('experiments/voting/examples/' + layout + '.json')
    await page.getByRole('dialog').waitFor({ state: 'hidden' })
    await metrics([100, pairs, 0, keys])
    assert.match(await page.locator('.source').innerText(), /synthetic/i)
    await button('Exclude key').click()
    await metrics([100, pairs - pairs / keys, 100 / keys, keys - 1])
    await button('Reset').click()
    await metrics([100, pairs, 0, keys])
  }
  await button('Import JSON').click()
  await page.getByLabel('Choose JSON file').setInputFiles('fixtures/captures/global-votes.json')
  await page.getByRole('dialog', { name: 'Import JSON' }).waitFor({ state: 'hidden' })
  await metrics([4, 6, 0, 1])
  assert.match(await page.locator('.source').innerText(), /simulation.*Unverified/i)
  const paste = async (calls) => {
    await button('Import JSON').click()
    await page.getByLabel('Batch JSON').fill(JSON.stringify({ kind: 'synthetic', calls }))
    await button('Analyze JSON').click()
    // The lazy decoder finishes asynchronously, even after its first import.
    await page.getByRole('dialog', { name: 'Import JSON' }).waitFor({ state: 'hidden' })
  }
  const a = { id: 'A', readOnly: ['price'], readWrite: ['balance'] }
  const b = { id: 'B', readOnly: ['balance'], readWrite: [] }
  await paste([a, b])
  await metrics([2, 1, 0, 1])
  await page.locator('.cause').click()
  assert.equal(await page.locator('.R').count(), 1)
  assert.equal(await page.locator('.W').count(), 1)
  await button('Import JSON').click()
  await page.getByLabel('Choose JSON file').setInputFiles({
    name: 'invalid.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{'),
  })
  await page.getByRole('alert').filter({ hasText: 'BAD_INPUT' }).waitFor()
  await page.keyboard.press('Escape')
  await metrics([2, 1, 0, 1])
  await button('Import JSON').click()
  await page.getByLabel('Choose JSON file').setInputFiles({
    name: 'large.json', mimeType: 'application/json', buffer: Buffer.alloc(5 * 1024 * 1024 + 1),
  })
  await page.getByRole('alert').filter({ hasText: 'LIMIT' }).waitFor()
  await page.keyboard.press('Escape')
  await metrics([2, 1, 0, 1])
  await paste([])
  await page.getByText('No eligible calls').waitFor()
  await paste([b, { ...b, id: 'C' }])
  await page.getByText('No overlapping writes').waitFor()
  await paste(Array.from({ length: 100 }, (_, i) => ({ ...a, id: String(i) })))
  await metrics([100, 4950, 0, 1])
  assert.equal(await page.locator('.pairs tbody tr').count(), 10)
  await button('Next page').click()
  await page.getByText('Page 2 of 495').waitFor()
  await page.locator('.pairs select').selectOption('1')
  await page.getByText('Page 1 of 10').waitFor()
  await page.setViewportSize({ width: 390, height: 844 })
  const imageSources = () => page.locator('img').evaluateAll(images => images.map(img => img.getAttribute('src')))
  const initialImages = await imageSources()
  assert(initialImages.every(src => src === '/collide.svg'))
  const long = '<img src=x>'.repeat(11)
  await paste([a, b].map((call) => ({ ...call, readWrite: [long] })))
  assert.deepEqual(await imageSources(), initialImages)
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await button('Reset example').click()
  await metrics([34, 6, 30, 3])
  const invalid = await context.request.get(url + 'api/testnet/ledger?sequence=-1')
  assert.equal(invalid.status(), 400)
  assert.equal((await invalid.json()).error.code, 'BAD_INPUT')
  const cross = await context.request.get(url + 'api/testnet/latest', {
    headers: { Origin: 'https://example.org' },
  })
  assert.equal(cross.status(), 400)
  let release
  const waiting = new Promise((resolve) => {
    release = resolve
  })
  await page.route('**/api/testnet/**', async (route) => {
    const requestUrl = new URL(route.request().url())
    const path = requestUrl.pathname.endsWith('/latest') ? 'latest' : requestUrl.searchParams.get('sequence')
    if (path === 'latest') return route.fulfill({ json: { sequence: 123 } })
    if (path === '123') await waiting
    if (path === '121')
      return route.fulfill({
        status: 429,
        json: { error: { code: 'RATE_LIMIT', message: 'Wait.', retryable: true } },
      })
    return route.fulfill({ json: { network: 'testnet', ledger: Number(path), records: [] } })
  })
  await button('Use latest').click()
  const input = page.getByLabel('Recent Testnet ledger')
  await page.waitForFunction(() => document.querySelector('#sequence').value === '123')
  const started = page.waitForRequest('**/ledger?sequence=123')
  await button('Load ledger').click()
  await started
  await metrics([34, 6, 30, 3])
  await input.fill('122')
  await button('Load ledger').click()
  await page.getByText('Ledger 122', { exact: true }).waitFor()
  release()
  await button('Load previous ledger').click()
  await page.getByRole('alert').filter({ hasText: 'RATE_LIMIT' }).waitFor()
  assert.equal(new URL(page.url()).search, '?ledger=122')
  await metrics([0, 0, 0, 0])
  await page.goto(url + '?ledger=121')
  await button('Retry').waitFor()
  assert.equal(await page.locator('.metrics').count(), 0)
  await button('Reset example').click()
  await metrics([34, 6, 30, 3])
  await page.getByRole('link', { name: 'Puzzle' }).click()
  const puzzle = page.locator('.puzzle')
  const place = (round, worker) => button('Place in round ' + round + ' worker ' + worker)
  const choose = (id) => button('Select call ' + id)
  const capturePuzzle = async (name) => {
    await page.evaluate(() => document.fonts.ready)
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    if (process.argv.includes('--puzzle-evidence'))
      await page.screenshot({ path: 'docs/p5/' + name + '.png', fullPage: true, animations: 'disabled' })
  }
  await puzzle.getByRole('heading', { name: 'Scheduling puzzle' }).waitFor()
  assert.deepEqual(await puzzle.locator('.strategy strong').allTextContents(), ['3 rounds', '2 rounds'])
  await button('Check schedule').click()
  await puzzle.getByText('Still needed: A, B, C, D.').waitFor()
  await choose('C').click()
  await place(1, 1).click()
  assert(await choose('C').isDisabled())
  await choose('D').click()
  await place(1, 2).click()
  await puzzle.getByText(/conflict on key Z/).waitFor()
  assert.equal(await puzzle.locator('.placed').count(), 1)
  await capturePuzzle('conflict')
  await button('Remove C from round 1 worker 1').click()
  await choose('A').click()
  await place(1, 1).click()
  await place(1, 2).click()
  await place(2, 1).click()
  await button('Add round').click()
  await place(3, 1).click()
  await puzzle.getByText(/3 rounds · 67% utilization/).waitFor()
  await button('Try again').press('Enter')
  await place(1, 1).press('Enter')
  await choose('D').press('Space')
  await place(1, 2).press('Enter')
  await place(2, 1).press('Space')
  await place(2, 2).press('Enter')
  await puzzle.getByText(/2 rounds · 100% utilization/).waitFor()
  assert.deepEqual(await puzzle.locator('.placed strong').allTextContents(), ['A', 'D', 'B', 'C'])
  await capturePuzzle('mobile')
  await page.setViewportSize({ width: 1440, height: 950 })
  await puzzle.getByText('Show Next-fit FIFO rounds').click()
  await puzzle.getByText('Show Degree heuristic rounds').click()
  await capturePuzzle('solved')
  await page.getByRole('link', { name: 'Profiler' }).click()
  await page.getByText('Recorded Testnet', { exact: true }).waitFor()
  await metrics([34, 6, 30, 3])
  console.log(
    'Puzzle passed. Rejected C + D on Z, scored FIFO in three rounds and keyboard AD / BC in two.',
  )
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(url + '?example=6470855#voting')
  await page.locator('.comparison').waitFor()
  assert.deepEqual(await page.locator('.proof strong').allTextContents(),
    ['One counter · 6 pairs', 'Four counters · 0 pairs'])
  assert.equal(await page.locator('.proof a').count(), 10)
  await page.getByText('75.76% fewer conflicting pairs').waitFor()
  await page.getByRole('button', { name: /One counter/ }).click()
  await metrics([100, 4950, 0, 1])
  await page.getByRole('button', { name: /Four counters/ }).click()
  await metrics([100, 1200, 0, 4])
  await button('Exclude key').click()
  await metrics([100, 900, 25, 3])
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await button('Reset example').click()
  await metrics([34, 6, 30, 3])
  console.log('Voting comparison, exclusion and reset passed.')
  assert.deepEqual(errors, [])
  console.log(
    'Browser smoke passed. Local requests only. Desktop, mobile, clipboard, keyboard, exclusion/reset, import, empty states, dense table.',
  )
} finally {
  await browser?.close()
  await server.close()
}
