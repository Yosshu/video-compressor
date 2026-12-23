import './style.css'
import { cancelCompress, CancelledError, compress } from './ffmpeg/compress'
import type { VideoInfo } from './ffmpeg/probe'
import { CompressError, ERROR_MESSAGES } from './lib/errors'
import { byId } from './ui/dom'
import { initFileInput, openFilePicker, readVideoInfo, setFileInputEnabled, showFileInfo } from './ui/fileInput'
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
  showFileInfo(selected, null, '')
  const loaded = await readVideoInfo(selected)
  if (file !== selected) return // 読み取り中に別の動画が選ばれた
  info = loaded
  showFileInfo(selected, loaded, '不明（圧縮開始時に取得します）')
  start.disabled = false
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
      return
    }
    const kind = error instanceof CompressError ? error.kind : 'other'
    appendLog(`エラー: ${error instanceof Error ? error.message : String(error)}`)
    runError.textContent = ERROR_MESSAGES[kind]
  }
}

initFileInput((selected) => void selectFile(selected))
initSettings()
initResult(() => byId('settings-heading').focus(), openFilePicker)
start.addEventListener('click', () => void runCompress())
cancel.addEventListener('click', cancelCompress)
