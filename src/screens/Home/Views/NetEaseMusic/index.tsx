import { memo, useState, useCallback, useEffect, useRef, useMemo } from 'react'
import { View, Text, TouchableOpacity, ScrollView, Image, RefreshControl, ActivityIndicator, FlatList, TextInput, Alert } from 'react-native'
import { WebView } from 'react-native-webview'
import { createStyle } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import { scaleSizeW, scaleSizeH, setSpText } from '@/utils/pixelRatio'
import { useWyUserInfo, useWySubscribedPlaylists, useWySubscribedAlbums, useWyDailyRec, useWyIsLoggedIn, useWyIsLoading } from '@/store/wyUser/hook'
import wyUserActions from '@/store/wyUser/action'
import wyUserState from '@/store/wyUser/state'
import { Navigation } from 'react-native-navigation'
import commonState from '@/store/common/state'
import { SONGLIST_DETAIL_SCREEN } from '@/navigation/screenNames'
import { type ListInfoItem } from '@/store/songlist/state'
import { setTempList } from '@/core/list'
import { LIST_IDS } from '@/config/constant'
import { playList } from '@/core/player/player'
import Badge from '@/components/common/Badge'
import { Icon } from '@/components/common/Icon'

type TabKey = 'playlists' | 'albums' | 'daily'

interface TabItem {
  key: TabKey
  label: string
}

const TABS: TabItem[] = [
  { key: 'playlists', label: '我的歌单' },
  { key: 'albums', label: '收藏专辑' },
  { key: 'daily', label: '每日推荐' },
]

const getTodayStr = () => {
  const now = new Date()
  return `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日`
}

const formatDuration = (seconds: number) => {
  if (!seconds) return ''
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

// Convert daily rec song to playable format (meta format for player compatibility)
const toPlayableFormat = (song: any): LX.Music.MusicInfoOnline => ({
  id: `wy_${song.songmid}`,
  name: song.name,
  singer: song.singer,
  source: 'wy' as const,
  interval: song.interval,
  albumName: song.albumName,
  albumId: song.albumId,
  img: song.img,
  lrc: null,
  otherSource: null,
  meta: {
    songId: song.songmid,
    albumName: song.albumName,
    albumId: song.albumId,
    picUrl: song.img,
    qualitys: song.types || [{ type: '128k' as const, size: null }, { type: '320k' as const, size: null }],
    _qualitys: song._types || { '128k': { size: null }, '320k': { size: null } },
  },
})

const NETEASE_LOGIN_URL = 'https://music.163.com/m/login'

// [fix] Cookie 提取脚本：不做任何 DOM 修改，每2秒检查一次 cookie
const extractCookieScript = `
  (function() {
    var loginDone = false;
    function tryExtract() {
      if (loginDone) return;
      try {
        var cookies = document.cookie;
        if (cookies && cookies.indexOf('MUSIC_U=') !== -1) {
          loginDone = true;
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'cookie', value: cookies }));
        }
      } catch(e) {}
    }
    var timer = setInterval(function() {
      tryExtract();
      if (loginDone) clearInterval(timer);
    }, 2000);
  })();
  true;
`

export default memo(function NetEaseMusic() {
  const theme = useTheme()
  const isLoggedIn = useWyIsLoggedIn()
  const isLoading = useWyIsLoading()
  const userInfo = useWyUserInfo()
  const playlists = useWySubscribedPlaylists()
  const albums = useWySubscribedAlbums()
  const dailyRec = useWyDailyRec()
  const [activeTab, setActiveTab] = useState<TabKey>('playlists')
  const [isRefreshing, setIsRefreshing] = useState(false)
  // [v14.7-fix] 标签页级别加载状态，避免切tab时闪"暂无"再显示数据
  const [tabFetching, setTabFetching] = useState<TabKey | null>(null)

  // ========== WebView 登录相关状态 ==========
  const [showLoginView, setShowLoginView] = useState(false)
  const [webViewLoading, setWebViewLoading] = useState(true)
  const [cookieInput, setCookieInput] = useState('')
  const [manualModalVisible, setManualModalVisible] = useState(false)
  const webViewRef = useRef<any>(null)
  const loginProcessedRef = useRef(false)
  // ==========================================

  // [v14.6-fix] 如果有cookie但未登录/数据为空，主动恢复登录状态
  // 之前的问题：退出重进后cookie存在但initFromCookie未被自动调用
  // 现在在组件挂载时检查，确保cookie恢复后数据也被拉取
  const hasInitRef = useRef(false)
  useEffect(() => {
    if (hasInitRef.current) return
    if (wyUserState.cookie && !isLoading) {
      if (!isLoggedIn || !userInfo.avatarUrl || !userInfo.nickname || 
          (isLoggedIn && playlists.length === 0 && albums.length === 0)) {
        hasInitRef.current = true
        wyUserActions.initFromCookie()
      }
    }
  }, [])

  // [v14.6-fix] 登录后数据为空时主动拉取（独立于initFromCookie的兜底）
  useEffect(() => {
    if (isLoggedIn && !isLoading && playlists.length === 0 && albums.length === 0) {
      wyUserActions.fetchPlaylists()
      wyUserActions.fetchAlbums()
      wyUserActions.fetchDailyRec()
    }
  }, [isLoggedIn, playlists.length, albums.length, isLoading])

  // ========== WebView 登录处理函数 ==========

  const handleShowLogin = useCallback(() => {
    setShowLoginView(true)
    setWebViewLoading(true)
    loginProcessedRef.current = false
  }, [])

  const handleCloseLoginView = useCallback(() => {
    setShowLoginView(false)
    setCookieInput('')
    setManualModalVisible(false)
  }, [])

  const handleShowManualInput = useCallback(() => {
    setManualModalVisible(true)
    setCookieInput('')
  }, [])

  // WebView 消息处理 - 提取 cookie 并登录
  const handleWebViewMessage = useCallback(async (event: any) => {
    if (loginProcessedRef.current) return
    try {
      const data = JSON.parse(event.nativeEvent.data)
      const cookie = data.cookie || data.value
      if (cookie && cookie.length > 10) {
        const musicUMatch = cookie.match(/MUSIC_U=([^;]+)/)
        const csrfMatch = cookie.match(/__csrf=([^;]+)/)
        if (musicUMatch) {
          loginProcessedRef.current = true
          let cookieStr = `MUSIC_U=${musicUMatch[1]}`
          if (csrfMatch) cookieStr += `; __csrf=${csrfMatch[1]}`
          console.log('[NetEase] WebView login cookie:', cookieStr.substring(0, 30) + '...')
          await wyUserActions.login(cookieStr)
          setShowLoginView(false)
          setManualModalVisible(false)
          Alert.alert('提示', '登录成功')
        }
      }
    } catch (e) {
      console.log('parse webview message error:', e)
    }
  }, [])

  // 手动保存 Cookie
  const handleCookieSave = useCallback(async () => {
    if (!cookieInput.trim()) return
    try {
      loginProcessedRef.current = true
      const trimmed = cookieInput.trim()
      console.log('[NetEase] Manual cookie save:', trimmed.substring(0, 30) + '...')
      await wyUserActions.login(trimmed)
      setCookieInput('')
      setManualModalVisible(false)
      setShowLoginView(false)
      Alert.alert('提示', '网易云账号 Cookie 已保存')
    } catch (e) {
      Alert.alert('错误', '保存 Cookie 失败，请检查格式')
    }
  }, [cookieInput])

  // 退出登录
  const handleLogout = useCallback(async () => {
    await wyUserActions.logout()
    loginProcessedRef.current = false
    Alert.alert('提示', '已退出网易云账号')
  }, [])

  // ==========================================

  const handleTabPress = useCallback((key: TabKey) => {
    setActiveTab(key)
    // [v14.7-fix] 切换tab时确保数据可用，添加tab级loading避免闪"暂无"
    const ensureData = async () => {
      setTabFetching(key)
      try {
        // 如果 userInfo.uid 未设置，先 initFromCookie 获取用户信息
        // 否则 fetchPlaylists 会因 !uid 静默返回
        if (!wyUserState.userInfo?.uid) {
          await wyUserActions.initFromCookie()
        }
        if (key === 'playlists') {
          await wyUserActions.fetchPlaylists()
        } else if (key === 'albums') {
          await wyUserActions.fetchAlbums()
        } else if (key === 'daily') {
          await wyUserActions.fetchDailyRec()
        }
      } catch (e) {
        console.log('handleTabPress error:', e)
      } finally {
        setTabFetching(null)
      }
    }
    ensureData()
  }, [])

  const handleRefresh = useCallback(async () => {
    if (!isLoggedIn) return
    setIsRefreshing(true)
    try {
      if (activeTab === 'playlists') {
        await wyUserActions.fetchPlaylists()
      } else if (activeTab === 'albums') {
        await wyUserActions.fetchAlbums()
      } else if (activeTab === 'daily') {
        await wyUserActions.forceRefreshDailyRec()
      }
    } finally {
      setIsRefreshing(false)
    }
  }, [activeTab, isLoggedIn])

  const handlePlaylistPress = useCallback((item: typeof playlists[0]) => {
    const listInfo: ListInfoItem = {
      id: item.id,
      name: item.name,
      author: item.author,
      img: item.img,
      play_count: item.play_count,
      desc: item.desc,
      total: item.total,
      source: 'wy',
    }
    const componentId = commonState.componentIds.home
    if (!componentId) return

    void Navigation.push(componentId, {
      component: {
        name: SONGLIST_DETAIL_SCREEN,
        passProps: { info: listInfo },
        options: {
          topBar: { visible: false, height: 0 },
          statusBar: { drawBehind: true, visible: true },
          navigationBar: { backgroundColor: theme['c-content-background'] },
          layout: { componentBackgroundColor: theme['c-content-background'] },
        },
      },
    })
  }, [theme])

  const handleDailySongPress = useCallback(async (index: number) => {
    if (dailyRec.length === 0) return
    try {
      const list = dailyRec.map(toPlayableFormat) as LX.Music.MusicInfoOnline[]
      await setTempList(LIST_IDS.TEMP, list)
      await playList(LIST_IDS.TEMP, index)
    } catch (err) {
      console.log('play daily song error:', err)
    }
  }, [dailyRec])

  const handlePlayAll = useCallback(async () => {
    if (dailyRec.length === 0) return
    try {
      const list = dailyRec.map(toPlayableFormat) as LX.Music.MusicInfoOnline[]
      await setTempList(LIST_IDS.TEMP, list)
      await playList(LIST_IDS.TEMP, 0)
    } catch (err) {
      console.log('play all daily songs error:', err)
    }
  }, [dailyRec])

  const handleAlbumPress = useCallback((item: typeof albums[0]) => {
    // 专辑可以作为歌单打开，使用专辑 ID
    const listInfo: ListInfoItem = {
      id: item.id,
      name: item.name,
      author: item.artist,
      img: item.img,
      desc: `${item.size} 首歌曲`,
      source: 'wy',
    }
    const componentId = commonState.componentIds.home
    if (!componentId) return

    void Navigation.push(componentId, {
      component: {
        name: SONGLIST_DETAIL_SCREEN,
        passProps: { info: listInfo },
        options: {
          topBar: { visible: false, height: 0 },
          statusBar: { drawBehind: true, visible: true },
          navigationBar: { backgroundColor: theme['c-content-background'] },
          layout: { componentBackgroundColor: theme['c-content-background'] },
        },
      },
    })
  }, [theme])

  // Quality badge for daily rec songs
  const getQualityBadge = useCallback((song: any) => {
    if (song._types) {
      if (song._types.flac24bit) return { type: 'secondary' as const, text: '24bit' }
      if (song._types.flac || song._types.ape) return { type: 'secondary' as const, text: 'SQ' }
      if (song._types['320k']) return { type: 'tertiary' as const, text: 'HQ' }
    }
    return null
  }, [])

  // Daily song list item renderer for two-column FlatList
  const renderDailySongItem = useCallback(({ item, index }: { item: any, index: number }) => {
    const badge = getQualityBadge(item)
    return (
      <View style={{ width: '50%' }}>
        <TouchableOpacity
          style={[styles.songItem, { borderBottomColor: theme['c-border-background'] }]}
          activeOpacity={0.7}
          onPress={() => handleDailySongPress(index)}
        >
          <Text style={[styles.songIndex, { color: theme['c-font-label'] }]}>
            {index + 1}
          </Text>
          <View style={styles.songInfo}>
            <Text style={[styles.songName, { color: theme['c-font'] }]} numberOfLines={1}>
              {item.name}
            </Text>
            <View style={styles.songMetaRow}>
              {badge && <Badge type={badge.type}>{badge.text}</Badge>}
              <Text style={[styles.songArtist, { color: theme['c-font-label'] }]} numberOfLines={1}>
                {item.singer}
              </Text>
            </View>
          </View>
          <Text style={[styles.songDuration, { color: theme['c-font-label'] }]}>
            {item.interval}
          </Text>
          <TouchableOpacity style={styles.moreButton}>
            <Icon name="dots-vertical" style={{ color: theme['c-350'] }} size={12} />
          </TouchableOpacity>
        </TouchableOpacity>
      </View>
    )
  }, [theme, handleDailySongPress, getQualityBadge])

  // Daily recommendation header with cover and action buttons
  const dailyHeader = useMemo(() => (
    <View>
      <View style={[styles.dailyCoverSection, { borderBottomColor: theme['c-border-background'] }]}>
        {dailyRec.length > 0 && dailyRec[0].img ? (
          <Image source={{ uri: dailyRec[0].img }} style={styles.dailyCover} />
        ) : (
          <View style={[styles.dailyCover, { backgroundColor: theme['c-primary'] }]}>
            <Text style={styles.dailyCoverIcon}>♪</Text>
          </View>
        )}
        <View style={styles.dailyCoverInfo}>
          <Text style={[styles.dailyCoverTitle, { color: theme['c-font'] }]} numberOfLines={2}>
            每日推荐
          </Text>
          <Text style={[styles.dailyCoverDate, { color: theme['c-font-label'] }]}>
            {getTodayStr()}
          </Text>
          <Text style={[styles.dailyCoverCount, { color: theme['c-font-label'] }]}>
            {dailyRec.length} 首歌曲
          </Text>
        </View>
      </View>
      <View style={[styles.actionBar, { borderBottomColor: theme['c-border-background'] }]}>
        <TouchableOpacity
          style={[styles.actionBtn, { backgroundColor: theme['c-primary'] }]}
          activeOpacity={0.7}
          onPress={handlePlayAll}
        >
          <Text style={styles.actionBtnText}>播放全部</Text>
        </TouchableOpacity>
      </View>
    </View>
  ), [theme, dailyRec, handlePlayAll])

  // 未登录界面 - [fix] 添加 WebView 登录和手动输入 Cookie
  if (!isLoggedIn) {
    // WebView 登录视图
    if (showLoginView) {
      return (
        <View style={[styles.container, { backgroundColor: theme['c-content-background'] }]}>
          {/* 顶部栏 */}
          <View style={[styles.loginTopBar, { borderBottomColor: theme['c-border-background'] }]}>
            <Text style={[styles.loginTopBarTitle, { color: theme['c-font'] }]}>网易云登录</Text>
            <View style={styles.loginTopBarBtns}>
              <TouchableOpacity
                style={[styles.manualCookieBtn, { borderColor: theme['c-primary'], backgroundColor: 'transparent' }]}
                onPress={handleShowManualInput}
              >
                <Text style={[styles.manualCookieBtnText, { color: theme['c-primary'] }]}>手动输入</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleCloseLoginView} style={{ marginLeft: scaleSizeW(12) }}>
                <Text style={[{ color: theme['c-font-label'], fontSize: setSpText(14) }]}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>
          {/* WebView - [fix] 关键：javaScriptEnabled + domStorageEnabled 必须开启 */}
          <View style={styles.webViewContainer}>
            {webViewLoading && (
              <View style={styles.webViewLoadingOverlay}>
                <ActivityIndicator size="large" color={theme['c-primary']} />
                <Text style={[{ color: theme['c-font-label'], marginTop: scaleSizeH(12), fontSize: setSpText(13) }]}>加载中...</Text>
              </View>
            )}
            <WebView
              ref={webViewRef}
              source={{ uri: NETEASE_LOGIN_URL }}
              style={{ flex: 1 }}
              javaScriptEnabled={true}
              domStorageEnabled={true}
              startInLoadingState={true}
              onLoadEnd={() => {
                setWebViewLoading(false)
                // 页面加载完成后注入 cookie 提取脚本
                webViewRef.current?.injectJavaScript(extractCookieScript)
              }}
              onMessage={handleWebViewMessage}
              onError={(e) => {
                console.log('WebView error:', e.nativeEvent)
                setWebViewLoading(false)
              }}
            />
          </View>
          {/* 手动输入 Cookie 弹窗 */}
          {manualModalVisible && (
            <View style={styles.manualModalOverlay}>
              <View style={[styles.manualModalContent, { backgroundColor: theme['c-content-background'], borderColor: theme['c-border-background'] }]}>
                <Text style={[styles.manualModalTitle, { color: theme['c-font'] }]}>手动输入 Cookie</Text>
                <Text style={[styles.manualModalDesc, { color: theme['c-font-label'] }]}>
                  在浏览器中打开 music.163.com 登录，然后复制完整 Cookie 粘贴到此处
                </Text>
                <TextInput
                  style={[styles.manualModalInput, { backgroundColor: theme['c-primary-light'] || 'rgba(0,0,0,0.05)', borderColor: theme['c-border-background'], color: theme['c-font'] }]}
                  value={cookieInput}
                  onChangeText={setCookieInput}
                  placeholder="粘贴 Cookie..."
                  placeholderTextColor={theme['c-font-label']}
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                />
                <View style={styles.manualModalBtns}>
                  <TouchableOpacity
                    style={[styles.manualModalBtn, { borderColor: theme['c-border-background'] }]}
                    onPress={() => setManualModalVisible(false)}
                  >
                    <Text style={[{ color: theme['c-font-label'], fontSize: setSpText(14) }]}>取消</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.manualModalBtn, { backgroundColor: theme['c-primary'], borderColor: theme['c-primary'] }]}
                    onPress={handleCookieSave}
                  >
                    <Text style={[{ color: '#FFF', fontSize: setSpText(14), fontWeight: '600' }]}>保存</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}
        </View>
      )
    }

    // 未登录初始界面
    return (
      <View style={[styles.container, { backgroundColor: theme['c-content-background'] }]}>
        <View style={styles.loginPrompt}>
          <Text style={[styles.loginIcon, { color: theme['c-primary'] }]}>♪</Text>
          <Text style={[styles.loginTitle, { color: theme['c-font'] }]}>网易云音乐</Text>
          <Text style={[styles.loginDesc, { color: theme['c-font-label'] }]}>
            登录网易云音乐账号后可查看{'\n'}我的歌单、收藏专辑和每日推荐
          </Text>
          <View style={styles.loginBtnGroup}>
            <TouchableOpacity
              style={[styles.loginBtn, { backgroundColor: theme['c-primary'] }]}
              activeOpacity={0.7}
              onPress={handleShowLogin}
            >
              <Text style={styles.loginBtnText}>登录</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.loginBtnManual, { borderColor: theme['c-primary'] }]}
              activeOpacity={0.7}
              onPress={handleShowManualInput}
            >
              <Text style={[styles.loginBtnManualText, { color: theme['c-primary'] }]}>手动输入Cookie</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    )
  }

  return (
    <View style={[styles.container, { backgroundColor: theme['c-content-background'] }]}>
      {/* 用户信息栏 */}
      <View style={[styles.userBar, { borderBottomColor: theme['c-border-background'] }]}>
        {userInfo.avatarUrl ? (
          <TouchableOpacity activeOpacity={0.7} onPress={() => handleTabPress('albums')}><Image source={{ uri: userInfo.avatarUrl }} style={styles.avatar} /></TouchableOpacity>
        ) : (
          <TouchableOpacity activeOpacity={0.7} onPress={() => handleTabPress('albums')}><View style={[styles.avatarPlaceholder, { backgroundColor: theme['c-primary'] }]}>
            <Text style={styles.avatarText}>
              {userInfo.nickname ? userInfo.nickname[0] : '♪'}
            </Text>
          </View></TouchableOpacity>
        )}
        <View style={styles.userTextBox}>
          <Text style={[styles.nickname, { color: theme['c-font'] }]} numberOfLines={1}>
            {userInfo.nickname}
          </Text>
          <Text style={[styles.vipStatus, { color: theme['c-font-label'] }]}>
            {userInfo.vipType > 0 ? 'VIP 会员' : '普通用户'} · {playlists.length} 个歌单 · {albums.length} 张专辑
          </Text>
        </View>
        <TouchableOpacity
          style={{ paddingHorizontal: scaleSizeW(12), paddingVertical: scaleSizeH(6), backgroundColor: 'rgba(255,82,82,0.15)', borderRadius: 8 }}
          onPress={handleLogout}
        >
          <Text style={{ color: '#FF5252', fontSize: 12 }}>退出</Text>
        </TouchableOpacity>
      </View>

      {/* Tab 栏 */}
      <View style={[styles.tabBar, { borderBottomColor: theme['c-border-background'] }]}>
        {TABS.map(tab => (
          <TouchableOpacity
            key={tab.key}
            style={[
              styles.tabItem,
              activeTab === tab.key && {
                borderBottomColor: theme['c-primary'],
                borderBottomWidth: scaleSizeH(3),
              },
            ]}
            activeOpacity={0.7}
            onPress={() => handleTabPress(tab.key)}
          >
            <Text
              style={[
                styles.tabText,
                {
                  color: activeTab === tab.key
                    ? theme['c-primary-font']
                    : theme['c-font-label'],
                },
              ]}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* 内容区 - [v14.7-fix] tab级loading，头像点击切tab立即显示loading而非"暂无" */}
      {activeTab === 'playlists' && (
        (tabFetching === 'playlists' || isLoading) && playlists.length === 0 ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={theme['c-primary']} />
            <Text style={[styles.loadingText, { color: theme['c-font-label'] }]}>加载中...</Text>
          </View>
        ) : (
          <ScrollView
            style={styles.content}
            contentContainerStyle={styles.contentContainer}
            refreshControl={
              <RefreshControl
                refreshing={isRefreshing}
                onRefresh={handleRefresh}
                colors={[theme['c-primary']]}
                tintColor={theme['c-primary']}
              />
            }
          >
            {playlists.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={[styles.emptyText, { color: theme['c-font-label'] }]}>暂无歌单</Text>
              </View>
            ) : (
              playlists.map(item => (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.playlistItem, { borderBottomColor: theme['c-border-background'] }]}
                  activeOpacity={0.7}
                  onPress={() => handlePlaylistPress(item)}
                >
                  <Image source={{ uri: item.img }} style={styles.playlistCover} />
                  <View style={styles.playlistInfo}>
                    <Text style={[styles.playlistName, { color: theme['c-font'] }]} numberOfLines={1}>
                      {item.isMyLove ? '♥ ' : ''}{item.name}
                    </Text>
                    <Text style={[styles.playlistMeta, { color: theme['c-font-label'] }]} numberOfLines={1}>
                      {item.total} 首{item.author ? ` · by ${item.author}` : ''}
                    </Text>
                  </View>
                  <Text style={[styles.playlistCount, { color: theme['c-font-label'] }]}>
                    {item.play_count}
                  </Text>
                </TouchableOpacity>
              ))
            )}
          </ScrollView>
        )
      )}

      {activeTab === 'albums' && (
        (tabFetching === 'albums' || isLoading) && albums.length === 0 ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={theme['c-primary']} />
            <Text style={[styles.loadingText, { color: theme['c-font-label'] }]}>加载中...</Text>
          </View>
        ) : (
          <ScrollView
            style={styles.content}
            contentContainerStyle={styles.contentContainer}
            refreshControl={
              <RefreshControl
                refreshing={isRefreshing}
                onRefresh={handleRefresh}
                colors={[theme['c-primary']]}
                tintColor={theme['c-primary']}
              />
            }
          >
            {albums.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={[styles.emptyText, { color: theme['c-font-label'] }]}>暂无收藏专辑</Text>
              </View>
            ) : (
              albums.map(item => (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.playlistItem, { borderBottomColor: theme['c-border-background'] }]}
                  activeOpacity={0.7}
                  onPress={() => handleAlbumPress(item)}
                >
                  <Image source={{ uri: item.img }} style={styles.playlistCover} />
                  <View style={styles.playlistInfo}>
                    <Text style={[styles.playlistName, { color: theme['c-font'] }]} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={[styles.playlistMeta, { color: theme['c-font-label'] }]} numberOfLines={1}>
                      {item.artist}{item.size ? ` · ${item.size} 首` : ''}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))
            )}
          </ScrollView>
        )
      )}

      {activeTab === 'daily' && (
        <FlatList
          style={styles.content}
          data={dailyRec}
          numColumns={2}
          keyExtractor={(item, index) => `daily_${item.songmid}_${index}`}
          renderItem={renderDailySongItem}
          ListHeaderComponent={dailyHeader}
          ListEmptyComponent={
            (tabFetching === 'daily' || isLoading) && dailyRec.length === 0 ? (
              <View style={styles.loadingBox}>
                <ActivityIndicator size="large" color={theme['c-primary']} />
                <Text style={[styles.loadingText, { color: theme['c-font-label'] }]}>加载中...</Text>
              </View>
            ) : (
              <View style={styles.emptyBox}>
                <Text style={[styles.emptyText, { color: theme['c-font-label'] }]}>
                  {isLoggedIn ? '暂无推荐歌曲' : '登录后获取每日推荐'}
                </Text>
              </View>
            )
          }
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              colors={[theme['c-primary']]}
              tintColor={theme['c-primary']}
            />
          }
        />
      )}
    </View>
  )
})

const styles = createStyle({
  container: {
    width: '100%',
    flex: 1,
  },
  // 未登录
  loginPrompt: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: scaleSizeW(32),
  },
  loginIcon: {
    fontSize: setSpText(56),
    marginBottom: scaleSizeH(16),
  },
  loginTitle: {
    fontSize: setSpText(20),
    fontWeight: '700',
    marginBottom: scaleSizeH(12),
  },
  loginDesc: {
    fontSize: setSpText(14),
    textAlign: 'center',
    lineHeight: setSpText(22),
    marginBottom: scaleSizeH(20),
  },
  loginBtnGroup: {
    flexDirection: 'row',
    gap: scaleSizeW(16),
  },
  loginBtn: {
    paddingHorizontal: scaleSizeW(36),
    paddingVertical: scaleSizeH(12),
    borderRadius: scaleSizeH(24),
  },
  loginBtnText: {
    color: '#FFF',
    fontSize: setSpText(16),
    fontWeight: '600',
  },
  loginBtnManual: {
    paddingHorizontal: scaleSizeW(28),
    paddingVertical: scaleSizeH(12),
    borderRadius: scaleSizeH(24),
    borderWidth: 1.5,
    backgroundColor: 'transparent',
  },
  loginBtnManualText: {
    fontSize: setSpText(14),
    fontWeight: '600',
  },
  // WebView 登录视图
  loginTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: scaleSizeW(16),
    paddingVertical: scaleSizeH(10),
    borderBottomWidth: scaleSizeH(1),
  },
  loginTopBarTitle: {
    fontSize: setSpText(16),
    fontWeight: '600',
  },
  loginTopBarBtns: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  manualCookieBtn: {
    paddingHorizontal: scaleSizeW(14),
    paddingVertical: scaleSizeH(6),
    borderRadius: scaleSizeH(16),
    borderWidth: 1,
  },
  manualCookieBtnText: {
    fontSize: setSpText(13),
    fontWeight: '500',
  },
  webViewContainer: {
    flex: 1,
    position: 'relative',
  },
  webViewLoadingOverlay: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  manualModalOverlay: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 100,
  },
  manualModalContent: {
    width: '70%',
    maxWidth: 500,
    borderRadius: scaleSizeH(12),
    borderWidth: 1,
    padding: scaleSizeW(20),
  },
  manualModalTitle: {
    fontSize: setSpText(18),
    fontWeight: '700',
    marginBottom: scaleSizeH(8),
  },
  manualModalDesc: {
    fontSize: setSpText(13),
    lineHeight: setSpText(20),
    marginBottom: scaleSizeH(12),
  },
  manualModalInput: {
    minHeight: scaleSizeH(60),
    borderRadius: scaleSizeH(8),
    borderWidth: 1,
    paddingHorizontal: scaleSizeW(12),
    paddingVertical: scaleSizeH(8),
    fontSize: setSpText(13),
    textAlignVertical: 'top',
  },
  manualModalBtns: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: scaleSizeW(12),
    marginTop: scaleSizeH(16),
  },
  manualModalBtn: {
    paddingHorizontal: scaleSizeW(20),
    paddingVertical: scaleSizeH(10),
    borderRadius: scaleSizeH(8),
    borderWidth: 1,
  },
  // 用户信息栏
  userBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: scaleSizeW(20),
    paddingVertical: scaleSizeH(14),
    borderBottomWidth: scaleSizeH(1),
  },
  avatar: {
    width: scaleSizeW(40),
    height: scaleSizeW(40),
    borderRadius: scaleSizeW(20),
  },
  avatarPlaceholder: {
    width: scaleSizeW(40),
    height: scaleSizeW(40),
    borderRadius: scaleSizeW(20),
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: '#FFF',
    fontSize: setSpText(18),
    fontWeight: '700',
  },
  userTextBox: {
    flex: 1,
    marginLeft: scaleSizeW(12),
  },
  nickname: {
    fontSize: setSpText(16),
    fontWeight: '600',
  },
  vipStatus: {
    fontSize: setSpText(12),
    marginTop: scaleSizeH(2),
  },
  // Tab 栏
  tabBar: {
    flexDirection: 'row',
    height: scaleSizeH(48),
    borderBottomWidth: scaleSizeH(1),
  },
  tabItem: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabText: {
    fontSize: setSpText(14),
  },
  // 内容区
  content: {
    flex: 1,
  },
  contentContainer: {
    paddingBottom: scaleSizeH(40),
  },
  loadingBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: setSpText(14),
    marginTop: scaleSizeH(12),
  },
  emptyBox: {
    paddingHorizontal: scaleSizeW(32),
    paddingVertical: scaleSizeH(40),
    alignItems: 'center',
  },
  emptyText: {
    fontSize: setSpText(14),
  },
  // 歌单列表项
  playlistItem: {
    flexDirection: 'row',
    alignItems: 'center',
    height: scaleSizeH(64),
    paddingHorizontal: scaleSizeW(16),
    borderBottomWidth: scaleSizeH(1),
  },
  playlistCover: {
    width: scaleSizeW(48),
    height: scaleSizeW(48),
    borderRadius: scaleSizeH(6),
  },
  playlistInfo: {
    flex: 1,
    marginLeft: scaleSizeW(12),
    justifyContent: 'center',
  },
  playlistName: {
    fontSize: setSpText(14),
  },
  playlistMeta: {
    fontSize: setSpText(12),
    marginTop: scaleSizeH(3),
  },
  playlistCount: {
    width: scaleSizeW(56),
    fontSize: setSpText(11),
    textAlign: 'right',
  },
  // 每日推荐 - 封面区域
  dailyCoverSection: {
    flexDirection: 'row',
    paddingHorizontal: scaleSizeW(16),
    paddingVertical: scaleSizeH(16),
    borderBottomWidth: scaleSizeH(1),
  },
  dailyCover: {
    width: scaleSizeW(70),
    height: scaleSizeW(70),
    borderRadius: scaleSizeH(6),
    justifyContent: 'center',
    alignItems: 'center',
  },
  dailyCoverIcon: {
    color: '#FFF',
    fontSize: setSpText(28),
  },
  dailyCoverInfo: {
    flex: 1,
    marginLeft: scaleSizeW(12),
    justifyContent: 'center',
  },
  dailyCoverTitle: {
    fontSize: setSpText(16),
    fontWeight: '700',
  },
  dailyCoverDate: {
    fontSize: setSpText(12),
    marginTop: scaleSizeH(4),
  },
  dailyCoverCount: {
    fontSize: setSpText(11),
    marginTop: scaleSizeH(2),
  },
  // 操作按钮栏
  actionBar: {
    flexDirection: 'row',
    paddingHorizontal: scaleSizeW(16),
    paddingVertical: scaleSizeH(10),
    borderBottomWidth: scaleSizeH(1),
    gap: scaleSizeW(10),
  },
  actionBtn: {
    flex: 1,
    paddingTop: scaleSizeH(10),
    paddingBottom: scaleSizeH(10),
    paddingLeft: scaleSizeW(10),
    paddingRight: scaleSizeW(10),
    borderRadius: scaleSizeH(4),
  },
  actionBtnText: {
    fontSize: setSpText(13),
    color: '#ffffff',
    textAlign: 'center',
    fontWeight: '600',
  },
  // 歌曲列表项（双列）
  songItem: {
    flexDirection: 'row',
    alignItems: 'center',
    height: scaleSizeH(54),
    paddingHorizontal: scaleSizeW(8),
    borderBottomWidth: scaleSizeH(0.5),
  },
  songIndex: {
    width: scaleSizeW(32),
    fontSize: setSpText(13),
    textAlign: 'center',
  },
  songInfo: {
    flex: 1,
    justifyContent: 'center',
    paddingRight: scaleSizeW(4),
  },
  songName: {
    fontSize: setSpText(13),
  },
  songMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: scaleSizeH(2),
  },
  songArtist: {
    fontSize: setSpText(11),
    flexShrink: 1,
  },
  songDuration: {
    fontSize: setSpText(11),
    textAlign: 'right',
    marginHorizontal: scaleSizeW(4),
  },
  moreButton: {
    paddingLeft: scaleSizeW(8),
    paddingRight: scaleSizeW(8),
    justifyContent: 'center',
    height: '80%',
  },
})
