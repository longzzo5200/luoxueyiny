import { memo, useEffect, useRef, useCallback, useState } from 'react'
import { View, AppState, Animated, TouchableWithoutFeedback } from 'react-native'
import { screenkeepAwake, screenUnkeepAwake } from '@/utils/nativeModules/utils'
import StatusBar from '@/components/common/StatusBar'
import Header from './components/Header'
import { setComponentId } from '@/core/common'
import { COMPONENT_IDS } from '@/config/constant'
import commonState, { type InitState as CommonState } from '@/store/common/state'
import { useTheme } from '@/store/theme/hook'
import { usePlayerMusicInfo } from '@/store/player/hook'

import Pic from './Pic'
import Lyric from './Lyric'
import { type LyricCustomStyle, type LyricAnimStyle } from './Lyric'
import Player from './Player'
import { usePlayerStyle } from './StyleSwitcher'
import { createStyle } from '@/utils/tools'
import { useStatusbarHeight } from '@/store/common/hook'
import { scaleSizeH } from '@/utils/pixelRatio'
import { getData, saveData } from '@/plugins/storage'
import { extractColors, type CoverColors } from '@/utils/nativeModules/coverColor'
import { type ImmersiveLyricStyle, IMMERSIVE_STYLE_STORAGE_KEY } from './ImmersiveLyricRenderers'

// [v23] 歌词样式管理（统一在此处，传递给 Lyric 和 Player）
const LRC_STYLE_KEY = 'playDetail.lyric.customStyle'
const LRC_ANIM_STYLE_KEY = 'playDetail.lyric.animStyle'
const DEFAULT_LRC_STYLE: LyricCustomStyle = {
  activeColor: null,
  inactiveColor: null,
  fontFamily: 'default',
}

// 控制栏自动隐藏时间（毫秒）
const AUTO_HIDE_DELAY = 5000
// 底部控制栏高度
const PLAYER_BAR_HEIGHT = scaleSizeH(100)
// 顶部 Header 高度
const HEADER_HEIGHT = scaleSizeH(48)

export default memo(({ componentId }: { componentId: string }) => {
  const statusBarHeight = useStatusbarHeight()
  const theme = useTheme()
  const { playerStyle, toggleStyle } = usePlayerStyle()

  // [v23] 歌词自定义样式 - 统一管理，传递给 Lyric 和 Player(→ControlBtn)
  const [customStyle, setCustomStyle] = useState<LyricCustomStyle>(DEFAULT_LRC_STYLE)
  // [v24] 歌词动画样式
  const [animStyle, setAnimStyle] = useState<LyricAnimStyle>('fall')
  // [移植] 沉浸式歌词样式（用于歌词模式）
  const [immersiveStyle, setImmersiveStyle] = useState<ImmersiveLyricStyle>('fly')
  useEffect(() => {
    void getData<LyricCustomStyle>(LRC_STYLE_KEY).then(stored => {
      if (stored) setCustomStyle({ ...DEFAULT_LRC_STYLE, ...stored })
    })
    void getData<LyricAnimStyle>(LRC_ANIM_STYLE_KEY).then(stored => {
      if (stored) setAnimStyle(stored)
    })
    void getData<ImmersiveLyricStyle>(IMMERSIVE_STYLE_STORAGE_KEY).then(stored => {
      if (stored) setImmersiveStyle(stored)
    })
  }, [])
  const updateCustomStyle = useCallback((style: LyricCustomStyle) => {
    setCustomStyle(style)
    void saveData(LRC_STYLE_KEY, style)
  }, [])
  const updateAnimStyle = useCallback((style: LyricAnimStyle) => {
    setAnimStyle(style)
    void saveData(LRC_ANIM_STYLE_KEY, style)
  }, [])

  // [v30] 封面取色 - 环境光背景
  const musicInfo = usePlayerMusicInfo()
  const [coverColors, setCoverColors] = useState<CoverColors | null>(null)
  const bgOpacity = useRef(new Animated.Value(0)).current

  useEffect(() => {
    if (!musicInfo.pic) return
    extractColors(musicInfo.pic)
      .then((colors: CoverColors) => {
        setCoverColors(colors)
        // 淡入效果
        bgOpacity.setValue(0)
        Animated.timing(bgOpacity, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }).start()
      })
      .catch(() => {
        // Native 模块未链接或加载失败，静默降级
        setCoverColors(null)
      })
  }, [musicInfo.pic])

  // 控制栏自动隐藏逻辑：Header 向上滑出 + Player 向下滑出
  const [controlsVisible, setControlsVisible] = useState(true)
  const hideTimerRef = useRef<NodeJS.Timeout | null>(null)
  const bottomTranslateY = useRef(new Animated.Value(0)).current   // 0=可见, PLAYER_BAR_HEIGHT=隐藏
  const topTranslateY = useRef(new Animated.Value(0)).current      // 0=可见, -HEADER_HEIGHT=隐藏

  const startHideTimer = useCallback(() => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current)
    }
    hideTimerRef.current = setTimeout(() => {
      Animated.parallel([
        Animated.timing(bottomTranslateY, {
          toValue: PLAYER_BAR_HEIGHT,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(topTranslateY, {
          toValue: -HEADER_HEIGHT,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start(() => {
        setControlsVisible(false)
      })
      hideTimerRef.current = null
    }, AUTO_HIDE_DELAY)
  }, [bottomTranslateY, topTranslateY])

  const showControls = useCallback(() => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current)
    }
    setControlsVisible(true)
    Animated.parallel([
      Animated.timing(bottomTranslateY, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }),
      Animated.timing(topTranslateY, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }),
    ]).start(() => {
      startHideTimer()
    })
  }, [bottomTranslateY, topTranslateY, startHideTimer])

  const handleScreenTouch = useCallback(() => {
    if (!controlsVisible) {
      showControls()
    } else {
      startHideTimer()
    }
  }, [controlsVisible, showControls, startHideTimer])

  useEffect(() => {
    startHideTimer()
    return () => {
      if (hideTimerRef.current) {
        clearTimeout(hideTimerRef.current)
      }
    }
  }, [startHideTimer])

  useEffect(() => {
    setComponentId(COMPONENT_IDS.playDetail, componentId)
    screenkeepAwake()
    let appstateListener = AppState.addEventListener('change', (state) => {
      switch (state) {
        case 'active':
          if (!commonState.componentIds.comment) screenkeepAwake()
          break
        case 'background':
          screenUnkeepAwake()
          break
      }
    })

    const handleComponentIdsChange = (ids: CommonState['componentIds']) => {
      if (ids.comment) screenUnkeepAwake()
      else if (AppState.currentState == 'active') screenkeepAwake()
    }

    global.state_event.on('componentIdsUpdated', handleComponentIdsChange)

    return () => {
      global.state_event.off('componentIdsUpdated', handleComponentIdsChange)
      appstateListener.remove()
      screenUnkeepAwake()
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ===================== 渲染不同模式的主内容区 =====================

  const renderMainContent = () => {
    switch (playerStyle) {
      case 'classic':
        return (
          <View style={styles.mainContent}>
            <View style={styles.leftArea}>
              <Pic componentId={componentId} />
            </View>
            <View style={styles.rightArea}>
              <Lyric isLyricMode={false} customStyle={customStyle} animStyle={animStyle} coverColors={coverColors} immersiveStyle={immersiveStyle} />
            </View>
          </View>
        )

      case 'lyric':
        return (
          <View style={styles.lyricModeContent}>
            <Lyric isLyricMode={true} customStyle={customStyle} animStyle={animStyle} coverColors={coverColors} immersiveStyle={immersiveStyle} />
          </View>
        )

      default:
        return null
    }
  }

  // [v30] 环境光背景渲染
  const renderAmbientBg = () => {
    if (!coverColors) return null
    const blobs = [
      { color: coverColors.dominant, size: 380, top: -80, left: -60 },
      { color: coverColors.vibrant, size: 320, top: '30%' as any, right: -80 },
      { color: coverColors.dominantLight || coverColors.darkVibrant || coverColors.dominant, size: 280, bottom: -60, left: '25%' as any },
    ]
    return (
      <Animated.View style={[styles.ambientContainer, { opacity: bgOpacity }]}>
        {blobs.map((blob, i) => (
          <View
            key={i}
            style={{
              position: 'absolute',
              width: scaleSizeH(blob.size),
              height: scaleSizeH(blob.size),
              borderRadius: scaleSizeH(blob.size / 2),
              backgroundColor: blob.color,
              opacity: 0.18,
              top: blob.top,
              left: blob.left,
              right: (blob as any).right,
              bottom: (blob as any).bottom,
            }}
          />
        ))}
        {/* 整体遮罩保证内容可读性 */}
        <View style={styles.ambientOverlay} />
      </Animated.View>
    )
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.isDark ? 'rgb(0,0,0)' : theme['c-content-background'] }}>
      {/* [v30] 封面取色环境光背景 */}
      {renderAmbientBg()}
      <StatusBar />
      <TouchableWithoutFeedback onPress={handleScreenTouch}>
        <View style={styles.container}>
          {/* 顶部 Header：自动隐藏（向上滑出） */}
          <Animated.View style={{ transform: [{ translateY: topTranslateY }] }}>
            <View style={{ paddingTop: statusBarHeight }}>
              <Header />
            </View>
          </Animated.View>

          {/* 中间主内容区 */}
          {renderMainContent()}

          {/* 底部控制栏：两种模式统一使用完整 Player 组件 */}
          <Animated.View style={[styles.playerBar, { transform: [{ translateY: bottomTranslateY }] }]}>
            <Player onStyleToggle={toggleStyle} playerStyle={playerStyle} onLyricStyleChange={updateCustomStyle} onLyricAnimChange={updateAnimStyle} />
          </Animated.View>
        </View>
      </TouchableWithoutFeedback>
    </View>
  )
})

const styles = createStyle({
  container: {
    flex: 1,
    flexDirection: 'column',
  },
  mainContent: {
    flex: 1,
    flexDirection: 'row',
  },
  leftArea: {
    width: '45%',
    flexShrink: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rightArea: {
    width: '55%',
    flexGrow: 0,
    flexShrink: 0,
  },
  playerBar: {
    width: '100%',
  },
  lyricModeContent: {
    flex: 1,
    width: '100%',
  },
  // [v30] 封面取色环境光背景样式
  ambientContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
    zIndex: 0,
  },
  ambientOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
})
