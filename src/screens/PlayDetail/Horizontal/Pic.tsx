import { memo, useEffect, useState } from 'react'
import { View } from 'react-native'
import { usePlayerMusicInfo } from '@/store/player/hook'
import { useWindowSize } from '@/utils/hooks'
import { useNavigationComponentDidAppear } from '@/navigation'
import { NAV_SHEAR_NATIVE_IDS } from '@/config/constant'
import { createStyle } from '@/utils/tools'
import { HEADER_HEIGHT } from './components/Header'
import { BTN_WIDTH } from './MoreBtn/Btn'
import { marginLeft } from './constant'
import Image from '@/components/common/Image'
import { useStatusbarHeight } from '@/store/common/hook'
import commonState from '@/store/common/state'
import { scaleSizeH } from '@/utils/pixelRatio'


// [v27] 方形静态封面 - 移除旋转CD和唱臂动画，提升车机流畅度
export default memo(({ componentId }: { componentId: string }) => {
  const musicInfo = usePlayerMusicInfo()
  const { width: winWidth, height: winHeight } = useWindowSize()
  const statusBarHeight = useStatusbarHeight()

  const [animated, setAnimated] = useState(!!commonState.componentIds.playDetail)
  const [pic, setPic] = useState(musicInfo.pic)
  useEffect(() => {
    if (animated) setPic(musicInfo.pic)
  }, [musicInfo.pic, animated])

  useNavigationComponentDidAppear(componentId, () => {
    setAnimated(true)
  })

  // 封面尺寸：利用左侧45%区域的可用空间
  const playerBarHeight = 100
  const availableHeight = winHeight - statusBarHeight - HEADER_HEIGHT - playerBarHeight
  const availableWidth = winWidth * 0.45 - marginLeft - BTN_WIDTH

  // 封面取可用空间的较小维度的75%，方形带圆角
  let imgWidth = Math.min(availableWidth, availableHeight) * 0.75
  imgWidth -= imgWidth * (global.lx.fontSize - 1) * 0.3

  return (
    <View style={styles.container}>
      <View style={[styles.coverWrap, { width: imgWidth, height: imgWidth }]}>
        <Image url={pic} nativeID={NAV_SHEAR_NATIVE_IDS.playDetail_pic} style={styles.coverImage} />
      </View>
    </View>
  )
})

const styles = createStyle({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  coverWrap: {
    borderRadius: scaleSizeH(12),
    overflow: 'hidden',
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
})
