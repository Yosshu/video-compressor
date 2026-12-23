import { FFmpeg } from '@ffmpeg/ffmpeg'
import stCoreURL from '@ffmpeg/core?url'
import stWasmURL from '@ffmpeg/core/wasm?url'
import mtCoreURL from '@ffmpeg/core-mt?url'
import mtWasmURL from '@ffmpeg/core-mt/wasm?url'

/** H.265（libx265）はマルチスレッド版のコアにしか入っていない。 */
export const canUseMultiThread = (): boolean => globalThis.crossOriginIsolated === true

let current: FFmpeg | null = null

export interface EngineListeners {
  onLog: (message: string) => void
  onProgress: (progress: number) => void
}

export const isEngineLoaded = (): boolean => current?.loaded === true

/** 環境に合うコアだけを読み込む。読み込み済みならそれを使い回す。 */
export async function loadEngine(listeners: EngineListeners): Promise<FFmpeg> {
  if (current?.loaded) return current

  terminateEngine()
  const ffmpeg = new FFmpeg()
  current = ffmpeg
  ffmpeg.on('log', ({ message }) => listeners.onLog(message))
  ffmpeg.on('progress', ({ progress }) => listeners.onProgress(progress))
  await ffmpeg.load(
    canUseMultiThread()
      ? { coreURL: mtCoreURL, wasmURL: mtWasmURL }
      : { coreURL: stCoreURL, wasmURL: stWasmURL },
  )
  return ffmpeg
}

/** 実行中の処理も含めて止める。次回は loadEngine() で読み込み直す。 */
export function terminateEngine(): void {
  current?.terminate()
  current = null
}
