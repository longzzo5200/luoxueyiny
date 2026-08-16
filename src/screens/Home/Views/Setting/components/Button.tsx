import { memo } from 'react'
import Button, { type BtnProps } from '@/components/common/Button'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'
import { createStyle } from '@/utils/tools'
import { scaleSizeW, scaleSizeH } from '@/utils/pixelRatio'

type ButtonProps = BtnProps

// [v29] 网易云风格按钮 - 圆角卡片风格
export default memo(({ disabled, onPress, children }: ButtonProps) => {
  const theme = useTheme()
  const bgColor = theme.isDark ? 'rgb(40,40,40)' : theme['c-button-background']
  const textColor = theme.isDark ? '#fff' : theme['c-button-font']

  return (
    <Button style={{ ...styles.button, backgroundColor: bgColor, opacity: disabled ? 0.4 : 1 }} onPress={onPress} disabled={disabled}>
      <Text size={14} color={textColor}>{children}</Text>
    </Button>
  )
})

const styles = createStyle({
  button: {
    paddingLeft: scaleSizeW(14),
    paddingRight: scaleSizeW(14),
    paddingTop: scaleSizeH(8),
    paddingBottom: scaleSizeH(8),
    borderRadius: scaleSizeH(8),
  },
})
