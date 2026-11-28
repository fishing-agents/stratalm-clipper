import { readFile } from 'node:fs/promises'
import { createServer, type Server } from 'node:http'
import { crc32, deflateSync } from 'node:zlib'
import path from 'node:path'
import { chromium, expect, test, type BrowserContext, type Worker } from '@playwright/test'
import { buildLink } from '../../src/lib/link'

const extension = path.resolve('dist/test-chromium')
const origin = 'http://127.0.0.1:4178'
const pages: Record<string, string> = {
  '/empty.html': '<!doctype html><title>Empty</title><body></body>',
  '/frame.html': '<!doctype html><title>Outer</title><body><p>Outer page.</p><iframe src="/inner.html"></iframe></body>',
  '/inner.html': '<!doctype html><title>Inner</title><body><article><p id="sel">Anemones close at low tide.</p></article></body>',
}

// A real 200×150 grey PNG: the browser's defuddle drops an image that fails to load.
function png(width: number, height: number): Buffer {
  const chunk = (type: string, data: Buffer): Buffer => {
    const body = Buffer.concat([Buffer.from(type, 'latin1'), data])
    const out = Buffer.alloc(body.length + 8)
    out.writeUInt32BE(data.length, 0)
    body.copy(out, 4)
    out.writeUInt32BE(crc32(body), body.length + 4)
    return out
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header.set([8, 0, 0, 0, 0], 8) // 8-bit greyscale
  const rows = Buffer.alloc((width + 1) * height, 0x80)
  for (let y = 0; y < height; y++) rows[y * (width + 1)] = 0 // filter byte
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}
const anemone = png(200, 150)
let server: Server
let context: BrowserContext
let worker: Worker

type Api = {
  chrome: {
    storage: { local: { get(key: string): Promise<Record<string, string>> } }
    scripting: { executeScript(o: object): Promise<{ frameId: number; result: string }[]> }
    tabs: { query(o: object): Promise<{ id: number }[]> }
  }
  clipActiveTab(request: { kind: 'article' | 'selection' }): Promise<string>
  clipFromMenu(info: { menuItemId: string; frameId: number }, tab: { id: number }): Promise<void>
}

const lastLink = (): Promise<string | undefined> =>
  worker.evaluate(async () => (await (globalThis as unknown as Api).chrome.storage.local.get('lastLink')).lastLink)

test.beforeAll(async () => {
  const page = await readFile('tests/e2e/page.html', 'utf8')
  server = createServer((request, response) => {
    if (request.url === '/images/anemone.png') {
      response.writeHead(200, { 'content-type': 'image/png' })
      response.end(anemone)
      return
    }
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
    response.end(pages[request.url ?? ''] ?? page)
  })
  await new Promise<void>((resolve) => server.listen(4178, '127.0.0.1', resolve))
  // CHROME: a Chrome binary to run instead of Playwright's Chromium (e.g. Chrome for Testing, whose native `browser`
  // namespace makes the polyfill a no-op).
  context = await chromium.launchPersistentContext('', {
    ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chromium' }),
    headless: false,
    args: ['--headless=new', `--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  })
  worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'))
})

test.afterAll(async () => {
  await context.close()
  server.close()
})

test.beforeEach(async () => {
  await worker.evaluate(() => (globalThis as unknown as { chrome: { storage: { local: { clear(): Promise<void> } } } }).chrome.storage.local.clear())
})

test('clipping a page puts the note on the clipboard and opens the stratalm link', async () => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin })
  const page = await context.newPage()
  await page.goto(`${origin}/tide-pools.html#when`)
  await page.bringToFront()

  await worker.evaluate(() => (globalThis as unknown as Api).clipActiveTab({ kind: 'article' }))

  const expected = await readFile('tests/e2e/expected-note.md', 'utf8')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(expected)
  expect(await lastLink()).toBe(
    buildLink({ file: 'Clippings/Tide Pools', clipped: '2026-11-28T10:15:00Z', note: expected, clipboard: true, silent: false, vault: '' }),
  )
  await page.close()
})

test("a content script's failure reaches the user as its plain message", async () => {
  const page = await context.newPage()
  await page.goto(`${origin}/empty.html`)
  await page.bringToFront()
  const message = await worker.evaluate(() =>
    (globalThis as unknown as Api).clipActiveTab({ kind: 'article' }).then(
      () => 'no error',
      (e: Error) => e.message,
    ),
  )
  expect(message).toBe('Nothing to clip on this page')
  await page.close()
})

test('Clip selection clips the selection inside the frame it was made in', async () => {
  const page = await context.newPage()
  await page.goto(`${origin}/frame.html`)
  await page.bringToFront()
  const inner = page.frames().find((frame) => frame.url().endsWith('/inner.html'))!
  await inner.waitForSelector('#sel')
  await inner.evaluate(() => document.getSelection()!.selectAllChildren(document.getElementById('sel')!))

  await worker.evaluate(async () => {
    const api = globalThis as unknown as Api
    const [tab] = await api.chrome.tabs.query({ active: true, currentWindow: true })
    const frames = await api.chrome.scripting.executeScript({ target: { tabId: tab!.id, allFrames: true }, func: () => location.pathname })
    const frameId = frames.find((frame) => frame.result === '/inner.html')!.frameId
    await api.clipFromMenu({ menuItemId: 'clip-selection', frameId }, tab!)
  })

  const link = decodeURIComponent((await lastLink()) ?? '')
  expect(link).toContain(`refs: ["${origin}/inner.html"]\n`)
  expect(link).toContain('\nclip: selection\n')
  expect(link).toContain('Anemones close at low tide.')
  await page.close()
})

test('options: an emptied folder shows Clippings, and Saved clears after 2 s', async () => {
  const id = new URL(worker.url()).host
  const page = await context.newPage()
  await page.goto(`chrome-extension://${id}/options.html`)
  const folder = page.locator('#folder')
  await expect(folder).toHaveValue('Clippings')
  await folder.fill('')
  await folder.dispatchEvent('change')
  await expect(page.locator('#status')).toHaveText('Saved')
  await expect(folder).toHaveValue('Clippings')
  await page.waitForTimeout(1500)
  await expect(page.locator('#status')).toHaveText('Saved')
  await expect(page.locator('#status')).toHaveText('', { timeout: 1500 })
  await page.close()
})
