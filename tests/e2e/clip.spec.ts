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
  '/srcdoc.html':
    '<!doctype html><title>Outer</title><body><iframe srcdoc="<article><p id=sel>Anemones close at low tide.</p></article>"></iframe></body>',
  '/inner.html': '<!doctype html><body><article><p id="sel">Anemones close at low tide.</p></article></body>',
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
  // CHROME: a Chrome binary to run instead of Playwright's Chromium. Chrome for Testing 150 prefixes a content script's
  // rejection with "Uncaught Error: "; Playwright's Chromium 159 does not.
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

test("a content script's failure reaches the user as its plain message (the prefix shows only with CHROME)", async () => {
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

// Clicks *Clip selection* in the page's only iframe, after moving the frame to `moveTo` if given; gives the alerts the clip
// showed. The frame's id is read while the extension can still script it: it stays the same across a navigation.
async function clipFrameSelection(path: string, moveTo?: string): Promise<string[]> {
  const page = await context.newPage()
  const alerts: string[] = []
  page.on('dialog', (dialog) => {
    alerts.push(dialog.message())
    void dialog.accept()
  })
  await page.goto(`${origin}${path}`)
  await page.bringToFront()
  const inner = page.frames().find((frame) => frame !== page.mainFrame())!
  await inner.waitForLoadState()
  const frameId = await worker.evaluate(async () => {
    const api = globalThis as unknown as Api
    const [tab] = await api.chrome.tabs.query({ active: true, currentWindow: true })
    const frames = await api.chrome.scripting.executeScript({ target: { tabId: tab!.id, allFrames: true }, func: () => location.href })
    return frames.find((frame) => frame.frameId !== 0)!.frameId
  })
  if (moveTo) {
    await Promise.all([
      page.waitForEvent('framenavigated', (frame) => frame.url() === moveTo),
      page.evaluate((url) => (document.querySelector('iframe')!.src = url), moveTo),
    ])
  } else {
    await inner.evaluate(() => document.getSelection()!.selectAllChildren(document.getElementById('sel')!))
  }
  await worker.evaluate(async (frameId) => {
    const api = globalThis as unknown as Api
    const [tab] = await api.chrome.tabs.query({ active: true, currentWindow: true })
    await api.clipFromMenu({ menuItemId: 'clip-selection', frameId }, tab!)
  }, frameId)
  await page.close()
  return alerts
}

test('Clip selection clips the selection inside the frame it was made in, under the page title', async () => {
  expect(await clipFrameSelection('/frame.html')).toEqual([])
  const link = decodeURIComponent((await lastLink()) ?? '')
  expect(link).toMatch(/^stratalm:\/\/new\?file=Clippings\/Outer&/)
  expect(link).toContain('\ntitle: "Outer"\n')
  expect(link).toContain(`refs: ["${origin}/inner.html"]\n`)
  expect(link).toContain('\nclip: selection\n')
  expect(link).toContain('Anemones close at low tide.')
})

test('a selection in a srcdoc frame is refused: it is not a web page', async () => {
  expect(await clipFrameSelection('/srcdoc.html')).toEqual(['StrataLM can only clip web pages'])
  expect(await lastLink()).toBeUndefined()
})

test('a selection in a frame the extension cannot read says so', async () => {
  // localhost is not the test build's host permission (127.0.0.1): the extension cannot script the frame there.
  expect(await clipFrameSelection('/frame.html', 'http://localhost:4178/inner.html')).toEqual(['StrataLM cannot read this frame'])
  expect(await lastLink()).toBeUndefined()
})

test('options: an emptied folder shows Clippings; Saved clears after 2 s but an error stays', async () => {
  const id = new URL(worker.url()).host
  const page = await context.newPage()
  // a paused clock: only fastForward moves the page's timers
  const start = new Date('2026-11-28T10:00:00Z').getTime()
  await page.clock.install({ time: start })
  await page.goto(`chrome-extension://${id}/options.html`)
  await page.clock.pauseAt(start + 60_000)
  const folder = page.locator('#folder')
  const status = page.locator('#status')
  await expect(folder).toHaveValue('Clippings')
  await folder.fill('')
  await folder.dispatchEvent('change')
  await expect(status).toHaveText('Saved')
  await expect(folder).toHaveValue('Clippings')
  await page.clock.fastForward(1999)
  await expect(status).toHaveText('Saved')
  await page.clock.fastForward(1)
  await expect(status).toHaveText('')

  // a save storage.sync refuses (over 8 KB per item) within 2 s of a good one keeps its error
  await folder.dispatchEvent('change')
  await expect(status).toHaveText('Saved')
  await page.clock.fastForward(1000)
  await page.locator('#vault').fill('x'.repeat(9000))
  await page.locator('#vault').dispatchEvent('change')
  await expect(status).toContainText(/quota/i)
  await page.clock.fastForward(5000)
  await expect(status).toContainText(/quota/i)
  await page.clock.resume()
  await page.close()
})
