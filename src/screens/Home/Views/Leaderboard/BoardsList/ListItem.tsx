import { useCallback, useRef } from 'react'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'
import Button, { type BtnType } from '@/components/common/Button'
import { createStyle } from '@/utils/tools'
import { type BoardItem } from '@/store/leaderboard/state'
import { Icon } from '@/components/common/Icon'
import { scaleSizeW, scaleSizeH, setSpText } from '@/utils/pixelRatio'

// [v21] 彩色榜单标签颜色 - 循环使用
const BOARD_COLORS = [
  { bg: 'rgba(255,58,78,0.12)', text: 'rgb(255,58,78)', activeBg: 'rgba(255,58,78,0.28)' },
  { bg: 'rgba(255,149,0,0.12)', text: 'rgb(255,149,0)', activeBg: 'rgba(255,149,0,0.28)' },
  { bg: 'rgba(52,199,89,0.12)', text: 'rgb(52,199,89)', activeBg: 'rgba(52,199,89,0.28)' },
  { bg: 'rgba(0,122,255,0.12)', text: 'rgb(0,122,255)', activeBg: 'rgba(0,122,255,0.28)' },
  { bg: 'rgba(175,82,222,0.12)', text: 'rgb(175,82,222)', activeBg: 'rgba(175,82,222,0.28)' },
  { bg: 'rgba(255,45,85,0.12)', text: 'rgb(255,45,85)', activeBg: 'rgba(255,45,85,0.28)' },
  { bg: 'rgba(255,204,0,0.12)', text: 'rgb(204,153,0)', activeBg: 'rgba(255,204,0,0.28)' },
  { bg: 'rgba(90,200,250,0.12)', text: 'rgb(90,200,250)', activeBg: 'rgba(90,200,250,0.28)' },
]

export interface ListItemProps {
  item: BoardItem
  index: number
  longPressIndex: number
  activeId: string
  onShowMenu: (id: string, name: string, index: number, position: { x: number, y: number, w: number, h: number }) => void
  onBoundChange: (item: BoardItem) => void
}

export default ({ item, activeId, index, longPressIndex, onBoundChange, onShowMenu }: ListItemProps) => {
  const theme = useTheme()
  const buttonRef = useRef<BtnType>(null)
  const colorSet = BOARD_COLORS[index % BOARD_COLORS.length]

  const setPosition = useCallback(() => {
    if (buttonRef.current?.measure) {
      buttonRef.current.measure((fx, fy, width, height, px, py) => {
        onShowMenu(item.id, item.name, index, { x: Math.ceil(px), y: Math.ceil(py), w: Math.ceil(width), h: Math.ceil(height) })
      })
    }
  }, [index, item, onShowMenu])

  const active = activeId == item.id

  // [v21] 彩色标签样式
  const tagBgColor = active
    ? colorSet.activeBg
    : (theme.isDark ? 'rgba(255,255,255,0.06)' : colorSet.bg)
  const tagTextColor = active ? colorSet.text : (theme.isDark ? 'rgba(255,255,255,0.7)' : colorSet.text)
  const tagBorderColor = active ? colorSet.text : 'transparent'

  return (
    <Button
      ref={buttonRef}
      style={{
        ...styles.button,
        backgroundColor: tagBgColor,
        borderColor: tagBorderColor,
        borderWidth: active ? 1 : 0,
        marginHorizontal: scaleSizeW(4),
        marginVertical: scaleSizeH(2),
      }}
      key={item.id}
      onLongPress={setPosition}
      onPress={() => { onBoundChange(item) }}
    >
      {
        active
          ? <Icon style={styles.listActiveIcon} name="chevron-right" size={12} color={colorSet.text} />
          : null
      }
      <Text style={styles.listName} size={13} textBreakStrategy="simple" color={tagTextColor} numberOfLines={1}>{item.name}</Text>
    </Button>
  )
}

const styles = createStyle({
  button: {
    paddingLeft: scaleSizeW(8),
    paddingRight: scaleSizeW(10),
    paddingTop: scaleSizeH(6),
    paddingBottom: scaleSizeH(6),
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: scaleSizeH(14),
  },
  listActiveIcon: {
    marginLeft: 3,
    textAlign: 'center',
  },
  listName: {
    height: '100%',
    justifyContent: 'center',
    paddingLeft: 6,
    fontWeight: '500',
  },
})
