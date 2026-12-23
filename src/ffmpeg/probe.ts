import type { FFmpeg } from '@ffmpeg/ffmpeg'

export interface VideoInfo {
  width: number | null
  height: number | null
  duration: number | null
}

export interface ProbeResult extends VideoInfo {
  hasVideo: boolean
}

interface ProbeJson {
  streams?: {
    codec_type?: string
    width?: number
    height?: number
    side_data_list?: { rotation?: number }[]
  }[]
  format?: { duration?: string }
}

/** ffprobe の JSON を読み取る。回転情報があれば、表示時の向きに合わせる。 */
export function parseProbe(json: string): ProbeResult {
  const { streams = [], format } = JSON.parse(json) as ProbeJson
  const video = streams.find((stream) => stream.codec_type === 'video')
  const rotation = video?.side_data_list?.find((data) => data.rotation !== undefined)?.rotation ?? 0
  const sideways = Math.abs(rotation) % 180 === 90
  const width = video?.width || null
  const height = video?.height || null
  const duration = Number(format?.duration)
  return {
    hasVideo: video !== undefined,
    width: sideways ? height : width,
    height: sideways ? width : height,
    duration: duration > 0 ? duration : null,
  }
}

/** 動画の情報を取得する。取得できなければ null を返す（圧縮は続けられる）。 */
export async function probe(ffmpeg: FFmpeg, input: string): Promise<ProbeResult | null> {
  const output = '/probe.json'
  const code = await ffmpeg.ffprobe(['-v', 'error', '-show_streams', '-show_format', '-of', 'json', input, '-o', output])
  try {
    const json = (await ffmpeg.readFile(output, 'utf8')) as string
    await ffmpeg.deleteFile(output)
    return code === 0 ? parseProbe(json) : null
  } catch {
    return null
  }
}
