import { memo } from 'react'
import { View } from 'react-native'
import { createStyle } from '@/utils/tools'
import { scaleSizeW, scaleSizeH } from '@/utils/pixelRatio'
import { useTheme } from '@/store/theme/hook'
import Text from '@/components/common/Text'

// [v29] 网易云风格子标题
export default memo(({ title, children }: {
  title: string
  children: React.ReactNode | React.ReactNode[]
}) => {
  const theme = useTheme()

  return (
    <View style={styles.container}>
      <Text style={[styles.title, { color: theme.isDark ? 'rgb(160,160,160)' : theme['c-font-label'] }]}>{title}</Text>
      {children}
    </View>
  )
})

const styles = createStyle({
  container: {
    paddingHorizontal: scaleSizeW(16),
    marginBottom: scaleSizeH(12),
  },
  title: {
    fontSize: scaleSizeW(12),
    marginBottom: scaleSizeH(6),
  },
})
