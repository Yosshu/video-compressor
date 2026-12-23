import { describe, expect, it } from 'vitest'
import { buildArgs, type BuildArgsOptions } from '../src/lib/buildArgs'

const base: BuildArgsOptions = {
  codec: 'h264',
  crf: 24,
  resolution: 'original',
  removeAudio: false,
  input: '/input/input.mov',
  output: '/output.mp4',
}
const valueOf = (args: string[], flag: string) => args[args.indexOf(flag) + 1]

describe('buildArgs', () => {
  it('H.264・元の解像度・音声ありの引数を組み立てる', () => {
    expect(buildArgs(base)).toEqual([
      '-i', '/input/input.mov',
      '-map', '0:v:0', '-map', '0:a:0?',
      '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2',
      '-c:v', 'libx264', '-preset', 'veryfast',
      '-crf', '24', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '128k',
      '-movflags', '+faststart',
      '/output.mp4',
    ])
  })

  it('H.265 では libx265、ultrafast、hvc1 タグを使う', () => {
    const args = buildArgs({ ...base, codec: 'h265', crf: 27 })
    expect(valueOf(args, '-c:v')).toBe('libx265')
    expect(valueOf(args, '-preset')).toBe('ultrafast')
    expect(valueOf(args, '-tag:v')).toBe('hvc1')
    expect(valueOf(args, '-crf')).toBe('27')
  })

  it('H.264 では hvc1 タグを付けない', () => {
    expect(buildArgs(base)).not.toContain('-tag:v')
  })

  it('音声を削除するときは -an だけを付け、音声の -map と -c:a を付けない', () => {
    const args = buildArgs({ ...base, removeAudio: true })
    expect(args).toContain('-an')
    expect(args).not.toContain('0:a:0?')
    expect(args).not.toContain('-c:a')
    expect(args).not.toContain('-b:a')
  })

  it.each([1080, 720, 480] as const)('%ip では短辺を基準に縮小する', (resolution) => {
    const filter = valueOf(buildArgs({ ...base, resolution }), '-vf')
    expect(filter).toBe(
      `scale='if(gt(iw,ih),-2,min(${resolution},trunc(iw/2)*2))':'if(gt(iw,ih),min(${resolution},trunc(ih/2)*2),-2)'`,
    )
    expect(filter).not.toContain('"')
  })
})
