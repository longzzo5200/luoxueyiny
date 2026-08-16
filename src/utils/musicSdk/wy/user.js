import { weapi } from './utils/crypto'
import { httpFetch } from '../../request'
import { formatPlayTime, sizeFormate, formatPlayCount } from '../../index'

// 优化网易云图片分辨率
function getHighResPicUrl(url) {
  if (!url) return ''
  if (url.includes('?param=')) return url
  return url + '?param=500y500'
}

const WY_USER_COOKIE_KEY = 'wy_user_cookie'

const defaultHeaders = {
  'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/60.0.3112.90 Safari/537.36',
  Referer: 'https://music.163.com',
  Origin: 'https://music.163.com',
}

/**
 * 清洗Cookie字符串：移除多余空白、换行符、可能的 "cookie:" 前缀，
 * 确保分号后有空格分隔，去除两端引号
 */
const sanitizeCookie = (cookie) => {
  if (!cookie) return ''
  let c = cookie.trim()
  // 移除可能的 "cookie:" 前缀（浏览器DevTools复制时可能带入）
  if (c.toLowerCase().startsWith('cookie:')) {
    c = c.substring(7).trim()
  }
  // 移除换行符和回车符
  c = c.replace(/[\r\n]+/g, '; ')
  // 合并多余的分号和空格
  c = c.replace(/;\s*;/g, '; ')
  // 移除MUSIC_U等值两端可能的多余引号
  c = c.replace(/(MUSIC_U|__csrf|NMTID|os|appver)\s*=\s*["']([^"']+)["']/g, '$1=$2')
  return c.trim()
}

export default {
  _cookie: '',

  setCookie(cookie) {
    this._cookie = sanitizeCookie(cookie)
  },

  getCookie() {
    return this._cookie
  },

  // 获取当前登录用户账号信息（根据Cookie自动识别用户，无需uid）
  // 使用 weapi 加密 POST 请求，与网易云API规范一致
  async getAccountInfo(cookie) {
    cookie = sanitizeCookie(cookie || this._cookie)
    if (!cookie) throw new Error('Cookie为空，无法获取账号信息')

    // [v24] 从Cookie中提取csrf_token，如果没有则自动生成一个空的
    const csrfMatch = cookie.match(/__csrf=([^;]+)/)
    const csrfToken = csrfMatch ? csrfMatch[1] : ''

    console.log('[wyUser] getAccountInfo 请求, Cookie长度:', cookie.length, '含MUSIC_U:', cookie.includes('MUSIC_U'), '含__csrf:', !!csrfToken)

    // 使用 weapi 加密 POST 请求，与网易云标准一致
    const url = csrfToken
      ? `https://music.163.com/weapi/w/nuser/account/get?csrf_token=${csrfToken}`
      : 'https://music.163.com/weapi/w/nuser/account/get'

    const requestObj = httpFetch(url, {
      method: 'post',
      headers: {
        ...defaultHeaders,
        Cookie: cookie,
      },
      form: weapi({ csrf_token: csrfToken }),
    })
    const { statusCode, body } = await requestObj.promise

    console.log('[wyUser] getAccountInfo 响应, statusCode:', statusCode, 'bodyType:', typeof body, 'bodyCode:', body?.code)

    if (statusCode !== 200) {
      throw new Error(`获取账号信息请求失败, HTTP状态码: ${statusCode}`)
    }

    // 检查响应是否为有效JSON对象（而非HTML重定向页面）
    if (typeof body === 'string') {
      console.log('[wyUser] getAccountInfo 返回非JSON响应, 前200字符:', body.substring(0, 200))
      throw new Error('API返回非JSON响应，可能Cookie无效或接口被重定向，请检查Cookie是否正确')
    }

    if (!body || typeof body !== 'object') {
      throw new Error('API返回空响应，请检查网络连接')
    }

    return body
  },

  // 获取用户信息（需要已知uid，保留向后兼容）
  async getUserInfo(cookie) {
    cookie = sanitizeCookie(cookie || this._cookie)
    const requestObj = httpFetch('https://music.163.com/weapi/v1/user/info', {
      method: 'post',
      headers: {
        ...defaultHeaders,
        Cookie: cookie,
      },
      form: weapi({ uid: 0 }),
    })
    const { statusCode, body } = await requestObj.promise
    if (statusCode !== 200) throw new Error(`获取用户信息请求失败, HTTP状态码: ${statusCode}`)
    return body
  },

  // 获取用户歌单
  async getUserPlaylists(uid, cookie) {
    cookie = sanitizeCookie(cookie || this._cookie)
    const requestObj = httpFetch('https://music.163.com/weapi/user/playlist', {
      method: 'post',
      headers: {
        ...defaultHeaders,
        Cookie: cookie,
      },
      form: weapi({
        uid,
        limit: 100,
        offset: 0,
      }),
    })
    const { statusCode, body } = await requestObj.promise
    if (statusCode !== 200) throw new Error(`获取用户歌单请求失败, HTTP状态码: ${statusCode}`)
    if (typeof body === 'string') {
      console.log('[wyUser] getUserPlaylists 返回非JSON响应')
      throw new Error('获取歌单返回非JSON响应，Cookie可能已过期')
    }
    return body
  },

  // 获取收藏专辑
  async getUserAlbums(cookie) {
    cookie = sanitizeCookie(cookie || this._cookie)
    const requestObj = httpFetch('https://music.163.com/weapi/album/sublist', {
      method: 'post',
      headers: {
        ...defaultHeaders,
        Cookie: cookie,
      },
      form: weapi({
        limit: 100,
        offset: 0,
        total: true,
      }),
    })
    const { statusCode, body } = await requestObj.promise
    if (statusCode !== 200) throw new Error(`获取收藏专辑请求失败, HTTP状态码: ${statusCode}`)
    return body
  },

  // 获取每日推荐歌曲
  async getDailyRecommend(cookie) {
    cookie = sanitizeCookie(cookie || this._cookie)
    const requestObj = httpFetch('https://music.163.com/weapi/v1/discover/recommend/songs', {
      method: 'post',
      headers: {
        ...defaultHeaders,
        Cookie: cookie,
      },
      form: weapi({}),
    })
    const { statusCode, body } = await requestObj.promise
    if (statusCode !== 200) throw new Error(`获取每日推荐请求失败, HTTP状态码: ${statusCode}`)
    return body
  },

  // 获取推荐歌单（Discover 页面使用）
  async getRecommendPlaylists(limit, cookie) {
    limit = limit || 30
    cookie = sanitizeCookie(cookie || this._cookie)
    const requestObj = httpFetch('https://music.163.com/weapi/v1/discover/recommend/resource', {
      method: 'post',
      headers: {
        ...defaultHeaders,
        Cookie: cookie,
      },
      form: weapi({}),
    })
    const { statusCode, body } = await requestObj.promise
    if (statusCode !== 200) throw new Error(`获取推荐歌单请求失败, HTTP状态码: ${statusCode}`)
    if (!body || typeof body === 'string' || body.code !== 200 || !body.recommend) {
      if (typeof body === 'string') {
        console.log('[wyUser] getRecommendPlaylists 返回非JSON响应')
      } else if (body?.code) {
        console.log('[wyUser] getRecommendPlaylists 返回错误码:', body.code, body.message || body.msg || '')
      }
      return { list: [], total: 0 }
    }
    return {
      list: body.recommend.slice(0, limit).map(item => ({
        id: String(item.id),
        name: item.name ?? '',
        img: getHighResPicUrl(item.picUrl ?? item.coverImgUrl ?? ''),
        play_count: item.playcount != null ? formatPlayCount(item.playcount) : (item.playCount != null ? formatPlayCount(item.playCount) : ''),
        total: item.trackCount ?? 0,
        desc: item.copywriter ?? '',
        author: item.creator?.nickname ?? '',
        source: 'wy',
      })),
      total: body.recommend.length,
    }
  },

  // 获取歌曲详情（用于获取音质信息）
  async getSongDetail(ids, cookie) {
    cookie = sanitizeCookie(cookie || this._cookie)
    const requestObj = httpFetch('https://music.163.com/weapi/v3/song/detail', {
      method: 'post',
      headers: {
        ...defaultHeaders,
        Cookie: cookie,
      },
      form: weapi({
        c: '[' + ids.map(id => ('{"id":' + id + '}')).join(',') + ']',
        ids: '[' + ids.join(',') + ']',
      }),
    })
    const { statusCode, body } = await requestObj.promise
    if (statusCode !== 200) throw new Error(`获取歌曲详情请求失败, HTTP状态码: ${statusCode}`)
    return body
  },
}
