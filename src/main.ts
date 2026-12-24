import './style.css'
import { cancelCompress, CancelledError, compress } from './ffmpeg/compress'
import type { VideoInfo } from './ffmpeg/probe'
import { CompressError, ERROR_MESSAGES } from './lib/errors'
import { byId } from './ui/dom'
import { initFileInput, openFilePicker, readVideoInfo, setFileInputEnabled, showFileInfo } from './ui/fileInput'
import { initEstimate, resetEstimate, suspendEstimate, updateEstimate } from './ui/estimate'
import { announce, appendLog, clearLog, setProgress, setStage, startProgress, stopProgress } from './ui/progress'
import { hideResult, initResult, showResult } from './ui/result'
import { initSettings, readSettings, setSettingsEnabled } from './ui/settings'

const start = byId<HTMLButtonElement>('start')
const cancel = byId<HTMLButtonElement>('cancel')
const notice = byId('run-notice')
const runError = byId('run-error')

let file: File | null = null
let info: VideoInfo | null = null

const clearMessages = () => {
  notice.textContent = ''
  runError.textContent = ''
}

async function selectFile(selected: File): Promise<void> {
  file = selected
  info = null
  start.disabled = true
  hideResult()
  clearMessages()
  clearLog()
  resetEstimate()
  showFileInfo(selected, null, '')
  const loaded = await readVideoInfo(selected)
  if (file !== selected) return // 読み取り中に別の動画が選ばれた
  info = loaded
  // 分からない項目は、サイズを予想するときに ffprobe で調べる
  showFileInfo(selected, loaded, '確認中')
  start.disabled = false
  refreshEstimate()
}

function refreshEstimate(): void {
  if (file && info) updateEstimate(file, info, readSettings())
}

const warnBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault()

function setRunning(running: boolean): void {
  setFileInputEnabled(!running)
  setSettingsEnabled(!running)
  start.hidden = running
  if (running) {
    startProgress()
    cancel.focus()
    window.addEventListener('beforeunload', warnBeforeUnload)
  } else {
    stopProgress()
    window.removeEventListener('beforeunload', warnBeforeUnload)
  }
}

async function runCompress(): Promise<void> {
  if (!file || !info) return
  const target = file
  const options = readSettings()
  const needsProbe = info.width === null || info.duration === null
  hideResult()
  clearMessages()
  suspendEstimate()
  setRunning(true)
  try {
    const blob = await compress(target, options, needsProbe, {
      onLoading: () => setStage('変換エンジンを読み込み中（初回のみ時間がかかります）'),
      onRunning: () => setStage('処理中'),
      onProgress: setProgress,
      onLog: appendLog,
      onInfo: (probed) => {
        info = probed
        showFileInfo(target, probed, '不明')
      },
    })
    setRunning(false)
    showResult(target, blob)
    announce('圧縮が完了しました')
  } catch (error) {
    setRunning(false)
    start.focus()
    if (error instanceof CancelledError) {
      notice.textContent = 'キャンセルしました'
      refreshEstimate()
      return
    }
    const kind = error instanceof CompressError ? error.kind : 'other'
    appendLog(`エラー: ${error instanceof Error ? error.message : String(error)}`)
    runError.textContent = ERROR_MESSAGES[kind]
  }
}

initFileInput((selected) => void selectFile(selected))
initSettings(refreshEstimate)
initEstimate((target, probed) => {
  if (file !== target) return
  if (probed) info = probed
  if (info) showFileInfo(target, info, '不明')
})
initResult(() => byId('settings-heading').focus(), openFilePicker)
start.addEventListener('click', () => void runCompress())
cancel.addEventListener('click', cancelCompress)
