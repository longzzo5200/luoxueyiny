import { useEffect, useRef } from 'react'
import { View } from 'react-native'
import MusicList, { type MusicListType } from './MusicList'
import PageContent from '@/components/PageContent'
import StatusBar from '@/components/common/StatusBar'
import { setComponentId } from '@/core/common'
import { COMPONENT_IDS } from '@/config/constant'
import { type ListInfoItem } from '@/store/songlist/state'
import { ListInfoContext } from './state'
import { useTheme } from '@/store/theme/hook'
import { createStyle } from '@/utils/tools'

// [v8] 网易云风格歌单详情页 - 纯黑背景适配
export default ({ componentId, info }: { componentId: string, info: ListInfoItem }) => {
  const musicListRef = useRef<MusicListType>(null)
  const isUnmountedRef = useRef(false)
  const theme = useTheme()
  const bgColor = theme.isDark ? 'rgb(0,0,0)' : theme['c-content-background']

  useEffect(() => {
    setComponentId(COMPONENT_IDS.songlistDetail, componentId)
    isUnmountedRef.current = false
    musicListRef.current?.loadList(info.source, info.id)
    return () => {
      isUnmountedRef.current = true
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <PageContent>
      <StatusBar />
      <View style={{ ...styles.container, backgroundColor: bgColor }}>
        <ListInfoContext.Provider value={info}>
          <MusicList ref={musicListRef} componentId={componentId} />
        </ListInfoContext.Provider>
      </View>
    </PageContent>
  )
}

const styles = createStyle({
  container: {
    flex: 1,
    overflow: 'hidden',
  },
})
