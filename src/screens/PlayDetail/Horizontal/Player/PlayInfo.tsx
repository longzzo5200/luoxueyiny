import { memo } from 'react'
import { StyleSheet, View } from 'react-native'

import Progress from '@/components/player/Progress'
import Status from './Status'
import { useProgress } from '@/store/player/hook'
import { useTheme } from '@/store/theme/hook'
import { createStyle } from '@/utils/tools'
import Text from '@/components/common/Text'
import { useBufferProgress } from '@/plugins/player'

// [v16] 进度条横跨底部全宽，在控制按钮上方
// 精简布局：只保留时间+进度条，状态文字放在时间行

const PlayTimeCurrent = ({ timeStr }: { timeStr: string }) => {
  const theme = useTheme()
  return <Text color={theme['c-500']} size={12}>{timeStr}</Text>
}

const PlayTimeMax = memo(({ timeStr }: { timeStr: string }) => {
  const theme = useTheme()
  return <Text color={theme['c-500']} size={12}>{timeStr}</Text>
})

export default () => {
  const theme = useTheme()
  const { maxPlayTimeStr, nowPlayTimeStr, progress, maxPlayTime } = useProgress()
  const buffered = useBufferProgress()

  return (
    <View style={styles.container}>
      <View style={styles.status}>
        <Status />
      </View>
      <View style={styles.progress}>
        <Progress progress={progress} duration={maxPlayTime} buffered={buffered} />
      </View>
      <View style={styles.timeRow}>
        <PlayTimeCurrent timeStr={nowPlayTimeStr} />
        <Text color={theme['c-500']} size={12}> / </Text>
        <PlayTimeMax timeStr={maxPlayTimeStr} />
      </View>
    </View>
  )
}


const styles = createStyle({
  container: {
    height: 28, // [v16] 精简进度条区域高度
    paddingVertical: 2,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  progress: {
    flex: 1,
    marginHorizontal: 8,
    flexDirection: 'column',
    justifyContent: 'center',
  },
  timeRow: {
    flexDirection: 'row',
  },
  status: {
    flexShrink: 1,
    paddingRight: 5,
  },
})
