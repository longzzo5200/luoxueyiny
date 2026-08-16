import { onSteeringPrev, onSteeringNext, onSteeringPlayPause, setSteeringKeyCodes, DEFAULT_PREV_KEYCODE, DEFAULT_NEXT_KEYCODE } from '@/utils/nativeModules/steeringWheel'
import { playNext, playPrev, togglePlay } from '@/core/player/player'
let inited = false
let cleanups: Array<() => void> = []
export const initSteeringWheel = (): void => {
  if (inited) return
  inited = true
  setSteeringKeyCodes(DEFAULT_PREV_KEYCODE, DEFAULT_NEXT_KEYCODE)
  cleanups.push(onSteeringPrev(() => { void playPrev() }))
  cleanups.push(onSteeringNext(() => { void playNext() }))
  cleanups.push(onSteeringPlayPause(() => { void togglePlay() }))
}
