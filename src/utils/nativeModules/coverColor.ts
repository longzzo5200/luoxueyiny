import { NativeModules } from 'react-native'

const { CoverColorModule } = NativeModules

export interface CoverColors {
  dominant: string // '#RRGGBB'
  dominantLight: string
  vibrant: string
  vibrantLight: string
  darkVibrant?: string
  lightVibrant?: string
  muted?: string
  darkMuted?: string
  lightMuted?: string
  topColors: Array<{ color: string; population: number }>
}

export const extractColors = (imageUrl: string): Promise<CoverColors> =>
  CoverColorModule.extractColors(imageUrl)
