import { memo, useState, useCallback, useEffect, useRef } from 'react'
import { View, TextInput, TouchableOpacity, Alert, Modal, ActivityIndicator } from 'react-native'
import { WebView } from 'react-native-webview'
import CookieManager from '@react-native-cookies/cookies'
import Section from '../../components/Section'
import Text from '@/components/common/Text'
import { createStyle } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import { scaleSizeW, scaleSizeH, setSpText } from '@/utils/pixelRatio'
import { useWyUserInfo, useWyIsLoggedIn, useWyIsLoading } from '@/store/wyUser/hook'
import wyUserActions from '@/store/wyUser/action'

// [v32] 网易云账号登录 - WebView网页登录 + 手动Cookie输入（诊断已移除）

export default memo(() => {
  const theme = useTheme()
  const isLoggedIn = useWyIsLoggedIn()
  const isLoading = useWyIsLoading()
  const userInfo = useWyUserInfo()
  const [cookieInput, setCookieInput] = useState('')
  const [showInput, setShowInput] = useState(false)

  // WebView登录相关状态
  const [webviewVisible, setWebviewVisible] = useState(false)
  const [webviewLoading, setWebviewLoading] = useState(true)
  const [webviewCookie, setWebviewCookie] = useState('')
  const webViewRef = useRef<WebView>(null)
  const loginDetectedRef = useRef(false)

  // 登录成功后自动收起输入框和WebView
  useEffect(() => {
    if (isLoggedIn) {
      setShowInput(false)
      setCookieInput('')
      setWebviewVisible(false)
      setWebviewCookie('')
      loginDetectedRef.current = false
    }
  }, [isLoggedIn])

  // 手动Cookie保存
  const handleSaveCookie = useCallback(async () => {
    if (!cookieInput.trim()) return
    try {
      await wyUserActions.login(cookieInput.trim())
      setCookieInput('')
      Alert.alert('提示', '网易云账号登录成功')
    } catch (e: any) {
      const errMsg = e?.message || '保存 Cookie 失败，请检查格式'
      Alert.alert('登录失败', errMsg)
    }
  }, [cookieInput])

  // WebView中提取的Cookie保存
  const handleWebviewCookieSave = useCallback(async () => {
    if (!webviewCookie.trim()) {
      Alert.alert('提示', '未检测到Cookie，请先在网页中完成登录')
      return
    }
    try {
      await wyUserActions.login(webviewCookie.trim())
      Alert.alert('提示', '网易云账号登录成功')
    } catch (e: any) {
      const errMsg = e?.message || 'Cookie保存失败，请检查格式'
      Alert.alert('登录失败', errMsg)
    }
  }, [webviewCookie])

  const handleLogout = useCallback(async () => {
    await wyUserActions.logout()
    Alert.alert('提示', '已退出网易云账号')
  }, [])

  const handleToggleInput = useCallback(() => {
    setShowInput(!showInput)
    setCookieInput('')
  }, [showInput])

  // 打开WebView登录
  const handleOpenWebview = useCallback(() => {
    setWebviewVisible(true)
    setWebviewLoading(true)
    setWebviewCookie('')
    loginDetectedRef.current = false
  }, [])

  // 关闭WebView登录
  const handleCloseWebview = useCallback(() => {
    setWebviewVisible(false)
    setWebviewLoading(true)
    setWebviewCookie('')
    loginDetectedRef.current = false
  }, [])

  // WebView导航变化处理 - 检测登录成功并使用原生CookieManager提取Cookie
  const handleNavigationStateChange = useCallback((navState: any) => {
    const url = navState.url || ''
    const isLoginSuccess = url.includes('/user/home') ||
      url.includes('/user/') ||
      url.includes('/discover') ||
      url.includes('/m/find') ||
      (url.includes('music.163.com') && !url.includes('/login') && !url.includes('/m/login'))

    if (isLoginSuccess && !loginDetectedRef.current && !navState.loading) {
      loginDetectedRef.current = true
      setTimeout(() => {
        CookieManager.get('https://music.163.com').then((res: Record<string, any>) => {
          const cookieStr = Object.entries(res)
            .map(([key, val]: [string, any]) => `${key}=${val.value}`)
            .join('; ')
          if (cookieStr.includes('MUSIC_U')) {
            setWebviewCookie(cookieStr)
            Alert.alert('检测到登录', '已从网页中提取到Cookie，点击"使用此Cookie登录"完成登录')
          } else if (cookieStr) {
            setWebviewCookie(cookieStr)
          }
        }).catch(() => {
          // 降级到 document.cookie
          webViewRef.current?.injectJavaScript(`
            (function() {
              try {
                var cookie = document.cookie || '';
                window.ReactNativeWebView.postMessage(JSON.stringify({
                  type: 'cookie',
                  cookie: cookie
                }));
              } catch(e) {}
              return true;
            })();
          `)
        })
      }, 1000)
    }
  }, [])

  // WebView消息处理 - 接收提取的Cookie
  const handleWebviewMessage = useCallback((event: any) => {
    try {
      const data = JSON.parse(event.nativeEvent.data)
      if (data.type === 'cookie' && data.cookie) {
        const cookie = data.cookie
        if (cookie.includes('MUSIC_U')) {
          setWebviewCookie(cookie)
          Alert.alert(
            '检测到登录',
            '已从网页中提取到Cookie，点击"使用此Cookie登录"完成登录',
          )
        } else {
          setWebviewCookie(cookie)
        }
      }
    } catch (e) {
      // 忽略非JSON消息
    }
  }, [])

  // 手动从WebView提取Cookie按钮
  const handleExtractCookie = useCallback(() => {
    CookieManager.get('https://music.163.com').then((res: Record<string, any>) => {
      const cookieStr = Object.entries(res)
        .map(([key, val]: [string, any]) => `${key}=${val.value}`)
        .join('; ')
      if (cookieStr.includes('MUSIC_U')) {
        setWebviewCookie(cookieStr)
        Alert.alert('提取成功', '已提取到包含 MUSIC_U 的Cookie')
      } else if (cookieStr) {
        setWebviewCookie(cookieStr)
        Alert.alert('提示', '已提取Cookie但未检测到MUSIC_U，可能尚未登录')
      } else {
        Alert.alert('提示', '未提取到任何Cookie')
      }
    }).catch((err: any) => {
      Alert.alert('提取失败', err?.message || '未知错误')
    })
  }, [])

  // [v32] WebView加载完成 - 修复Android 9车机键盘输入问题
  const handleWebViewLoad = useCallback(() => {
    setWebviewLoading(false)
    webViewRef.current?.injectJavaScript(`
      (function() {
        try {
          var style = document.createElement('style');
          style.textContent = 'input, textarea, [contenteditable] { -webkit-user-modify: read-write !important; -webkit-appearance: none !important; pointer-events: auto !important; user-select: text !important; }';
          document.head.appendChild(style);

          function enhanceInputs() {
            document.querySelectorAll('input, textarea').forEach(function(el) {
              if (!el.dataset.enhanced) {
                el.dataset.enhanced = '1';
                el.setAttribute('tabindex', '0');
                el.addEventListener('touchstart', function() {
                  var self = this;
                  setTimeout(function() { self.focus(); self.click(); }, 50);
                }, { passive: true });
              }
            });
          }
          enhanceInputs();

          var observer = new MutationObserver(function() { enhanceInputs(); });
          observer.observe(document.body, { childList: true, subtree: true });

          // [v32] Android 9 车机关键修复：延迟触发焦点+键盘
          setTimeout(function() {
            var inputs = document.querySelectorAll('input[type="text"], input[type="tel"], input[type="email"], input[type="password"], input:not([type]), textarea');
            if (inputs.length > 0) {
              inputs[0].focus();
              inputs[0].click();
              inputs[0].dispatchEvent(new Event('focus', { bubbles: true }));
              inputs[0].dispatchEvent(new Event('input', { bubbles: true }));
            }
          }, 500);
        } catch(e) {}
        return true;
      })();
    `)
  }, [])

  // [v32] Android 9 车机WebView焦点修复：触摸时重新聚焦
  const handleWebViewTouch = useCallback(() => {
    webViewRef.current?.injectJavaScript(`
      (function() {
        var ae = document.activeElement;
        if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA')) {
          ae.focus();
          ae.click();
        }
        return true;
      })();
    `)
  }, [])

  return (
    <Section title="网易云账号">
      <View style={[styles.container, { backgroundColor: theme.isDark ? 'rgb(30,30,30)' : 'rgba(0,0,0,0.03)', borderRadius: scaleSizeH(8) }]}>
        {isLoggedIn ? (
          // 已登录状态
          <View style={styles.loggedInRow}>
            <View style={styles.userInfo}>
              <View style={[styles.avatarBox, { backgroundColor: theme['c-primary'] }]}>
                <Text style={styles.avatarText}>{userInfo.nickname ? userInfo.nickname[0] : '♪'}</Text>
              </View>
              <View style={styles.textInfo}>
                <Text style={[styles.nickname, { color: theme['c-font'] }]} numberOfLines={1}>
                  {userInfo.nickname || '已登录'}
                </Text>
                <Text style={[styles.status, { color: theme['c-font-label'] }]}>已登录网易云账号</Text>
              </View>
            </View>
            <TouchableOpacity style={[styles.logoutBtn, { borderColor: 'rgb(30, 201, 124)' }]} onPress={handleLogout} activeOpacity={0.7}>
              <Text style={[styles.logoutText, { color: 'rgb(30, 201, 124)' }]}>退出登录</Text>
            </TouchableOpacity>
          </View>
        ) : (
          // 未登录状态
          <View>
            <View style={styles.loginButtonsRow}>
              <TouchableOpacity
                style={[styles.webviewLoginBtn, { backgroundColor: 'rgb(30, 201, 124)' }]}
                onPress={handleOpenWebview}
                activeOpacity={0.7}
              >
                <Text style={styles.webviewLoginBtnText}>网页登录</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.toggleBtn, { borderColor: theme['c-primary'] }]}
                onPress={handleToggleInput}
                activeOpacity={0.7}
              >
                <Text style={[styles.toggleBtnText, { color: theme['c-primary'] }]}>{showInput ? '收起' : '手动Cookie'}</Text>
              </TouchableOpacity>
            </View>

            <Text style={[styles.cookieHint, { color: theme['c-font-label'] }]}>
              方式一：点击「网页登录」，在弹出网页中登录后自动提取Cookie{'\n'}
              方式二：在浏览器登录 music.163.com，复制Cookie粘贴到此处
            </Text>

            {showInput && (
              <View style={styles.inputArea}>
                <TextInput
                  style={[styles.cookieInput, {
                    backgroundColor: theme.isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)',
                    color: theme['c-font'],
                    borderColor: theme['c-border-background'],
                  }]}
                  placeholder="粘贴 Cookie（需包含 MUSIC_U=xxx）"
                  placeholderTextColor={theme['c-font-label']}
                  value={cookieInput}
                  onChangeText={setCookieInput}
                  autoCapitalize="none"
                  autoCorrect={false}
                  multiline
                  numberOfLines={3}
                />
                <TouchableOpacity
                  style={[styles.saveBtn, { backgroundColor: cookieInput.trim() ? theme['c-primary'] : 'rgba(128,128,128,0.3)' }]}
                  onPress={handleSaveCookie}
                  disabled={!cookieInput.trim()}
                  activeOpacity={0.7}
                >
                  <Text style={styles.saveBtnText}>保存并登录</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}
      </View>

      {/* WebView登录弹窗 */}
      <Modal
        visible={webviewVisible}
        animationType="slide"
        onRequestClose={handleCloseWebview}
        transparent={false}
      >
        <View style={[styles.modalContainer, { backgroundColor: theme.isDark ? 'rgb(0,0,0)' : '#fff' }]}>
          <View style={[styles.modalNavBar, { borderBottomColor: theme['c-border-background'], backgroundColor: theme.isDark ? 'rgb(20,20,20)' : '#fff' }]}>
            <TouchableOpacity style={styles.navCloseBtn} onPress={handleCloseWebview} activeOpacity={0.7}>
              <Text style={[styles.navCloseText, { color: theme['c-font'] }]}>✕</Text>
            </TouchableOpacity>
            <Text style={[styles.navTitle, { color: theme['c-font'] }]}>网易云音乐登录</Text>
            <TouchableOpacity style={styles.navExtractBtn} onPress={handleExtractCookie} activeOpacity={0.7}>
              <Text style={[styles.navExtractText, { color: theme['c-primary'] }]}>提取Cookie</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.webviewWrapper}>
            {webviewLoading && (
              <View style={[styles.webviewLoadingOverlay, { backgroundColor: theme.isDark ? 'rgb(0,0,0)' : '#fff' }]}>
                <ActivityIndicator size="large" color="rgb(30, 201, 124)" />
                <Text style={{ color: theme['c-font-label'], fontSize: setSpText(13), marginTop: scaleSizeH(8) }}>加载登录页面...</Text>
              </View>
            )}
            <WebView
              ref={webViewRef}
              source={{ uri: 'https://music.163.com/m/login' }}
              onNavigationStateChange={handleNavigationStateChange}
              onMessage={handleWebviewMessage}
              onTouchStart={handleWebViewTouch}
              javaScriptEnabled={true}
              domStorageEnabled={true}
              thirdPartyCookiesEnabled={true}
              allowFileAccess={true}
              originWhitelist={['*']}
              scrollEnabled={true}
              allowsBackForwardNavigationGestures={true}
              onLoadStart={() => setWebviewLoading(true)}
              onLoadEnd={handleWebViewLoad}
              style={{ flex: 1 }}
              mixedContentMode="always"
              setSupportMultipleWindows={false}
              textZoom={100}
              sharedCookiesEnabled={true}
              cacheEnabled={true}
              incognito={false}
              overScrollMode="always"
            />
          </View>

          {webviewCookie ? (
            <View style={[styles.cookieBar, { backgroundColor: theme.isDark ? 'rgb(20,20,20)' : '#f5f5f5', borderTopColor: theme['c-border-background'] }]}>
              <View style={styles.cookieBarInfo}>
                <Text style={[styles.cookieBarText, { color: webviewCookie.includes('MUSIC_U') ? 'rgb(76,175,80)' : theme['c-font-label'] }]}>
                  {webviewCookie.includes('MUSIC_U') ? '✓ 已提取到有效Cookie' : '⚠ 已提取Cookie但未检测到MUSIC_U'}
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.cookieBarBtn, { backgroundColor: webviewCookie.includes('MUSIC_U') ? 'rgb(30, 201, 124)' : 'rgba(128,128,128,0.3)' }]}
                onPress={handleWebviewCookieSave}
                disabled={!webviewCookie.includes('MUSIC_U')}
                activeOpacity={0.7}
              >
                <Text style={styles.cookieBarBtnText}>使用此Cookie登录</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={[styles.cookieBar, { backgroundColor: theme.isDark ? 'rgb(20,20,20)' : '#f5f5f5', borderTopColor: theme['c-border-background'] }]}>
              <Text style={[styles.cookieBarHint, { color: theme['c-font-label'] }]}>
                请在上方网页中完成登录，登录成功后自动提取Cookie；也可点击右上角「提取Cookie」手动提取
              </Text>
            </View>
          )}
        </View>
      </Modal>
    </Section>
  )
})

const styles = createStyle({
  container: {
    padding: scaleSizeW(12),
  },
  loggedInRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  avatarBox: {
    width: scaleSizeW(36),
    height: scaleSizeW(36),
    borderRadius: scaleSizeW(18),
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: '#FFF',
    fontSize: setSpText(16),
    fontWeight: '700',
  },
  textInfo: {
    flex: 1,
    marginLeft: scaleSizeW(10),
  },
  nickname: {
    fontSize: setSpText(14),
    fontWeight: '600',
  },
  status: {
    fontSize: setSpText(11),
    marginTop: scaleSizeH(2),
  },
  logoutBtn: {
    paddingHorizontal: scaleSizeW(12),
    paddingVertical: scaleSizeH(6),
    borderRadius: scaleSizeH(14),
    borderWidth: 1,
  },
  logoutText: {
    fontSize: setSpText(12),
    fontWeight: '500',
  },
  loginButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scaleSizeW(12),
  },
  webviewLoginBtn: {
    paddingHorizontal: scaleSizeW(16),
    paddingVertical: scaleSizeH(8),
    borderRadius: scaleSizeH(6),
  },
  webviewLoginBtnText: {
    color: '#FFF',
    fontSize: setSpText(13),
    fontWeight: '600',
  },
  toggleBtn: {
    paddingHorizontal: scaleSizeW(12),
    paddingVertical: scaleSizeH(5),
    borderRadius: scaleSizeH(12),
    borderWidth: 1,
  },
  toggleBtnText: {
    fontSize: setSpText(12),
    fontWeight: '500',
  },
  cookieHint: {
    fontSize: setSpText(11),
    marginTop: scaleSizeH(8),
    lineHeight: setSpText(18),
  },
  inputArea: {
    marginTop: scaleSizeH(10),
  },
  cookieInput: {
    minHeight: scaleSizeH(50),
    borderRadius: scaleSizeH(6),
    borderWidth: 1,
    paddingHorizontal: scaleSizeW(10),
    paddingVertical: scaleSizeH(8),
    fontSize: setSpText(12),
    textAlignVertical: 'top',
  },
  saveBtn: {
    marginTop: scaleSizeH(8),
    paddingHorizontal: scaleSizeW(20),
    paddingVertical: scaleSizeH(8),
    borderRadius: scaleSizeH(6),
    alignSelf: 'flex-end',
  },
  saveBtnText: {
    color: '#FFF',
    fontSize: setSpText(13),
    fontWeight: '600',
  },
  modalContainer: {
    flex: 1,
  },
  modalNavBar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: scaleSizeH(48),
    borderBottomWidth: scaleSizeH(1),
    paddingHorizontal: scaleSizeW(12),
  },
  navCloseBtn: {
    width: scaleSizeW(40),
    height: scaleSizeH(40),
    justifyContent: 'center',
    alignItems: 'center',
  },
  navCloseText: {
    fontSize: setSpText(20),
    fontWeight: '600',
  },
  navTitle: {
    flex: 1,
    fontSize: setSpText(16),
    fontWeight: '600',
    textAlign: 'center',
  },
  navExtractBtn: {
    paddingHorizontal: scaleSizeW(8),
    paddingVertical: scaleSizeH(6),
  },
  navExtractText: {
    fontSize: setSpText(13),
    fontWeight: '500',
  },
  webviewWrapper: {
    flex: 1,
    position: 'relative',
  },
  webviewLoadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  cookieBar: {
    borderTopWidth: scaleSizeH(1),
    paddingHorizontal: scaleSizeW(16),
    paddingVertical: scaleSizeH(10),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cookieBarInfo: {
    flex: 1,
    marginRight: scaleSizeW(12),
  },
  cookieBarText: {
    fontSize: setSpText(12),
    fontWeight: '500',
  },
  cookieBarHint: {
    fontSize: setSpText(11),
    flex: 1,
  },
  cookieBarBtn: {
    paddingHorizontal: scaleSizeW(16),
    paddingVertical: scaleSizeH(8),
    borderRadius: scaleSizeH(6),
  },
  cookieBarBtnText: {
    color: '#FFF',
    fontSize: setSpText(13),
    fontWeight: '600',
  },
})
