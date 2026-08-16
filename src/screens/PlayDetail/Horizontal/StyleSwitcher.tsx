import { memo, useState, useEffect, useCallback } from 'react'
import { getData, saveData } from '@/plugins/storage'

export type PlayerStyle = 'classic' | 'lyric'

const STORAGE_KEY = 'playDetail.horizontal.playerStyle'

export const usePlayerStyle = (onStyleChange?: (style: PlayerStyle) => void) => {
  // [v27] 默认进入歌词模式
  const [playerStyle, setPlayerStyle] = useState<PlayerStyle>('lyric')

  useEffect(() => {
    void getData<PlayerStyle>(STORAGE_KEY).then(stored => {
      if (stored === 'classic' || stored === 'lyric') {
        setPlayerStyle(stored)
        onStyleChange?.(stored)
      }
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const updatePlayerStyle = useCallback((style: PlayerStyle) => {
    setPlayerStyle(style)
    void saveData(STORAGE_KEY, style)
    onStyleChange?.(style)
  }, [onStyleChange])

  const toggleStyle = useCallback(() => {
    const next: PlayerStyle = playerStyle === 'classic' ? 'lyric' : 'classic'
    updatePlayerStyle(next)
  }, [playerStyle, updatePlayerStyle])

  return { playerStyle, updatePlayerStyle, toggleStyle }
}

// 不再使用弹窗组件，但导出空组件防止任何潜在引用崩溃
const StyleSwitcher = () => null
export default StyleSwitcher
