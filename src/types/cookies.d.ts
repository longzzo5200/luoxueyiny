// [v31] @react-native-cookies/cookies 类型声明
declare module '@react-native-cookies/cookies' {
  interface Cookie {
    name: string
    value: string
    path?: string
    domain?: string
    version?: string
    expires?: string
  }
  
  interface Cookies {
    [key: string]: Cookie
  }
  
  const CookieManager: {
    get(url: string): Promise<Cookies>
    set(url: string, cookie: Cookie): Promise<boolean>
    clearAll(): Promise<boolean>
  }
  
  export default CookieManager
}
