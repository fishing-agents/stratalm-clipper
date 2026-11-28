import type { ClipKind } from './note'

export interface Probe {
  title: string
  hasSelection: boolean
}

export interface Extracted {
  title: string
  url: string
  author: string
  published: string
  markdown: string
}

export type ContentRequest = { type: 'probe' } | { type: 'extract'; kind: ClipKind } | { type: 'copy'; text: string }
