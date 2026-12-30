// 全局配置
// 【注意】本地自用可以直接把 key 填在这里；一旦要给别人用，必须挪到后端，
// 因为 APK 反编译后 key 是明文可见的。

export const CONFIG = {
  // DeepSeek
  baseUrl: 'https://api.deepseek.com',
  model: 'deepseek-chat',
  apiKey: '', // 密钥不入库：本地调试请填入自己的 DeepSeek Key，或配置 proxyUrl

  // 后端代理（预留）。填了它，key 就不再进客户端：
  // App 只把证据包发给你的服务器，服务器再拿去调 DeepSeek。
  // 形如：'https://your-domain.com/api/analyze'
  proxyUrl: '',
  temperature: 0.6,
  maxTokens: 1000,
  timeout: 8000,

  // 产品
  appName: '微光',
  version: '0.1.0',
  // 结果页第一段只到"族"这一层，这句文案不许删
  disclaimer: '这不是对你的定论，只是几个值得你进一步探索的方向。',
  scopeNote: '这次的问题是根据你的回答一路收窄下来的，它能告诉你在哪些岗位上摩擦更小，不能告诉你能不能做好。',
  attribution: '本产品使用 O*NET 数据库信息，由美国劳工部就业与培训管理局（USDOL/ETA）提供，依 CC BY 4.0 许可使用。USDOL/ETA 未对本产品的修改作出认可、背书或测试。'
}

export const STORAGE_KEYS = {
  session: 'ml_session',
  progress: 'ml_progress',
  result: 'ml_last_result',
  verify: 'ml_verify',
  evidence: 'ml_evidence'
}
