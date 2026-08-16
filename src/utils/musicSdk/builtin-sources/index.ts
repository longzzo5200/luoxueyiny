export interface BuiltinSource {
  key: string
  name: string
  assetPath: string
}
export const builtinSources: BuiltinSource[] = [
  { key: 'dujia',   name: '独家音源 v4.0',     assetPath: 'script/builtin-dujia.js' },
  { key: 'sixyin',  name: '六音音源 v1.2.1',   assetPath: 'script/builtin-sixyin.js' },
  { key: 'qdy',     name: '秋道映音源',         assetPath: 'script/builtin-qdy.js' },
  { key: 'flower',  name: '野花音源',           assetPath: 'script/builtin-flower.js' },
  { key: 'grass',   name: '野草音源',           assetPath: 'script/builtin-grass.js' },
  { key: 'huibq',   name: 'Huibq 音源 v1.2.0',  assetPath: 'script/builtin-huibq.js' },
  { key: 'ikun',    name: 'ikun 音源 v22',      assetPath: 'script/builtin-ikun.js' },
  { key: 'juhe',    name: '聚合 API 音源',       assetPath: 'script/builtin-juhe.js' },
]
export const DEFAULT_SOURCE_KEY = 'dujia'
