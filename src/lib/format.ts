const UNITS = ['B', 'KB', 'MB', 'GB'] as const

/** 1024 を 1KB としてサイズを表示する。例: 1536 → "1.5 KB" */
export function formatBytes(bytes: number): string {
  let value = bytes
  let unit = 0
  // 四捨五入で "1024.0 KB" にならないよう、表示上の値で繰り上げを判断する
  while (unit < UNITS.length - 1 && Number(value.toFixed(1)) >= 1024) {
    value /= 1024
    unit++
  }
  return `${unit === 0 ? value : value.toFixed(1)} ${UNITS[unit]}`
}

/** 秒を "1:05" や "1:02:03" の形にする。 */
export function formatDuration(seconds: number): string {
  const total = Math.floor(seconds)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = String(total % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}

/** 削減率（％、小数第1位まで）。圧縮後の方が大きい場合は null を返す。 */
export function reductionPercent(before: number, after: number): number | null {
  if (before <= 0 || after > before) return null
  return Math.round((1 - after / before) * 1000) / 10
}

/** 例: "旅行.mov" → "旅行_compressed.mp4" */
export function outputFileName(name: string): string {
  const dot = name.lastIndexOf('.')
  return `${dot > 0 ? name.slice(0, dot) : name}_compressed.mp4`
}

/** 仮想ファイルシステム用の名前。元の名前は使わず、拡張子だけを引き継ぐ。 */
export function safeInputName(name: string): string {
  const extension = /\.([a-z0-9]{1,8})$/i.exec(name)?.[1]
  return extension ? `input.${extension.toLowerCase()}` : 'input'
}

/** ffmpeg の進捗を 0〜1 に丸める。値として使えない場合は null を返す。 */
export function normalizeProgress(progress: number): number | null {
  if (!Number.isFinite(progress)) return null
  return Math.min(1, Math.max(0, progress))
}

/** 例: "12〜16 MB"。単位は大きい方に合わせる。 */
export function formatBytesRange(low: number, high: number): string {
  let unit = 0
  while (unit < UNITS.length - 1 && Math.round(high / 1024 ** unit) >= 1000) unit++
  const scale = 1024 ** unit
  const digits = unit > 0 && high / scale < 10 ? 1 : 0
  const [from, to] = [(low / scale).toFixed(digits), (high / scale).toFixed(digits)]
  return `${from === to ? to : `${from}〜${to}`} ${UNITS[unit]}`
}
