import { describe, expect, it } from 'vitest'
import { classifyError } from '../src/lib/errors'

describe('classifyError', () => {
  it('読み込み中の失敗は load', () => {
    expect(classifyError('load', 'failed to import ffmpeg-core.js')).toBe('load')
  })
  it('読み込み中でもメモリ不足なら memory', () => {
    expect(classifyError('load', 'WebAssembly.Memory(): could not allocate memory')).toBe('memory')
  })
  it.each(['Array buffer allocation failed', 'RuntimeError: memory access out of bounds', 'Cannot allocate memory'])(
    'メモリ不足: %s',
    (detail) => expect(classifyError('run', detail)).toBe('memory'),
  )
  it('ログから非対応形式を見分ける', () => {
    const logs = ['Error opening input: Invalid data found when processing input']
    expect(classifyError('run', '終了コード 1', logs)).toBe('unsupported')
  })
  it('どれにも当てはまらなければ other', () => {
    expect(classifyError('run', '終了コード 1', ['Conversion failed!'])).toBe('other')
  })
})
