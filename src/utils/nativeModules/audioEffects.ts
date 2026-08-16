import { NativeModules } from 'react-native'

const { AudioEffectsModule } = NativeModules

// [v31-fix] 防御性检查：原生模块不存在时提供空实现，避免白屏崩溃
const hasModule = !!AudioEffectsModule

export interface EQBand {
  index: number
  centerFreq: number // millihertz
  minLevel: number // millibels
  maxLevel: number // millibels
  currentLevel: number
}

export const initEffects = (): Promise<boolean> =>
  hasModule ? AudioEffectsModule.initEffects() : Promise.resolve(false)

export const getEqualizerBands = (): Promise<EQBand[]> =>
  hasModule ? AudioEffectsModule.getEqualizerBands() : Promise.resolve([])

export const setBandLevel = (bandIndex: number, level: number): Promise<boolean> =>
  hasModule ? AudioEffectsModule.setBandLevel(bandIndex, level) : Promise.resolve(false)

export const setBassBoostStrength = (strength: number): Promise<boolean> =>
  hasModule ? AudioEffectsModule.setBassBoostStrength(strength) : Promise.resolve(false)

export const setVirtualizerStrength = (strength: number): Promise<boolean> =>
  hasModule ? AudioEffectsModule.setVirtualizerStrength(strength) : Promise.resolve(false)

export const setReverbPreset = (preset: number): Promise<boolean> =>
  hasModule ? AudioEffectsModule.setReverbPreset(preset) : Promise.resolve(false)

export const setEnabled = (enabled: boolean): Promise<boolean> =>
  hasModule ? AudioEffectsModule.setEnabled(enabled) : Promise.resolve(false)

export const releaseEffects = (): Promise<boolean> =>
  hasModule ? AudioEffectsModule.releaseEffects() : Promise.resolve(false)

export const openSystemEffectsPanel = (): Promise<boolean> =>
  hasModule ? AudioEffectsModule.openSystemEffectsPanel() : Promise.resolve(false)

export const getAvailableEffects = (): Promise<Array<{ name: string; type: string; isBuiltIn: boolean }>> =>
  hasModule ? AudioEffectsModule.getAvailableEffects() : Promise.resolve([])

// [v31] 应用预设音效（EQ + BassBoost + Virtualizer + Reverb 组合）
export type SoundEffectPreset = 'off' | 'pop' | 'rock' | 'classical' | 'jazz' | 'electronic' | 'heavy_bass' | 'vocal_enhance'

export const applyPreset = (presetName: SoundEffectPreset): Promise<boolean> =>
  hasModule ? AudioEffectsModule.applyPreset(presetName) : Promise.resolve(false)