import { execFileSync } from 'node:child_process'
import { readFile, rm } from 'node:fs/promises'
import { resolve } from 'node:path'

// Zips dist/chromium and dist/firefox (made by `pnpm build`, which copies LICENSE and THIRD_PARTY.md in and writes
// THIRD_PARTY_LICENSES.txt) into dist/.
const { version } = JSON.parse(await readFile('package.json', 'utf8')) as { version: string }
for (const target of ['chromium', 'firefox']) {
  const zip = resolve(`dist/stratalm-clipper-${target}-v${version}.zip`)
  await rm(zip, { force: true })
  execFileSync('zip', ['-qr', zip, '.'], { cwd: `dist/${target}`, stdio: 'inherit' })
  const entries = execFileSync('unzip', ['-Z1', zip], { encoding: 'utf8' }).split('\n')
  for (const need of ['manifest.json', 'LICENSE', 'THIRD_PARTY.md', 'THIRD_PARTY_LICENSES.txt']) {
    if (!entries.includes(need)) throw new Error(`${zip} lacks ${need}`)
  }
  console.log(zip)
}
