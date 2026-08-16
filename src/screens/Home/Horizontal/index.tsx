import { View } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import LeftPlayerPanel from './LeftPlayerPanel'
import Aside from './Aside'
import Main from './Main'
import { createStyle } from '@/utils/tools'
import { scaleSizeW } from '@/utils/pixelRatio'

// [v28] 纯车机版布局：顶部tab导航 + 左侧播放器面板 + 右侧内容区
export default () => {
  const theme = useTheme()
  const bgColor = theme.isDark ? 'rgb(0,0,0)' : theme['c-content-background']

  return (
    <View style={{ flex: 1, backgroundColor: bgColor }}>
      {/* 顶部导航tab */}
      <Aside />
      {/* 下方：左侧播放器 + 右侧内容 */}
      <View style={{ ...styles.body, backgroundColor: bgColor }}>
        <View style={styles.leftPanel}>
          <LeftPlayerPanel />
        </View>
        <View style={styles.content}>
          <Main />
        </View>
      </View>
    </View>
  )
}

const styles = createStyle({
  body: {
    flex: 1,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  leftPanel: {
    width: '22%',
    minWidth: scaleSizeW(180),
    maxWidth: scaleSizeW(380),
    overflow: 'hidden',
  },
  content: {
    flex: 1,
    overflow: 'hidden',
  },
})
