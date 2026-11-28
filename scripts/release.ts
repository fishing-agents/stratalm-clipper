import { execFileSync } from 'node:child_process'
import { readFile, rm } from 'node:fs/promises'
import { resolve } from 'node:path'

// Zips dist/chromium and dist/firefox (made by `pnpm build`, which copies LICENSE and THIRD_PARTY.md in) into dist/.
const { version } = JSON.parse(await readFile('package.json', 'utf8')) as { version: string }
for (const target of ['chromium', 'firefox']) {
  const zip = resolve(`dist/stratalm-clipper-${target}-v${version}.zip`)
  await rm(zip, { force: true })
  execFileSync('zip', ['-qr', zip, '.'], { cwd: `dist/${target}`, stdio: 'inherit' })
  console.log(zip)
}
