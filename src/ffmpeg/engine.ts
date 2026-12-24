import { FFFSType, FFmpeg } from '@ffmpeg/ffmpeg'
import stCoreURL from '@ffmpeg/core?url'
import stWasmURL from '@ffmpeg/core/wasm?url'
import mtCoreURL from '@ffmpeg/core-mt?url'
import mtWasmURL from '@ffmpeg/core-mt/wasm?url'
import { safeInputName } from '../lib/format'

const INPUT_DIR = '/input'

export interface EngineListeners {
  onLog: (message: string) => void
  onProgress: (progress: number) => void
}

/** H.265（libx265）はマルチスレッド版のコアにしか入っていない。 */
export const canUseMultiThread = (): boolean => globalThis.crossOriginIsolated === true

let current: { ffmpeg: FFmpeg; ready: Promise<unknown> } | null = null
let listeners: EngineListeners | null = null

export const isEngineLoaded = (): boolean => current?.ffmpeg.loaded === true

/** ログと進捗の送り先を切り替える。null のときは捨てる。 */
export function setEngineListeners(next: EngineListeners | null): void {
  listeners = next
}

/** 環境に合うコアだけを読み込む。読み込み済み、または読み込み中なら、それを使い回す。 */
export async function loadEngine(): Promise<FFmpeg> {
  if (!current) {
    const ffmpeg = new FFmpeg()
    ffmpeg.on('log', ({ message }) => listeners?.onLog(message))
    ffmpeg.on('progress', ({ progress }) => listeners?.onProgress(progress))
    const ready = ffmpeg.load(
      canUseMultiThread()
        ? { coreURL: mtCoreURL, wasmURL: mtWasmURL }
        : { coreURL: stCoreURL, wasmURL: stWasmURL },
    )
    current = { ffmpeg, ready }
  }
  const engine = current
  try {
    await engine.ready
  } catch (error) {
    if (current === engine) terminateEngine() // 次回は最初から読み込み直す
    throw error
  }
  return engine.ffmpeg
}

/** 実行中の処理も含めて止める。次回は loadEngine() で読み込み直す。 */
export function terminateEngine(): void {
  current?.ffmpeg.terminate()
  current = null
}

/** 動画をコピーせずに仮想FSから読めるようにし、そのパスを返す。 */
export async function mountInput(ffmpeg: FFmpeg, file: File): Promise<string> {
  // 日本語や記号を含む名前で失敗しないよう、安全な名前に置き換える
  const name = safeInputName(file.name)
  await ffmpeg.createDir(INPUT_DIR)
  await ffmpeg.mount(FFFSType.WORKERFS, { files: [new File([file], name)] }, INPUT_DIR)
  return `${INPUT_DIR}/${name}`
}

export async function unmountInput(ffmpeg: FFmpeg): Promise<void> {
  await ffmpeg.unmount(INPUT_DIR)
  await ffmpeg.deleteDir(INPUT_DIR)
}
