/** 2秒ずつ最大8か所を試しに圧縮し、全体のサイズを予想するための計算。 */

export interface SampleWindow {
  start: number
  length: number
}

/** 試しに圧縮した1か所分の測定結果。 */
export interface Sample {
  /** 先頭のキーフレームのバイト数 */
  keyframeBytes: number
  /** 2枚目以降のフレームの合計バイト数 */
  otherBytes: number
  frames: number
  audioBytes: number
  length: number
}

export interface SizeEstimate {
  low: number
  high: number
}

const MAX_SAMPLES = 8
const SAMPLE_SECONDS = 2
// libx264 と libx265 は、少なくとも250フレームに1枚キーフレームを入れる
const KEYFRAME_INTERVAL = 250
// MP4 が1フレームごとに持つ管理情報の、おおよその大きさ
const CONTAINER_BYTES_PER_FRAME = 12

/**
 * 試す場所を決める。短い動画では全体を隙間なく分ける。
 * 途中でも偏りの少ない予想を出せるよう、離れた場所から順に並べる。
 */
export function sampleWindows(duration: number): SampleWindow[] {
  const count = Math.min(MAX_SAMPLES, Math.max(1, Math.floor(duration / SAMPLE_SECONDS)))
  const length = Math.min(count === MAX_SAMPLES ? SAMPLE_SECONDS : Infinity, duration / count)
  return [4, 1, 6, 3, 0, 5, 2, 7]
    .filter((index) => index < count)
    .map((index) => ({ start: (duration * (index + 0.5)) / count - length / 2, length }))
}

/** ffprobe の「種類,サイズ」の一覧を集計する。映像がなければ null を返す。 */
export function parsePackets(csv: string, length: number): Sample | null {
  const sample: Sample = { keyframeBytes: 0, otherBytes: 0, frames: 0, audioBytes: 0, length }
  for (const line of csv.split('\n')) {
    const [type, size] = line.trim().split(',')
    const bytes = Number(size)
    if (!Number.isFinite(bytes)) continue
    if (type === 'audio') sample.audioBytes += bytes
    if (type !== 'video') continue
    if (sample.frames === 0) sample.keyframeBytes = bytes
    else sample.otherBytes += bytes
    sample.frames++
  }
  return sample.frames > 0 ? sample : null
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)

/**
 * 測定結果から全体のサイズを予想する。
 * 短く切ると、大きいキーフレームの割合が実際より増えるため、分けて数え直す。
 */
export function estimateSize(samples: Sample[], duration: number): SizeEstimate {
  const seconds = sum(samples.map((sample) => sample.length))
  const sampledFrames = sum(samples.map((sample) => sample.frames))
  const frames = (sampledFrames / seconds) * duration
  const otherFrames = Math.max(1, sampledFrames - samples.length)
  const keyframe = sum(samples.map((sample) => sample.keyframeBytes)) / samples.length
  const total =
    (sum(samples.map((sample) => sample.otherBytes)) / otherFrames) * frames +
    keyframe * (1 + Math.floor(frames / KEYFRAME_INTERVAL)) +
    (sum(samples.map((sample) => sample.audioBytes)) / seconds) * duration +
    CONTAINER_BYTES_PER_FRAME * frames
  const margin = errorMargin(samples)
  return { low: total * (1 - margin), high: total * (1 + margin) }
}

/** 予想の幅。場面ごとの差が大きいほど広げる。係数は実際の動画で測った誤差から決めた。 */
function errorMargin(samples: Sample[]): number {
  const rates = samples.map((sample) => sample.otherBytes / sample.length)
  const mean = sum(rates) / rates.length
  if (rates.length < 2 || mean === 0) return 0.12
  const deviation = Math.sqrt(sum(rates.map((rate) => (rate - mean) ** 2)) / (rates.length - 1))
  return Math.min(0.6, 0.12 + (0.7 * deviation) / mean / Math.sqrt(rates.length))
}

/** 元のサイズと比べた見込みを文章にする。 */
export function describeEstimate({ low, high }: SizeEstimate, originalSize: number): string {
  if (low >= originalSize) return '元より大きくなりそうです。画質を下げるか、解像度を縮小してください。'
  if (high >= originalSize) return '元とあまり変わらないか、大きくなる可能性があります。'
  const percent = Math.round((1 - (low + high) / 2 / originalSize) * 100)
  return `元より約${percent}%小さくなる見込みです。`
}
