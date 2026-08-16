import { memo } from 'react'
import { TouchableOpacity, View } from 'react-native'
import { useNavActiveId, useStatusbarHeight } from '@/store/common/hook'
import { useTheme } from '@/store/theme/hook'
import { confirmDialog, createStyle } from '@/utils/tools'
import { NAV_MENUS } from '@/config/constant'
import type { InitState } from '@/store/common/state'
import { exitApp, setNavActiveId } from '@/core/common'
import { useSettingValue } from '@/store/setting/hook'
import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { scaleSizeW, scaleSizeH } from '@/utils/pixelRatio'

// [v8] 固定红色常量，黑夜模式下 c-primary 是灰色，tab 下划线需要始终红色
const NETEASE_RED = 'rgb(30, 201, 124)'

const styles = createStyle({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingHorizontal: scaleSizeW(12),
    paddingVertical: scaleSizeH(6),
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: scaleSizeW(14),
    paddingVertical: scaleSizeH(8),
    minWidth: scaleSizeW(56),
    minHeight: scaleSizeH(44),
    position: 'relative',
  },
  activeIndicator: {
    position: 'absolute',
    bottom: 0,
    left: '15%',
    right: '15%',
    height: scaleSizeH(3),
    borderRadius: scaleSizeH(2),
  },
  label: {
    fontSize: scaleSizeW(15),
  },
  exitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: scaleSizeW(14),
    paddingVertical: scaleSizeH(8),
    marginLeft: scaleSizeW(4),
  },
})

type IdType = InitState['navActiveId'] | 'nav_discover' | 'nav_exit' | 'back_home'

const NAV_LABELS: Record<string, string> = {
  nav_songlist: '推荐',
  nav_top: '排行榜',
  nav_discover: '发现',
  nav_love: '我的',
  nav_search: '搜索',
  nav_setting: '设置',
}

const MenuItem = ({ id, onPress }: {
  id: IdType
  onPress: (id: IdType) => void
}) => {
  const activeId = useNavActiveId()
  const theme = useTheme()
  const isActive = activeId === id
  const label = NAV_LABELS[id] || id
  // [v8] tab 下划线和文字颜色始终用红色，不受黑夜模式影响
  const indicatorColor = NETEASE_RED
  const activeTextColor = theme.isDark ? NETEASE_RED : theme['c-primary']

  return isActive ? (
    <View style={styles.menuItem}>
      <Text style={{ ...styles.label, color: activeTextColor, fontWeight: '600' }}>{label}</Text>
      <View style={{ ...styles.activeIndicator, backgroundColor: indicatorColor }} />
    </View>
  ) : (
    <TouchableOpacity style={styles.menuItem} onPress={() => onPress(id)} activeOpacity={0.7}>
      <Text style={{ ...styles.label, color: theme['c-font-label'] }}>{label}</Text>
    </TouchableOpacity>
  )
}

const ExitButton = ({ onPress }: { onPress: (id: IdType) => void }) => {
  const theme = useTheme()
  return (
    <TouchableOpacity
      style={styles.exitBtn}
      onPress={() => onPress('nav_exit')}
      activeOpacity={0.7}
    >
      <Icon name="exit2" size={18} color={theme['c-font-label']} />
    </TouchableOpacity>
  )
}

// [v8] 黑夜模式背景用纯黑
export default memo(() => {
  const theme = useTheme()
  const statusBarHeight = useStatusbarHeight()
  const showExitBtn = useSettingValue('common.showExitBtn')
  const bgColor = theme.isDark ? 'rgb(0,0,0)' : theme['c-content-background']

  const handlePress = (id: IdType) => {
    if (id === 'nav_exit') {
      void confirmDialog({
        message: global.i18n.t('exit_app_tip'),
        confirmButtonText: global.i18n.t('list_remove_tip_button'),
      }).then(isExit => {
        if (!isExit) return
        exitApp('Exit Btn')
      })
      return
    }
    global.app_event.changeMenuVisible(false)
    setNavActiveId(id as any)
  }

  return (
    <View style={{
      ...styles.container,
      paddingTop: statusBarHeight,
      backgroundColor: bgColor,
    }}>
      {NAV_MENUS.map(menu => (
        <MenuItem key={menu.id} id={menu.id as IdType} onPress={handlePress} />
      ))}
      {showExitBtn ? <ExitButton onPress={handlePress} /> : null}
    </View>
  )
})
