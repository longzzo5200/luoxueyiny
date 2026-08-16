// Pure JS base64 implementation (replaces react-native-quick-base64)
const base64chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

export function btoa(input: string): string {
  let result = ''
  let i = 0
  while (i < input.length) {
    const a = input.charCodeAt(i++)
    const b = i < input.length ? input.charCodeAt(i++) : 0
    const c = i < input.length ? input.charCodeAt(i++) : 0
    const triplet = (a << 16) | (b << 8) | c
    result += base64chars[(triplet >> 18) & 0x3F]
    result += base64chars[(triplet >> 12) & 0x3F]
    result += base64chars[(triplet >> 6) & 0x3F]
    result += base64chars[triplet & 0x3F]
  }
  const mod = input.length % 3
  if (mod === 1) {
    result = result.slice(0, -2) + '=='
  } else if (mod === 2) {
    result = result.slice(0, -1) + '='
  }
  return result
}
