export type ErrorKind = 'load' | 'unsupported' | 'memory' | 'other'

/** 原因の分類に必要な情報を持つ、圧縮処理の失敗。 */
export class CompressError extends Error {
  constructor(readonly kind: ErrorKind, detail: string) {
    super(detail)
    this.name = 'CompressError'
  }
}

export const ERROR_MESSAGES: Record<ErrorKind, string> = {
  load: '変換エンジンを読み込めませんでした。通信環境を確認して、もう一度お試しください。',
  unsupported:
    'この動画の形式には対応していないか、ファイルが壊れています。別の動画を選ぶか、MP4形式に変換してからお試しください。',
  memory:
    'メモリが不足しました。ほかのタブやアプリを閉じるか、短い動画や小さい解像度でお試しください。',
  other: '圧縮に失敗しました。設定を変えて、もう一度お試しください。続く場合は「詳細ログ」を確認してください。',
}

const MEMORY =
  /out of memory|out of bounds|(could ?not|cannot|failed to) (allocate|enlarge)|allocation failed|invalid (typed )?array (buffer )?length|malloc.*fail/i

const UNSUPPORTED =
  /invalid data found when processing input|moov atom not found|could not find codec parameters|matches no streams|decoder .*not found|decoding requested, but no decoder|unknown format/i

/** 例外の内容とログから、失敗の原因を分類する。 */
export function classifyError(phase: 'load' | 'run', detail: string, logs: readonly string[] = []): ErrorKind {
  const text = [detail, ...logs].join('\n')
  if (MEMORY.test(text)) return 'memory'
  if (phase === 'load') return 'load'
  if (UNSUPPORTED.test(text)) return 'unsupported'
  return 'other'
}
