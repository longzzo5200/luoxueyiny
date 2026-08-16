// [移植] 沉浸式歌词样式选择 - 放在播放详情页 SettingPopup 中
import { useState, useEffect, useCallback } from 'react'
import { View, TouchableOpacity } from 'react-native'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'
import { getData, saveData } from '@/plugins/storage'
import { IMMERSIVE_STYLE_OPTIONS, IMMERSIVE_STYLE_STORAGE_KEY, type ImmersiveLyricStyle } from '../../../Horizontal/ImmersiveLyricRenderers'
import styles from './style'

export default () => {
  const theme = useTheme()
  const [currentStyle, setCurrentStyle] = useState<ImmersiveLyricStyle>('fly')

  useEffect(() => {
    void getData<ImmersiveLyricStyle>(IMMERSIVE_STYLE_STORAGE_KEY).then(stored => {
      if (stored && IMMERSIVE_STYLE_OPTIONS.some(o => o.value === stored)) {
        setCurrentStyle(stored)
      }
    })
  }, [])

  const handleSelect = useCallback((value: ImmersiveLyricStyle) => {
    setCurrentStyle(value)
    void saveData(IMMERSIVE_STYLE_STORAGE_KEY, value)
  }, [])

  return (
    <View style={styles.container}>
      <Text>歌词模式样式</Text>
      <View style={styles.content}>
        <View style={styles.list}>
          {IMMERSIVE_STYLE_OPTIONS.map((option) => {
            const isActive = currentStyle === option.value
            return (
              <TouchableOpacity
                key={option.value}
                activeOpacity={0.7}
                onPress={() => handleSelect(option.value)}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                  borderRadius: 14,
                  backgroundColor: isActive ? theme['c-primary'] : 'transparent',
                  borderWidth: 1,
                  borderColor: isActive ? theme['c-primary'] : theme['c-border-background'],
                  marginRight: 8,
                  marginBottom: 6,
                }}
              >
                <Text size={13} color={isActive ? theme['c-primary-font'] : theme['c-font']}>
                  {option.label}
                </Text>
              </TouchableOpacity>
            )
          })}
        </View>
      </View>
    </View>
  )
}
