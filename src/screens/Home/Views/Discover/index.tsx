// [v31] 移除网易云登录依赖，简化为发现音乐占位页
import { memo } from 'react'
import { View, Text } from 'react-native'
import { createStyle } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import { scaleSizeW, scaleSizeH, setSpText } from '@/utils/pixelRatio'
import { Icon } from '@/components/common/Icon'

export default memo(function Discover() {
  const theme = useTheme()

  return (
    <View style={[styles.container, { backgroundColor: theme.isDark ? 'rgb(0,0,0)' : theme['c-content-background'] }]}>
      <View style={styles.centerBox}>
        <View style={[styles.iconBox, { backgroundColor: theme['c-primary'] }]}>
          <Icon name="album" color="#FFF" size={32} />
        </View>
        <Text style={[styles.title, { color: theme['c-font'] }]}>发现音乐</Text>
        <Text style={[styles.desc, { color: theme['c-font-label'] }]}>
          前往「我的」页面登录网易云账号{'\n'}获取个性化推荐
        </Text>
      </View>
    </View>
  )
})

const styles = createStyle({
  container: {
    width: '100%',
    flex: 1,
  },
  centerBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: scaleSizeW(32),
  },
  iconBox: {
    width: scaleSizeW(60),
    height: scaleSizeW(60),
    borderRadius: scaleSizeW(30),
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: scaleSizeH(16),
  },
  title: {
    fontSize: setSpText(20),
    fontWeight: '700',
    marginBottom: scaleSizeH(12),
  },
  desc: {
    fontSize: setSpText(14),
    textAlign: 'center',
    lineHeight: setSpText(22),
  },
})
