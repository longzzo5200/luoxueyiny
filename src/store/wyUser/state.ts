export interface UserInfo {
  uid: number
  nickname: string
  avatarUrl: string
  vipType: number
}

export interface PlaylistInfo {
  id: string
  name: string
  img: string
  total: number
  isMyLove?: boolean
}

export interface AlbumInfo {
  id: string
  name: string
  img: string
  artist: string
  size: number
}

export interface DailyRecSong {
  songmid: string
  name: string
  singer: string
  interval: string
  albumName: string
  albumId: string
  img: string
  types: Array<{ type: string, size: string | null }>
  _types: Record<string, { size: string | null }>
}

interface InitState {
  cookie: string
  userInfo: UserInfo | null
  isLoggedIn: boolean
  isLoading: boolean
  playlists: PlaylistInfo[]
  albums: AlbumInfo[]
  dailyRec: DailyRecSong[]
}

const state: InitState = {
  cookie: '',
  userInfo: null,
  isLoggedIn: false,
  isLoading: false,
  playlists: [],
  albums: [],
  dailyRec: [],
}

export {
  state,
}
