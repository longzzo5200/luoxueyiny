import { state } from './state'
import { event } from './event'
import { saveData, getData, removeData } from '@/plugins/storage'
import { storageDataPrefix } from '@/config/constant'
import wyUserApi from '@/utils/musicSdk/wy/user'

const COOKIE_KEY = storageDataPrefix.wyUserCookie

/**
 * 清洗Cookie字符串：移除多余空白、换行符、可能的 "cookie:" 前缀
 */
const sanitizeCookie = (cookie: string): string => {
  if (!cookie) return ''
  let c = cookie.trim()
  // 移除可能的 "cookie:" 前缀
  if (c.toLowerCase().startsWith('cookie:')) {
    c = c.substring(7).trim()
  }
  // 移除换行符和回车符
  c = c.replace(/[\r\n]+/g, '; ')
  // 合并多余的分号和空格
  c = c.replace(/;\s*;/g, '; ')
  return c.trim()
}

/**
 * [v25-fix] 从完整Cookie中提取网易云API必需的关键字段
 * 恢复v14.9逻辑：只保留 MUSIC_U 和 __csrf，去除多余字段避免API校验失败
 */
const extractEssentialCookie = (cookie: string): string => {
  const musicUMatch = cookie.match(/MUSIC_U=([^;]+)/)
  const csrfMatch = cookie.match(/__csrf=([^;]+)/)
  if (!musicUMatch) {
    // 没有 MUSIC_U，返回清洗后的原始cookie让上层报错
    return sanitizeCookie(cookie)
  }
  let essential = `MUSIC_U=${musicUMatch[1]}`
  if (csrfMatch) {
    essential += `; __csrf=${csrfMatch[1]}`
  }
  return essential
}

const getUserInfo = async(cookie: string) => {
  // 优先使用 getAccountInfo 接口（根据Cookie自动识别用户，无需uid）
  const result = await wyUserApi.getAccountInfo(cookie)
  if (result && result.code === 200 && result.profile) {
    state.userInfo = {
      uid: result.profile.userId,
      nickname: result.profile.nickname,
      avatarUrl: result.profile.avatarUrl,
      vipType: result.profile.vipType ?? 0,
    }
    console.log('[wyAction] getUserInfo 成功, uid:', result.profile.userId, 'nickname:', result.profile.nickname)
  } else {
    // 提供更详细的错误信息
    let msg = '获取用户信息失败'
    if (result?.code === 301 || result?.code === 302) {
      msg = 'Cookie已过期或无效，请重新获取'
    } else if (result?.code === 400) {
      msg = 'Cookie格式不正确，请检查是否包含MUSIC_U和__csrf'
    } else if (typeof result === 'string') {
      msg = 'API返回非JSON响应，Cookie可能无效或网络异常'
    } else if (result?.message) {
      msg = result.message
    } else if (result?.msg) {
      msg = result.msg
    }
    console.log('[wyAction] getUserInfo 失败, result:', JSON.stringify(result)?.substring(0, 500))
    throw new Error(msg)
  }
}

const login = async(cookie: string) => {
  // Cookie格式校验与清洗
  const sanitized = sanitizeCookie(cookie)
  if (!sanitized) {
    throw new Error('Cookie不能为空')
  }
  if (!sanitized.includes('=') || sanitized.length < 10) {
    throw new Error('Cookie格式不正确，请从浏览器复制完整Cookie字符串（包含多个 key=value 对）')
  }

  // [v25-fix] 提取关键字段，恢复v14.9的精简逻辑
  const essentialCookie = extractEssentialCookie(sanitized)

  console.log('[wyAction] login 开始, 原始Cookie长度:', sanitized.length, ', 精简后长度:', essentialCookie.length, '含MUSIC_U:', essentialCookie.includes('MUSIC_U'))

  if (!essentialCookie.includes('MUSIC_U')) {
    throw new Error('Cookie中缺少 MUSIC_U 字段，请先在浏览器中登录 music.163.com 后复制完整Cookie')
  }

  state.isLoading = true
  event.wyUser_changed()
  try {
    state.cookie = essentialCookie
    wyUserApi.setCookie(essentialCookie)
    await saveData(COOKIE_KEY, essentialCookie)
    await getUserInfo(essentialCookie)
    state.isLoggedIn = true
    event.wyUser_login()
    event.wyUser_changed()
  } catch (err) {
    state.isLoading = false
    state.isLoggedIn = false
    event.wyUser_changed()
    console.log('[wyAction] login 失败:', err?.message || err)
    throw err
  } finally {
    state.isLoading = false
  }
}

const logout = async() => {
  state.cookie = ''
  state.userInfo = null
  state.isLoggedIn = false
  state.isLoading = false
  state.playlists = []
  state.albums = []
  state.dailyRec = []
  wyUserApi.setCookie('')
  try {
    await removeData(COOKIE_KEY)
  } catch (e) {
    // ignore remove error
  }
  event.wyUser_logout()
  event.wyUser_changed()
  event.wyUser_playlists()
  event.wyUser_albums()
  event.wyUser_dailyRec()
}

const initFromCookie = async() => {
  try {
    const cookie = await getData<string>(COOKIE_KEY)
    if (cookie) {
      await login(cookie)
    }
  } catch (e) {
    // no saved cookie
  }
}

const fetchPlaylists = async() => {
  if (!state.cookie || !state.userInfo) return
  try {
    const result = await wyUserApi.getUserPlaylists(state.userInfo.uid, state.cookie)
    if (result && result.code === 200 && result.playlist) {
      state.playlists = result.playlist.map((item: any, index: number) => ({
        id: String(item.id),
        name: item.name ?? '',
        img: item.coverImgUrl ?? '',
        total: item.trackCount ?? 0,
        isMyLove: index === 0,
      }))
      event.wyUser_playlists()
    }
  } catch (e) {
    console.log('fetchPlaylists error:', e)
  }
}

const fetchAlbums = async() => {
  if (!state.cookie) return
  try {
    const result = await wyUserApi.getUserAlbums(state.cookie)
    if (result && result.code === 200 && result.data) {
      state.albums = result.data.map((item: any) => ({
        id: String(item.id),
        name: item.name ?? '',
        img: item.picUrl ?? '',
        artist: item.artist ?? (item.artists?.map?.((a: any) => a.name).join('、') ?? ''),
        size: item.size ?? 0,
      }))
      event.wyUser_albums()
    }
  } catch (e) {
    console.log('fetchAlbums error:', e)
  }
}

const fetchDailyRec = async() => {
  if (!state.cookie) return
  try {
    const result = await wyUserApi.getDailyRecommend(state.cookie)
    if (result && result.code === 200 && result.data) {
      state.dailyRec = result.data.dailySongs.map((item: any) => {
        const types: Array<{ type: string, size: string | null }> = []
        const _types: Record<string, { size: string | null }> = {}

        // Build types from privilege info if available
        const privilege = result.data.privileges?.find((p: any) => p.id === item.id)
        if (privilege) {
          if (privilege.maxBrLevel === 'hires') {
            types.push({ type: 'flac24bit', size: null })
            _types.flac24bit = { size: null }
          }
          if (privilege.maxbr >= 999000) {
            types.push({ type: 'flac', size: null })
            _types.flac = { size: null }
          }
          if (privilege.maxbr >= 320000) {
            types.push({ type: '320k', size: null })
            _types['320k'] = { size: null }
          }
        }
        if (types.length === 0) {
          types.push({ type: '128k', size: null })
          _types['128k'] = { size: null }
        }

        return {
          songmid: String(item.id),
          name: item.name ?? '',
          singer: item.ar?.map?.((a: any) => a.name).join('、') ?? '',
          interval: item.dt ? `${Math.floor(item.dt / 60000)}:${String(Math.floor((item.dt % 60000) / 1000)).padStart(2, '0')}` : '',
          albumName: item.al?.name ?? '',
          albumId: String(item.al?.id ?? ''),
          img: item.al?.picUrl ?? '',
          types,
          _types,
        }
      })
      event.wyUser_dailyRec()
    }
  } catch (e) {
    console.log('fetchDailyRec error:', e)
  }
}

const forceRefreshDailyRec = async() => {
  state.dailyRec = []
  event.wyUser_dailyRec()
  await fetchDailyRec()
}

export default {
  login,
  logout,
  initFromCookie,
  fetchPlaylists,
  fetchAlbums,
  fetchDailyRec,
  forceRefreshDailyRec,
}
