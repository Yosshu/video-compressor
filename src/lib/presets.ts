import type { Codec } from './buildArgs'

export type Preset = 'high' | 'balanced' | 'small'

export const PRESET_CRF: Record<Codec, Record<Preset, number>> = {
  h264: { high: 20, balanced: 24, small: 28 },
  h265: { high: 23, balanced: 27, small: 31 },
}

/** CRF がどのプリセットと一致するかを返す。一致しなければ null（カスタム）。 */
export function presetForCrf(codec: Codec, crf: number): Preset | null {
  const entries = Object.entries(PRESET_CRF[codec]) as [Preset, number][]
  return entries.find(([, value]) => value === crf)?.[0] ?? null
}
