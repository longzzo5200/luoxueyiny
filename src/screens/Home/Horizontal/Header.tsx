import { View } from 'react-native'
import { useNavActiveId } from '@/store/common/hook'
import { createStyle } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import { scaleSizeH } from '@/utils/pixelRatio'
import { type InitState as CommonState } from '@/store/common/state'

// [v6] 搜索类型选择器已移入 HeaderBar 与源选择器并排显示，Header 不再单独渲染
const headerComponents: Partial<Record<CommonState['navActiveId'], React.ReactNode>> = {}

export default () => {
  const id = useNavActiveId()
  const theme = useTheme()
  const headerContent = headerComponents[id]

  if (!headerContent) return null

  return (
    <View style={{
      ...styles.container,
      height: scaleSizeH(32),
      backgroundColor: theme.isDark ? 'rgb(0,0,0)' : theme['c-content-background'],
    }}>
      {headerContent}
    </View>
  )
}

const styles = createStyle({
  container: {
    paddingRight: 5,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
})
