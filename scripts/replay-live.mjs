import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { analyze } from '../dist/core/index.js'
import { decodeBatch } from '../dist/stellar/decode.js'
import { sequence } from '../dist/stellar/sequence.js'

const ledger = sequence(process.argv[2])
const url = 'http://127.0.0.1:4173/'
const saved = readFileSync(new URL('../fixtures/testnet-' + ledger + '.json', import.meta.url), 'utf8')
const expected = analyze(decodeBatch(saved).calls)
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const browser = await chromium.launch(
  process.platform === 'win32' && existsSync(chrome) ? { executablePath: chrome } : {},
)
try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    const response = page.waitForResponse(url + 'api/testnet/ledgers/' + ledger)
    await page.goto(url + '?ledger=' + ledger)
    const result = await response
    assert.equal(result.status(), 200)
    const raw = await result.json()
    assert.equal(raw.ledger, ledger)
    assert.deepEqual(analyze(decodeBatch(raw).calls), expected)
    await page.getByText('Live Testnet', { exact: true }).waitFor()
    await page.getByText('Ledger ' + ledger, { exact: true }).waitFor()
    assert.deepEqual(
      await page.locator('.metric strong').allTextContents(),
      [expected.nodes, expected.conflictingPairs, expected.isolated, expected.contestedKeys].map(String),
    )
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    console.log(
      new Date().toISOString(),
      width,
      'px',
      page.url(),
      'matched all sorted edges, keys, hotspots and rendered counts',
    )
    await page.close()
  }
} finally {
  await browser.close()
}
