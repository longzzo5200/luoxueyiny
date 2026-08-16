import { useRef, useEffect } from 'react'
import { View, TouchableOpacity } from 'react-native'

import SourceSelector, {
  type SourceSelectorType as _SourceSelectorType,
} from '@/components/SourceSelector'
import MusicList, { type MusicListType } from '../MusicList'
import BoardsList, { type BoardsListType, type BoardsListProps } from '../BoardsList'
import { BorderWidths } from '@/theme'
import { createStyle } from '@/utils/tools'
import { handlePlay, handleCollect } from '../listAction'
import boardState, { type InitState } from '@/store/leaderboard/state'
import { useTheme } from '@/store/theme/hook'
import { getBoardsList } from '@/core/leaderboard'
import { getLeaderboardSetting, saveLeaderboardSetting } from '@/utils/data'
import { scaleSizeW, scaleSizeH, setSpText } from '@/utils/pixelRatio'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'

type Sources = Readonly<InitState['sources']>
type SourceSelectorType = _SourceSelectorType<Sources>

// [v21] 恢复左侧边栏布局：SourceSelector + 彩色榜单列表
// 右侧：歌曲列表 + 顶部播放全部/全部收藏按钮
export default () => {
  const theme = useTheme()
  const t = useI18n()
  const musicListRef = useRef<MusicListType>(null)
  const sourceSelectorRef = useRef<SourceSelectorType>(null)
  const boardsListRef = useRef<BoardsListType>(null)
  const boundInfo = useRef<{ source: LX.OnlineSource, id: string | null }>({ source: 'kw', id: null })
  const isUnmountedRef = useRef(false)

  // 初始化
  useEffect(() => {
    isUnmountedRef.current = false
    void getLeaderboardSetting().then(({ source, boardId }) => {
      boundInfo.current.source = source
      boundInfo.current.id = boardId
      sourceSelectorRef.current?.setSourceList(boardState.sources, source)
      void getBoardsList(source).then(list => {
        if (isUnmountedRef.current) return
        boardsListRef.current?.setList(list, boardId)
        musicListRef.current?.loadList(source, boardId)
      })
    })
    return () => { isUnmountedRef.current = true }
  }, [])

  const onBoundChange: BoardsListProps['onBoundChange'] = (id) => {
    boundInfo.current.id = id
    musicListRef.current?.loadList(boundInfo.current.source, id)
    void saveLeaderboardSetting({ source: boundInfo.current.source, boardId: id })
  }
  const onBoardPlay: BoardsListProps['onPlay'] = (id) => {
    boundInfo.current.id = id
    void handlePlay(id, boardState.listDetailInfo.list)
  }
  const onBoardCollect: BoardsListProps['onCollect'] = (id, name) => {
    boundInfo.current.id = id
    void handleCollect(id, name, boundInfo.current.source)
  }

  const onSourceChange = (source: LX.OnlineSource) => {
    boundInfo.current.source = source
    void getBoardsList(source).then(list => {
      const id = list[0].id
      requestAnimationFrame(() => {
        boardsListRef.current?.setList(list, id)
        requestAnimationFrame(() => {
          musicListRef.current?.loadList(source, id)
        })
      })
    })
  }

  // 播放全部：播放当前榜单所有歌曲
  const handlePlayAll = () => {
    const { id, list } = boardState.listDetailInfo
    if (!list.length) return
    void handlePlay(id, list)
  }

  // 全部收藏：收藏当前榜单
  const handleCollectAll = () => {
    const { id, source } = boardState.listDetailInfo
    // 从 boards 中查找当前榜单名称
    const currentBoard = boardState.boards[source ?? boundInfo.current.source]
    const boardItem = currentBoard?.list.find(b => b.id === id)
    const name = boardItem?.name ?? id
    void handleCollect(id, name, source ?? boundInfo.current.source)
  }

  const bgColor = theme.isDark ? 'rgb(0,0,0)' : theme['c-content-background']
  const primaryColor = theme.isDark ? 'rgb(30, 201, 124)' : theme['c-primary']

  return (
    <View style={{ ...styles.container, backgroundColor: bgColor }}>
      {/* 左侧边栏 */}
      <View style={{ ...styles.leftBar, borderRightColor: theme['c-list-header-border-bottom'], backgroundColor: bgColor }}>
        <View style={styles.selector}>
          <SourceSelector ref={sourceSelectorRef} onSourceChange={onSourceChange} />
        </View>
        <BoardsList
          ref={boardsListRef}
          onBoundChange={onBoundChange}
          onPlay={onBoardPlay}
          onCollect={onBoardCollect}
        />
      </View>
      {/* 右侧歌曲列表 */}
      <View style={styles.content}>
        {/* 播放全部 / 收藏歌单操作栏 */}
        <View style={[styles.actionBar, { borderBottomColor: theme['c-border-background'] }]}>
          {/* 左侧：操作按钮 */}
          <View style={styles.actionBtns}>
            <TouchableOpacity
              style={[styles.playAllBtn, { backgroundColor: primaryColor }]}
              onPress={handlePlayAll}
              activeOpacity={0.7}
            >
              <Icon name="play" size={16} color="#FFF" />
              <Text style={styles.playAllBtnText}>{t('play_all')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.collectBtn, { borderColor: primaryColor }]}
              onPress={handleCollectAll}
              activeOpacity={0.7}
            >
              <Icon name="love" size={16} color={primaryColor} />
              <Text style={[styles.collectBtnText, { color: primaryColor }]}>{t('collect_songlist')}</Text>
            </TouchableOpacity>
          </View>
          {/* 右侧：榜单名称 + 歌曲数量 */}
          <View style={styles.actionInfo}>
            <Text style={[styles.actionBarTitle, { color: theme['c-font'] }]} numberOfLines={1}>
              {boardState.boards[boundInfo.current.source]?.list?.find(b => b.id === boundInfo.current.id)?.name ?? '排行榜'}
            </Text>
            <Text style={[styles.actionBarCount, { color: theme['c-font-label'] }]}>
              共 {boardState.listDetailInfo.total} 首
            </Text>
          </View>
        </View>
        <MusicList ref={musicListRef} />
      </View>
    </View>
  )
}

const styles = createStyle({
  container: {
    flex: 1,
    flexDirection: 'row',
    width: '100%',
  },
  leftBar: {
    flexDirection: 'column',
    width: '22%',
    minWidth: scaleSizeW(160),
    maxWidth: scaleSizeW(240),
    flexGrow: 0,
    flexShrink: 0,
    borderRightWidth: BorderWidths.normal,
  },
  selector: {
    height: scaleSizeH(38),
    paddingHorizontal: scaleSizeW(6),
  },
  content: {
    flex: 1,
    overflow: 'hidden',
  },
  // 播放全部 / 全部收藏操作栏
  actionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: scaleSizeW(16),
    paddingVertical: scaleSizeH(10),
    borderBottomWidth: 1,
  },
  actionInfo: {
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'flex-end',
    flex: 1,
  },
  actionBarTitle: {
    fontSize: setSpText(14),
    fontWeight: '600',
    marginBottom: 2,
  },
  actionBarCount: {
    fontSize: setSpText(11),
  },
  actionBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scaleSizeW(10),
  },
  playAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: scaleSizeH(34),
    paddingLeft: scaleSizeW(16),
    paddingRight: scaleSizeW(18),
    borderRadius: scaleSizeH(17),
    gap: scaleSizeW(5),
  },
  playAllBtnText: {
    fontSize: setSpText(13),
    color: '#FFF',
    fontWeight: '600',
  },
  collectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: scaleSizeH(34),
    paddingLeft: scaleSizeW(14),
    paddingRight: scaleSizeW(16),
    borderRadius: scaleSizeH(17),
    borderWidth: 1,
    backgroundColor: 'transparent',
    gap: scaleSizeW(5),
  },
  collectBtnText: {
    fontSize: setSpText(13),
    fontWeight: '600',
  },
})
