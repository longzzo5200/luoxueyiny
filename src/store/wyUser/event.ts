import Event from '@/event/Event'


class WyUserEvent extends Event {
  wyUser_changed() {
    this.emit('wyUser_changed')
  }
  wyUser_login() {
    this.emit('wyUser_login')
  }
  wyUser_logout() {
    this.emit('wyUser_logout')
  }
  wyUser_playlists() {
    this.emit('wyUser_playlists')
  }
  wyUser_albums() {
    this.emit('wyUser_albums')
  }
  wyUser_dailyRec() {
    this.emit('wyUser_dailyRec')
  }
}


type EventMethods = Omit<EventType, keyof Event>


declare class EventType extends WyUserEvent {
  on<K extends keyof EventMethods>(event: K, listener: EventMethods[K]): any
  off<K extends keyof EventMethods>(event: K, listener: EventMethods[K]): any
}

type WyUserEventTypes = Omit<EventType, keyof Omit<Event, 'on' | 'off'>>


export const event: WyUserEventTypes = new WyUserEvent()
