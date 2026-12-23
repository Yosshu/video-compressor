import { formatDuration } from '../lib/format'
import { byId } from './dom'

const MAX_LOG_LINES = 200

const area = byId('progress-area')
const label = byId('progress-label')
const percent = byId('progress-percent')
const bar = byId<HTMLProgressElement>('progress')
const elapsed = byId('elapsed')
const announcer = byId('announcer')
const logArea = byId<HTMLDetailsElement>('log-area')
const log = byId('log')

let timer = 0
let announcedStep = 0
let logLines: string[] = []

/** 画面には出さず、スクリーンリーダーだけに伝える。 */
export function announce(text: string): void {
  announcer.textContent = text
}

/** 文言を画面に出し、スクリーンリーダーにも伝える。％は不明として扱う。 */
export function setStage(text: string): void {
  label.textContent = text
  announce(text)
  setProgress(null)
}

/** 0〜1 の進捗を表示する。null のときは％を出さず、処理中であることだけを示す。 */
export function setProgress(value: number | null): void {
  if (value === null) {
    bar.removeAttribute('value')
    percent.textContent = ''
    return
  }
  const rounded = Math.floor(value * 100)
  bar.value = rounded
  percent.textContent = `${rounded}%`
  // 読み上げが多すぎないよう、25% ごとに伝える
  const step = Math.floor(rounded / 25)
  if (step > announcedStep && rounded < 100) {
    announcedStep = step
    announce(`${rounded}% 完了`)
  }
}

export function startProgress(): void {
  const startedAt = Date.now()
  announcedStep = 0
  elapsed.textContent = formatDuration(0)
  timer = window.setInterval(() => {
    elapsed.textContent = formatDuration((Date.now() - startedAt) / 1000)
  }, 500)
  logLines = []
  log.textContent = ''
  logArea.hidden = false
  area.hidden = false
}

export function stopProgress(): void {
  clearInterval(timer)
  announce('')
  area.hidden = true
}

export function appendLog(message: string): void {
  logLines = [...logLines, message].slice(-MAX_LOG_LINES)
  log.textContent = logLines.join('\n')
  log.scrollTop = log.scrollHeight
}

export function clearLog(): void {
  logArea.hidden = true
}
