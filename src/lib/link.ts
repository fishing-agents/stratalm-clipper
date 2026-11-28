import { sanitizeFileName, type Platform } from './file-name'

export const LINK_LIMIT = 30_000
export const TOO_LONG =
  "The clip was too long to send without the clipboard: see StrataLM's help for clipping on Linux"

export class ClipTooLongError extends Error {
  constructor() {
    super(TOO_LONG)
    this.name = 'ClipTooLongError'
  }
}

export interface LinkInput {
  file: string
  /** The note's `clipped` value; lets StrataLM tell this clip from a stale one on the clipboard. */
  clipped: string
  note: string
  clipboard: boolean
  silent: boolean
  vault: string
}

export function clipFile(folder: string, title: string, platform?: Platform): string {
  const folders = folder.split('/').map((part) => part.trim()).filter(Boolean).map((part) => sanitizeFileName(part, platform))
  return [...folders, sanitizeFileName(title, platform)].join('/')
}

export function buildLink(input: LinkInput): string {
  const head = `stratalm://new?file=${encodeURIComponent(input.file)}&clipped=${encodeURIComponent(input.clipped)}${input.clipboard ? '&clipboard' : ''}`
  const vault = input.vault.trim()
  const tail = `${input.silent ? '&silent=true' : ''}${vault ? `&vault=${encodeURIComponent(vault)}` : ''}`
  const whole = `${head}&content=${encodeURIComponent(input.note)}${tail}`
  if (whole.length < LINK_LIMIT) return whole
  if (!input.clipboard) throw new ClipTooLongError()
  return `${head}&content=${encodeURIComponent(TOO_LONG)}${tail}`
}
