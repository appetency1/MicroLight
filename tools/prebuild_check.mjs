// APK 打包前置检查：云打包会因为这些项直接失败，提前拦住
// 运行：node tools/prebuild_check.mjs

import fs from 'fs'
import path from 'path'

const ROOT = path.resolve('uniapp/MicroLight')
const KEYSTORE = path.resolve('certs/microlight.keystore')

let errs = []
let warns = []
let ok = []

function rel(p) { return path.relative(ROOT, p) }

function readJson(p) {
  const raw = fs.readFileSync(p, 'utf8')
  return JSON.parse(raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, ''))
}

// ---------- manifest ----------
const mfPath = path.join(ROOT, 'manifest.json')
if (!fs.existsSync(mfPath)) {
  errs.push('manifest.json 不存在')
} else {
  let mf
  try { mf = readJson(mfPath) } catch (e) { errs.push('manifest.json 解析失败：' + e.message) }

  if (mf) {
    // AppID
    if (!mf.appid) errs.push('appid 为空 → HBuilderX 里点「重新获取」')
    else if (!/^__UNI__[0-9A-Fa-f]{7,}$/.test(mf.appid)) warns.push(`appid 格式可疑：${mf.appid}`)
    else ok.push(`AppID 已配置（${mf.appid}）`)

    if (!mf.name) errs.push('应用名称 name 为空')
    else ok.push(`应用名：${mf.name}`)

    if (!mf.versionName) errs.push('versionName 为空')
    if (!mf.versionCode) errs.push('versionCode 为空')
    if (mf.vueVersion !== '3') warns.push(`vueVersion=${mf.vueVersion}，代码按 Vue3 写的`)

    const and = (((mf['app-plus'] || {}).distribute) || {}).android || {}
    if (!and.packagename) errs.push('Android 包名未设置 → 云打包会失败')
    else if (!/^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/.test(and.packagename)) errs.push(`包名格式不合规：${and.packagename}`)
    else ok.push(`包名：${and.packagename}`)

    if (!and.minSdkVersion) warns.push('minSdkVersion 未设置')
    if (!and.targetSdkVersion) warns.push('targetSdkVersion 未设置')
    else if (and.targetSdkVersion < 31) warns.push(`targetSdkVersion=${and.targetSdkVersion}，应用商店/系统兼容性可能受限`)

    // 图标
    const icons = and.icons || {}
    if (!Object.keys(icons).length) warns.push('未配置 Android 图标，会用默认 uni-app 图标')
    else {
      let missing = 0
      for (const [k, v] of Object.entries(icons)) {
        const f = path.join(ROOT, v)
        if (!fs.existsSync(f)) { errs.push(`图标 ${k} 指向的文件不存在：${v}`); missing++ }
      }
      if (!missing) ok.push(`Android 图标 ${Object.keys(icons).length} 档齐全`)
    }

    // 权限
    const perms = and.permissions || []
    ok.push(`Android 权限 ${perms.length} 项`)
    const risky = perms.filter(p => /CAMERA|READ_PHONE_STATE|READ_LOGS|CONTACTS|LOCATION|GET_ACCOUNTS/.test(p))
    if (risky.length) warns.push(`包含敏感权限 ${risky.length} 项，个人自用建议删掉`)
    if (!perms.some(p => /INTERNET/.test(p))) errs.push('缺少 INTERNET 权限，AI 分析会请求失败')
  }
}

// ---------- pages ----------
const pjPath = path.join(ROOT, 'pages.json')
if (!fs.existsSync(pjPath)) errs.push('pages.json 不存在')
else {
  try {
    const pj = readJson(pjPath)
    const pages = (pj.pages || [])
    ok.push(`pages.json 共 ${pages.length} 个页面`)
    for (const p of pages) {
      if (!fs.existsSync(path.join(ROOT, p.path + '.vue'))) errs.push(`页面文件缺失：${p.path}.vue`)
    }
  } catch (e) {
    errs.push('pages.json 解析失败：' + e.message)
  }
}

// ---------- 运行必需 ----------
for (const f of ['App.vue', 'main.js']) {
  if (!fs.existsSync(path.join(ROOT, f))) errs.push(`缺少 ${f}`)
}

// ---------- key / 证书 ----------
const cfg = path.join(ROOT, 'common/config.js')
if (fs.existsSync(cfg)) {
  const s = fs.readFileSync(cfg, 'utf8')
  const m = s.match(/apiKey:\s*['"]([^'"]*)['"]/)
  const key = m ? m[1] : ''
  if (!key) warns.push('apiKey 为空：APK 能装，但结果页走模板文案，没有 AI 分析')
  else ok.push(`DeepSeek key 已填（长度 ${key.length}，明文在源码里）`)
}

if (fs.existsSync(KEYSTORE)) {
  ok.push(`签名证书存在：${path.relative(process.cwd(), KEYSTORE)}`)
} else {
  warns.push('未找到 certs/microlight.keystore，云打包时需用公共测试证书或自备证书')
}

// ---------- 输出 ----------
console.log('\n=== APK 打包前置检查 ===\n')
if (errs.length) {
  console.log('[阻塞项] 不修好打不了包')
  errs.forEach(e => console.log('  ✗ ' + e))
  console.log('')
}
if (warns.length) {
  console.log('[提醒] 不阻塞，但值得看')
  warns.forEach(w => console.log('  ! ' + w))
  console.log('')
}
console.log('[已就绪]')
ok.forEach(o => console.log('  ✓ ' + o))
console.log(`\n结论：${errs.length ? '有 ' + errs.length + ' 个阻塞项' : '可以打包'}\n`)
process.exit(errs.length ? 1 : 0)
