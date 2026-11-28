// Started from obsidian-clipper's sanitizeFileName (src/utils/string-utils.ts),
// MIT, Copyright (c) 2024 Obsidian; see THIRD_PARTY.md. The rule is now
// StrataLM's note-name rule on every OS, so every name is one StrataLM accepts.

// StrataLM writes through a temp name 21 bytes longer than the note's `.md` name,
// so 224 bytes keeps that temp name within the 255-byte limit.
const MAX_NAME_BYTES = 224

export function sanitizeFileName(fileName: string): string {
  const name = fileName
    .replace(/[\x00-\x1F\x7F]/g, '')
    .normalize('NFC')
    .replace(/[\/\\:*?"<>|#^\[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s.]+/, '')
  const cut = truncateUtf8(name, MAX_NAME_BYTES)
    .replace(/[\s.]+$/, '')
    .replace(/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?=\.|$)/i, '$1_')
  return /[^\s\p{Cf}]/u.test(cut) ? cut : 'Untitled'
}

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
