import { memo } from 'react'
import Theme from './Theme'

// [v11] 精简主题设置：只保留主题模式切换，去掉动态背景/字体阴影/自定义背景等
export default memo(() => {
  return <Theme />
})
