import { memo } from 'react'
import { View, TouchableOpacity } from 'react-native'
import { createStyle } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import { scaleSizeW, scaleSizeH, setSpText } from '@/utils/pixelRatio'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import { pop } from '@/navigation'
import commonState from '@/store/common/state'
import { handleCollect, handlePlay } from './listAction'
import songlistState from '@/store/songlist/state'
import { useI18n } from '@/lang'
import { useListInfo } from './state'

// [v16] 按钮尺寸与分类标签按钮一致
export default memo(() => {
  const theme = useTheme()
  const t = useI18n()
  const info = useListInfo()
  const bgColor = theme.isDark ? 'rgb(0,0,0)' : theme['c-content-background']
  const primaryColor = theme.isDark ? 'rgb(30, 201, 124)' : theme['c-primary']

  const back = () => {
    void pop(commonState.componentIds.songlistDetail!)
  }

  const handlePlayAll = () => {
    if (!songlistState.listDetailInfo.info.name) return
    void handlePlay(info.id, info.source, songlistState.listDetailInfo.list)
  }

  const handleCollection = () => {
    if (!songlistState.listDetailInfo.info.name) return
    void handleCollect(info.id, info.source, songlistState.listDetailInfo.info.name || info.name)
  }

  return (
    <View style={[styles.container, { backgroundColor: bgColor, borderBottomColor: theme['c-border-background'] }]}>
      {/* 返回按钮 */}
      <TouchableOpacity style={styles.backBtn} onPress={back} activeOpacity={0.7}>
        <Icon name="back-2" size={20} color={theme['c-font']} />
      </TouchableOpacity>

      {/* [v16] 播放全部 - 按钮尺寸与分类标签等高 */}
      <TouchableOpacity
        style={[styles.actionBtn, { backgroundColor: primaryColor }]}
        onPress={handlePlayAll}
        activeOpacity={0.7}
      >
        <Icon name="play" size={14} color="#FFF" />
        <Text style={styles.actionBtnText}>{t('play_all')}</Text>
      </TouchableOpacity>

      {/* [v16] 全部收藏 - 按钮尺寸与分类标签等高 */}
      <TouchableOpacity
        style={[styles.actionBtn, styles.collectBtn, { borderColor: primaryColor }]}
        onPress={handleCollection}
        activeOpacity={0.7}
      >
        <Icon name="love" size={14} color={primaryColor} />
        <Text style={[styles.actionBtnTextOutline, { color: primaryColor }]}>{t('collect_songlist')}</Text>
      </TouchableOpacity>
    </View>
  )
})

const styles = createStyle({
  container: {
    flexDirection: 'row',
    width: '100%',
    alignItems: 'center',
    paddingHorizontal: scaleSizeW(8),
    paddingVertical: scaleSizeH(6),
    borderBottomWidth: 1,
  },
  backBtn: {
    width: scaleSizeW(36),
    height: scaleSizeH(32),
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: scaleSizeW(6),
  },
  // [v16] 操作按钮尺寸与分类标签一致：固定高度
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: scaleSizeH(28),
    paddingLeft: scaleSizeW(12),
    paddingRight: scaleSizeW(12),
    borderRadius: scaleSizeH(14),
    gap: scaleSizeW(4),
  },
  collectBtn: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    marginLeft: scaleSizeW(8),
  },
  actionBtnText: {
    fontSize: setSpText(12),
    color: '#FFF',
    fontWeight: '600',
  },
  actionBtnTextOutline: {
    fontSize: setSpText(12),
    fontWeight: '600',
  },
})
