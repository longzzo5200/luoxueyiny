import { useMemo, useState, useEffect, useRef, forwardRef, useImperativeHandle } from 'react'
import { View } from 'react-native'
import { createStyle } from '@/utils/tools'
import { type SearchType } from '@/store/search/state'
import { useI18n } from '@/lang'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'
import { getSearchSetting } from '@/utils/data'
import DorpDownMenu, { type DorpDownMenuProps } from '@/components/common/DorpDownMenu'
import { scaleSizeW } from '@/utils/pixelRatio'

const SEARCH_TYPE_LIST = [
  { id: 'music', label: '歌曲' },
  { id: 'songlist', label: '歌单' },
] as const

export interface SearchTypeSelectorType {
  setType: (type: SearchType) => void
}

// [v8] 搜索类型改为下拉菜单，与源选择器风格统一
export default forwardRef<SearchTypeSelectorType, {}>((_props, ref) => {
  const t = useI18n()
  const theme = useTheme()
  const [type, setType] = useState<SearchType>('music')

  useEffect(() => {
    void getSearchSetting().then(info => {
      setType(info.type)
    })
  }, [])

  useImperativeHandle(ref, () => ({
    setType(type: SearchType) {
      setType(type)
    },
  }), [])

  const menus = useMemo(() => {
    return SEARCH_TYPE_LIST.map(item => ({
      label: item.label,
      action: item.id as SearchType,
    }))
  }, [])

  const handleTypeChange: DorpDownMenuProps<typeof menus>['onPress'] = ({ action }) => {
    setType(action)
    global.app_event.searchTypeChanged(action)
  }

  const currentLabel = SEARCH_TYPE_LIST.find(item => item.id === type)?.label || '歌曲'

  return (
    <View style={styles.container}>
      <DorpDownMenu
        menus={menus}
        onPress={handleTypeChange}
        fontSize={13}
        activeId={type}
      >
        <View style={styles.selectorBtn}>
          <Text
            style={{ color: theme['c-font-label'] }}
            size={13}
          >
            {currentLabel}
          </Text>
        </View>
      </DorpDownMenu>
    </View>
  )
})

const styles = createStyle({
  container: {
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: scaleSizeW(4),
  },
  selectorBtn: {
    paddingHorizontal: scaleSizeW(8),
    paddingVertical: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
})
