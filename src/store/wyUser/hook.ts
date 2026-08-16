import { useEffect, useState } from 'react'
import { state } from './state'
import { event } from './event'
import type { UserInfo, PlaylistInfo, AlbumInfo, DailyRecSong } from './state'

export const useWyUserInfo = (): UserInfo | null => {
  const [value, update] = useState(state.userInfo)

  useEffect(() => {
    const handleUpdate = () => { update(state.userInfo) }
    event.on('wyUser_changed', handleUpdate)
    event.on('wyUser_login', handleUpdate)
    event.on('wyUser_logout', handleUpdate)
    return () => {
      event.off('wyUser_changed', handleUpdate)
      event.off('wyUser_login', handleUpdate)
      event.off('wyUser_logout', handleUpdate)
    }
  }, [])

  return value
}

export const useWyIsLoggedIn = (): boolean => {
  const [value, update] = useState(state.isLoggedIn)

  useEffect(() => {
    const handleUpdate = () => { update(state.isLoggedIn) }
    event.on('wyUser_changed', handleUpdate)
    event.on('wyUser_login', handleUpdate)
    event.on('wyUser_logout', handleUpdate)
    return () => {
      event.off('wyUser_changed', handleUpdate)
      event.off('wyUser_login', handleUpdate)
      event.off('wyUser_logout', handleUpdate)
    }
  }, [])

  return value
}

export const useWyIsLoading = (): boolean => {
  const [value, update] = useState(state.isLoading)

  useEffect(() => {
    const handleUpdate = () => { update(state.isLoading) }
    event.on('wyUser_changed', handleUpdate)
    return () => {
      event.off('wyUser_changed', handleUpdate)
    }
  }, [])

  return value
}

export const useWySubscribedPlaylists = (): PlaylistInfo[] => {
  const [value, update] = useState(state.playlists)

  useEffect(() => {
    const handleUpdate = () => { update([...state.playlists]) }
    event.on('wyUser_playlists', handleUpdate)
    return () => {
      event.off('wyUser_playlists', handleUpdate)
    }
  }, [])

  return value
}

export const useWySubscribedAlbums = (): AlbumInfo[] => {
  const [value, update] = useState(state.albums)

  useEffect(() => {
    const handleUpdate = () => { update([...state.albums]) }
    event.on('wyUser_albums', handleUpdate)
    return () => {
      event.off('wyUser_albums', handleUpdate)
    }
  }, [])

  return value
}

export const useWyDailyRec = (): DailyRecSong[] => {
  const [value, update] = useState(state.dailyRec)

  useEffect(() => {
    const handleUpdate = () => { update([...state.dailyRec]) }
    event.on('wyUser_dailyRec', handleUpdate)
    return () => {
      event.off('wyUser_dailyRec', handleUpdate)
    }
  }, [])

  return value
}
