import { formatBytes, outputFileName, reductionPercent } from '../lib/format'
import { byId } from './dom'

const area = byId('result')
const preview = byId<HTMLVideoElement>('preview')
const previewError = byId('preview-error')
const download = byId<HTMLAnchorElement>('download')
const reduction = byId('reduction')

let url: string | null = null

const showPreview = (available: boolean) => {
  preview.hidden = !available
  previewError.hidden = available
}

export function initResult(onRetry: () => void, onAnother: () => void): void {
  byId('retry').addEventListener('click', onRetry)
  byId('another').addEventListener('click', onAnother)
  preview.addEventListener('error', () => {
    if (url) showPreview(false)
  })
  // 映像だけ再生できない場合はエラーにならず、音声だけの動画として読み込まれる
  preview.addEventListener('loadedmetadata', () => showPreview(preview.videoWidth > 0))
}

export function showResult(file: File, blob: Blob): void {
  hideResult()
  url = URL.createObjectURL(blob)
  byId('size-before').textContent = formatBytes(file.size)
  byId('size-after').textContent = formatBytes(blob.size)
  const percent = reductionPercent(file.size, blob.size)
  reduction.textContent =
    percent === null
      ? '元より大きくなりました。画質を下げるか、解像度を縮小してください'
      : `${percent}% 削減しました`
  reduction.classList.toggle('larger', percent === null)
  showPreview(true)
  preview.src = url
  download.href = url
  download.download = outputFileName(file.name)
  area.hidden = false
  byId('result-heading').focus()
}

/** 結果を片付けて、動画が使っていたメモリを解放する。 */
export function hideResult(): void {
  area.hidden = true
  if (!url) return
  URL.revokeObjectURL(url)
  url = null
  preview.removeAttribute('src')
  preview.load()
  download.removeAttribute('href')
}
