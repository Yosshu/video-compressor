import { cancelEstimate, estimate } from '../ffmpeg/estimate'
import { isEngineLoaded } from '../ffmpeg/engine'
import type { VideoInfo } from '../ffmpeg/probe'
import type { CompressOptions } from '../lib/buildArgs'
import { describeEstimate, type SizeEstimate } from '../lib/estimate'
import { formatBytesRange } from '../lib/format'
import { byId } from './dom'
import { announce } from './progress'

// 続けて設定を変えたときに、毎回計算を始めないための待ち時間
const DELAY = 400

const area = byId('estimate')
const value = byId('estimate-value')
const note = byId('estimate-note')

let timer = 0
let finished = new Map<string, SizeEstimate>()
let latest = 0
let settled = false // 表示中の予想が最終結果かどうか
let onInfo: (file: File, info: VideoInfo | null) => void = () => {}

/** 動画の情報が分かったとき、または調べられなかったとき（null）に onProbed を呼ぶ。 */
export function initEstimate(onProbed: typeof onInfo): void {
  onInfo = onProbed
}

const show = (text: string, detail: string) => {
  value.textContent = text
  note.textContent = detail
  area.hidden = false
}

function showEstimate(result: SizeEstimate, file: File, done: boolean): void {
  const range = `約${formatBytesRange(result.low, result.high)}`
  const detail = describeEstimate(result, file.size)
  show(range, done ? `${detail}目安のため、実際とは異なることがあります。` : '計算中です。予想は変わることがあります。')
  settled = done
  if (done) announce(`圧縮後のサイズ予想は${range}です`)
}

/** 今の設定での予想を表示する。計算済みの設定なら、すぐに表示する。 */
export function updateEstimate(file: File, info: VideoInfo, options: CompressOptions): void {
  stop()
  const key = JSON.stringify(options)
  const known = finished.get(key)
  if (known) {
    showEstimate(known, file, true)
    return
  }
  settled = false
  show('計算中…', isEngineLoaded() ? '' : '初回は変換エンジンの読み込みに時間がかかります。')
  const id = latest
  timer = window.setTimeout(async () => {
    try {
      await estimate(file, options, info, {
        onInfo: (probed) => onInfo(file, probed),
        onEstimate: (result, done) => {
          if (id !== latest) return
          if (done) finished.set(key, result)
          showEstimate(result, file, done)
        },
      })
    } catch {
      if (id !== latest) return
      onInfo(file, null)
      show('予想できませんでした', '圧縮はこのまま試せます。')
    }
  }, DELAY)
}

/** 圧縮を始める前に計算を止める。途中の予想は消し、計算済みの予想は残す。 */
export function suspendEstimate(): void {
  stop()
  if (!settled) area.hidden = true
}

/** 別の動画が選ばれたときに、予想を消す。 */
export function resetEstimate(): void {
  stop()
  finished = new Map()
  area.hidden = true
}

function stop(): void {
  latest++
  clearTimeout(timer)
  void cancelEstimate()
}
