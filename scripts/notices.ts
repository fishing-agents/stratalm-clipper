import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { Metafile } from 'esbuild'

export interface Package {
  name: string
  version: string
  license: string
  source: string
  /** The package's licence and notice files, whole. */
  text: string
}

interface Manifest {
  name: string
  version: string
  license?: string
  repository?: string | { url: string }
  dependencies?: Record<string, string>
  optionalDependencies?: Record<string, string>
}

const NOTICE_FILE = /^(licen[cs]e|copying|notice)(\.(md|txt))?$/i

/** The packages esbuild bundled (from its metafile), named by their folder under the last `node_modules/`. */
export function bundledRoots(metafile: Metafile): string[] {
  const roots = new Set<string>()
  for (const input of Object.keys(metafile.inputs)) {
    const at = input.lastIndexOf('node_modules/')
    if (at < 0) continue
    const [first, second] = input.slice(at + 'node_modules/'.length).split('/')
    roots.add(input.slice(0, at) + `node_modules/${first!.startsWith('@') ? `${first}/${second}` : first}`)
  }
  return [...roots].map((root) => realpathSync(root))
}

// Node's lookup: <dir>/node_modules/<name> from the package's folder up.
function findPackage(from: string, name: string): string | undefined {
  for (let dir = from; ; dir = dirname(dir)) {
    const candidate = join(dir, 'node_modules', name)
    if (existsSync(join(candidate, 'package.json'))) return realpathSync(candidate)
    if (dirname(dir) === dir) return undefined
  }
}

// A package.json repository as a web address: git+https://…, git://…, ssh://git@…, or the user/repo shorthand.
function webUrl(repo: string): string {
  const url = repo
    .replace(/^git\+/, '')
    .replace(/^(git|ssh):\/\/(git@)?/, 'https://')
    .replace(/^github:/, '')
    .replace(/\.git$/, '')
  return /^https?:\/\//.test(url) ? url : `https://github.com/${url}`
}

/**
 * Every bundled package and every package it depends on (optional ones when installed): a package such as defuddle/full
 * bundles some of its own dependencies, which no metafile shows. Throws when a package has no licence file.
 */
export function notices(roots: string[]): Package[] {
  const found = new Map<string, Package>()
  const visit = (root: string) => {
    const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as Manifest
    const key = `${manifest.name}@${manifest.version}`
    if (found.has(key)) return
    const files = readdirSync(root).filter((file) => NOTICE_FILE.test(file)).sort()
    if (files.length === 0) throw new Error(`${key} has no licence file`)
    const repo = typeof manifest.repository === 'string' ? manifest.repository : manifest.repository?.url
    found.set(key, {
      name: manifest.name,
      version: manifest.version,
      license: manifest.license ?? 'see its licence',
      source: repo ? webUrl(repo) : `https://www.npmjs.com/package/${manifest.name}`,
      text: files.map((file) => readFileSync(join(root, file), 'utf8').trim()).join('\n\n'),
    })
    for (const name of Object.keys(manifest.dependencies ?? {})) {
      const dep = findPackage(root, name)
      if (!dep) throw new Error(`${key}: dependency ${name} is not installed`)
      visit(dep)
    }
    for (const name of Object.keys(manifest.optionalDependencies ?? {})) {
      const dep = findPackage(root, name)
      if (dep) visit(dep)
    }
  }
  for (const root of roots) visit(root)
  return [...found.values()].sort((a, b) => a.name.localeCompare(b.name))
}

export function noticesText(packages: Package[]): string {
  const head =
    'Third-party code in StrataLM Clipper: every package its scripts bundle and every package those depend on, written by\n' +
    'scripts/build.ts from esbuild\'s metafile. Source of each: the URL after its name.'
  const parts = packages.map((p) => `${p.name} ${p.version} (${p.license}): ${p.source}\n\n${p.text}`)
  return `${[head, ...parts].join(`\n\n${'-'.repeat(72)}\n\n`)}\n`
}
