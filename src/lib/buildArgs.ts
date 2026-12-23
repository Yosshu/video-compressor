export type Codec = 'h264' | 'h265'
export type Resolution = 'original' | 1080 | 720 | 480

export interface CompressOptions {
  codec: Codec
  crf: number
  resolution: Resolution
  removeAudio: boolean
}

export interface BuildArgsOptions extends CompressOptions {
  input: string
  output: string
}

const VIDEO_ARGS: Record<Codec, { encoder: string[]; tag: string[] }> = {
  h264: { encoder: ['-c:v', 'libx264', '-preset', 'veryfast'], tag: [] },
  // hvc1 タグがないと Apple 製品で再生できない
  h265: { encoder: ['-c:v', 'libx265', '-preset', 'ultrafast'], tag: ['-tag:v', 'hvc1'] },
}

/** 短辺を基準に縮小する（拡大はしない）。幅と高さは必ず偶数になる。 */
function scaleFilter(resolution: Resolution): string {
  if (resolution === 'original') return 'scale=trunc(iw/2)*2:trunc(ih/2)*2'
  const width = `if(gt(iw,ih),-2,min(${resolution},trunc(iw/2)*2))`
  const height = `if(gt(iw,ih),min(${resolution},trunc(ih/2)*2),-2)`
  return `scale='${width}':'${height}'`
}

/** ffmpeg.exec() に渡す引数を組み立てる。 */
export function buildArgs(options: BuildArgsOptions): string[] {
  const { codec, crf, resolution, removeAudio, input, output } = options
  const video = VIDEO_ARGS[codec]
  return [
    '-i', input,
    '-map', '0:v:0',
    ...(removeAudio ? [] : ['-map', '0:a:0?']),
    '-vf', scaleFilter(resolution),
    ...video.encoder,
    '-crf', String(crf),
    '-pix_fmt', 'yuv420p',
    ...video.tag,
    ...(removeAudio ? ['-an'] : ['-c:a', 'aac', '-b:a', '128k']),
    '-movflags', '+faststart',
    output,
  ]
}
