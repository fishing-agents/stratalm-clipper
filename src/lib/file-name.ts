// Ported from obsidian-clipper's sanitizeFileName (src/utils/string-utils.ts),
// MIT, Copyright (c) 2024 Obsidian; see THIRD_PARTY.md.
export type Platform = 'windows' | 'mac' | 'other'

export function currentPlatform(): Platform {
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } }
  const platform = nav.userAgentData?.platform || nav.platform || ''
  if (/win/i.test(platform)) return 'windows'
  if (/mac/i.test(platform)) return 'mac'
  return 'other'
}

export function sanitizeFileName(fileName: string, platform: Platform = currentPlatform()): string {
  let sanitized = fileName.replace(/[#|\^\[\]]/g, '')
  if (platform === 'windows') {
    sanitized = sanitized
      .replace(/[<>:"\/\\?*\x00-\x1F]/g, '')
      .replace(/^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?$/i, '_$1$2')
      .replace(/[\s.]+$/, '')
  } else if (platform === 'mac') {
    sanitized = sanitized.replace(/[\/:\x00-\x1F]/g, '').replace(/^\./, '_')
  } else {
    sanitized = sanitized.replace(/[<>:"\/\\|?*\x00-\x1F]/g, '').replace(/^\./, '_')
  }
  sanitized = truncateUtf8(sanitized.replace(/^\.+/, '').trim(), MAX_NAME_BYTES)
  return sanitized.length === 0 ? 'Untitled' : sanitized
}

// Departs from upstream's slice(0, 245), which can split a surrogate pair and
// exceed the 255-byte name limit: 240 bytes leaves room for `.md`.
const MAX_NAME_BYTES = 240

function truncateUtf8(text: string, maxBytes: number): string {
  let bytes = 0
  let end = 0
  for (const ch of text) {
    const cp = ch.codePointAt(0)!
    bytes += cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4
    if (bytes > maxBytes) break
    end += ch.length
  }
  return text.slice(0, end)
}
