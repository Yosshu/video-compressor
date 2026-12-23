import type { VideoInfo } from '../ffmpeg/probe'
import { formatBytes, formatDuration } from '../lib/format'
import { byId } from './dom'

const LARGE_FILE = 500 * 1024 * 1024
const METADATA_TIMEOUT = 10_000
// ブラウザが種類を判定できない（file.type が空になる）形式は、拡張子で見分ける
const VIDEO_EXTENSION = /\.(mp4|m4v|mov|mkv|webm|avi|wmv|flv|mpe?g|m2ts|mts|ts|3gp|3g2|ogv|vob)$/i

const input = byId<HTMLInputElement>('file-input')
const dropZone = byId('drop-zone')
const fileError = byId('file-error')

const isVideo = (file: File) => file.type.startsWith('video/') || VIDEO_EXTENSION.test(file.name)

/** ファイルが選ばれたら onSelect を呼ぶ。動画以外や複数のファイルはエラーを表示する。 */
export function initFileInput(onSelect: (file: File) => void): void {
  const accept = (files: FileList | null | undefined) => {
    const file = files?.[0]
    if (input.disabled || !files || !file) return
    if (files.length > 1) {
      fileError.textContent = '一度に選べる動画は1つだけです。1つだけ選び直してください。'
    } else if (!isVideo(file)) {
      fileError.textContent = `「${file.name}」は動画ファイルではありません。動画を選んでください。`
    } else {
      fileError.textContent = ''
      onSelect(file)
    }
  }

  input.addEventListener('change', () => {
    accept(input.files)
    input.value = '' // 同じファイルをもう一度選べるようにする
  })

  // 枠の外に落としても、ブラウザが動画を開いてページを離れないようにする
  window.addEventListener('dragover', (event) => {
    event.preventDefault()
    const inside = !input.disabled && dropZone.contains(event.target as Node)
    dropZone.classList.toggle('dragging', inside)
    if (event.dataTransfer) event.dataTransfer.dropEffect = inside ? 'copy' : 'none'
  })
  window.addEventListener('dragleave', () => dropZone.classList.remove('dragging'))
  window.addEventListener('drop', (event) => {
    event.preventDefault()
    dropZone.classList.remove('dragging')
    if (dropZone.contains(event.target as Node)) accept(event.dataTransfer?.files)
  })
}

export function setFileInputEnabled(enabled: boolean): void {
  input.disabled = !enabled
  dropZone.classList.toggle('disabled', !enabled)
}

export const openFilePicker = (): void => input.click()

/** 動画の情報を表示する。info が null のときは確認中、値が null の項目は未取得を表す。 */
export function showFileInfo(file: File, info: VideoInfo | null, unknownText: string): void {
  byId('info-name').textContent = file.name
  byId('info-size').textContent = formatBytes(file.size)
  byId('info-resolution').textContent = !info
    ? '確認中'
    : info.width && info.height
      ? `${info.width} × ${info.height}`
      : unknownText
  byId('info-duration').textContent = !info
    ? '確認中'
    : info.duration !== null
      ? formatDuration(info.duration)
      : unknownText
  byId('file-info').hidden = false
  byId('size-warning').textContent =
    file.size >= LARGE_FILE ? '時間がかかる、またはメモリ不足で失敗する可能性があります' : ''
}

/** ブラウザの機能で動画の情報を読む。再生できない形式では、分からない項目が null になる。 */
export function readVideoInfo(file: File): Promise<VideoInfo> {
  return new Promise((resolve) => {
    const video = document.createElement('video')
    const url = URL.createObjectURL(file)
    const finish = () => {
      clearTimeout(timer)
      const { videoWidth, videoHeight, duration } = video
      resolve({
        width: videoWidth || null,
        height: videoHeight || null,
        duration: Number.isFinite(duration) && duration > 0 ? duration : null,
      })
      video.onloadedmetadata = video.onerror = null
      video.removeAttribute('src')
      video.load() // 読み込みを止めてから URL を解放する
      URL.revokeObjectURL(url)
    }
    const timer = setTimeout(finish, METADATA_TIMEOUT)
    video.onloadedmetadata = finish
    video.onerror = finish
    video.muted = true
    video.preload = 'metadata'
    video.src = url
  })
}
