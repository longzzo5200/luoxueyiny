// [v31] 歌单列表项：三个点按钮替换为播放+收藏按钮；移除 onShowMenu
import { memo, useState, useEffect } from 'react'
import { View, TouchableOpacity } from 'react-native'
import Image from '@/components/common/Image'
import Text from '@/components/common/Text'
import Badge, { type BadgeType } from '@/components/common/Badge'
import { Icon } from '@/components/common/Icon'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { scaleSizeH } from '@/utils/pixelRatio'
import { LIST_ITEM_HEIGHT, LIST_IDS } from '@/config/constant'
import { createStyle, type RowInfo } from '@/utils/tools'
import { useMyList } from '@/store/list/hook'
import { getListMusics, addListMusics, removeListMusics } from '@/core/list'
import settingState from '@/store/setting/state'

export const ITEM_HEIGHT = scaleSizeH(LIST_ITEM_HEIGHT)

const NETEASE_RED = 'rgb(30, 201, 124)'

const useQualityTag = (musicInfo: LX.Music.MusicInfoOnline) => {
  const t = useI18n()
  let info: { type: BadgeType | null, text: string } = { type: null, text: '' }
  if (musicInfo.meta._qualitys.flac24bit) {
    info.type = 'secondary'
    info.text = t('quality_lossless_24bit')
  } else if (musicInfo.meta._qualitys.flac ?? musicInfo.meta._qualitys.ape) {
    info.type = 'secondary'
    info.text = t('quality_lossless')
  } else if (musicInfo.meta._qualitys['320k']) {
    info.type = 'tertiary'
    info.text = t('quality_high_quality')
  }

  return info
}

export default memo(({ item, index, showSource, onPress, onLongPress, selectedList, rowInfo, isShowAlbumName, isShowInterval }: {
  item: LX.Music.MusicInfoOnline
  index: number
  showSource?: boolean
  onPress: (item: LX.Music.MusicInfoOnline, index: number) => void
  onLongPress: (item: LX.Music.MusicInfoOnline, index: number) => void
  selectedList: LX.Music.MusicInfoOnline[]
  rowInfo: RowInfo
  isShowAlbumName: boolean
  isShowInterval: boolean
}) => {
  const theme = useTheme()
  const isSelected = selectedList.includes(item)
  const tagInfo = useQualityTag(item)
  const allLists = useMyList()
  const [isCollected, setIsCollected] = useState(false)

  const singer = `${item.singer}${isShowAlbumName && item.meta.albumName ? ` · ${item.meta.albumName}` : ''}`

  // [v31] 检查当前歌曲是否已收藏
  useEffect(() => {
    if (!item.id) {
      setIsCollected(false)
      return
    }
    const loveList = allLists.find(l => l.id === LIST_IDS.LOVE)
    if (!loveList) return
    void getListMusics(LIST_IDS.LOVE).then(musics => {
      const found = musics.some(m => m.id === item.id)
      setIsCollected(found)
    })
  }, [item.id, allLists])

  // [v31] 切换收藏状态
  const toggleCollect = () => {
    if (!item.id) return
    if (isCollected) {
      void removeListMusics(LIST_IDS.LOVE, [item.id])
      setIsCollected(false)
    } else {
      void addListMusics(LIST_IDS.LOVE, [item], settingState.setting['list.addMusicLocationType'])
      setIsCollected(true)
    }
  }

  return (
    <View style={{ ...styles.listItem, width: rowInfo.rowWidth, height: ITEM_HEIGHT, backgroundColor: isSelected ? theme['c-primary-background-hover'] : 'rgba(0,0,0,0)' }}>
      <TouchableOpacity style={styles.listItemLeft} onPress={() => { onPress(item, index) }} onLongPress={() => { onLongPress(item, index) }}>
        <Text style={styles.sn} size={13} color={theme['c-300']}>{index + 1}</Text>
        {/* [v24] 歌曲封面小图 */}
        {(item.img || item.meta.picUrl) ? (
          <Image url={item.img || item.meta.picUrl} style={styles.coverImg} />
        ) : (
          <View style={[styles.coverImg, { backgroundColor: theme['c-primary-light-200-alpha-900'] }]} />
        )}
        <View style={styles.itemInfo}>
          <Text numberOfLines={1}>{item.name}</Text>
          <View style={styles.listItemSingle}>
            { tagInfo.type ? <Badge type={tagInfo.type}>{tagInfo.text}</Badge> : null }
            { showSource ? <Badge type="tertiary">{item.source}</Badge> : null }
            <Text style={styles.listItemSingleText} size={11} color={theme['c-500']} numberOfLines={1}>{singer}</Text>
          </View>
        </View>
        {
          isShowInterval ? (
            <Text size={12} color={theme['c-250']} numberOfLines={1}>{item.interval}</Text>
          ) : null
        }
      </TouchableOpacity>
      {/* [v31] 播放 + 收藏按钮 */}
      <View style={styles.actionBtns}>
        <TouchableOpacity style={styles.actionBtn} onPress={() => { onPress(item, index) }}>
          <Icon name="play" color={theme['c-350']} size={16} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionBtn} onPress={toggleCollect}>
          <Icon name="love" color={isCollected ? NETEASE_RED : theme['c-350']} size={16} />
        </TouchableOpacity>
      </View>
    </View>
  )
}, (prevProps, nextProps) => {
  return !!(prevProps.item === nextProps.item &&
    prevProps.index === nextProps.index &&
    prevProps.isShowAlbumName === nextProps.isShowAlbumName &&
    prevProps.isShowInterval === nextProps.isShowInterval &&
    nextProps.selectedList.includes(nextProps.item) == prevProps.selectedList.includes(prevProps.item)
  )
})

const styles = createStyle({
  listItem: {
    flexDirection: 'row',
    flexWrap: 'nowrap',
    paddingRight: 2,
    alignItems: 'center',
  },
  listItemLeft: {
    flex: 1,
    flexGrow: 1,
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  sn: {
    width: 38,
    textAlign: 'center',
    paddingLeft: 3,
    paddingRight: 3,
  },
  itemInfo: {
    flexGrow: 1,
    flexShrink: 1,
    paddingRight: 2,
  },
  listItemSingle: {
    paddingTop: 2,
    flexDirection: 'row',
    alignItems: 'center',
  },
  listItemSingleText: {
    flexGrow: 0,
    flexShrink: 1,
    fontWeight: '300',
  },
  // [v31] 操作按钮区域
  actionBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 8,
    paddingRight: 8,
  },
  actionBtn: {
    justifyContent: 'center',
    alignItems: 'center',
    width: 28,
    height: 28,
  },
})
