import { View } from 'react-native'
import { createStyle } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import { scaleSizeW, scaleSizeH } from '@/utils/pixelRatio'
import Text from '@/components/common/Text'

// [v29] 网易云风格 Section - 卡片式分组，红色标题
interface Props {
  title: string
  children: React.ReactNode | React.ReactNode[]
}

const NETEASE_RED = 'rgb(30, 201, 124)'

export default ({ title, children }: Props) => {
  const theme = useTheme()
  const cardBg = theme.isDark ? 'rgb(28,28,28)' : theme['c-content-background']
  const borderColor = theme.isDark ? 'rgb(40,40,40)' : theme['c-border-background']

  return (
    <View style={styles.container}>
      {/* 分组标题 */}
      <View style={styles.titleRow}>
        <View style={[styles.titleDot, { backgroundColor: NETEASE_RED }]} />
        <Text style={[styles.titleText, { color: theme.isDark ? '#fff' : theme['c-font'] }]}>{title}</Text>
      </View>
      {/* 卡片内容区 */}
      <View style={[styles.card, { backgroundColor: cardBg, borderColor }]}>
        {children}
      </View>
    </View>
  )
}

const styles = createStyle({
  container: {
    marginBottom: scaleSizeH(16),
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: scaleSizeH(8),
    paddingHorizontal: scaleSizeW(4),
  },
  titleDot: {
    width: scaleSizeW(4),
    height: scaleSizeH(16),
    borderRadius: scaleSizeH(2),
    marginRight: scaleSizeW(8),
  },
  titleText: {
    fontSize: scaleSizeW(15),
    fontWeight: '600',
  },
  card: {
    borderRadius: scaleSizeH(10),
    borderWidth: scaleSizeH(0.5),
    overflow: 'hidden',
  },
})
