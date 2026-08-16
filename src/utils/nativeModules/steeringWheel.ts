import { NativeEventEmitter, NativeModules } from 'react-native'
const { SteeringWheelModule } = NativeModules
export const DEFAULT_PREV_KEYCODE = 274
export const DEFAULT_NEXT_KEYCODE = 275
export const setSteeringKeyCodes = (p: number, n: number): void => { SteeringWheelModule?.setKeyCodes(p, n) }
let emitter: NativeEventEmitter | null = null
const getEmitter = () => { if (!emitter && SteeringWheelModule) emitter = new NativeEventEmitter(SteeringWheelModule); return emitter }
export const onSteeringPrev = (h: any) => { const e = getEmitter(); if (!e) return () => {}; const s = e.addListener('SteeringWheelEvent_onPrev', h); return () => s.remove() }
export const onSteeringNext = (h: any) => { const e = getEmitter(); if (!e) return () => {}; const s = e.addListener('SteeringWheelEvent_onNext', h); return () => s.remove() }
export const onSteeringPlayPause = (h: any) => { const e = getEmitter(); if (!e) return () => {}; const s = e.addListener('SteeringWheelEvent_onPlayPause', h); return () => s.remove() }
export const isSteeringWheelSupported = (): boolean => !!SteeringWheelModule
