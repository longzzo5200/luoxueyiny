// [v32] 歌词动态流效果：封面取色氛围背景 + KTV逐字填色 + 飞入飞出动画 + 歌词模式/封面模式双布局
import { memo, useMemo, useEffect, useRef, useCallback } from 'react'
import { View, FlatList, Animated, type FlatListProps, type NativeSyntheticEvent, type NativeScrollEvent, type LayoutChangeEvent } from 'react-native'
import { type Line, useLrcPlay, useLrcSet } from '@/plugins/lyric'
import { createStyle } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import { useSettingValue } from '@/store/setting/hook'
import { AnimatedColorText } from '@/components/common/Text'
import { setSpText, scaleSizeH, scaleSizeW } from '@/utils/pixelRatio'
import playerState from '@/store/player/state'
import { scrollTo } from '@/utils/scroll'
import PlayLine, { type PlayLineType } from '../components/PlayLine'
import type { CoverColors } from '@/utils/nativeModules/coverColor'
import ImmersiveLyricRenderer, { type ImmersiveLyricStyle } from './ImmersiveLyricRenderers'

export interface LyricCustomStyle {
  activeColor: string | null    // null = 使用主题色
  inactiveColor: string | null  // null = 使用主题色
  fontFamily: 'default' | 'serif' | 'mono' | 'rounded'
}

// [v24] 歌词动画样式类型
export type LyricAnimStyle = 'fall' | 'fade' | 'scale' | 'none'

export const LYRIC_ANIM_OPTIONS: { label: string; value: LyricAnimStyle }[] = [
  { label: '掉落', value: 'fall' },
  { label: '淡入', value: 'fade' },
  { label: '缩放', value: 'scale' },
  { label: '无动画', value: 'none' },
]

// [v32] 歌词预设样式 - 一键切换不同风格
export const LYRIC_PRESETS: {
  name: string
  activeColor: string | null
  inactiveColor: string | null
  fontFamily: LyricCustomStyle['fontFamily']
  animStyle: LyricAnimStyle
}[] = [
  { name: 'QQ 绿', activeColor: 'rgb(30, 201, 124)', inactiveColor: 'rgba(30, 201, 124, 0.4)', fontFamily: 'rounded', animStyle: 'fall' },
  { name: '经典网易', activeColor: 'rgb(30, 201, 124)', inactiveColor: 'rgba(214,69,65,0.4)', fontFamily: 'default', animStyle: 'fall' },
  { name: 'KTV流光', activeColor: 'rgb(255,200,50)', inactiveColor: 'rgba(255,255,255,0.35)', fontFamily: 'rounded', animStyle: 'fade' },
  { name: '简约白', activeColor: 'rgb(255,255,255)', inactiveColor: 'rgba(255,255,255,0.3)', fontFamily: 'default', animStyle: 'none' },
  { name: '海洋蓝', activeColor: 'rgb(0,149,255)', inactiveColor: 'rgba(0,149,255,0.35)', fontFamily: 'serif', animStyle: 'scale' },
  { name: '森系绿', activeColor: 'rgb(76,175,80)', inactiveColor: 'rgba(76,175,80,0.35)', fontFamily: 'rounded', animStyle: 'fall' },
]

const DEFAULT_LRC_STYLE: LyricCustomStyle = {
  activeColor: null,
  inactiveColor: null,
  fontFamily: 'default',
}

// 字体映射（Android 内置字体）
export const FONT_FAMILY_MAP: Record<string, string> = {
  default: 'System',
  serif: 'serif',
  mono: 'monospace',
  rounded: 'sans-serif',
}

type FlatListType = FlatListProps<Line>

interface LineProps {
  line: Line
  lineNum: number
  activeLine: number
  isLyricMode: boolean
  customStyle: LyricCustomStyle
  animStyle: LyricAnimStyle
  coverColors: CoverColors | null
  onLayout: (lineNum: number, height: number, width: number) => void
}

// [v32] KTV 逐字填色组件 - 当前行文字逐字从灰到彩色填充
const KTVText = memo(({ text, isActive, coverColors, customStyle, theme, size, fontFamily }: {
  text: string
  isActive: boolean
  coverColors: CoverColors | null
  customStyle: LyricCustomStyle
  theme: any
  size: number
  fontFamily: string
}) => {
  const progressAnim = useRef(new Animated.Value(0)).current
  const prevActiveRef = useRef(false)
  const chars = useMemo(() => text.split(''), [text])
  const charCount = chars.length

  // 当前行激活时启动逐字填色动画
  useEffect(() => {
    if (isActive && !prevActiveRef.current) {
      progressAnim.setValue(0)
      // 模拟KTV逐字填色：从左到右渐进式填充
      Animated.timing(progressAnim, {
        toValue: charCount,
        duration: Math.max(charCount * 80, 2000), // 每个字符约80ms，最少2秒
        useNativeDriver: false, // 需要驱动颜色变化
      }).start()
    } else if (!isActive && prevActiveRef.current) {
      // 离开当前行时重置
      progressAnim.setValue(0)
    }
    prevActiveRef.current = isActive
  }, [isActive, charCount, progressAnim])

  // 非当前行：直接显示普通文字
  if (!isActive) {
    return (
      <AnimatedColorText
        style={styles.lineText}
        textBreakStrategy="simple"
        color={customStyle.inactiveColor || theme['c-350']}
        opacity={0.6}
        size={size}
      >
        {text}
      </AnimatedColorText>
    )
  }

  // 当前行：逐字填色效果
  const activeColor = coverColors?.vibrant || customStyle.activeColor || theme['c-primary']
  const inactiveColor = 'rgba(255,255,255,0.4)'

  return (
    <View style={styles.ktvContainer}>
      {chars.map((char, index) => {
        // 每个字符的填色进度
        const charProgress = progressAnim.interpolate({
          inputRange: [index, index + 1],
          outputRange: [0, 1],
          extrapolate: 'clamp',
        })

        // 颜色插值：从灰白到彩色
        const color = charProgress.interpolate({
          inputRange: [0, 1],
          outputRange: [inactiveColor, activeColor],
        })

        // 发光效果：已填色的字符发光
        const shadowOpacity = charProgress.interpolate({
          inputRange: [0, 0.8, 1],
          outputRange: [0, 0.3, 0.8],
        })

        return (
          <Animated.Text
            key={index}
            style={[
              styles.ktvChar,
              {
                color,
                fontSize: setSpText(size * 1.08),
                fontFamily,
                textShadowColor: activeColor,
                textShadowOffset: { width: 0, height: 0 },
                textShadowRadius: Animated.multiply(shadowOpacity, 15),
              },
            ]}
          >
            {char}
          </Animated.Text>
        )
      })}
    </View>
  )
})

// [v31+v32] 增强版歌词行 - KTV逐字填色 + 发光 + 缩放动画 + 层次感
const LrcLine = memo(({ line, lineNum, activeLine, isLyricMode, customStyle, animStyle, coverColors, onLayout }: LineProps) => {
  const theme = useTheme()
  const lrcFontSize = useSettingValue('playDetail.horizontal.style.lrcFontSize')
  const textAlign = useSettingValue('playDetail.style.align')
  const size = lrcFontSize / 10

  // [v24+v31] 动画值：支持多种动画样式 + 增强效果
  const fadeAnim = useRef(new Animated.Value(1)).current
  const slideAnim = useRef(new Animated.Value(0)).current
  const scaleAnim = useRef(new Animated.Value(1)).current
  // [v31] 当前行平滑过渡动画
  const activeScaleAnim = useRef(new Animated.Value(1)).current
  const glowOpacity = useRef(new Animated.Value(0)).current
  const prevActiveRef = useRef(false)

  const isSung = lineNum < activeLine
  const isActive = lineNum === activeLine
  // [v31] 距离当前行的距离，用于层次感
  const distance = Math.abs(lineNum - activeLine)

  // [v31+v32] 当前行切换时触发平滑缩放+发光动画
  useEffect(() => {
    if (isActive && !prevActiveRef.current) {
      // 刚变为活跃行：先缩小再弹回 + 发光淡入
      activeScaleAnim.setValue(0.95)
      glowOpacity.setValue(0)
      Animated.parallel([
        Animated.spring(activeScaleAnim, {
          toValue: 1,
          friction: 6,
          tension: 100,
          useNativeDriver: true,
        }),
        Animated.timing(glowOpacity, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
      ]).start()
    } else if (!isActive && prevActiveRef.current) {
      // 不再是活跃行：发光淡出
      Animated.timing(glowOpacity, {
        toValue: 0,
        duration: 400,
        useNativeDriver: true,
      }).start()
    }
    prevActiveRef.current = isActive
  }, [isActive, activeScaleAnim, glowOpacity])

  // [v24] 歌词模式下，根据动画样式处理已唱过的歌词
  useEffect(() => {
    if (isLyricMode && isSung) {
      switch (animStyle) {
        case 'fall':
          Animated.parallel([
            Animated.timing(fadeAnim, { toValue: 0, duration: 1200, useNativeDriver: true }),
            Animated.timing(slideAnim, { toValue: 60, duration: 1200, useNativeDriver: true }),
          ]).start()
          break
        case 'fade':
          Animated.timing(fadeAnim, { toValue: 0.15, duration: 800, useNativeDriver: true }).start()
          break
        case 'scale':
          Animated.parallel([
            Animated.timing(fadeAnim, { toValue: 0.15, duration: 1000, useNativeDriver: true }),
            Animated.timing(scaleAnim, { toValue: 0.6, duration: 1000, useNativeDriver: true }),
          ]).start()
          break
        case 'none':
        default:
          fadeAnim.setValue(0.3)
          break
      }
    } else {
      fadeAnim.setValue(1)
      slideAnim.setValue(0)
      scaleAnim.setValue(1)
    }
  }, [isSung, isLyricMode, animStyle, fadeAnim, slideAnim, scaleAnim])

  // [v31] 颜色设置 - 增强当前行高亮
  const colors = useMemo(() => {
    // [v31] 歌词模式下，当前行使用封面取色的鲜艳色
    const activeColor = isLyricMode && coverColors
      ? (coverColors.vibrant || customStyle.activeColor || theme['c-primary'])
      : (customStyle.activeColor || theme['c-primary'])
    const inactiveColor = customStyle.inactiveColor || theme['c-350']
    const subColor = customStyle.inactiveColor || theme['c-300']

    if (isActive) {
      return [activeColor, theme['c-primary-alpha-200'], 1] as const
    }
    // [v31] 根据距离调整透明度，增强层次感
    let opacity: number
    if (isLyricMode && isSung) {
      opacity = 1 // 由动画控制
    } else if (distance === 0) {
      opacity = 1
    } else if (distance <= 2) {
      opacity = 0.55
    } else if (distance <= 4) {
      opacity = 0.35
    } else {
      opacity = 0.2
    }
    return [inactiveColor, subColor, opacity] as const
  }, [activeLine, lineNum, theme, customStyle, isLyricMode, isSung, isActive, coverColors, distance])

  const fontFamily = FONT_FAMILY_MAP[customStyle.fontFamily] || 'System'

  const handleLayout = ({ nativeEvent }: LayoutChangeEvent) => {
    onLayout(lineNum, nativeEvent.layout.height, nativeEvent.layout.width)
  }

  // [v32] 当前行字号略大，增强视觉层次
  const activeFontSize = isActive ? size * 1.08 : size

  const textStyle = {
    ...styles.lineText,
    textAlign,
    lineHeight: setSpText(activeFontSize) * 1.3,
    fontFamily,
    // [v32] 非当前行的文字阴影（当前行由KTVText逐字控制）
    ...(!isActive ? {
      textShadowColor: colors[0],
      textShadowOffset: { width: 0, height: 0 },
      textShadowRadius: 4,
    } : {}),
  }

  return (
    <Animated.View
      style={[
        styles.line,
        isLyricMode ? {
          opacity: fadeAnim,
          transform: [
            { translateY: slideAnim },
            { scale: scaleAnim },
          ],
        } : undefined,
        // [v31] 当前行平滑缩放动画
        isActive ? { transform: [{ scale: activeScaleAnim }] } : undefined,
      ]}
      onLayout={handleLayout}
    >
      {/* [v31] 当前行发光背景层 */}
      {isActive && coverColors && (
        <Animated.View style={[
          styles.activeGlowBg,
          {
            backgroundColor: coverColors.dominant || theme['c-primary'],
            opacity: glowOpacity.interpolate({
              inputRange: [0, 1],
              outputRange: [0, 0.1],
            }),
          },
        ]} />
      )}
      {/* [v32] 当前行使用KTV逐字填色效果，非当前行保持原样式 */}
      {isActive ? (
        <KTVText
          text={line.text}
          isActive={isActive}
          coverColors={coverColors}
          customStyle={customStyle}
          theme={theme}
          size={size}
          fontFamily={fontFamily}
        />
      ) : (
        <AnimatedColorText
          style={textStyle}
          textBreakStrategy="simple"
          color={colors[0]}
          opacity={colors[2]}
          size={activeFontSize}
        >
          {line.text}
        </AnimatedColorText>
      )}
      {
        line.extendedLyrics.map((lrc, index) => {
          return (<AnimatedColorText style={{
            ...styles.lineTranslationText,
            textAlign,
            lineHeight: setSpText(activeFontSize) * 1.1,
            fontFamily,
          }} textBreakStrategy="simple" key={index} color={colors[1]} opacity={colors[2] * 0.8} size={activeFontSize * 0.75}>{lrc}</AnimatedColorText>)
        })
      }
    </Animated.View>
  )
}, (prevProps, nextProps) => {
  if (prevProps.line !== nextProps.line) return false
  if (prevProps.customStyle !== nextProps.customStyle) return false
  if (prevProps.animStyle !== nextProps.animStyle) return false
  if (prevProps.isLyricMode !== nextProps.isLyricMode) return false
  if (prevProps.coverColors !== nextProps.coverColors) return false
  const wasRelevant = prevProps.activeLine === prevProps.lineNum
  const isRelevant = nextProps.activeLine === nextProps.lineNum
  return wasRelevant === isRelevant
})

const wait = async () => new Promise(resolve => setTimeout(resolve, 100))

// [v32] 飞入飞出歌词组件 - 新行从右侧飞入，旧行向下淡出消失
const FlyLyric = memo(({ lineIndex, lyricLines, coverColors, customStyle, theme, size, fontFamily }: {
  lineIndex: number
  lyricLines: Line[]
  coverColors: CoverColors | null
  customStyle: LyricCustomStyle
  theme: any
  size: number
  fontFamily: string
}) => {
  const enterAnim = useRef(new Animated.Value(0)).current

  // 当前行数据
  const currentLine = lineIndex >= 0 && lineIndex < lyricLines.length ? lyricLines[lineIndex] : null
  const currentText = currentLine?.text || ''
  const extendedLyrics = currentLine?.extendedLyrics || []
  const subColor = theme['c-300']

  // 每次 lineIndex 变化时播放进入动画（从右侧飞入+淡入）
  useEffect(() => {
    enterAnim.setValue(0)
    Animated.spring(enterAnim, {
      toValue: 1,
      friction: 7,
      tension: 50,
      useNativeDriver: true,
    }).start()
  }, [lineIndex, enterAnim])

  // 进入动画插值
  const translateX = enterAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [scaleSizeW(150), 0],
  })
  const opacity = enterAnim.interpolate({
    inputRange: [0, 0.4, 1],
    outputRange: [0, 0.6, 1],
  })

  if (!currentText) return null

  return (
    <View style={styles.flyContainer}>
      {/* 发光背景 */}
      {coverColors && (
        <View style={[
          styles.flyGlowBg,
          {
            backgroundColor: coverColors.dominant || theme['c-primary'],
            opacity: enterAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [0, 0.12],
            }) as any,
          },
        ]} />
      )}
      {/* 当前行 - 飞入效果 */}
      <Animated.View style={{
        transform: [{ translateX }],
        opacity,
      }}>
        {/* KTV 逐字填色歌词文字 */}
        <KTVText
          text={currentText}
          isActive={true}
          coverColors={coverColors}
          customStyle={customStyle}
          theme={theme}
          size={size}
          fontFamily={fontFamily}
        />
        {/* 翻译/罗马音 - 淡入延迟显示 */}
        {extendedLyrics.length > 0 && (
          <Animated.View style={{
            opacity: enterAnim.interpolate({
              inputRange: [0.6, 1],
              outputRange: [0, 0.8],
            }),
          }}>
            {extendedLyrics.map((lrc, index) => (
              <AnimatedColorText
                key={index}
                style={styles.flySubText}
                textBreakStrategy="simple"
                color={subColor}
                opacity={0.8}
                size={size * 0.7}
              >
                {lrc}
              </AnimatedColorText>
            ))}
          </Animated.View>
        )}
      </Animated.View>
    </View>
  )
})

interface LyricProps {
  isLyricMode?: boolean
  customStyle?: LyricCustomStyle
  animStyle?: LyricAnimStyle
  coverColors?: CoverColors | null
  immersiveStyle?: ImmersiveLyricStyle
}

export default ({ isLyricMode = false, customStyle = DEFAULT_LRC_STYLE, animStyle = 'fall', coverColors = null, immersiveStyle = 'fly' }: LyricProps) => {
  const theme = useTheme()
  const lyricLines = useLrcSet()
  const { line } = useLrcPlay()
  const flatListRef = useRef<FlatList>(null)
  const playLineRef = useRef<PlayLineType>(null)
  const isPauseScrollRef = useRef(true)
  const scrollTimoutRef = useRef<NodeJS.Timeout | null>(null)
  const delayScrollTimeout = useRef<NodeJS.Timeout | null>(null)
  const lineRef = useRef({ line: 0, prevLine: 0 })
  const isFirstSetLrc = useRef(true)
  const scrollInfoRef = useRef<NativeSyntheticEvent<NativeScrollEvent>['nativeEvent'] | null>(null)
  const listLayoutInfoRef = useRef<{ spaceHeight: number, lineHeights: number[] }>({ spaceHeight: 0, lineHeights: [] })
  const scrollCancelRef = useRef<(() => void) | null>(null)
  const isShowLyricProgressSetting = useSettingValue('playDetail.isShowLyricProgressSetting')
  // [v32] 飞入飞出模式所需的主题和字号
  const lrcFontSize = useSettingValue('playDetail.horizontal.style.lrcFontSize')
  const flySize = lrcFontSize / 10
  const flyFontFamily = FONT_FAMILY_MAP[customStyle.fontFamily] || 'System'

  const handleScrollToActive = (index = lineRef.current.line) => {
    if (index < 0) return
    if (flatListRef.current) {
      if (scrollInfoRef.current && lineRef.current.line - lineRef.current.prevLine == 1) {
        let offset = listLayoutInfoRef.current.spaceHeight
        for (let line = 0; line < index; line++) {
          offset += listLayoutInfoRef.current.lineHeights[line]
        }
        offset += (listLayoutInfoRef.current.lineHeights[line] ?? 0) / 2
        try {
          scrollCancelRef.current = scrollTo(flatListRef.current, scrollInfoRef.current, offset - scrollInfoRef.current.layoutMeasurement.height * 0.42, 600, () => {
            scrollCancelRef.current = null
          })
        } catch {}
      } else {
        if (scrollCancelRef.current) {
          scrollCancelRef.current()
          scrollCancelRef.current = null
        }
        try {
          flatListRef.current.scrollToIndex({
            index,
            animated: true,
            viewPosition: 0.42,
          })
        } catch {}
      }
    }
  }

  const handleScroll = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollInfoRef.current = nativeEvent
    if (isPauseScrollRef.current) {
      playLineRef.current?.updateScrollInfo(nativeEvent)
    }
  }
  const handleScrollBeginDrag = () => {
    isPauseScrollRef.current = true
    playLineRef.current?.setVisible(true)
    if (delayScrollTimeout.current) {
      clearTimeout(delayScrollTimeout.current)
      delayScrollTimeout.current = null
    }
    if (scrollTimoutRef.current) {
      clearTimeout(scrollTimoutRef.current)
      scrollTimoutRef.current = null
    }
    if (scrollCancelRef.current) {
      scrollCancelRef.current()
      scrollCancelRef.current = null
    }
  }

  const onScrollEndDrag = () => {
    if (!isPauseScrollRef.current) return
    if (scrollTimoutRef.current) clearTimeout(scrollTimoutRef.current)
    scrollTimoutRef.current = setTimeout(() => {
      playLineRef.current?.setVisible(false)
      scrollTimoutRef.current = null
      isPauseScrollRef.current = false
      if (!playerState.isPlay) return
      handleScrollToActive()
    }, 3000)
  }

  useEffect(() => {
    return () => {
      if (delayScrollTimeout.current) {
        clearTimeout(delayScrollTimeout.current)
        delayScrollTimeout.current = null
      }
      if (scrollTimoutRef.current) {
        clearTimeout(scrollTimoutRef.current)
        scrollTimoutRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    listLayoutInfoRef.current.lineHeights = []
    lineRef.current.prevLine = 0
    lineRef.current.line = 0
    if (!flatListRef.current) return
    flatListRef.current.scrollToOffset({
      offset: 0,
      animated: false,
    })
    if (!lyricLines.length) return
    playLineRef.current?.updateLyricLines(lyricLines)
    requestAnimationFrame(() => {
      if (isFirstSetLrc.current) {
        isFirstSetLrc.current = false
        setTimeout(() => {
          isPauseScrollRef.current = false
          handleScrollToActive()
        }, 100)
      } else {
        if (delayScrollTimeout.current) clearTimeout(delayScrollTimeout.current)
        delayScrollTimeout.current = setTimeout(() => {
          handleScrollToActive(0)
        }, 100)
      }
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lyricLines])

  useEffect(() => {
    if (line < 0) return
    lineRef.current.prevLine = lineRef.current.line
    lineRef.current.line = line
    if (!flatListRef.current || isPauseScrollRef.current) return

    if (line - lineRef.current.prevLine != 1) {
      handleScrollToActive()
      return
    }

    delayScrollTimeout.current = setTimeout(() => {
      delayScrollTimeout.current = null
      handleScrollToActive()
    }, 600)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [line])

  useEffect(() => {
    requestAnimationFrame(() => {
      playLineRef.current?.updateLayoutInfo(listLayoutInfoRef.current)
      playLineRef.current?.updateLyricLines(lyricLines)
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isShowLyricProgressSetting])

  const handleScrollToIndexFailed: FlatListType['onScrollToIndexFailed'] = (info) => {
    void wait().then(() => {
      handleScrollToActive(info.index)
    })
  }

  const handleLineLayout = useCallback<LineProps['onLayout']>((lineNum, height) => {
    listLayoutInfoRef.current.lineHeights[lineNum] = height
    playLineRef.current?.updateLayoutInfo(listLayoutInfoRef.current)
  }, [])

  const handleSpaceLayout = useCallback(({ nativeEvent }: LayoutChangeEvent) => {
    listLayoutInfoRef.current.spaceHeight = nativeEvent.layout.height
    playLineRef.current?.updateLayoutInfo(listLayoutInfoRef.current)
  }, [])

  const handlePlayLine = useCallback((time: number) => {
    playLineRef.current?.setVisible(false)
    global.app_event.setProgress(time)
  }, [])

  const renderItem: FlatListType['renderItem'] = ({ item, index }) => {
    return (
      <LrcLine
        line={item}
        lineNum={index}
        activeLine={line}
        isLyricMode={isLyricMode}
        customStyle={customStyle}
        animStyle={animStyle}
        coverColors={coverColors}
        onLayout={handleLineLayout}
      />
    )
  }
  const getkey: FlatListType['keyExtractor'] = (item, index) => `${index}${item.text}`

  const spaceComponent = useMemo(() => (
    <View style={styles.space} onLayout={handleSpaceLayout}></View>
  ), [handleSpaceLayout])

  // [v31] 歌词模式氛围背景 - 封面取色渐变光晕
  const ambientBg = useMemo(() => {
    if (!isLyricMode || !coverColors) return null
    const blobs = [
      { color: coverColors.dominant, size: scaleSizeH(400), top: -scaleSizeH(80), left: -scaleSizeW(60) },
      { color: coverColors.vibrant, size: scaleSizeH(340), top: '35%', right: -scaleSizeW(80) },
      { color: coverColors.dominantLight || coverColors.darkVibrant || coverColors.dominant, size: scaleSizeH(300), bottom: -scaleSizeH(60), left: '30%' },
    ]
    return (
      <View style={styles.ambientContainer} pointerEvents="none">
        {blobs.map((blob, i) => (
          <View
            key={i}
            style={{
              position: 'absolute',
              width: blob.size,
              height: blob.size,
              borderRadius: blob.size / 2,
              backgroundColor: blob.color,
              opacity: 0.15,
              top: blob.top,
              left: blob.left,
              right: (blob as any).right,
              bottom: (blob as any).bottom,
            }}
          />
        ))}
        {/* 遮罩保证文字可读 */}
        <View style={styles.ambientMask} />
      </View>
    )
  }, [isLyricMode, coverColors])

  // [v32+移植] 歌词模式 - 支持多种沉浸式样式
  if (isLyricMode) {
    return (
      <View style={styles.wrapper}>
        {/* 氛围背景 */}
        {ambientBg}
        {/* 根据 immersiveStyle 选择渲染器 */}
        {immersiveStyle === 'fly' ? (
          <FlyLyric
            lineIndex={line}
            lyricLines={lyricLines}
            coverColors={coverColors}
            customStyle={customStyle}
            theme={theme}
            size={flySize}
            fontFamily={flyFontFamily}
          />
        ) : (
          <ImmersiveLyricRenderer style={immersiveStyle} customStyle={customStyle} />
        )}
        { isShowLyricProgressSetting ? <PlayLine ref={playLineRef} onPlayLine={handlePlayLine} /> : null }
      </View>
    )
  }

  // [原版] 封面模式 - 保持滚动列表
  return (
    <View style={styles.wrapper}>
      <FlatList
        data={lyricLines}
        renderItem={renderItem}
        keyExtractor={getkey}
        style={styles.container}
        ref={flatListRef}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={spaceComponent}
        ListFooterComponent={spaceComponent}
        onScrollBeginDrag={handleScrollBeginDrag}
        onScrollEndDrag={onScrollEndDrag}
        fadingEdgeLength={100}
        initialNumToRender={Math.max(line + 10, 10)}
        onScrollToIndexFailed={handleScrollToIndexFailed}
        onScroll={handleScroll}
      />
      { isShowLyricProgressSetting ? <PlayLine ref={playLineRef} onPlayLine={handlePlayLine} /> : null }
    </View>
  )
}

const styles = createStyle({
  wrapper: {
    flex: 1,
  },
  container: {
    flex: 1,
    paddingLeft: 20,
    paddingRight: 20,
  },
  space: {
    paddingTop: '100%',
  },
  line: {
    paddingTop: 10,
    paddingBottom: 10,
    paddingHorizontal: 4,
    borderRadius: 8,
  },
  lineText: {
    textAlign: 'center',
    fontWeight: '500',
  },
  lineTranslationText: {
    textAlign: 'center',
    paddingTop: 5,
  },
  // [v31] 当前行发光背景
  activeGlowBg: {
    position: 'absolute',
    top: -4,
    left: -8,
    right: -8,
    bottom: -4,
    borderRadius: 12,
  },
  // [v31] 氛围背景容器
  ambientContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
    zIndex: 0,
  },
  // [v31] 氛围遮罩 - 保证文字可读
  ambientMask: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  // [v32] KTV逐字填色容器
  ktvContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
  },
  // [v32] KTV单个字符样式
  ktvChar: {
    textAlign: 'center',
    fontWeight: '600',
  },
  // [v32] 飞入飞出容器
  flyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: scaleSizeW(40),
  },
  // [v32] 飞入歌词发光背景
  flyGlowBg: {
    position: 'absolute',
    top: '30%',
    left: '10%',
    right: '10%',
    bottom: '30%',
    borderRadius: 30,
  },
  // [v32] 飞入歌词翻译/罗马音
  flySubText: {
    textAlign: 'center',
    paddingTop: 8,
  },
})
