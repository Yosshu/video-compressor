import { describe, expect, it } from 'vitest'
import { PRESET_CRF, presetForCrf } from '../src/lib/presets'

describe('プリセット', () => {
  it('コーデックごとの CRF が仕様どおり', () => {
    expect(PRESET_CRF.h264).toEqual({ high: 20, balanced: 24, small: 28 })
    expect(PRESET_CRF.h265).toEqual({ high: 23, balanced: 27, small: 31 })
  })
  it('CRF から対応するプリセットを探す', () => {
    expect(presetForCrf('h264', 24)).toBe('balanced')
    expect(presetForCrf('h265', 24)).toBeNull()
  })
})
