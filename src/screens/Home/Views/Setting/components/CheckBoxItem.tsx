import { memo } from 'react'
import { View } from 'react-native'
import CheckBox, { type CheckBoxProps } from '@/components/common/CheckBox'
import { createStyle } from '@/utils/tools'
import { scaleSizeW, scaleSizeH } from '@/utils/pixelRatio'
import { useTheme } from '@/store/theme/hook'

// [v29] 网易云风格设置项 - 卡片内列表行，带底部分隔线
export default memo((props: CheckBoxProps) => {
  const theme = useTheme()
  const borderColor = theme.isDark ? 'rgb(40,40,40)' : theme['c-border-background']

  return (
    <View style={[styles.container, { borderBottomColor: borderColor }]}>
      <CheckBox {...props} />
    </View>
  )
})

const styles = createStyle({
  container: {
    paddingHorizontal: scaleSizeW(16),
    paddingVertical: scaleSizeH(12),
    borderBottomWidth: scaleSizeH(0.5),
  },
})
