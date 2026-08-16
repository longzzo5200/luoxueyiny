import { memo, useEffect, useRef, useState, useCallback, useMemo } from 'react'
import { View, Animated, TouchableOpacity, FlatList, Dimensions } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import { usePlayerMusicInfo, useIsPlay, useProgress, usePlayMusicInfo } from '@/store/player/hook'
import { useMyList } from '@/store/list/hook'
import { Icon } from '@/components/common/Icon'
import Image from '@/components/common/Image'
import Text from '@/components/common/Text'
import { createStyle } from '@/utils/tools'
import { scaleSizeW, scaleSizeH, setSpText } from '@/utils/pixelRatio'
import { playNext, playPrev, togglePlay, collectMusic, uncollectMusic, playList } from '@/core/player/player'
import { getListMusics } from '@/core/list'
import { navigations } from '@/navigation'
import commonState from '@/store/common/state'
import Progress, { ProgressPlain } from '@/components/player/Progress'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { LIST_IDS, MUSIC_TOGGLE_MODE, MUSIC_TOGGLE_MODE_LIST } from '@/config/constant'
import { useI18n } from '@/lang'
import { toast } from '@/utils/tools'

// [v26] 性能优化版：针对低端设备（Android 9, armeabi-v7a）优化
//   1. CD旋转动画减速 20s→30s，降低GPU刷新频率
//   2. 移除CD阴影（shadow/elevation），改用borderWidth+borderColor模拟边缘
//   3. 播放列表FlatList渲染参数收紧（initialNumToRender 15→8, maxToRenderPerBatch 10→6, windowSize 8→5）
//   4. 唱臂动画减速 500ms→800ms
// [v21] 完全对标网易云音乐首页左侧播放器
// 布局：大CD唱片（带唱臂）占满上方 → 歌曲名/歌手 → 进度条 → 控制按钮行
// CD 大小尽可能大，占满左侧面板可用空间

const PLAY_MODE_ICONS: Record<string, string> = {
  listLoop: 'list-loop',
  random: 'list-random',
  singleLoop: 'single-loop',
  list: 'list-order',
}

const LeftPlayerPanel = memo(() => {
  const theme = useTheme()
  const musicInfo = usePlayerMusicInfo()
  const isPlay = useIsPlay()
  const playMusicInfo = usePlayMusicInfo()
  const { maxPlayTimeStr, nowPlayTimeStr, progress, maxPlayTime } = useProgress(true)
  const allowProgressBarSeek = useSettingValue('common.allowProgressBarSeek')
  const currentToggleMode = useSettingValue('player.togglePlayMethod')
  const allLists = useMyList()
  const t = useI18n()
  const bgColor = theme.isDark ? 'rgb(0,0,0)' : theme['c-content-background']
  const panelBgColor = theme.isDark ? 'rgb(25,25,25)' : theme['c-content-background']
  const playBtnColor = theme.isDark ? 'rgb(30, 201, 124)' : theme['c-primary']

  const [isCollected, setIsCollected] = useState(false)
  const [showPlaylist, setShowPlaylist] = useState(false)
  const [playlistItems, setPlaylistItems] = useState<any[]>([])
  const [playingIndex, setPlayingIndex] = useState(-1)
  // [v27] 用屏幕宽度动态计算隐藏偏移量，避免车机宽屏下 500dp 不够完全隐藏
  const screenWidth = Dimensions.get('window').width
  const slideAnim = useRef(new Animated.Value(screenWidth)).current
  const panelListRef = useRef<FlatList>(null)

  const singer = musicInfo.singer || ''
  const songName = musicInfo.name || '未在播放'

  // [v27] 移除 CD 旋转动画，改为静态方形封面，提升车机流畅度

  // 检查收藏状态
  useEffect(() => {
    if (!musicInfo.id) { setIsCollected(false); return }
    const loveList = allLists.find(l => l.id === LIST_IDS.LOVE)
    if (!loveList) return
    void getListMusics(LIST_IDS.LOVE).then(musics => {
      setIsCollected(musics.some(m => m.id === musicInfo.id))
    })
  }, [musicInfo.id, allLists])

  const loadPlaylist = useCallback(async () => {
    const listId = playMusicInfo.listId
    if (!listId) { setPlaylistItems([]); return }
    try {
      const musics = await getListMusics(listId)
      setPlaylistItems(musics)
      const currentId = playMusicInfo.musicInfo?.id
      const idx = musics.findIndex((m: any) => m.id === currentId)
      setPlayingIndex(idx)
      if (idx >= 0) {
        setTimeout(() => panelListRef.current?.scrollToIndex({ index: idx, animated: true, viewPosition: 0.5 }), 200)
        setTimeout(() => panelListRef.current?.scrollToIndex({ index: idx, animated: false, viewPosition: 0.5 }), 600)
      }
    } catch (e) { console.log('loadPlaylist error:', e) }
  }, [playMusicInfo.listId, playMusicInfo.musicInfo])

  const togglePlaylist = useCallback(() => {
    if (!showPlaylist) {
      void loadPlaylist()
      Animated.timing(slideAnim, { toValue: 0, duration: 250, useNativeDriver: true }).start()
    } else {
      // [v27] 使用 screenWidth 确保在宽屏车机上也能完全隐藏
      Animated.timing(slideAnim, { toValue: screenWidth, duration: 200, useNativeDriver: true }).start()
    }
    setShowPlaylist(!showPlaylist)
  }, [showPlaylist, slideAnim, loadPlaylist, screenWidth])

  const cyclePlayMode = useCallback(() => {
    let index = MUSIC_TOGGLE_MODE_LIST.indexOf(currentToggleMode as any)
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
  }, [currentToggleMode, t])

  const toggleCollect = useCallback(() => {
    if (!musicInfo.id) return
    if (isCollected) { void uncollectMusic(); setIsCollected(false) }
    else { void collectMusic(); setIsCollected(true) }
  }, [musicInfo.id, isCollected])

  const handlePlaylistItemPress = useCallback(async (index: number) => {
    const listId = playMusicInfo.listId
    if (!listId) return
    try { await playList(listId, index); setPlayingIndex(index) }
    catch (e) { console.log('play from playlist error:', e) }
  }, [playMusicInfo.listId])

  const handlePressPic = () => {
    if (!musicInfo.id) return
    navigations.pushPlayDetailScreen(commonState.componentIds.home!)
  }

  const currentModeIcon = PLAY_MODE_ICONS[currentToggleMode] || 'list-loop'

  return (
    <View style={[styles.container, { backgroundColor: bgColor }]}>
      {/* [v27] 方形封面区域 - 占满上方大部分空间，取代旋转CD */}
      <TouchableOpacity style={styles.coverArea} activeOpacity={0.9} onPress={handlePressPic}>
        <View style={styles.coverWrap}>
          {musicInfo.pic ? (
            <Image url={musicInfo.pic} style={styles.coverImage} />
          ) : (
            <View style={[styles.coverImage, { backgroundColor: '#333' }]} />
          )}
        </View>
      </TouchableOpacity>

      {/* 歌曲信息 */}
      <View style={styles.songInfo}>
        <Text style={[styles.songName, { color: theme['c-font'] }]} numberOfLines={1}>{songName}</Text>
        {singer ? <Text style={[styles.singerName, { color: theme['c-font-label'] }]} numberOfLines={1}>{singer}</Text> : null}
      </View>

      {/* 进度条 */}
      <View style={styles.progressRow}>
        <Text style={[styles.timeText, { color: theme['c-500'] }]}>{nowPlayTimeStr}</Text>
        <View style={styles.progressWrap}>
          {allowProgressBarSeek
            ? <Progress progress={progress} duration={maxPlayTime} buffered={0} paddingTop={0} />
            : <ProgressPlain progress={progress} duration={maxPlayTime} buffered={0} paddingTop={0} />
          }
        </View>
        <Text style={[styles.timeText, { color: theme['c-500'], textAlign: 'right' }]}>{maxPlayTimeStr}</Text>
      </View>

      {/* 控制按钮行 */}
      <View style={styles.controlRow}>
        {/* 播放模式 */}
        <TouchableOpacity style={styles.ctrlBtn} activeOpacity={0.5} onPress={cyclePlayMode}>
          <Icon name={currentModeIcon} color={theme['c-font-label']} size={16} />
        </TouchableOpacity>
        {/* 收藏 */}
        <TouchableOpacity style={styles.ctrlBtn} activeOpacity={0.5} onPress={toggleCollect}>
          <Icon name="love" color={isCollected ? 'rgb(30, 201, 124)' : theme['c-font-label']} size={18} />
        </TouchableOpacity>
        {/* 上一曲 */}
        <TouchableOpacity style={styles.ctrlBtn} activeOpacity={0.5} onPress={() => void playPrev()}>
          <Icon name="prevMusic" color={theme['c-font']} size={20} />
        </TouchableOpacity>
        {/* 播放/暂停 - 大按钮 */}
        <TouchableOpacity
          style={[styles.playBtn, { backgroundColor: playBtnColor }]}
          activeOpacity={0.5}
          onPress={togglePlay}
        >
          <Icon name={isPlay ? 'pause' : 'play'} color="#fff" size={20} />
        </TouchableOpacity>
        {/* 下一曲 */}
        <TouchableOpacity style={styles.ctrlBtn} activeOpacity={0.5} onPress={() => void playNext()}>
          <Icon name="nextMusic" color={theme['c-font']} size={20} />
        </TouchableOpacity>
        {/* 播放列表 */}
        <TouchableOpacity style={styles.ctrlBtn} activeOpacity={0.5} onPress={togglePlaylist}>
          <Icon name="menu" color={showPlaylist ? playBtnColor : theme['c-font-label']} size={16} />
        </TouchableOpacity>
      </View>

      {/* 歌单面板（滑出） */}
      <Animated.View style={[styles.playlistOverlay, { transform: [{ translateX: slideAnim }] }]}>
        <View style={[styles.playlistPanel, { backgroundColor: panelBgColor }]}>
          <View style={[styles.playlistHeader, { borderBottomColor: theme['c-border-background'] }]}>
            <Text style={[styles.playlistTitle, { color: theme['c-font'] }]}>播放列表 ({playlistItems.length})</Text>
            <TouchableOpacity activeOpacity={0.5} onPress={togglePlaylist}>
              <Icon name="close" size={18} color={theme['c-font-label']} />
            </TouchableOpacity>
          </View>
          <FlatList
            ref={panelListRef}
            data={playlistItems}
            keyExtractor={(item: any, index: number) => `pl_${item.id}_${index}`}
            renderItem={({ item, index }: { item: any, index: number }) => {
              const isCurrentPlaying = index === playingIndex
              return (
                <TouchableOpacity
                  style={[
                    styles.playlistItem,
                    { borderBottomColor: theme['c-border-background'] },
                    isCurrentPlaying && { backgroundColor: theme.isDark ? 'rgba(30, 201, 124, 0.1)' : 'rgba(30, 201, 124, 0.05)' },
                  ]}
                  activeOpacity={0.7}
                  onPress={() => void handlePlaylistItemPress(index)}
                >
                  <Text style={[styles.playlistItemIndex, { color: isCurrentPlaying ? 'rgb(30, 201, 124)' : theme['c-font-label'] }]}>
                    {isCurrentPlaying ? '▶' : index + 1}
                  </Text>
                  <View style={styles.playlistItemInfo}>
                    <Text style={[styles.playlistItemName, { color: isCurrentPlaying ? 'rgb(30, 201, 124)' : theme['c-font'] }]} numberOfLines={1}>{item.name}</Text>
                    {item.singer ? <Text style={[styles.playlistItemSinger, { color: theme['c-font-label'] }]} numberOfLines={1}>{item.singer}</Text> : null}
                  </View>
                </TouchableOpacity>
              )
            }}
            getItemLayout={(_: any, index: number) => { const h = Math.round(scaleSizeH(42) + scaleSizeH(0.5)); return { length: h, offset: h * index, index } }}
            onScrollToIndexFailed={() => {}}
            // 性能优化
            initialNumToRender={8}
            maxToRenderPerBatch={6}
            windowSize={5}
            removeClippedSubviews={true}
            scrollEventThrottle={16}
          />
        </View>
      </Animated.View>
    </View>
  )
})

// [v21] 样式 - 大 CD 居中，内容纵向排列
const styles = createStyle({
  container: {
    flex: 1,
    flexDirection: 'column',
    alignItems: 'center',
    paddingHorizontal: scaleSizeW(6),
    paddingTop: scaleSizeH(10),
    paddingBottom: scaleSizeH(8),
    overflow: 'hidden', // [v27] 防止播放列表等绝对定位元素溢出到右侧内容区
  },
  // [v29] 方形封面 - 缩小给歌名让空间
  coverArea: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    width: '100%',
    maxHeight: '50%', // [v29] 65%→50%，给歌名和控制区留空间
  },
  coverWrap: {
    width: '65%', // [v29] 80%→65%，避免遮挡歌名
    aspectRatio: 1,
    borderRadius: scaleSizeH(12),
    overflow: 'hidden',
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  // 歌曲信息
  songInfo: {
    alignItems: 'center',
    marginTop: scaleSizeH(6),
    marginBottom: scaleSizeH(4),
    paddingHorizontal: scaleSizeW(8),
    width: '100%',
  },
  songName: {
    fontSize: setSpText(14),
    fontWeight: '600',
    marginBottom: 2,
    textAlign: 'center',
  },
  singerName: {
    fontSize: setSpText(11),
    textAlign: 'center',
  },
  // 进度条
  progressRow: {
    width: '95%',
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: scaleSizeH(4),
  },
  timeText: {
    fontSize: setSpText(9),
    width: scaleSizeW(34),
  },
  progressWrap: {
    flex: 1,
    marginHorizontal: 4,
    height: 16,
    justifyContent: 'center',
  },
  // [v29] 控制按钮行 - 紧凑布局，确保全部显示
  controlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: scaleSizeW(3), // [v29] 6→3 更紧凑
    width: '100%',
    paddingHorizontal: scaleSizeW(2),
  },
  ctrlBtn: {
    width: 30, // [v29] 34→30
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  playBtn: {
    width: 36, // [v29] 40→36
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: scaleSizeW(2),
  },
  // 歌单面板
  playlistOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
    width: '80%',
    zIndex: 100,
  },
  playlistPanel: {
    flex: 1,
    borderTopRightRadius: scaleSizeH(12),
    borderBottomRightRadius: scaleSizeH(12),
    overflow: 'hidden',
    // 确保 removeClippedSubviews 生效
    backgroundColor: 'transparent',
  },
  playlistHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: scaleSizeW(12),
    paddingVertical: scaleSizeH(10),
    borderBottomWidth: 0.5,
  },
  playlistTitle: {
    fontSize: setSpText(14),
    fontWeight: '700',
  },
  playlistItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: scaleSizeW(12),
    height: scaleSizeH(42),
    borderBottomWidth: 0.5,
  },
  playlistItemIndex: {
    width: scaleSizeW(24),
    fontSize: setSpText(11),
    textAlign: 'center',
  },
  playlistItemInfo: {
    flex: 1,
    marginLeft: scaleSizeW(6),
    justifyContent: 'center',
  },
  playlistItemName: {
    fontSize: setSpText(12),
  },
  playlistItemSinger: {
    fontSize: setSpText(10),
    marginTop: 1,
  },
})

export default LeftPlayerPanel
