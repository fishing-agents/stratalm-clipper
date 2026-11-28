import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { build } from 'esbuild'
import { manifest, type Target } from './manifest.ts'

const test = process.argv.includes('--test')
const { version } = JSON.parse(await readFile('package.json', 'utf8')) as { version: string }
const targets: Target[] = test ? ['chromium'] : ['chromium', 'firefox']

for (const target of targets) {
  const out = test ? 'dist/test-chromium' : `dist/${target}`
  await rm(out, { recursive: true, force: true })
  await mkdir(out, { recursive: true })
  await build({
    entryPoints: { background: 'src/background.ts', content: 'src/content.ts', popup: 'src/popup.ts', options: 'src/options.ts' },
    outdir: out,
    bundle: true,
    format: 'iife',
    target: ['chrome120', 'firefox128'],
    define: { __TEST_BUILD__: String(test), __CLIP_NOW__: JSON.stringify(test ? '2026-11-28T10:15:00Z' : '') },
    logLevel: 'warning',
  })
  for (const page of ['popup.html', 'options.html']) await cp(`src/${page}`, `${out}/${page}`)
  if (!test) for (const file of ['LICENSE', 'THIRD_PARTY.md']) await cp(file, `${out}/${file}`)
  await writeFile(`${out}/manifest.json`, `${JSON.stringify(manifest(target, version, test), null, 2)}\n`)
}
