// [移植] 沉浸式歌词样式渲染器 - 从ImmersiveView.tsx提取，适配歌词模式
// 5种样式：浮名、流光、逐行、云阶、倾诉
import { memo, useEffect, useRef, useMemo } from 'react'
import { View, Text as RNText, Animated } from 'react-native'
import { type Line, useLrcPlay, useLrcSet } from '@/plugins/lyric'
import { useTheme } from '@/store/theme/hook'
import { useSettingValue } from '@/store/setting/hook'
import { setSpText } from '@/utils/pixelRatio'
import type { LyricCustomStyle } from './Lyric'

export type ImmersiveLyricStyle = 'fly' | 'float_name' | 'flow_light' | 'line_scroll' | 'cloud_step' | 'whisper'

export const IMMERSIVE_STYLE_OPTIONS: { label: string; value: ImmersiveLyricStyle }[] = [
  { label: '飞入', value: 'fly' },
  { label: '浮名', value: 'float_name' },
  { label: '流光', value: 'flow_light' },
  { label: '逐行', value: 'line_scroll' },
  { label: '云阶', value: 'cloud_step' },
  { label: '倾诉', value: 'whisper' },
]

export const IMMERSIVE_STYLE_STORAGE_KEY = 'playDetail.lyric.immersiveStyle'

// ============ 通用辅助 ============

const lyricCenter = {
  justifyContent: 'center' as const,
  alignItems: 'center' as const,
  paddingHorizontal: 30,
}

const getActiveColor = (customStyle: LyricCustomStyle, theme: any): string => {
  return customStyle.activeColor || theme['c-primary'] || '#FFFFFF'
}

const NoLyric = ({ size, color }: { size: number; color: string }) => (
  <View style={lyricCenter}>
    <RNText style={{ color: color + '80', fontSize: setSpText(size), textAlign: 'center', fontWeight: '300' }}>暂无歌词</RNText>
  </View>
)

// ============ 1. 浮名 - 连续浮动 + 弹簧入场 ============

const FloatNameLyric = memo(({ customStyle }: { customStyle: LyricCustomStyle }) => {
  const theme = useTheme()
  const lyricLines = useLrcSet()
  const { line: activeLine } = useLrcPlay()
  const lrcFontSize = useSettingValue('playDetail.horizontal.style.lrcFontSize')
  const size = lrcFontSize / 10
  const color = getActiveColor(customStyle, theme)

  const floatY = useRef(new Animated.Value(0)).current
  const floatOpacity = useRef(new Animated.Value(0)).current
  const scaleAnim = useRef(new Animated.Value(0.3)).current
  const enterY = useRef(new Animated.Value(60)).current
  const prevFadeY = useRef(new Animated.Value(0)).current
  const prevFadeOpacity = useRef(new Animated.Value(0)).current
  const prevLineRef = useRef(-1)
  const fontSize = Math.min(setSpText(26 * size), 120)

  useEffect(() => {
    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatY, { toValue: -8, duration: 1800, useNativeDriver: true }),
        Animated.timing(floatY, { toValue: 8, duration: 1800, useNativeDriver: true }),
        Animated.timing(floatY, { toValue: -4, duration: 900, useNativeDriver: true }),
        Animated.timing(floatY, { toValue: 0, duration: 900, useNativeDriver: true }),
      ])
    )
    floatLoop.start()
    return () => { floatLoop.stop() }
  }, [floatY])

  useEffect(() => {
    if (activeLine < 0 || !lyricLines.length) return
    const prev = prevLineRef.current
    prevLineRef.current = activeLine

    if (prev >= 0 && prev !== activeLine) {
      Animated.parallel([
        Animated.timing(prevFadeY, { toValue: 80, duration: 600, useNativeDriver: true }),
        Animated.timing(prevFadeOpacity, { toValue: 0, duration: 600, useNativeDriver: true }),
      ]).start()
    }

    scaleAnim.setValue(0.3)
    enterY.setValue(80)
    floatOpacity.setValue(0)
    prevFadeY.setValue(0)
    prevFadeOpacity.setValue(prev >= 0 ? 1 : 0)

    Animated.parallel([
      Animated.spring(scaleAnim, { toValue: 1, friction: 6, tension: 80, useNativeDriver: true }),
      Animated.spring(enterY, { toValue: 0, friction: 8, tension: 60, useNativeDriver: true }),
      Animated.timing(floatOpacity, { toValue: 1, duration: 400, useNativeDriver: true }),
    ]).start()
  }, [activeLine, lyricLines])

  if (!lyricLines.length || activeLine < 0) return <NoLyric size={size} color={color} />

  const prevLine = prevLineRef.current >= 0 && prevLineRef.current !== activeLine ? lyricLines[prevLineRef.current] : null
  const line = lyricLines[activeLine]
  if (!line) return null

  return (
    <View style={lyricCenter}>
      {prevLine && (
        <Animated.View style={{ position: 'absolute', opacity: prevFadeOpacity, transform: [{ translateY: prevFadeY }] }}>
          <RNText style={{ color: color + '44', fontSize: fontSize * 0.85, textAlign: 'center' }}>{prevLine.text}</RNText>
        </Animated.View>
      )}
      <Animated.View style={{ opacity: floatOpacity, transform: [{ scale: scaleAnim }, { translateY: Animated.add(enterY, floatY) }] }}>
        <RNText style={{ color, fontSize, textAlign: 'center', fontWeight: '600', textShadowColor: color + '88', textShadowRadius: 20, textShadowOffset: { width: 0, height: 0 } }}>
          {line.text}
        </RNText>
        {line.extendedLyrics?.map((ext: string, i: number) => (
          <RNText key={i} style={{ color: color + '88', fontSize: fontSize * 0.6, textAlign: 'center', marginTop: 8 }}>{ext}</RNText>
        ))}
      </Animated.View>
    </View>
  )
})

// ============ 2. 流光 - 渐变扫光 + 呼吸发光 ============

const FlowLightLyric = memo(({ customStyle }: { customStyle: LyricCustomStyle }) => {
  const theme = useTheme()
  const lyricLines = useLrcSet()
  const { line: activeLine } = useLrcPlay()
  const lrcFontSize = useSettingValue('playDetail.horizontal.style.lrcFontSize')
  const size = lrcFontSize / 10
  const color = getActiveColor(customStyle, theme)

  const glowPulse = useRef(new Animated.Value(0)).current
  const lineOpacity = useRef(new Animated.Value(1)).current
  const fontSize = Math.min(setSpText(22 * size), 120)
  const dimColor = '#555555'

  useEffect(() => {
    const glow = Animated.loop(
      Animated.sequence([
        Animated.timing(glowPulse, { toValue: 1, duration: 1500, useNativeDriver: false }),
        Animated.timing(glowPulse, { toValue: 0, duration: 1500, useNativeDriver: false }),
      ])
    )
    glow.start()
    return () => { glow.stop() }
  }, [])

  useEffect(() => {
    if (activeLine < 0 || !lyricLines.length) return
    lineOpacity.setValue(0.3)
    Animated.timing(lineOpacity, { toValue: 1, duration: 400, useNativeDriver: true }).start()
  }, [activeLine, lyricLines])

  if (!lyricLines.length || activeLine < 0) return <NoLyric size={size} color={color} />

  const startIdx = Math.max(0, activeLine - 1)
  const endIdx = Math.min(lyricLines.length, activeLine + 2)
  const visibleLines = lyricLines.slice(startIdx, endIdx)

  return (
    <View style={lyricCenter}>
      {visibleLines.map((ln, i) => {
        const realIdx = startIdx + i
        const isActive = realIdx === activeLine
        const distance = Math.abs(realIdx - activeLine)
        if (!isActive) {
          return (
            <View key={realIdx} style={{ alignItems: 'center', marginVertical: 6, opacity: Math.max(0.25, 0.5 - distance * 0.2) }}>
              <RNText style={{ color: dimColor, fontSize: fontSize * 0.85, textAlign: 'center' }}>{ln.text}</RNText>
            </View>
          )
        }
        const glowRadius = glowPulse.interpolate({ inputRange: [0, 1], outputRange: [8, 24] })
        return (
          <Animated.View key={realIdx} style={{ alignItems: 'center', marginVertical: 6, opacity: lineOpacity }}>
            <Animated.Text style={{
              fontSize, textAlign: 'center', color,
              textShadowColor: color,
              textShadowRadius: glowRadius as any,
              textShadowOffset: { width: 0, height: 0 },
            }}>
              {ln.text}
            </Animated.Text>
            {ln.extendedLyrics?.map((ext: string, j: number) => (
              <RNText key={j} style={{ color: color + '88', fontSize: fontSize * 0.6, textAlign: 'center', marginTop: 4 }}>{ext}</RNText>
            ))}
          </Animated.View>
        )
      })}
    </View>
  )
})

// ============ 3. 逐行 - 当前行从右滑入，非当前行右滑淡出 ============

const LineScrollLyric = memo(({ customStyle }: { customStyle: LyricCustomStyle }) => {
  const theme = useTheme()
  const lyricLines = useLrcSet()
  const { line: activeLine } = useLrcPlay()
  const lrcFontSize = useSettingValue('playDetail.horizontal.style.lrcFontSize')
  const size = lrcFontSize / 10
  const color = getActiveColor(customStyle, theme)

  const animValues = useRef<Map<number, { translateX: Animated.Value; opacity: Animated.Value }>>(new Map())
  const activeScale = useRef(new Animated.Value(1)).current
  const fontSize = Math.min(setSpText(20 * size), 120)
  const lineH = fontSize * 2.2
  const visibleCount = 7
  const halfRange = Math.floor(visibleCount / 2)
  const dimColor = '#555555'

  useEffect(() => {
    if (activeLine < 0 || !lyricLines.length) return
    const startIdx = Math.max(0, activeLine - halfRange - 2)
    const endIdx = Math.min(lyricLines.length, activeLine + halfRange + 3)

    for (let i = startIdx; i < endIdx; i++) {
      const isActive = i === activeLine
      let anim = animValues.current.get(i)
      if (!anim) {
        anim = { translateX: new Animated.Value(isActive ? 200 : 0), opacity: new Animated.Value(isActive ? 0 : 0.4) }
        animValues.current.set(i, anim)
      }

      if (isActive) {
        anim.translateX.setValue(200)
        anim.opacity.setValue(0)
        Animated.parallel([
          Animated.spring(anim.translateX, { toValue: 0, friction: 7, tension: 60, useNativeDriver: true }),
          Animated.timing(anim.opacity, { toValue: 1, duration: 400, useNativeDriver: true }),
        ]).start()
        activeScale.setValue(0.85)
        Animated.spring(activeScale, { toValue: 1, friction: 5, tension: 100, useNativeDriver: true }).start()
      } else {
        const distance = Math.abs(i - activeLine)
        const targetOpacity = Math.max(0.15, 0.6 - distance * 0.15)
        anim.translateX.setValue(0)
        anim.opacity.setValue(targetOpacity)
        Animated.parallel([
          Animated.timing(anim.translateX, { toValue: 40, duration: 600, useNativeDriver: true }),
          Animated.timing(anim.opacity, { toValue: targetOpacity * 0.6, duration: 600, useNativeDriver: true }),
        ]).start()
      }
    }
  }, [activeLine, lyricLines])

  if (!lyricLines.length || activeLine < 0) return <NoLyric size={size} color={color} />

  const startIdx = Math.max(0, activeLine - halfRange - 2)
  const endIdx = Math.min(lyricLines.length, activeLine + halfRange + 3)
  const visibleLines = lyricLines.slice(startIdx, endIdx)

  return (
    <View style={{ ...lyricCenter, overflow: 'hidden' }}>
      {visibleLines.map((ln, i) => {
        const realIdx = startIdx + i
        const isActive = realIdx === activeLine
        const distance = Math.abs(realIdx - activeLine)
        const fSize = isActive ? fontSize * 1.15 : fontSize * (1 - distance * 0.05)
        const anim = animValues.current.get(realIdx)
        return (
          <Animated.View key={realIdx} style={{
            alignItems: 'center', marginVertical: lineH * 0.15,
            transform: isActive
              ? [{ scale: activeScale }, { translateX: anim?.translateX || new Animated.Value(0) }]
              : [{ translateX: anim?.translateX || new Animated.Value(0) }],
            opacity: anim?.opacity || (isActive ? 1 : 0.3),
          }}>
            <RNText style={{
              color: isActive ? color : dimColor,
              fontSize: fSize, textAlign: 'center', fontWeight: isActive ? '700' : '400',
              textShadowColor: isActive ? color + '88' : 'transparent',
              textShadowRadius: isActive ? 12 : 0,
            }}>{ln.text}</RNText>
            {isActive && ln.extendedLyrics?.map((ext: string, j: number) => (
              <RNText key={j} style={{ color: color + '88', fontSize: fSize * 0.6, textAlign: 'center', marginTop: 4 }}>{ext}</RNText>
            ))}
          </Animated.View>
        )
      })}
    </View>
  )
})

// ============ 4. 云阶 - 歌词从下方浮现如云朵漂浮 ============

const CloudStepLyric = memo(({ customStyle }: { customStyle: LyricCustomStyle }) => {
  const theme = useTheme()
  const lyricLines = useLrcSet()
  const { line: activeLine } = useLrcPlay()
  const lrcFontSize = useSettingValue('playDetail.horizontal.style.lrcFontSize')
  const size = lrcFontSize / 10
  const color = getActiveColor(customStyle, theme)

  const animValues = useRef<Map<number, { translateY: Animated.Value; opacity: Animated.Value; floatY: Animated.Value }>>(new Map())
  const floatLoops = useRef<Animated.CompositeAnimation[]>([])
  const fontSize = Math.min(setSpText(18 * size), 120)

  useEffect(() => {
    floatLoops.current.forEach(a => a.stop())
    floatLoops.current = []

    if (activeLine < 0 || !lyricLines.length) return
    const startIdx = Math.max(0, activeLine - 2)
    const endIdx = Math.min(lyricLines.length, activeLine + 3)

    for (let i = startIdx; i < endIdx; i++) {
      let anim = animValues.current.get(i)
      if (!anim) continue
      const floatLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(anim.floatY, { toValue: -6, duration: 2000 + i * 200, useNativeDriver: true }),
          Animated.timing(anim.floatY, { toValue: 6, duration: 2000 + i * 200, useNativeDriver: true }),
        ])
      )
      floatLoops.current.push(floatLoop)
      floatLoop.start()
    }

    return () => { floatLoops.current.forEach(a => a.stop()) }
  }, [activeLine, lyricLines])

  useEffect(() => {
    if (activeLine < 0 || !lyricLines.length) return

    for (let offset = -2; offset <= 2; offset++) {
      const idx = activeLine + offset
      if (idx < 0 || idx >= lyricLines.length) continue
      let anim = animValues.current.get(idx)
      if (!anim) {
        anim = { translateY: new Animated.Value(100), opacity: new Animated.Value(0), floatY: new Animated.Value(0) }
        animValues.current.set(idx, anim)
      } else {
        anim.translateY.setValue(100)
        anim.opacity.setValue(0)
        anim.floatY.setValue(0)
      }

      const delay = Math.abs(offset) * 100
      const targetOpacity = offset === 0 ? 1 : Math.max(0.2, 0.6 - Math.abs(offset) * 0.2)
      Animated.parallel([
        Animated.spring(anim.translateY, { toValue: 0, friction: 8, tension: 50, delay, useNativeDriver: true }),
        Animated.timing(anim.opacity, { toValue: targetOpacity, duration: 500, delay, useNativeDriver: true }),
      ]).start()
    }
  }, [activeLine, lyricLines])

  if (!lyricLines.length || activeLine < 0) return <NoLyric size={size} color={color} />

  const startIdx = Math.max(0, activeLine - 2)
  const endIdx = Math.min(lyricLines.length, activeLine + 3)
  const visibleLines = lyricLines.slice(startIdx, endIdx)

  return (
    <View style={lyricCenter}>
      {visibleLines.map((ln, i) => {
        const realIdx = startIdx + i
        const isActive = realIdx === activeLine
        const anim = animValues.current.get(realIdx)
        const offsetX = realIdx % 2 === 0 ? 30 : -30
        const fSize = isActive ? fontSize * 1.2 : fontSize * 0.9
        const totalY = anim ? Animated.add(anim.translateY, anim.floatY) : new Animated.Value(0)
        return (
          <Animated.View key={realIdx} style={{
            alignItems: 'center', marginVertical: 5, marginLeft: offsetX,
            transform: [{ translateY: totalY }],
            opacity: anim ? anim.opacity : (isActive ? 1 : 0.3),
          }}>
            <RNText style={{
              color: isActive ? color : '#555', fontSize: fSize, textAlign: 'center',
              fontWeight: isActive ? '700' : '400',
              textShadowColor: isActive ? color + '44' : 'transparent',
              textShadowRadius: isActive ? 10 : 0,
            }}>{ln.text}</RNText>
            {isActive && ln.extendedLyrics?.map((ext: string, j: number) => (
              <RNText key={j} style={{ color: color + '88', fontSize: fSize * 0.6, textAlign: 'center' }}>{ext}</RNText>
            ))}
          </Animated.View>
        )
      })}
    </View>
  )
})

// ============ 5. 倾诉 - 逐字淡入 + 字间距呼吸 ============

const WhisperLyric = memo(({ customStyle }: { customStyle: LyricCustomStyle }) => {
  const theme = useTheme()
  const lyricLines = useLrcSet()
  const { line: activeLine } = useLrcPlay()
  const lrcFontSize = useSettingValue('playDetail.horizontal.style.lrcFontSize')
  const size = lrcFontSize / 10
  const color = getActiveColor(customStyle, theme)

  const charOpacities = useRef<Animated.Value[]>([])
  const fadeIn = useRef(new Animated.Value(0)).current
  const scaleIn = useRef(new Animated.Value(0.85)).current
  const fontSize = Math.min(setSpText(32 * size), 120)

  useEffect(() => {
    if (activeLine < 0 || !lyricLines.length) return
    const line = lyricLines[activeLine]
    if (!line) return

    charOpacities.current.forEach(a => a.stopAnimation())
    const chars = line.text.split('')
    charOpacities.current = chars.map(() => new Animated.Value(0))

    fadeIn.setValue(0)
    scaleIn.setValue(0.85)
    Animated.parallel([
      Animated.timing(fadeIn, { toValue: 1, duration: 600, useNativeDriver: true }),
      Animated.spring(scaleIn, { toValue: 1, friction: 6, tension: 80, useNativeDriver: true }),
    ]).start()

    const charAnimations = charOpacities.current.map((anim, i) =>
      Animated.timing(anim, {
        toValue: 1,
        duration: 200,
        delay: i * 80,
        useNativeDriver: true,
      })
    )
    Animated.stagger(50, charAnimations).start()
  }, [activeLine, lyricLines])

  if (!lyricLines.length || activeLine < 0) return <NoLyric size={size} color={color} />

  const line = lyricLines[activeLine]
  if (!line) return null
  const chars = line.text.split('')

  return (
    <View style={lyricCenter}>
      <Animated.View style={{ opacity: fadeIn, transform: [{ scale: scaleIn }] }}>
        <Animated.Text style={{
          color, fontSize, textAlign: 'center', fontWeight: '200',
          lineHeight: fontSize * 1.35,
          letterSpacing: 2,
          textShadowColor: color + '55', textShadowRadius: 18,
        }}>
          {chars.map((char, i) => {
            const charOpacity = charOpacities.current[i]
            if (!charOpacity) return char
            return (
              <Animated.Text key={i} style={{ opacity: charOpacity }}>
                {char}
              </Animated.Text>
            )
          })}
        </Animated.Text>
        {line.extendedLyrics?.map((ext: string, i: number) => (
          <RNText key={i} style={{ color: color + '66', fontSize: fontSize * 0.45, textAlign: 'center', marginTop: 16, letterSpacing: 1 }}>{ext}</RNText>
        ))}
      </Animated.View>
    </View>
  )
})

// ============ 统一渲染入口 ============

interface ImmersiveRendererProps {
  style: ImmersiveLyricStyle
  customStyle: LyricCustomStyle
}

const ImmersiveLyricRenderer = memo(({ style, customStyle }: ImmersiveRendererProps) => {
  switch (style) {
    case 'float_name': return <FloatNameLyric customStyle={customStyle} />
    case 'flow_light': return <FlowLightLyric customStyle={customStyle} />
    case 'line_scroll': return <LineScrollLyric customStyle={customStyle} />
    case 'cloud_step': return <CloudStepLyric customStyle={customStyle} />
    case 'whisper': return <WhisperLyric customStyle={customStyle} />
    default: return null // 'fly' handled by FlyLyric in Lyric.tsx
  }
})

export { ImmersiveLyricRenderer, IMMERSIVE_STYLE_STORAGE_KEY }
export default ImmersiveLyricRenderer
