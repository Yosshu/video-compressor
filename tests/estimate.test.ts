import { describe, expect, it } from 'vitest'
import { describeEstimate, estimateSize, parsePackets, sampleWindows, type Sample } from '../src/lib/estimate'
import { formatBytesRange } from '../src/lib/format'

describe('sampleWindows', () => {
  it('長い動画では2秒ずつ8か所を、動画の範囲内から選ぶ', () => {
    const windows = sampleWindows(600)
    expect(windows).toHaveLength(8)
    expect(new Set(windows.map((window) => window.start)).size).toBe(8)
    for (const { start, length } of windows) {
      expect(length).toBe(2)
      expect(start).toBeGreaterThanOrEqual(0)
      expect(start + length).toBeLessThanOrEqual(600)
    }
  })
  it.each([0.5, 3, 5, 10, 15.9])('%d秒の短い動画では、全体を隙間なく分ける', (duration) => {
    const windows = sampleWindows(duration).sort((a, b) => a.start - b.start)
    let end = 0
    for (const window of windows) {
      expect(window.start).toBeCloseTo(end)
      end = window.start + window.length
    }
    expect(end).toBeCloseTo(duration)
  })
})

describe('parsePackets', () => {
  it('先頭のフレーム、残りのフレーム、音声を分けて集計する', () => {
    expect(parsePackets('video,1000\naudio,50\nvideo,200\nvideo,300\naudio,60\n', 2)).toEqual({
      keyframeBytes: 1000, otherBytes: 500, frames: 3, audioBytes: 110, length: 2,
    })
  })
  it('映像がなければ null', () => expect(parsePackets('audio,50\n', 2)).toBeNull())
})

describe('estimateSize', () => {
  const sample: Sample = { keyframeBytes: 10_000, otherBytes: 59_000, frames: 60, audioBytes: 2_000, length: 2 }
  const middle = ({ low, high }: { low: number; high: number }) => (low + high) / 2

  it('キーフレームを250フレームに1枚として数え直す', () => {
    // 100秒 = 3000フレーム。残り 1000B×3000 + キーフレーム 10000B×13 + 音声 1000B×100 + 管理情報 12B×3000
    expect(middle(estimateSize([sample, sample], 100))).toBeCloseTo(3_266_000)
  })
  it('場面ごとの差が大きいほど幅を広げる', () => {
    const steady = estimateSize([sample, sample], 100)
    const varied = estimateSize([{ ...sample, otherBytes: 20_000 }, { ...sample, otherBytes: 98_000 }], 100)
    expect(varied.high / varied.low).toBeGreaterThan(steady.high / steady.low)
    expect(varied.low).toBeGreaterThan(0)
  })
})

describe('予想の表示', () => {
  it.each([
    [12.4e6, 16.9e6, '12〜16 MB'],
    [0.95 * 1024 ** 2, 1.32 * 1024 ** 2, '0.9〜1.3 MB'],
    [100 * 1024, 140 * 1024, '100〜140 KB'],
    [300, 400, '300〜400 B'],
    [900 * 1024 ** 2, 1100 * 1024 ** 2, '0.9〜1.1 GB'],
    [50 * 1024, 50 * 1024, '50 KB'],
  ])('%d〜%d → %s', (low, high, expected) => expect(formatBytesRange(low, high)).toBe(expected))

  it('元のサイズと比べた見込みを伝える', () => {
    expect(describeEstimate({ low: 30, high: 50 }, 100)).toBe('元より約60%小さくなる見込みです。')
    expect(describeEstimate({ low: 90, high: 110 }, 100)).toContain('変わらない')
    expect(describeEstimate({ low: 100, high: 130 }, 100)).toContain('大きくなりそうです')
  })
})
