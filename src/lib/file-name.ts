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
  sanitized = sanitized.replace(/^\.+/, '').trim().slice(0, 245)
  return sanitized.length === 0 ? 'Untitled' : sanitized
}
