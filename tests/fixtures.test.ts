// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buildLink, clipFile } from '../src/lib/link'
import { buildNote, type NoteInput, rfc3339 } from '../src/lib/note'

const read = (path: string): string => readFileSync(new URL(`../fixtures/${path}`, import.meta.url), 'utf8')

const article: NoteInput = {
  title: 'How GPU time-slicing works',
  url: 'https://example.com/blog/gpu-time-slicing#why-it-matters',
  author: 'Ada Lovelace',
  published: '2026-11-20T09:00:00Z',
  clipped: new Date('2026-11-28T10:15:00Z'),
  clip: 'article',
  markdown:
    'Time-slicing lets several jobs share one GPU by giving each a turn.\n\n![Scheduler diagram](https://example.com/images/scheduler.png)\n\n' +
    '## Why it matters\n\nJobs that fit in memory no longer wait for a whole card. See [the docs](https://example.com/docs/sharing).\n',
}
const selection: NoteInput = {
  title: 'Notes on spaced repetition',
  url: 'https://example.org/essays/spaced-repetition',
  clipped: new Date('2026-11-28T10:20:00Z'),
  clip: 'selection',
  markdown: '> The forgetting curve is steepest right after learning.\n\nReviews spread over growing intervals keep it flat.',
}
const unicode: NoteInput = {
  title: '显存超分配与调度',
  url: 'https://example.cn/articles/gpu-memory',
  author: '李雷',
  published: '2026-11-01T08:00:00+08:00',
  clipped: new Date('2026-11-28T02:30:00Z'),
  clip: 'article',
  markdown: '统一内存让程序申请比显存更多的内存。驱动在需要时把页面在主机与显卡之间迁移。\n\n![调度示意图](https://example.cn/images/diagram.png)',
}
const file = (input: NoteInput): string => clipFile('Clippings', input.title, 'other')

describe('the CLIP-FORMAT.md fixtures', () => {
  it.each([
    ['article', article],
    ['selection', selection],
    ['unicode', unicode],
  ] as const)('buildNote reproduces clips/%s.md', (name, input) => {
    expect(buildNote(input)).toBe(read(`clips/${name}.md`))
  })

  it('buildLink reproduces links.txt', () => {
    const long = buildNote({ ...article, markdown: `${article.markdown}\n${'Time-slicing shares a GPU. '.repeat(1200)}` })
    const links = read('links.txt').split('\n').filter((line) => line !== '' && !line.startsWith('#'))
    expect(links).toEqual([
      buildLink({ file: file(article), clipped: rfc3339(article.clipped), note: long, clipboard: true, silent: false, vault: '' }),
      buildLink({ file: file(selection), clipped: rfc3339(selection.clipped), note: buildNote(selection), clipboard: false, silent: false, vault: '' }),
      buildLink({ file: file(unicode), clipped: rfc3339(unicode.clipped), note: buildNote(unicode), clipboard: true, silent: true, vault: '' }),
      buildLink({ file: file(article), clipped: rfc3339(article.clipped), note: buildNote(article), clipboard: true, silent: false, vault: 'My Vault' }),
    ])
  })
})
