import { describe, expect, it } from 'vitest'
import {
  formatBytes,
  formatDuration,
  normalizeProgress,
  outputFileName,
  reductionPercent,
  safeInputName,
} from '../src/lib/format'

describe('formatBytes', () => {
  it.each([
    [0, '0 B'],
    [1023, '1023 B'],
    [1024, '1.0 KB'],
    [1536, '1.5 KB'],
    [1024 * 1024 - 1, '1.0 MB'],
    [500 * 1024 * 1024, '500.0 MB'],
    [3 * 1024 ** 3, '3.0 GB'],
    [2000 * 1024 ** 3, '2000.0 GB'],
  ])('%i → %s', (bytes, expected) => expect(formatBytes(bytes)).toBe(expected))
})

describe('formatDuration', () => {
  it.each([
    [0.4, '0:00'],
    [65.9, '1:05'],
    [3723, '1:02:03'],
  ])('%d → %s', (seconds, expected) => expect(formatDuration(seconds)).toBe(expected))
})

describe('reductionPercent', () => {
  it('削減率を小数第1位まで求める', () => {
    expect(reductionPercent(1000, 250)).toBe(75)
    expect(reductionPercent(3000, 1000)).toBe(66.7)
  })
  it('同じサイズなら 0', () => expect(reductionPercent(100, 100)).toBe(0))
  it('大きくなった場合や元が 0 の場合は null', () => {
    expect(reductionPercent(100, 101)).toBeNull()
    expect(reductionPercent(0, 0)).toBeNull()
  })
})

describe('outputFileName', () => {
  it.each([
    ['movie.mov', 'movie_compressed.mp4'],
    ['旅行の動画 #1 (100%).mp4', '旅行の動画 #1 (100%)_compressed.mp4'],
    ['a.b.c.mkv', 'a.b.c_compressed.mp4'],
    ['noextension', 'noextension_compressed.mp4'],
    ['.mp4', '.mp4_compressed.mp4'],
  ])('%s → %s', (name, expected) => expect(outputFileName(name)).toBe(expected))
})

describe('safeInputName', () => {
  it.each([
    ['旅行 #1.MOV', 'input.mov'],
    ['a.b.mkv', 'input.mkv'],
    ['変な.拡張子', 'input'],
    ['none', 'input'],
  ])('%s → %s', (name, expected) => expect(safeInputName(name)).toBe(expected))
})

describe('normalizeProgress', () => {
  it('0〜1 に丸める', () => {
    expect(normalizeProgress(-3)).toBe(0)
    expect(normalizeProgress(0.4)).toBe(0.4)
    expect(normalizeProgress(12)).toBe(1)
  })
  it('数値として使えない場合は null', () => {
    expect(normalizeProgress(NaN)).toBeNull()
    expect(normalizeProgress(Infinity)).toBeNull()
  })
})
