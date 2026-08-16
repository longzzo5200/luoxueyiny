import { ScrollView, View } from 'react-native'
import { createStyle } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import { scaleSizeW, scaleSizeH } from '@/utils/pixelRatio'

// 车机精简版设置 - 只保留有用功能
import Basic from '../settings/Basic'
import Player from '../settings/Player'
import Search from '../settings/Search'
import List from '../settings/List'
import Other from '../settings/Other'

const styles = createStyle({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingLeft: scaleSizeW(16),
    paddingRight: scaleSizeW(16),
    paddingTop: scaleSizeH(16),
    paddingBottom: scaleSizeH(60),
  },
})

// [v28] 车机精简设置页 - 移除桌面歌词、同步、备份等车机不需要的功能
export default () => {
  const theme = useTheme()

  return (
    <View style={{ ...styles.container, backgroundColor: theme.isDark ? 'rgb(0,0,0)' : theme['c-content-background'] }}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Basic />
        <Player />
        <Search />
        <List />
        <Other />
      </ScrollView>
    </View>
  )
}
