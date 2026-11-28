import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { bundledRoots, notices, noticesText } from './notices'

const metafile = {
  inputs: {
    'src/content.ts': { bytes: 0, imports: [] },
    'node_modules/defuddle/dist/index.full.js': { bytes: 0, imports: [] },
    'node_modules/webextension-polyfill/dist/browser-polyfill.js': { bytes: 0, imports: [] },
  },
  outputs: {},
}

describe('third-party notices', () => {
  const roots = bundledRoots(metafile)
  const packages = notices(roots)
  const byName = new Map(packages.map((p) => [p.name, p]))

  it('takes the bundled packages from the metafile, not the project code', () => {
    expect(roots.map((root) => root.split('/').pop())).toEqual(['defuddle', 'webextension-polyfill'])
  })
  it('adds the dependencies a pre-bundled package carries inside it', () => {
    for (const name of ['defuddle', 'webextension-polyfill', 'turndown', 'temml', 'mathml-to-latex', '@xmldom/xmldom']) {
      expect(byName.has(name), name).toBe(true)
    }
  })
  it('holds each licence whole, with its licence name and source', () => {
    expect(byName.get('defuddle')!.text).toContain('Permission is hereby granted')
    expect(byName.get('webextension-polyfill')).toMatchObject({ license: 'MPL-2.0', source: 'https://github.com/mozilla/webextension-polyfill' })
    expect(byName.get('webextension-polyfill')!.text).toContain('Mozilla Public License')
    expect(noticesText(packages)).toContain('webextension-polyfill 0.12.0 (MPL-2.0): https://github.com/mozilla/webextension-polyfill\n')
    expect(byName.get('temml')!.source).toBe('https://github.com/ronkok/Temml') // git://github.com/ronkok/Temml
  })
  it('refuses a package without a licence file', () => {
    const root = mkdtempSync(join(tmpdir(), 'notices-'))
    writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'bare', version: '1.0.0' }))
    expect(() => notices([root])).toThrow('bare@1.0.0 has no licence file')
  })
})
