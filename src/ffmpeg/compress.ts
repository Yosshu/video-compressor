import type { FFmpeg } from '@ffmpeg/ffmpeg'
import { buildArgs, type CompressOptions } from '../lib/buildArgs'
import { classifyError, CompressError } from '../lib/errors'
import { normalizeProgress } from '../lib/format'
import { isEngineLoaded, loadEngine, mountInput, setEngineListeners, terminateEngine, unmountInput } from './engine'
import { cancelEstimate } from './estimate'
import { probe, type VideoInfo } from './probe'

const OUTPUT = '/output.mp4'
const READ_CHUNK = 16 * 1024 * 1024

export interface CompressCallbacks {
  onLoading: () => void
  onRunning: () => void
  /** null は「進捗が取れない」ことを表す。 */
  onProgress: (progress: number | null) => void
  onLog: (message: string) => void
  onInfo: (info: VideoInfo) => void
}

export class CancelledError extends Error {}

interface Job {
  callbacks: CompressCallbacks
  logs: string[]
  cancelled: boolean
}

let job: Job | null = null

const listeners = {
  onLog: (message: string) => {
    if (!job) return
    job.logs.push(message)
    if (job.logs.length > 200) job.logs.shift()
    job.callbacks.onLog(message)
  },
  onProgress: (progress: number) => job?.callbacks.onProgress(normalizeProgress(progress)),
}

/** 実行中の圧縮を止める。compress() は CancelledError で終わる。 */
export function cancelCompress(): void {
  if (!job) return
  job.cancelled = true
  terminateEngine()
}

export async function compress(
  file: File,
  options: CompressOptions,
  needsProbe: boolean,
  callbacks: CompressCallbacks,
): Promise<Blob> {
  if (job) throw new Error('compress() is already running')
  const self: Job = { callbacks, logs: [], cancelled: false }
  job = self
  let phase: 'load' | 'run' = 'load'
  try {
    const stopped = cancelEstimate()
    if (!isEngineLoaded()) callbacks.onLoading()
    await stopped
    if (self.cancelled) throw new CancelledError()
    const ffmpeg = await loadEngine()
    setEngineListeners(listeners)
    phase = 'run'
    callbacks.onRunning()
    return await run(ffmpeg, file, options, needsProbe, self)
  } catch (error) {
    // 失敗後の仮想FSやメモリは信用できないため、次回は読み込み直す
    terminateEngine()
    if (self.cancelled) throw new CancelledError()
    if (error instanceof CompressError) throw error
    const detail = error instanceof Error ? error.message : String(error)
    throw new CompressError(classifyError(phase, detail, self.logs), detail)
  } finally {
    job = null
  }
}

async function run(
  ffmpeg: FFmpeg,
  file: File,
  options: CompressOptions,
  needsProbe: boolean,
  { callbacks, logs }: Job,
): Promise<Blob> {
  const input = await mountInput(ffmpeg, file)

  if (needsProbe) {
    const info = await probe(ffmpeg, input)
    if (info && !info.hasVideo) throw new CompressError('unsupported', '映像が含まれていません')
    if (info) callbacks.onInfo(info)
  }

  const code = await ffmpeg.exec(buildArgs({ ...options, input, output: OUTPUT }))
  if (code !== 0) {
    const detail = `ffmpeg が終了コード ${code} で終了しました`
    throw new CompressError(classifyError('run', detail, logs), detail)
  }

  const blob = await readAsBlob(ffmpeg, OUTPUT)
  await ffmpeg.deleteFile(OUTPUT)
  await unmountInput(ffmpeg)
  return blob
}

/** 一度に全体をコピーしないよう、分割して Blob にする。 */
async function readAsBlob(ffmpeg: FFmpeg, path: string): Promise<Blob> {
  const parts: Blob[] = []
  const fd = await ffmpeg.open(path, 'r')
  for (;;) {
    const chunk = await ffmpeg.read(fd, READ_CHUNK)
    if (chunk.length > 0) parts.push(new Blob([chunk as Uint8Array<ArrayBuffer>]))
    if (chunk.length < READ_CHUNK) break
  }
  await ffmpeg.close(fd)
  return new Blob(parts, { type: 'video/mp4' })
}
