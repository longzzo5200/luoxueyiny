import { memo, useRef, useEffect } from 'react'
import { View, TouchableOpacity } from 'react-native'
import { createStyle } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import { scaleSizeH, scaleSizeW, setSpText } from '@/utils/pixelRatio'
import { updateSetting } from '@/core/common'
import { setTheme, setShouldUseDarkColors } from '@/core/theme'
import themeState from '@/store/theme/state'
import { useSettingValue } from '@/store/setting/hook'
import SubTitle from '../../components/SubTitle'
import Text from '@/components/common/Text'

// [v8] 定时自动切换：19:00 切黑夜，7:00 切日间
const NIGHT_HOUR = 19
const DAY_HOUR = 7

const THEME_OPTIONS = [
  { id: 'light', label: '日间模式', themeId: 'red' },
  { id: 'dark', label: '夜间模式', themeId: 'black' },
  { id: 'auto', label: '定时切换' },
] as const

type ThemeMode = typeof THEME_OPTIONS[number]['id']

const isNightTime = (): boolean => {
  const hour = new Date().getHours()
  return hour >= NIGHT_HOUR || hour < DAY_HOUR
}

export default memo(() => {
  const theme = useTheme()
  const currentThemeId = useSettingValue('theme.id')
  const isAutoTheme = useSettingValue('common.isAutoTheme')
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const isAutoRef = useRef(isAutoTheme)
  isAutoRef.current = isAutoTheme

  const activeMode: ThemeMode = isAutoTheme ? 'auto' : (currentThemeId === 'black' ? 'dark' : 'light')

  // [v10] 移除 requestAnimationFrame，直接同步切换，避免弹窗 TypeError
  const handleSelect = (option: typeof THEME_OPTIONS[number]) => {
    try {
      if (option.id === 'auto') {
        updateSetting({ 'common.isAutoTheme': true })
        const night = isNightTime()
        const themeId = night ? 'black' : 'red'
        setShouldUseDarkColors(night)
        updateSetting({ 'theme.id': themeId })
        setTheme(themeId)
      } else {
        updateSetting({ 'common.isAutoTheme': false })
        updateSetting({ 'theme.id': option.themeId })
        setShouldUseDarkColors(option.id === 'dark')
        setTheme(option.themeId!)
      }
    } catch (e) {
      console.log('theme switch error:', e)
    }
  }

  // [v8] 定时切换：每30秒检查，到了时间点自动切换
  useEffect(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    if (!isAutoTheme) return

    const check = () => {
      if (!isAutoRef.current) return
      try {
        const night = isNightTime()
        const shouldBeDark = themeState.shouldUseDarkColors
        if (night !== shouldBeDark) {
          const themeId = night ? 'black' : 'red'
          setShouldUseDarkColors(night)
          updateSetting({ 'theme.id': themeId })
          setTheme(themeId)
        }
      } catch (e) {
        console.log('auto theme check error:', e)
      }
    }
    timerRef.current = setInterval(check, 30000)
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [isAutoTheme])

  return (
    <SubTitle title="主题模式">
      <View style={styles.optionsRow}>
        {THEME_OPTIONS.map(option => {
          const isActive = activeMode === option.id
          return (
            <TouchableOpacity
              key={option.id}
              style={[
                styles.optionBtn,
                {
                  backgroundColor: isActive
                    ? theme['c-primary']
                    : 'rgba(128,128,128,0.08)',
                  borderColor: isActive
                    ? theme['c-primary']
                    : theme['c-border-background'],
                },
              ]}
              activeOpacity={0.7}
              onPress={() => handleSelect(option)}
            >
              <Text style={[
                styles.optionText,
                {
                  color: isActive ? '#FFF' : theme['c-font'],
                },
              ]}>
                {option.label}
              </Text>
              {option.id === 'auto' && isAutoTheme ? (
                <Text style={[styles.optionHint, { color: 'rgba(255,255,255,0.7)' }]}>
                  {DAY_HOUR}:00 - {NIGHT_HOUR}:00 日间
                </Text>
              ) : null}
            </TouchableOpacity>
          )
        })}
      </View>
    </SubTitle>
  )
})

const styles = createStyle({
  optionsRow: {
    flexDirection: 'row',
    gap: scaleSizeW(12),
    marginTop: scaleSizeH(5),
  },
  optionBtn: {
    flex: 1,
    paddingVertical: scaleSizeH(12),
    paddingHorizontal: scaleSizeW(12),
    borderRadius: scaleSizeH(8),
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionText: {
    fontSize: setSpText(13),
    fontWeight: '500',
  },
  optionHint: {
    fontSize: setSpText(10),
    marginTop: scaleSizeH(2),
  },
})
