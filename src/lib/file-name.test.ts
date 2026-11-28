import { describe, expect, it } from 'vitest'
import { sanitizeFileName } from './file-name'

describe('sanitizeFileName (StrataLM name rule, on every OS)', () => {
  it('replaces each of / \\ : * ? " < > | # ^ [ ] with a space and folds the runs', () => {
    expect(sanitizeFileName('a/b\\c:d*e?f"g<h>i|j#k^l[m]n')).toBe('a b c d e f g h i j k l m n')
    expect(sanitizeFileName('A: b?')).toBe('A b')
    expect(sanitizeFileName('#tag [x]  a|b ^c')).toBe('tag x a b c')
  })
  it('removes control characters and leading dots, drops trailing dots and spaces', () => {
    expect(sanitizeFileName('a\u0001b\u007f')).toBe('ab')
    expect(sanitizeFileName('.hidden')).toBe('hidden')
    expect(sanitizeFileName('report. . ')).toBe('report')
  })
  it('keeps Windows device names safe by appending _ to the name before any extension', () => {
    expect(sanitizeFileName('CON')).toBe('CON_')
    expect(sanitizeFileName('lpt9.txt')).toBe('lpt9_.txt')
    expect(sanitizeFileName('com10')).toBe('com10')
    expect(sanitizeFileName('Console')).toBe('Console')
  })
  it('normalizes to NFC, keeps Chinese, trims, cuts at 240 UTF-8 bytes, and is never empty', () => {
    expect(sanitizeFileName('Cafe\u0301')).toBe('Caf\u00e9')
    expect(sanitizeFileName('  显存超分配与调度  ')).toBe('显存超分配与调度')
    expect(sanitizeFileName('x'.repeat(300))).toHaveLength(240)
    expect(sanitizeFileName(' [] ')).toBe('Untitled')
    expect(sanitizeFileName('...')).toBe('Untitled')
  })
  it('does not leave a trailing space or dot after the cut', () => {
    expect(sanitizeFileName('x'.repeat(239) + ' y')).toBe('x'.repeat(239))
  })
  it('never splits a surrogate pair, so the name always encodes', () => {
    const cases: Array<[string, string]> = [
      ['x'.repeat(244) + '😀tail', 'x'.repeat(240)],
      ['x'.repeat(237) + '😀tail', 'x'.repeat(237)],
      ['x'.repeat(236) + '😀tail', 'x'.repeat(236) + '😀'],
      ['😀'.repeat(100), '😀'.repeat(60)],
    ]
    for (const [input, name] of cases) {
      expect(sanitizeFileName(input)).toBe(name)
      expect(() => encodeURIComponent(name)).not.toThrow()
    }
  })
  it('keeps a name within 240 UTF-8 bytes, cut on whole code points', () => {
    const name = sanitizeFileName('显'.repeat(300))
    expect(new TextEncoder().encode(name).length).toBeLessThanOrEqual(240)
    expect(name).toBe('显'.repeat(80))
  })
})
