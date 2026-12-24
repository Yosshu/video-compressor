import type { FFmpeg } from '@ffmpeg/ffmpeg'
import { buildArgs, type CompressOptions } from '../lib/buildArgs'
import { estimateSize, parsePackets, sampleWindows, type Sample, type SizeEstimate } from '../lib/estimate'
import {
  canUseMultiThread,
  isEngineLoaded,
  loadEngine,
  mountInput,
  setEngineListeners,
  terminateEngine,
  unmountInput,
} from './engine'
import { probe, type VideoInfo } from './probe'

const OUTPUT = '/sample.mp4'
const PACKETS = '/packets.csv'
// 遅い端末で待たせすぎないよう、この時間を過ぎたら途中までの結果で終える
const TIME_BUDGET = 25_000
const MIN_SAMPLES = 3
const SAMPLE_TIMEOUT = 60_000

export interface EstimateCallbacks {
  onInfo: (info: VideoInfo) => void
  /** 1か所試すごとに呼ばれる。done が true なら最終結果。 */
  onEstimate: (estimate: SizeEstimate, done: boolean) => void
}

let running: { controller: AbortController; finished: Promise<void> } | null = null

/** 予想の計算を止め、変換エンジンが空くまで待つ。 */
export async function cancelEstimate(): Promise<void> {
  if (!running) return
  const { controller, finished } = running
  controller.abort()
  // シングルスレッド版は実行中の処理を途中で止められないため、エンジンごと止める
  if (isEngineLoaded() && !canUseMultiThread()) terminateEngine()
  await finished
}

/**
 * 今の設定で数か所を試しに圧縮し、全体のサイズを予想する。
 * 中止されたら何も通知せずに終わり、失敗したら例外を投げる。
 */
export function estimate(
  file: File,
  options: CompressOptions,
  info: VideoInfo,
  callbacks: EstimateCallbacks,
): Promise<void> {
  const controller = new AbortController()
  const { signal } = controller
  // 待っている間も中止できるよう、前の計算の後片付けから含めて1つの処理として登録する
  const task = cancelEstimate()
    .then(() => (signal.aborted ? undefined : run(file, options, info, callbacks, signal)))
    .catch((error: unknown) => {
      if (!signal.aborted) throw error
    })
    .finally(() => {
      if (running === self) running = null
    })
  const self = { controller, finished: task.catch(() => {}) }
  running = self
  return task
}

async function run(
  file: File,
  options: CompressOptions,
  info: VideoInfo,
  callbacks: EstimateCallbacks,
  signal: AbortSignal,
): Promise<void> {
  const ffmpeg = await loadEngine()
  if (signal.aborted) return
  setEngineListeners(null)
  try {
    const input = await mountInput(ffmpeg, file)
    try {
      await sampleAll(ffmpeg, input, options, info, callbacks, signal)
    } catch (error) {
      if (!signal.aborted) throw error
      await ffmpeg.deleteFile(OUTPUT).catch(() => {}) // 書きかけのファイル
    }
    await unmountInput(ffmpeg)
  } catch (error) {
    // 失敗後の仮想FSやメモリは信用できないため、次回は読み込み直す
    terminateEngine()
    throw error
  }
}

async function sampleAll(
  ffmpeg: FFmpeg,
  input: string,
  options: CompressOptions,
  info: VideoInfo,
  { onInfo, onEstimate }: EstimateCallbacks,
  signal: AbortSignal,
): Promise<void> {
  let { duration } = info
  if (info.width === null || duration === null) {
    const probed = await probe(ffmpeg, input)
    if (signal.aborted) return
    if (probed) onInfo(probed)
    duration = probed?.hasVideo ? probed.duration : null
  }
  if (duration === null) throw new Error('動画の長さが分かりません')

  const windows = sampleWindows(duration)
  const samples: Sample[] = []
  const startedAt = Date.now()
  for (const { start, length } of windows) {
    const range = ['-ss', start.toFixed(3), '-t', length.toFixed(3)]
    const args = [...range, ...buildArgs({ ...options, input, output: OUTPUT })]
    const code = await ffmpeg.exec(args, SAMPLE_TIMEOUT, { signal })
    if (code !== 0) throw new Error(`ffmpeg が終了コード ${code} で終了しました`)
    const sample = await measure(ffmpeg, length)
    if (signal.aborted) return
    if (sample) samples.push(sample)
    const done =
      samples.length === windows.length ||
      (samples.length >= MIN_SAMPLES && Date.now() - startedAt > TIME_BUDGET)
    if (samples.length > 0) onEstimate(estimateSize(samples, duration), done)
    if (done) return
  }
  // 映像のない場所があった場合は、測れた分だけで終える
  if (samples.length === 0) throw new Error('映像を読み取れませんでした')
  onEstimate(estimateSize(samples, duration), true)
}

/** 試しに圧縮したファイルの、フレームごとのサイズを集計する。 */
async function measure(ffmpeg: FFmpeg, length: number): Promise<Sample | null> {
  const entries = 'packet=codec_type,size'
  await ffmpeg.ffprobe(['-v', 'error', '-show_entries', entries, '-of', 'csv=p=0', OUTPUT, '-o', PACKETS])
  const csv = (await ffmpeg.readFile(PACKETS, 'utf8')) as string
  await ffmpeg.deleteFile(PACKETS)
  await ffmpeg.deleteFile(OUTPUT)
  return parsePackets(csv, length)
}
