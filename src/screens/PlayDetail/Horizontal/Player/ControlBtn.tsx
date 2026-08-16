// [v32] 全面修复：弹窗滑动卡死、歌单列表弹窗、移除诊断依赖
import { StyleSheet, TouchableOpacity, View, Modal, TextInput, ScrollView, ActivityIndicator } from 'react-native'
import { Icon } from '@/components/common/Icon'
import { useTheme } from '@/store/theme/hook'
import { playNext, playPrev, togglePlay } from '@/core/player/player'
import { useIsPlay } from '@/store/player/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useI18n } from '@/lang'
import { updateSetting } from '@/core/common'
import { MUSIC_TOGGLE_MODE_LIST, MUSIC_TOGGLE_MODE } from '@/config/constant'
import { scaleSizeW } from '@/utils/pixelRatio'
import { useMemo, useState, useEffect, useCallback, useRef } from 'react'
import { toast } from '@/utils/tools'
import Text from '@/components/common/Text'
import { useMyList } from '@/store/list/hook'
import { collectMusic, uncollectMusic } from '@/core/player/player'
import { getListMusics } from '@/core/list'
import { LIST_IDS } from '@/config/constant'
import { usePlayerMusicInfo, usePlayMusicInfo } from '@/store/player/hook'
import { type LyricCustomStyle, type LyricAnimStyle, LYRIC_ANIM_OPTIONS, LYRIC_PRESETS } from '../Lyric'
import { getData, saveData } from '@/plugins/storage'
import { setOffset as setLyricOffset } from '@/core/lyric'
import { getMusicUrl } from '@/core/music'
import { setResource } from '@/plugins/player'
import { playMusic } from '@/core/player/player'
// [v31] 简化音效模块：仅预设选择，不暴露EQ滑块
import {
  initEffects,
  applyPreset as nativeApplyPreset,
  setEnabled as setEffectsEnabled,
} from '@/utils/nativeModules/audioEffects'
import type { SoundEffectPreset } from '@/utils/nativeModules/audioEffects'

// [v24] 歌词动画样式持久化 key
const LRC_ANIM_STYLE_KEY = 'playDetail.lyric.animStyle'
// 歌词样式持久化 key（与 Lyric.tsx 保持一致）
const LRC_STYLE_KEY = 'playDetail.lyric.customStyle'
// [v30] 歌词偏移持久化 key
const LRC_OFFSET_KEY = 'playDetail.lyric.offset'

// [v16] 按钮尺寸
const PLAY_BTN_SIZE = scaleSizeW(52)
const SKIP_BTN_SIZE = scaleSizeW(44)
const SMALL_BTN_SIZE = scaleSizeW(38)

// 网易红
const NETEASE_RED = 'rgb(30, 201, 124)'

const DEFAULT_LRC_STYLE: LyricCustomStyle = {
  activeColor: null,
  inactiveColor: null,
  fontFamily: 'default',
}

// 预设颜色选项
const COLOR_OPTIONS = [
  { label: '红色', value: 'rgb(30, 201, 124)' },
  { label: '橙色', value: 'rgb(255,165,0)' },
  { label: '蓝色', value: 'rgb(0,128,255)' },
  { label: '绿色', value: 'rgb(76,175,80)' },
  { label: '跟随主题', value: '' },
]

// 字体选项
const FONT_OPTIONS: { label: string; value: LyricCustomStyle['fontFamily'] }[] = [
  { label: '默认', value: 'default' },
  { label: '宋体', value: 'serif' },
  { label: '等宽', value: 'mono' },
  { label: '圆体', value: 'rounded' },
]

// 音质选项
const QUALITY_OPTIONS = [
  { label: '标准', value: '128k', desc: '128kbps' },
  { label: '高品质', value: '320k', desc: '320kbps' },
  { label: '无损', value: 'flac', desc: 'FLAC' },
  { label: '高解析', value: 'flac24bit', desc: '24bit' },
]

// [v31] 音效预设列表 - 对应 Java 端 applyPreset 的 presetName
const SOUND_EFFECT_PRESETS: { key: SoundEffectPreset; label: string; desc: string }[] = [
  { key: 'off', label: '关闭', desc: '恢复原始音质' },
  { key: 'pop', label: '流行', desc: '中频突出，节奏感强' },
  { key: 'rock', label: '摇滚', desc: 'V型EQ，低频强劲' },
  { key: 'classical', label: '古典', desc: '平直均衡，空间感强' },
  { key: 'jazz', label: '爵士', desc: '低频温暖，中频柔和' },
  { key: 'electronic', label: '电子', desc: '重低音+高频，沉浸感' },
  { key: 'heavy_bass', label: '超重低音', desc: '极强低频，震撼体验' },
  { key: 'vocal_enhance', label: '人声增强', desc: '突出人声，适合听歌' },
]

// [v31] 音效预设持久化 key
const SOUND_EFFECT_PRESET_KEY = 'playDetail.soundEffect.preset'

const PrevBtn = () => {
  const theme = useTheme()
  return (
    <TouchableOpacity style={{ ...styles.controlBtn, width: SKIP_BTN_SIZE, height: SKIP_BTN_SIZE }} activeOpacity={0.5} onPress={() => void playPrev()}>
      <Icon name='prevMusic' color={theme['c-button-font']} rawSize={SKIP_BTN_SIZE * 0.6} />
    </TouchableOpacity>
  )
}
const NextBtn = () => {
  const theme = useTheme()
  return (
    <TouchableOpacity style={{ ...styles.controlBtn, width: SKIP_BTN_SIZE, height: SKIP_BTN_SIZE }} activeOpacity={0.5} onPress={() => void playNext()}>
      <Icon name='nextMusic' color={theme['c-button-font']} rawSize={SKIP_BTN_SIZE * 0.6} />
    </TouchableOpacity>
  )
}

const TogglePlayBtn = () => {
  const theme = useTheme()
  const isPlay = useIsPlay()
  return (
    <TouchableOpacity style={{ ...styles.controlBtn, width: PLAY_BTN_SIZE, height: PLAY_BTN_SIZE }} activeOpacity={0.5} onPress={togglePlay}>
      <Icon name={isPlay ? 'pause' : 'play'} color={theme['c-button-font']} rawSize={PLAY_BTN_SIZE * 0.6} />
    </TouchableOpacity>
  )
}

// [v16] 播放模式小按钮 + 歌曲名显示
const PlayModeBtn = () => {
  const theme = useTheme()
  const togglePlayMethod = useSettingValue('player.togglePlayMethod')
  const musicInfo = usePlayerMusicInfo()
  const t = useI18n()

  const playModeIcon = useMemo(() => {
    switch (togglePlayMethod) {
      case MUSIC_TOGGLE_MODE.listLoop: return 'list-loop'
      case MUSIC_TOGGLE_MODE.random: return 'list-random'
      case MUSIC_TOGGLE_MODE.list: return 'list-order'
      case MUSIC_TOGGLE_MODE.singleLoop: return 'single-loop'
      default: return 'single'
    }
  }, [togglePlayMethod])

  const toggleNextPlayMode = () => {
    let index = MUSIC_TOGGLE_MODE_LIST.indexOf(togglePlayMethod)
    if (++index >= MUSIC_TOGGLE_MODE_LIST.length) index = 0
    const mode = MUSIC_TOGGLE_MODE_LIST[index]
    updateSetting({ 'player.togglePlayMethod': mode })
    let modeName: 'play_list_loop' | 'play_list_random' | 'play_list_order' | 'play_single_loop' | 'play_single'
    switch (mode) {
      case MUSIC_TOGGLE_MODE.listLoop: modeName = 'play_list_loop'; break
      case MUSIC_TOGGLE_MODE.random: modeName = 'play_list_random'; break
      case MUSIC_TOGGLE_MODE.list: modeName = 'play_list_order'; break
      case MUSIC_TOGGLE_MODE.singleLoop: modeName = 'play_single_loop'; break
      default: modeName = 'play_single'; break
    }
    toast(t(modeName))
  }

  return (
    <View style={styles.playModeArea}>
      <View style={styles.songInfoMini}>
        <Text numberOfLines={1} size={12} color={theme['c-font']}>{musicInfo.name || '未在播放'}</Text>
        {musicInfo.singer ? <Text numberOfLines={1} size={10} color={theme['c-font-label']}>{musicInfo.singer}</Text> : null}
      </View>
      <TouchableOpacity style={{ ...styles.controlBtn, width: SMALL_BTN_SIZE, height: SMALL_BTN_SIZE }} activeOpacity={0.5} onPress={toggleNextPlayMode}>
        <Icon name={playModeIcon} color={theme['c-button-font']} rawSize={SMALL_BTN_SIZE * 0.55} />
      </TouchableOpacity>
    </View>
  )
}

// [v32] 播放列表按钮 - 本地弹窗实现（原 showPlayList 事件不存在）
const PlaylistBtn = () => {
  const theme = useTheme()
  const [visible, setVisible] = useState(false)
  const allLists = useMyList()
  const playMusicInfo = usePlayMusicInfo()
  const [musics, setMusics] = useState<any[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!visible) return
    // 获取当前播放列表的歌曲
    const listId = playMusicInfo?.listId || LIST_IDS.DEFAULT
    setLoading(true)
    void getListMusics(listId).then(result => {
      setMusics(result || [])
      setLoading(false)
    }).catch(() => {
      setLoading(false)
    })
  }, [visible, playMusicInfo?.listId])

  const handlePlay = useCallback((musicId: string) => {
    // 通过 playMusic 切换到目标歌曲
    const listId = playMusicInfo?.listId || LIST_IDS.DEFAULT
    void playMusic(listId, musicId)
    setVisible(false)
  }, [playMusicInfo?.listId])

  return (
    <>
      <TouchableOpacity
        style={{ ...styles.controlBtn, width: SMALL_BTN_SIZE, height: SMALL_BTN_SIZE }}
        activeOpacity={0.5}
        onPress={() => setVisible(true)}
      >
        <Icon name='menu' color={theme['c-button-font']} rawSize={SMALL_BTN_SIZE * 0.55} />
      </TouchableOpacity>

      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={() => setVisible(false)}
      >
        <TouchableOpacity style={neModalStyles.overlay} activeOpacity={1} onPress={() => setVisible(false)}>
          <View style={neModalStyles.cardScroll} onStartShouldSetResponder={() => false}>
            <View style={neModalStyles.header}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={neModalStyles.redBar} />
                <Text size={17} color={theme['c-font']} style={{ fontWeight: '700' }}>播放列表</Text>
                <Text size={12} color={theme['c-font-label']} style={{ marginLeft: 8 }}>({musics.length}首)</Text>
              </View>
              <TouchableOpacity onPress={() => setVisible(false)}>
                <Icon name="close" color={theme['c-font-label']} rawSize={20} />
              </TouchableOpacity>
            </View>

            {loading ? (
              <View style={{ alignItems: 'center', paddingVertical: 30 }}>
                <ActivityIndicator size="large" color={NETEASE_RED} />
              </View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false} nestedScrollEnabled={true} style={{ maxHeight: 400 }}>
                {musics.length === 0 ? (
                  <View style={{ paddingVertical: 30, alignItems: 'center' }}>
                    <Text size={14} color={theme['c-font-label']}>列表为空</Text>
                  </View>
                ) : (
                  musics.map((music: any, index: number) => {
                    const isCurrent = music.id === playMusicInfo?.musicInfo?.id
                    return (
                      <TouchableOpacity
                        key={music.id || index}
                        style={[plStyles.item, isCurrent && plStyles.itemActive]}
                        activeOpacity={0.6}
                        onPress={() => handlePlay(music.id)}
                      >
                        <View style={plStyles.itemLeft}>
                          {isCurrent && <Icon name="full_stop" color={NETEASE_RED} rawSize={14} />}
                          <View>
                            <Text
                              size={14}
                              color={isCurrent ? NETEASE_RED : theme['c-font']}
                              style={{ fontWeight: isCurrent ? '600' : '400' }}
                              numberOfLines={1}
                            >
                              {music.name}
                            </Text>
                            <Text size={11} color={theme['c-font-label']} numberOfLines={1}>
                              {music.singer}
                            </Text>
                          </View>
                        </View>
                        <Text size={11} color={theme['c-font-label']}>
                          {music.source || ''}
                        </Text>
                      </TouchableOpacity>
                    )
                  })
                )}
                <View style={{ height: 10 }} />
              </ScrollView>
            )}
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  )
}

// [v19] 收藏按钮
const LoveBtn = () => {
  const theme = useTheme()
  const musicInfo = usePlayerMusicInfo()
  const allLists = useMyList()
  const [isCollected, setIsCollected] = useState(false)

  useEffect(() => {
    if (!musicInfo.id) {
      setIsCollected(false)
      return
    }
    const loveList = allLists.find(l => l.id === LIST_IDS.LOVE)
    if (!loveList) return
    void getListMusics(LIST_IDS.LOVE).then(musics => {
      const found = musics.some(m => m.id === musicInfo.id)
      setIsCollected(found)
    })
  }, [musicInfo.id, allLists])

  const toggleCollect = () => {
    if (!musicInfo.id) return
    if (isCollected) {
      void uncollectMusic()
      setIsCollected(false)
    } else {
      void collectMusic()
      setIsCollected(true)
    }
  }

  return (
    <TouchableOpacity style={{ ...styles.controlBtn, width: SMALL_BTN_SIZE, height: SMALL_BTN_SIZE }} activeOpacity={0.5} onPress={toggleCollect}>
      <Icon name="love" color={isCollected ? NETEASE_RED : theme['c-button-font']} rawSize={SMALL_BTN_SIZE * 0.55} />
    </TouchableOpacity>
  )
}

// [v31+v4] 模式切换按钮 - 歌词/封面切换
const ModeToggleBtn = ({ onStyleToggle, playerStyle }: { onStyleToggle?: () => void; playerStyle?: string }) => {
  const theme = useTheme()

  const handleToggle = useCallback(() => {
    onStyleToggle?.()
  }, [onStyleToggle])

  return (
    <TouchableOpacity
      style={{ ...styles.controlBtn, width: SMALL_BTN_SIZE, height: SMALL_BTN_SIZE }}
      activeOpacity={0.5}
      onPress={handleToggle}
    >
      <Icon
        name={playerStyle === 'lyric' ? 'lyric-on' : 'album'}
        color={theme['c-button-font']}
        rawSize={SMALL_BTN_SIZE * 0.55}
      />
    </TouchableOpacity>
  )
}

// [v30] 音质选择按钮 - 单独图标
const QualityBtn = () => {
  const theme = useTheme()
  const [modalVisible, setModalVisible] = useState(false)
  const storedQuality = useSettingValue('player.playQuality')
  const [currentQuality, setCurrentQuality] = useState<string>(storedQuality as string || 'flac')
  const [isLoading, setIsLoading] = useState(false)
  const playMusicInfo = usePlayMusicInfo()

  const handleQualityChange = async (quality: string) => {
    setCurrentQuality(quality)
    updateSetting({ 'player.playQuality': quality as any })
    setIsLoading(true)
    try {
      const musicInfo = playMusicInfo?.musicInfo
      if (musicInfo && 'source' in musicInfo && musicInfo.id) {
        const url = await getMusicUrl({
          musicInfo: musicInfo as any,
          quality: quality as any,
          isRefresh: true,
        })
        if (url) {
          const { getPosition } = await import('@/plugins/player')
          const pos = await getPosition().catch(() => 0)
          await setResource(musicInfo as any, url, pos)
          toast(`已切换至${QUALITY_OPTIONS.find(q => q.value === quality)?.label || quality}音质`)
        }
      } else {
        toast('当前无播放歌曲')
      }
    } catch (e) {
      toast('该音质暂不可用')
    }
    setIsLoading(false)
    setModalVisible(false)
  }

  return (
    <>
      <TouchableOpacity
        style={{ ...styles.controlBtn, width: SMALL_BTN_SIZE, height: SMALL_BTN_SIZE }}
        activeOpacity={0.5}
        onPress={() => setModalVisible(true)}
      >
        <View style={styles.qualityIconWrap}>
          <Icon name="album" color={theme['c-button-font']} rawSize={SMALL_BTN_SIZE * 0.55} />
          <Text size={7} color={NETEASE_RED} style={styles.qualityLabel}>
            {QUALITY_OPTIONS.find(q => q.value === currentQuality)?.label || 'FLAC'}
          </Text>
        </View>
      </TouchableOpacity>

      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <TouchableOpacity style={neModalStyles.overlay} activeOpacity={1} onPress={() => setModalVisible(false)}>
          <View style={neModalStyles.card}>
            <View style={neModalStyles.sectionTitleRow}>
              <View style={neModalStyles.redBar} />
              <Text size={15} color={theme['c-font']} style={{ fontWeight: '600' }}>音质选择</Text>
            </View>

            <View style={neModalStyles.optionList}>
              {QUALITY_OPTIONS.map(opt => {
                const isSelected = currentQuality === opt.value
                return (
                  <TouchableOpacity
                    key={opt.value}
                    style={[neModalStyles.qualityItem, isSelected && neModalStyles.qualityItemSelected]}
                    onPress={() => handleQualityChange(opt.value)}
                    disabled={isLoading}
                  >
                    <View style={neModalStyles.qualityItemLeft}>
                      <Text size={14} color={isSelected ? '#fff' : theme['c-font']} style={{ fontWeight: isSelected ? '600' : '400' }}>{opt.label}</Text>
                      <Text size={11} color={isSelected ? 'rgba(255,255,255,0.7)' : theme['c-font-label']}>{opt.desc}</Text>
                    </View>
                    {isSelected && <Icon name="checkbox-marked" color="#fff" rawSize={18} />}
                  </TouchableOpacity>
                )
              })}
            </View>

            <TouchableOpacity style={neModalStyles.closeBtn} activeOpacity={0.5} onPress={() => setModalVisible(false)}>
              <Text size={14} color={theme['c-font-label']}>关闭</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  )
}

// [v31] 音效按钮 - 简化版：点击弹出预设列表
const SoundEffectBtn = () => {
  const theme = useTheme()
  const [modalVisible, setModalVisible] = useState(false)
  const [activePreset, setActivePreset] = useState<SoundEffectPreset>('off')
  const [isInitializing, setIsInitializing] = useState(false)
  const initRef = useRef(false)

  useEffect(() => {
    void getData<SoundEffectPreset>(SOUND_EFFECT_PRESET_KEY).then(stored => {
      if (stored) setActivePreset(stored)
    })
  }, [])

  const ensureInit = useCallback(async () => {
    if (initRef.current) return true
    setIsInitializing(true)
    try {
      await initEffects()
      await setEffectsEnabled(true)
      initRef.current = true
      return true
    } catch (e) {
      console.log('[SoundEffect] init failed:', e)
      toast('当前设备不支持内置音效')
      return false
    } finally {
      setIsInitializing(false)
    }
  }, [])

  const openPanel = useCallback(() => {
    setModalVisible(true)
  }, [])

  const handleSelectPreset = useCallback(async (preset: SoundEffectPreset, label: string) => {
    if (activePreset === preset) {
      setModalVisible(false)
      return
    }
    const ok = await ensureInit()
    if (!ok) return
    try {
      await nativeApplyPreset(preset)
      setActivePreset(preset)
      void saveData(SOUND_EFFECT_PRESET_KEY, preset)
      if (preset !== 'off') {
        toast(`已应用「${label}」音效`)
      } else {
        toast('已关闭音效')
      }
    } catch (e) {
      toast('音效应用失败')
    }
    setModalVisible(false)
  }, [activePreset, ensureInit])

  return (
    <>
      <TouchableOpacity
        style={{ ...styles.controlBtn, width: SMALL_BTN_SIZE, height: SMALL_BTN_SIZE }}
        activeOpacity={0.5}
        onPress={openPanel}
      >
        <Icon
          name="slider"
          color={activePreset !== 'off' ? NETEASE_RED : theme['c-button-font']}
          rawSize={SMALL_BTN_SIZE * 0.55}
        />
      </TouchableOpacity>

      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <TouchableOpacity style={neModalStyles.overlay} activeOpacity={1} onPress={() => setModalVisible(false)}>
          <View style={neModalStyles.card}>
            <View style={neModalStyles.header}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={neModalStyles.redBar} />
                <Text size={17} color={theme['c-font']} style={{ fontWeight: '700' }}>音效预设</Text>
              </View>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Icon name="close" color={theme['c-font-label']} rawSize={20} />
              </TouchableOpacity>
            </View>

            {isInitializing && (
              <View style={{ alignItems: 'center', paddingVertical: 20 }}>
                <ActivityIndicator size="large" color={NETEASE_RED} />
                <Text size={13} color={theme['c-font-label']} style={{ marginTop: 10 }}>正在初始化音效模块...</Text>
              </View>
            )}

            {!isInitializing && (
              <ScrollView showsVerticalScrollIndicator={false} nestedScrollEnabled={true} style={{ maxHeight: 400 }}>
                <View style={seModalStyles.presetList}>
                  {SOUND_EFFECT_PRESETS.map(preset => {
                    const isActive = activePreset === preset.key
                    return (
                      <TouchableOpacity
                        key={preset.key}
                        style={[seModalStyles.presetItem, isActive && seModalStyles.presetItemActive]}
                        activeOpacity={0.6}
                        onPress={() => handleSelectPreset(preset.key, preset.label)}
                      >
                        <View style={seModalStyles.presetItemLeft}>
                          <View style={[seModalStyles.presetIconWrap, { backgroundColor: isActive ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.04)' }]}>
                            <Icon
                              name={preset.key === 'off' ? 'close' : 'slider'}
                              color={isActive ? '#fff' : theme['c-font']}
                              rawSize={16}
                            />
                          </View>
                          <View>
                            <Text size={15} color={isActive ? '#fff' : theme['c-font']} style={{ fontWeight: isActive ? '600' : '400' }}>
                              {preset.label}
                            </Text>
                            <Text size={11} color={isActive ? 'rgba(255,255,255,0.75)' : theme['c-font-label']}>
                              {preset.desc}
                            </Text>
                          </View>
                        </View>
                        {isActive && (
                          <View style={seModalStyles.presetCheckWrap}>
                            <Icon name="checkbox-marked" color="#fff" rawSize={20} />
                          </View>
                        )}
                      </TouchableOpacity>
                    )
                  })}
                </View>
                <View style={{ height: 8 }} />
              </ScrollView>
            )}

            <TouchableOpacity style={neModalStyles.closeBtn} activeOpacity={0.5} onPress={() => setModalVisible(false)}>
              <Text size={14} color={theme['c-font-label']}>关闭</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  )
}


// [v32] 统一设置按钮 - 修复 ScrollView 滑动问题，增加歌词预设样式
const UnifiedSettingsBtn = ({
  onLyricStyleChange,
  onLyricAnimChange,
}: {
  onLyricStyleChange?: (style: LyricCustomStyle) => void
  onLyricAnimChange?: (style: LyricAnimStyle) => void
}) => {
  const theme = useTheme()
  const [modalVisible, setModalVisible] = useState(false)
  const [lyricStyle, setLyricStyle] = useState<LyricCustomStyle>(DEFAULT_LRC_STYLE)
  const [currentAnim, setCurrentAnim] = useState<LyricAnimStyle>('fall')
  const [lyricOffset, setLyricOffset] = useState(0)
  const [offsetInput, setOffsetInput] = useState('0')
  const offsetDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    void getData<LyricCustomStyle>(LRC_STYLE_KEY).then(stored => {
      if (stored) setLyricStyle({ ...DEFAULT_LRC_STYLE, ...stored })
    })
    void getData<LyricAnimStyle>(LRC_ANIM_STYLE_KEY).then(stored => {
      if (stored && LYRIC_ANIM_OPTIONS.some(o => o.value === stored)) {
        setCurrentAnim(stored)
      }
    })
    void getData<number>(LRC_OFFSET_KEY).then(stored => {
      if (stored !== undefined && stored !== null) {
        setLyricOffset(stored)
        setOffsetInput(String(stored))
      }
    })
  }, [])

  const updateStyle = useCallback((partial: Partial<LyricCustomStyle>) => {
    setLyricStyle(prev => {
      const next = { ...prev, ...partial }
      void saveData(LRC_STYLE_KEY, next)
      onLyricStyleChange?.(next)
      return next
    })
  }, [onLyricStyleChange])

  const selectAnim = useCallback((value: LyricAnimStyle) => {
    setCurrentAnim(value)
    void saveData(LRC_ANIM_STYLE_KEY, value)
    onLyricAnimChange?.(value)
  }, [onLyricAnimChange])

  // [v32] 应用预设歌词样式（颜色+字体+动画一键切换）
  const applyPreset = useCallback((preset: typeof LYRIC_PRESETS[number]) => {
    const newStyle: LyricCustomStyle = {
      activeColor: preset.activeColor,
      inactiveColor: preset.inactiveColor,
      fontFamily: preset.fontFamily || 'default',
    }
    setLyricStyle(newStyle)
    void saveData(LRC_STYLE_KEY, newStyle)
    onLyricStyleChange?.(newStyle)
    setCurrentAnim(preset.animStyle)
    void saveData(LRC_ANIM_STYLE_KEY, preset.animStyle)
    onLyricAnimChange?.(preset.animStyle)
    toast(`已应用「${preset.name}」样式`)
  }, [onLyricStyleChange, onLyricAnimChange])

  const handleOffsetConfirm = () => {
    const val = parseInt(offsetInput, 10)
    if (isNaN(val)) return
    const clampedVal = Math.max(-2000, Math.min(2000, val))
    setLyricOffset(clampedVal)
    setOffsetInput(String(clampedVal))
    void saveData(LRC_OFFSET_KEY, clampedVal)
    void setLyricOffset(clampedVal)
    toast(`歌词偏移已设为 ${clampedVal > 0 ? '+' : ''}${clampedVal}ms`)
  }

  const adjustOffset = useCallback((delta: number) => {
    setLyricOffset(prev => {
      const newVal = Math.max(-2000, Math.min(2000, prev + delta))
      setOffsetInput(String(newVal))
      void saveData(LRC_OFFSET_KEY, newVal)
      if (offsetDebounceRef.current) clearTimeout(offsetDebounceRef.current)
      offsetDebounceRef.current = setTimeout(() => {
        void setLyricOffset(newVal)
      }, 100)
      return newVal
    })
  }, [])

  return (
    <>
      <TouchableOpacity
        style={{ ...styles.controlBtn, width: SMALL_BTN_SIZE, height: SMALL_BTN_SIZE }}
        activeOpacity={0.5}
        onPress={() => setModalVisible(true)}
      >
        <Icon name="setting" color={theme['c-button-font']} rawSize={SMALL_BTN_SIZE * 0.55} />
      </TouchableOpacity>

      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <TouchableOpacity style={neModalStyles.overlay} activeOpacity={1} onPress={() => setModalVisible(false)}>
          <View style={neModalStyles.cardScroll} onStartShouldSetResponder={() => false}>
            <ScrollView showsVerticalScrollIndicator={false} nestedScrollEnabled={true}>
              <View style={neModalStyles.header}>
                <Text size={17} color={theme['c-font']} style={{ fontWeight: '700' }}>播放设置</Text>
                <TouchableOpacity onPress={() => setModalVisible(false)}>
                  <Icon name="close" color={theme['c-font-label']} rawSize={20} />
                </TouchableOpacity>
              </View>

              {/* [v32] 歌词预设样式 */}
              <View style={neModalStyles.section}>
                <View style={neModalStyles.sectionTitleRow}>
                  <View style={neModalStyles.redBar} />
                  <Text size={14} color={theme['c-font']} style={{ fontWeight: '600' }}>歌词预设样式</Text>
                </View>
                <View style={neModalStyles.optionRow}>
                  {LYRIC_PRESETS.map(preset => {
                    const isSelected = lyricStyle.activeColor === preset.activeColor
                      && lyricStyle.inactiveColor === preset.inactiveColor
                      && lyricStyle.fontFamily === (preset.fontFamily || 'default')
                    return (
                      <TouchableOpacity
                        key={preset.name}
                        style={[neModalStyles.chip, isSelected && neModalStyles.chipSelected]}
                        onPress={() => applyPreset(preset)}
                      >
                        <View style={[neModalStyles.colorCircle, { backgroundColor: preset.activeColor || theme['c-primary'] }]} />
                        <Text size={12} color={isSelected ? '#fff' : theme['c-font']}>{preset.name}</Text>
                      </TouchableOpacity>
                    )
                  })}
                </View>
              </View>

              {/* 歌词动画效果 */}
              <View style={neModalStyles.section}>
                <View style={neModalStyles.sectionTitleRow}>
                  <View style={neModalStyles.redBar} />
                  <Text size={14} color={theme['c-font']} style={{ fontWeight: '600' }}>歌词动画</Text>
                </View>
                <View style={neModalStyles.optionRow}>
                  {LYRIC_ANIM_OPTIONS.map(opt => {
                    const isSelected = currentAnim === opt.value
                    return (
                      <TouchableOpacity
                        key={opt.value}
                        style={[neModalStyles.chip, isSelected && neModalStyles.chipSelected]}
                        onPress={() => selectAnim(opt.value)}
                      >
                        <Text size={12} color={isSelected ? '#fff' : theme['c-font']}>{opt.label}</Text>
                      </TouchableOpacity>
                    )
                  })}
                </View>
              </View>

              {/* 歌词颜色 */}
              <View style={neModalStyles.section}>
                <View style={neModalStyles.sectionTitleRow}>
                  <View style={neModalStyles.redBar} />
                  <Text size={14} color={theme['c-font']} style={{ fontWeight: '600' }}>歌词颜色</Text>
                </View>
                <View style={neModalStyles.optionRow}>
                  {COLOR_OPTIONS.map(opt => {
                    const isSelected = opt.value === ''
                      ? lyricStyle.activeColor === null
                      : lyricStyle.activeColor === opt.value
                    return (
                      <TouchableOpacity
                        key={'active-' + opt.value}
                        style={[neModalStyles.colorChip, isSelected && neModalStyles.colorChipSelected]}
                        onPress={() => updateStyle({ activeColor: opt.value === '' ? null : opt.value })}
                      >
                        <View style={[neModalStyles.colorCircle, { backgroundColor: opt.value || theme['c-primary'] }]} />
                        <Text size={11} color={isSelected ? NETEASE_RED : theme['c-font-label']}>{opt.label}</Text>
                      </TouchableOpacity>
                    )
                  })}
                </View>
              </View>

              {/* 字体样式 */}
              <View style={neModalStyles.section}>
                <View style={neModalStyles.sectionTitleRow}>
                  <View style={neModalStyles.redBar} />
                  <Text size={14} color={theme['c-font']} style={{ fontWeight: '600' }}>字体样式</Text>
                </View>
                <View style={neModalStyles.optionRow}>
                  {FONT_OPTIONS.map(opt => {
                    const isSelected = lyricStyle.fontFamily === opt.value
                    return (
                      <TouchableOpacity
                        key={'font-' + opt.value}
                        style={[neModalStyles.chip, isSelected && neModalStyles.chipSelected]}
                        onPress={() => updateStyle({ fontFamily: opt.value })}
                      >
                        <Text size={12} color={isSelected ? '#fff' : theme['c-font']}>{opt.label}</Text>
                      </TouchableOpacity>
                    )
                  })}
                </View>
              </View>

              {/* 歌词偏移调试 */}
              <View style={neModalStyles.section}>
                <View style={neModalStyles.sectionTitleRow}>
                  <View style={neModalStyles.redBar} />
                  <Text size={14} color={theme['c-font']} style={{ fontWeight: '600' }}>歌词偏移</Text>
                  <Text size={12} color={NETEASE_RED} style={{ marginLeft: 8, fontWeight: '600' }}>
                    {lyricOffset > 0 ? '+' : ''}{lyricOffset}ms
                  </Text>
                </View>
                <Text size={11} color={theme['c-font-label']} style={{ marginBottom: 10 }}>歌词比声音慢？设负值提前；比声音快？设正值延后</Text>
                <View style={neModalStyles.offsetRow}>
                  <TouchableOpacity style={neModalStyles.offsetBtn} onPress={() => adjustOffset(-100)}>
                    <Text size={13} color={NETEASE_RED} style={{ fontWeight: '600' }}>−100</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={neModalStyles.offsetBtn} onPress={() => adjustOffset(-50)}>
                    <Text size={13} color={NETEASE_RED} style={{ fontWeight: '600' }}>−50</Text>
                  </TouchableOpacity>
                  <View style={neModalStyles.offsetInputWrap}>
                    <TextInput
                      style={neModalStyles.offsetInput}
                      value={offsetInput}
                      onChangeText={setOffsetInput}
                      keyboardType="numeric"
                      placeholder="0"
                      placeholderTextColor="#ccc"
                    />
                    <Text size={11} color={theme['c-font-label']}>ms</Text>
                  </View>
                  <TouchableOpacity style={neModalStyles.offsetBtn} onPress={() => adjustOffset(50)}>
                    <Text size={13} color={NETEASE_RED} style={{ fontWeight: '600' }}>+50</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={neModalStyles.offsetBtn} onPress={() => adjustOffset(100)}>
                    <Text size={13} color={NETEASE_RED} style={{ fontWeight: '600' }}>+100</Text>
                  </TouchableOpacity>
                </View>
                <TouchableOpacity style={neModalStyles.applyBtn} onPress={handleOffsetConfirm}>
                  <Text size={13} color="#fff" style={{ fontWeight: '600' }}>应用偏移</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  )
}

// [v32] 按钮行：收藏 | 歌词/封面切换 | 播放模式 | 音质 | ← | ▶/❚❚ | → | 音效 | 列表 | 设置
export default ({ onStyleToggle, playerStyle, onLyricStyleChange, onLyricAnimChange }: { onStyleToggle?: () => void; playerStyle?: string; onLyricStyleChange?: (style: LyricCustomStyle) => void; onLyricAnimChange?: (style: LyricAnimStyle) => void } = {}) => {
  return (
    <View style={styles.content}>
      <LoveBtn />
      <ModeToggleBtn onStyleToggle={onStyleToggle} playerStyle={playerStyle} />
      <PlayModeBtn />
      <QualityBtn />
      <PrevBtn />
      <TogglePlayBtn />
      <NextBtn />
      <SoundEffectBtn />
      <PlaylistBtn />
      <UnifiedSettingsBtn onLyricStyleChange={onLyricStyleChange} onLyricAnimChange={onLyricAnimChange} />
    </View>
  )
}


const styles = StyleSheet.create({
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: scaleSizeW(10),
    paddingVertical: 4,
  },
  controlBtn: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  playModeArea: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  songInfoMini: {
    maxWidth: scaleSizeW(100),
    alignItems: 'center',
  },
  qualityIconWrap: {
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    width: SMALL_BTN_SIZE,
    height: SMALL_BTN_SIZE,
  },
  qualityLabel: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    fontWeight: 'bold',
  },
})

const neModalStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 20,
    width: '85%',
    maxWidth: 420,
  },
  cardScroll: {
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 20,
    width: '85%',
    maxWidth: 420,
    maxHeight: '80%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  section: {
    marginBottom: 18,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  redBar: {
    width: 3,
    height: 14,
    backgroundColor: NETEASE_RED,
    borderRadius: 2,
    marginRight: 8,
  },
  optionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#e8e8e8',
    gap: 6,
  },
  chipSelected: {
    backgroundColor: NETEASE_RED,
    borderColor: NETEASE_RED,
  },
  colorChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#e8e8e8',
    gap: 6,
  },
  colorChipSelected: {
    borderColor: NETEASE_RED,
    backgroundColor: '#fff5f5',
  },
  colorCircle: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  optionList: {
    gap: 8,
  },
  qualityItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#e8e8e8',
  },
  qualityItemSelected: {
    backgroundColor: NETEASE_RED,
    borderColor: NETEASE_RED,
  },
  qualityItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  closeBtn: {
    alignSelf: 'center',
    paddingHorizontal: 24,
    paddingVertical: 10,
    marginTop: 12,
  },
  offsetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  offsetBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#fff0f0',
    borderWidth: 1,
    borderColor: NETEASE_RED,
  },
  offsetInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  offsetInput: {
    width: 60,
    height: 30,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 6,
    textAlign: 'center',
    fontSize: 13,
    color: '#333',
    padding: 0,
  },
  applyBtn: {
    alignSelf: 'center',
    backgroundColor: NETEASE_RED,
    paddingHorizontal: 24,
    paddingVertical: 8,
    borderRadius: 20,
    marginTop: 12,
  },
})

// [v32] 播放列表弹窗样式
const plStyles = StyleSheet.create({
  item: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#fafafa',
    marginBottom: 4,
  },
  itemActive: {
    backgroundColor: '#fff5f5',
  },
  itemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
})

// [v31] 音效预设弹窗样式
const seModalStyles = StyleSheet.create({
  presetList: {
    gap: 6,
    marginBottom: 8,
  },
  presetItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#f7f7f7',
    borderWidth: 1,
    borderColor: '#eee',
  },
  presetItemActive: {
    backgroundColor: NETEASE_RED,
    borderColor: NETEASE_RED,
  },
  presetItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  presetIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  presetCheckWrap: {
    marginLeft: 8,
  },
})
