// ステップ1の動作確認用。ステップ4で本来の画面に置き換える。
import { FFFSType } from '@ffmpeg/ffmpeg'
import { canUseMultiThread, loadEngine } from './ffmpeg/engine'
import { buildArgs, type Codec } from './lib/buildArgs'

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
$('b').onclick = async () => {
  const out = $('o')
  const logs: string[] = []
  try {
    const file = $<HTMLInputElement>('f').files![0]!
    const ff = await loadEngine({ onLog: (m) => logs.push(m), onProgress: () => {} })
    await ff.createDir('/input')
    await ff.mount(FFFSType.WORKERFS, { files: [new File([file], 'input.mp4')] }, '/input')
    const codec = $<HTMLSelectElement>('c').value as Codec
    const code = await ff.exec(buildArgs({ codec, crf: 28, resolution: 720, removeAudio: false, input: '/input/input.mp4', output: '/output.mp4' }))
    const data = code === 0 ? ((await ff.readFile('/output.mp4')) as Uint8Array) : null
    out.textContent = JSON.stringify({ mt: canUseMultiThread(), code, size: data?.length, tail: logs.slice(-3) })
  } catch (e) {
    out.textContent = JSON.stringify({ error: String(e), tail: logs.slice(-5) })
  }
}
