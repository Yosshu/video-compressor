import { describe, expect, it } from 'vitest'
import { parseProbe } from '../src/ffmpeg/probe'

const video = { codec_type: 'video', width: 1920, height: 1080 }

describe('parseProbe', () => {
  it('解像度と長さを読み取る', () => {
    const json = JSON.stringify({ streams: [{ codec_type: 'audio' }, video], format: { duration: '3.5' } })
    expect(parseProbe(json)).toEqual({ hasVideo: true, width: 1920, height: 1080, duration: 3.5 })
  })
  it('90度回転している動画は幅と高さを入れ替える', () => {
    const json = JSON.stringify({ streams: [{ ...video, side_data_list: [{ rotation: -90 }] }] })
    expect(parseProbe(json)).toEqual({ hasVideo: true, width: 1080, height: 1920, duration: null })
  })
  it('映像がないことを見分ける', () => {
    expect(parseProbe('{"streams":[{"codec_type":"audio"}]}').hasVideo).toBe(false)
  })
})
