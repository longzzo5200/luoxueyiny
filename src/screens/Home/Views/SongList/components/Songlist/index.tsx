import { useRef, useCallback, forwardRef, useImperativeHandle } from 'react'
import { type ListInfoItem } from '@/store/songlist/state'
import List, { type ListProps, type ListType, type Status } from './List'
import { navigations } from '@/navigation'
import commonState from '@/store/common/state'
import { setTempList } from '@/core/list'
import { playList } from '@/core/player/player'
import { getListDetail } from '@/core/songlist'
import { LIST_IDS } from '@/config/constant'

export interface SonglistProps {
  onRefresh: ListProps['onRefresh']
  onLoadMore: ListProps['onLoadMore']
}
export interface SonglistType {
  setList: (list: ListInfoItem[], showSource?: boolean) => void
  setStatus: (val: Status) => void
}

export default forwardRef<SonglistType, SonglistProps>(({
  onRefresh,
  onLoadMore,
}, ref) => {
  const listRef = useRef<ListType>(null)

  useImperativeHandle(ref, () => ({
    setList(list, showSource) {
      listRef.current?.setList(list, showSource)
    },
    setStatus(val) {
      listRef.current?.setStatus(val)
    },
  }))

  const handleOpenDetail = (item: ListInfoItem, index: number) => {
    navigations.pushSonglistDetailScreen(commonState.componentIds.home!, item)
  }

  // [v21] 点击播放按钮：加载歌单歌曲并播放
  const handlePlayItem = useCallback(async (item: ListInfoItem) => {
    try {
      const result = await getListDetail(item.id, item.source as LX.OnlineSource, 1)
      if (result && result.list && result.list.length > 0) {
        await setTempList(LIST_IDS.TEMP, result.list as LX.Music.MusicInfoOnline[])
        await playList(LIST_IDS.TEMP, 0)
      }
    } catch (err) {
      console.log('play songlist error:', err)
    }
  }, [])

  return (
    <List
      ref={listRef}
      onRefresh={onRefresh}
      onLoadMore={onLoadMore}
      onOpenDetail={handleOpenDetail}
      onPlayItem={handlePlayItem}
    />
  )
})
