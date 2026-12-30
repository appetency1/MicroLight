// 项目静态检查：导入是否 resolvable、导出名是否存在、pages.json 路径是否对得上
// 运行：node tools/check_project.mjs

import fs from 'fs'
import path from 'path'
import os from 'os'
import { execFileSync } from 'child_process'

const ROOT = path.resolve('uniapp/MicroLight')
let errors = []
let warns = []
let info = []

function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name)
    const st = fs.statSync(p)
    if (st.isDirectory()) {
      if (name === 'node_modules' || name === 'unpackage') continue
      walk(p, out)
    } else if (/\.(js|vue)$/.test(name)) {
      out.push(p)
    }
  }
  return out
}

function scriptOf(file) {
  const src = fs.readFileSync(file, 'utf8')
  if (!file.endsWith('.vue')) return src
  const m = src.match(/<script[^>]*>([\s\S]*?)<\/script>/)
  return m ? m[1] : ''
}

function exportsOf(file) {
  const src = fs.readFileSync(file, 'utf8')
  const names = new Set()
  const re = /export\s+(?:async\s+)?(?:const|let|var|function|class)\s+([A-Za-z0-9_$]+)/g
  let m
  while ((m = re.exec(src))) names.add(m[1])
  const re2 = /export\s*\{([^}]+)\}/g
  while ((m = re2.exec(src))) {
    m[1].split(',').forEach(s => {
      const n = s.trim().split(/\s+as\s+/).pop().trim()
      if (n) names.add(n)
    })
  }
  return names
}

// 1. 必需文件
const required = ['manifest.json', 'pages.json', 'App.vue', 'main.js']
for (const f of required) {
  if (!fs.existsSync(path.join(ROOT, f))) errors.push(`缺少必需文件 ${f}`)
}
for (const f of ['uni.scss', 'static']) {
  if (!fs.existsSync(path.join(ROOT, f))) warns.push(`缺少 ${f}（HBuilderX 默认模板会带，建议补上避免平台差异）`)
}

// 2. pages.json 路径
let pagesJson = null
try {
  pagesJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'pages.json'), 'utf8'))
} catch (e) {
  errors.push('pages.json 不是合法 JSON：' + e.message)
}
if (pagesJson) {
  const routes = new Set()
  for (const p of pagesJson.pages || []) {
    routes.add('/' + p.path)
    const f = path.join(ROOT, p.path + '.vue')
    if (!fs.existsSync(f)) errors.push(`pages.json 声明的页面不存在：${p.path}.vue`)
  }
  // 检查代码里跳转的 url 是否都在 pages.json 里
  for (const file of walk(ROOT)) {
    const s = scriptOf(file)
    const re = /url:\s*['"`](\/[^'"`?]+)/g
    let m
    while ((m = re.exec(s))) {
      if (!routes.has(m[1])) errors.push(`${path.relative(ROOT, file)} 跳转到未注册页面 ${m[1]}`)
    }
  }
}

// 3. import 解析
const exportCache = new Map()
for (const file of walk(ROOT)) {
  const s = scriptOf(file)
  const re = /import\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"]/g
  let m
  while ((m = re.exec(s))) {
    const names = m[1].split(',').map(x => x.trim().split(/\s+as\s+/)[0].trim()).filter(Boolean)
    const spec = m[2]
    if (!spec.startsWith('.')) continue

    let target = path.resolve(path.dirname(file), spec)
    if (!fs.existsSync(target) && fs.existsSync(target + '.js')) target += '.js'
    if (!fs.existsSync(target)) {
      errors.push(`${path.relative(ROOT, file)} 引用了不存在的模块 ${spec}`)
      continue
    }
    if (!exportCache.has(target)) exportCache.set(target, exportsOf(target))
    const ex = exportCache.get(target)
    for (const n of names) {
      if (!ex.has(n)) errors.push(`${path.relative(ROOT, file)} 从 ${spec} 导入的 ${n} 不存在`)
    }
  }
}

// 3.5 语法检查：把每个 script 块写成临时 .mjs 交给 node --check
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mlcheck-'))
let ti = 0
for (const file of walk(ROOT)) {
  const code = scriptOf(file)
  if (!code.trim()) continue
  const tmp = path.join(tmpDir, `c${ti++}.mjs`)
  fs.writeFileSync(tmp, code)
  try {
    execFileSync(process.execPath, ['--check', tmp], { stdio: 'pipe' })
  } catch (e) {
    const msg = String(e.stderr || e.message).split('\n').slice(0, 4).join(' ')
    errors.push(`${path.relative(ROOT, file)} 语法错误：${msg}`)
  }
}
fs.rmSync(tmpDir, { recursive: true, force: true })

// 3.6 模板事件绑定检查：@tap="xxx" / @click="xxx(...)" 的处理函数必须存在
for (const file of walk(ROOT)) {
  if (!file.endsWith('.vue')) continue
  const src = fs.readFileSync(file, 'utf8')
  const tpl = src.slice(0, src.indexOf('<script'))
  const code = scriptOf(file)
  const members = new Set()
  let mm
  const mre = /^\s{2,8}([A-Za-z_$][\w$]*)\s*\(/gm
  while ((mm = mre.exec(code))) members.add(mm[1])
  const kre = /^\s{2,8}([A-Za-z_$][\w$]*)\s*:/gm
  while ((mm = kre.exec(code))) members.add(mm[1])

  // 只校验「纯方法名」和「方法名(...)」两种写法；赋值表达式等交给 Vue 编译期处理
  const hre = /@(?:tap|click)="([^"]+)"/g
  while ((mm = hre.exec(tpl))) {
    const expr = mm[1].trim()
    const call = expr.match(/^([A-Za-z_$][\w$]*)\s*\(/)
    const bare = expr.match(/^([A-Za-z_$][\w$]*)$/)
    const name = call ? call[1] : bare ? bare[1] : null
    if (name && !members.has(name)) {
      errors.push(`${path.relative(ROOT, file)} 模板绑定了不存在的方法 ${name}`)
    }
  }
}

// 4. 常见风险点
for (const file of walk(ROOT)) {
  const src = fs.readFileSync(file, 'utf8')
  const rel = path.relative(ROOT, file)
  if (/<template v-(if|else|for)/.test(src)) {
    warns.push(`${rel} 用了 <template v-if>，App 端更稳妥的写法是 <block>`)
  }
  if (/position:\s*fixed/.test(src) && !/env\(safe-area-inset/.test(src)) {
    warns.push(`${rel} 有 fixed 定位但没有处理安全区`)
  }
  if (src.includes('apiKey') && /['"][A-Za-z0-9_-]{20,}['"]/.test(src) && file.endsWith('config.js')) {
    warns.push(`${rel} 里似乎填了真实 key，提交前务必清空`)
  }
}

console.log('\n=== 检查结果 ===')
if (errors.length) {
  console.log('\n[错误]')
  errors.forEach(e => console.log('  ✗ ' + e))
} else {
  console.log('\n[错误] 无')
}
if (warns.length) {
  console.log('\n[提醒]')
  warns.forEach(w => console.log('  ! ' + w))
} else {
  console.log('\n[提醒] 无')
}

const fileCount = walk(ROOT).length
console.log(`\n扫描 ${fileCount} 个文件，${errors.length} 个错误，${warns.length} 个提醒\n`)
process.exit(errors.length ? 1 : 0)
