import { memo } from 'react'
import { View } from 'react-native'

import { createStyle } from '@/utils/tools'
import { NAV_SHEAR_NATIVE_IDS } from '@/config/constant'
import PlayInfo from './PlayInfo'
import ControlBtn from './ControlBtn'
import { type LyricCustomStyle, type LyricAnimStyle } from '../Lyric'

// [v31] Player 接收并透传 playerStyle、onStyleToggle、onLyricStyleChange、onLyricAnimChange
export default memo(({ onStyleToggle, playerStyle, onLyricStyleChange, onLyricAnimChange }: { onStyleToggle?: () => void; playerStyle?: string; onLyricStyleChange?: (style: LyricCustomStyle) => void; onLyricAnimChange?: (style: LyricAnimStyle) => void } = {}) => {
  return (
    <View style={styles.container} nativeID={NAV_SHEAR_NATIVE_IDS.playDetail_player}>
      <PlayInfo />
      <ControlBtn onStyleToggle={onStyleToggle} playerStyle={playerStyle} onLyricStyleChange={onLyricStyleChange} onLyricAnimChange={onLyricAnimChange} />
    </View>
  )
})

const styles = createStyle({
  container: {
    width: '100%',
    flexDirection: 'column',
    paddingVertical: 2,
    paddingHorizontal: 20,
  },
})
