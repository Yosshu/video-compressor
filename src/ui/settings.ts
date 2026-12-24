import { canUseMultiThread } from '../ffmpeg/engine'
import type { Codec, CompressOptions, Resolution } from '../lib/buildArgs'
import { PRESET_CRF, presetForCrf, type Preset } from '../lib/presets'
import { byId } from './dom'

const form = byId<HTMLFieldSetElement>('settings')
const crf = byId<HTMLInputElement>('crf')
const crfValue = byId('crf-value')
const resolution = byId<HTMLSelectElement>('resolution')
const removeAudio = byId<HTMLInputElement>('remove-audio')
const presets = [...form.querySelectorAll<HTMLInputElement>('input[name="preset"]')]
const codecs = [...form.querySelectorAll<HTMLInputElement>('input[name="codec"]')]

const selectedCodec = () => (codecs.find((radio) => radio.checked)?.value ?? 'h264') as Codec
const selectedPreset = () => presets.find((radio) => radio.checked)?.value as Preset | undefined

/** 設定が決まるたびに onChange を呼ぶ（スライダーは動かし終えたとき）。 */
export function initSettings(onChange: () => void): void {
  const applyPreset = () => {
    const preset = selectedPreset()
    // スライダーで決めた値（どのプリセットでもない値）は、コーデックを変えても保つ
    if (preset) crf.value = String(PRESET_CRF[selectedCodec()][preset])
    syncCrf()
  }
  const syncCrf = () => {
    const preset = presetForCrf(selectedCodec(), crf.valueAsNumber)
    for (const radio of presets) radio.checked = radio.value === preset
    crfValue.textContent = preset ? crf.value : `${crf.value}（カスタム）`
  }

  for (const radio of [...presets, ...codecs]) radio.addEventListener('change', applyPreset)
  crf.addEventListener('input', syncCrf)
  form.addEventListener('change', onChange)

  if (!canUseMultiThread()) {
    for (const radio of codecs) {
      radio.disabled = radio.value === 'h265'
      radio.checked = radio.value === 'h264'
    }
    byId('h265-reason').hidden = false
  }
  applyPreset()
}

export function readSettings(): CompressOptions {
  const size = resolution.value
  return {
    codec: selectedCodec(),
    crf: crf.valueAsNumber,
    resolution: size === 'original' ? 'original' : (Number(size) as Resolution),
    removeAudio: removeAudio.checked,
  }
}

export function setSettingsEnabled(enabled: boolean): void {
  form.disabled = !enabled
}
