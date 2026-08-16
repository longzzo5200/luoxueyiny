import { memo } from 'react'
import { View, Platform, TouchableOpacity } from 'react-native'
import { createStyle } from '@/utils/tools'
import { type ListInfoItem } from '@/store/songlist/state'
import Text from '@/components/common/Text'
import { scaleSizeW, scaleSizeH, setSpText } from '@/utils/pixelRatio'
import { NAV_SHEAR_NATIVE_IDS } from '@/config/constant'
import { useTheme } from '@/store/theme/hook'
import Image from '@/components/common/Image'
import { Icon } from '@/components/common/Icon'

const gap = scaleSizeW(15)
export default memo(({ item, index, width, showSource, onPress, onPlay }: {
  item: ListInfoItem
  index: number
  showSource: boolean
  width: number
  onPress: (item: ListInfoItem, index: number) => void
  onPlay?: (item: ListInfoItem) => void
}) => {
  const theme = useTheme()
  const itemWidth = width - gap
  const handlePress = () => {
    onPress(item, index)
  }
  const handlePlay = () => {
    onPlay?.(item)
  }
  return (
    item.source
      ? (
          <View style={{ ...styles.listItem, width: itemWidth }}>
            <View style={{ ...styles.listItemImg, backgroundColor: theme['c-content-background'] }}>
              <TouchableOpacity activeOpacity={0.5} onPress={handlePress}>
                <Image url={item.img} nativeID={`${NAV_SHEAR_NATIVE_IDS.songlistDetail_pic}_from_${item.id}`} style={{ width: itemWidth, height: itemWidth, borderRadius: 4 }} />
                { showSource ? <Text style={styles.sourceLabel} size={9} color="#fff" >{item.source}</Text> : null }
                {/* 播放量标签 - 右上角 */}
                { item.play_count ? (
                  <View style={styles.playCountBadge}>
                    <Text style={styles.playCountText} size={9} color="#fff">▶ {item.play_count}</Text>
                  </View>
                ) : null }
                {/* 播放按钮 - 右下角 */}
                { onPlay ? (
                  <TouchableOpacity
                    style={styles.playBtn}
                    activeOpacity={0.6}
                    onPress={handlePlay}
                  >
                    <Icon name="play" size={12} color="#FFF" />
                  </TouchableOpacity>
                ) : null }
              </TouchableOpacity>
            </View>
            <TouchableOpacity activeOpacity={0.5} onPress={handlePress}>
              <Text style={styles.listItemTitle} numberOfLines={ 2 }>{item.name}</Text>
            </TouchableOpacity>
            {/* <Text>{JSON.stringify(item)}</Text> */}
          </View>
        )
      : <View style={{ ...styles.listItem, width: itemWidth }} />
  )
})

const styles = createStyle({
  listItem: {
    // width: 90,
    margin: 10,
  },
  listItemImg: {
    // backgroundColor: '#eee',
    borderRadius: 4,
    marginBottom: 5,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: {
          width: 0,
          height: 1,
        },
        shadowOpacity: 0.20,
        shadowRadius: 1.41,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  sourceLabel: {
    paddingLeft: 4,
    paddingBottom: 2,
    paddingRight: 4,
    position: 'absolute',
    top: 0,
    right: 0,
    borderBottomLeftRadius: 3,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
  },
  playCountBadge: {
    position: 'absolute',
    top: scaleSizeH(3),
    right: scaleSizeW(3),
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: scaleSizeH(3),
    paddingHorizontal: scaleSizeW(4),
    paddingVertical: scaleSizeH(1),
  },
  playCountText: {
    fontSize: setSpText(9),
  },
  playBtn: {
    position: 'absolute',
    right: scaleSizeW(4),
    bottom: scaleSizeH(4),
    width: scaleSizeW(24),
    height: scaleSizeH(24),
    borderRadius: scaleSizeH(12),
    backgroundColor: 'rgb(30, 201, 124)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  listItemTitle: {
    fontSize: 12,
    // overflow: 'hidden',
    marginBottom: 5,
  },
})
