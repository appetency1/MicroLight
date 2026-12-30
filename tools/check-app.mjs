// 小程序端静态自检：语法、引用、路径、遗留色值、禁用 API
// 用法：node tools/check-app.mjs
// 目的：这个工程没有构建脚本（uni-app CLI / HBuilderX 才能编译），
// 所以把能在命令行做的检查都做掉，至少保证不会因为低级错误打不开。

import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const APP = path.join(ROOT, 'uniapp', 'MicroLight')

const problems = []
const notes = []
const fail = (where, msg) => problems.push(`${where}：${msg}`)

// 设计系统之外的老色值：换掉了就说明还有旧样式残留
const LEGACY_COLORS = [
  '#F7F6F3', '#24231F', '#B4741B', '#3A3833', '#6B6960',
  '#9A978D', '#B0ADA3', '#FBF7F0', '#EFEDE6', '#E4E1D9', '#C4C1B7', '#C79A5A', '#B0745A'
]

function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    if (name === 'unpackage' || name === 'node_modules' || name === '.git') continue
    const full = path.join(dir, name)
    const st = fs.statSync(full)
    if (st.isDirectory()) walk(full, out)
    else out.push(full)
  }
  return out
}

const files = walk(APP)
const vueFiles = files.filter(f => f.endsWith('.vue'))
const jsFiles = files.filter(f => f.endsWith('.js') && !f.endsWith('.uni.promisify.adaptor.js'))

// 1) .vue 脚本语法
const tmpDir = path.join(ROOT, 'tools', '.check-tmp')
fs.mkdirSync(tmpDir, { recursive: true })
for (const f of vueFiles) {
  const src = fs.readFileSync(f, 'utf8')
  const m = src.match(/<script[^>]*>([\s\S]*?)<\/script>/)
  if (!m) { fail(rel(f), '没有 <script> 块'); continue }
  // App.vue 本来就没有 template，只有 script + style
  const isApp = path.basename(f) === 'App.vue'
  if (!isApp && !/<template>[\s\S]*<\/template>/.test(src)) { fail(rel(f), '没有 <template> 块') }
  if (!/<style>[\s\S]*<\/style>/.test(src)) { fail(rel(f), '没有 <style> 块') }
  const tmp = path.join(tmpDir, path.basename(f) + '.mjs')
  fs.writeFileSync(tmp, m[1])
  try {
    execFileSync(process.execPath, ['--check', tmp], { stdio: 'pipe' })
  } catch (e) {
    fail(rel(f), '脚本语法错误：' + String(e.stderr || e.message).split('\n').slice(0, 4).join(' '))
  }
  fs.unlinkSync(tmp)
}

// 2) common/*.js 语法
for (const f of jsFiles) {
  const tmp = path.join(tmpDir, path.basename(f) + '.mjs')
  fs.writeFileSync(tmp, fs.readFileSync(f, 'utf8'))
  try {
    execFileSync(process.execPath, ['--check', tmp], { stdio: 'pipe' })
  } catch (e) {
    fail(rel(f), '脚本语法错误：' + String(e.stderr || e.message).split('\n').slice(0, 4).join(' '))
  }
  fs.unlinkSync(tmp)
}
fs.rmSync(tmpDir, { recursive: true, force: true })

// 3) import 路径必须存在
for (const f of [...vueFiles, ...jsFiles]) {
  const src = fs.readFileSync(f, 'utf8')
  const re = /from\s+['"](\.[^'"]+)['"]/g
  let m
  while ((m = re.exec(src))) {
    const target = path.resolve(path.dirname(f), m[1])
    const ok = [target, target + '.vue', target + '.js', target + '.json']
      .some(p => fs.existsSync(p))
    if (!ok) fail(rel(f), `import 指向不存在的文件：${m[1]}`)
  }
}

// 4) pages.json 里每个页面都要有对应文件
const pagesJson = JSON.parse(fs.readFileSync(path.join(APP, 'pages.json'), 'utf8'))
for (const p of pagesJson.pages) {
  const vue = path.join(APP, p.path + '.vue')
  if (!fs.existsSync(vue)) fail('pages.json', `页面文件不存在：${p.path}.vue`)
  if (p.style && p.style.navigationStyle !== 'custom') {
    fail('pages.json', `${p.path} 没有设 navigationStyle: custom（会和自绘导航重复）`)
  }
}
notes.push(`页面数：${pagesJson.pages.length}`)

// 5) 遗留色值
for (const f of [...vueFiles, ...jsFiles]) {
  const src = fs.readFileSync(f, 'utf8')
  for (const c of LEGACY_COLORS) {
    if (src.toUpperCase().includes(c)) {
      const line = src.split(/\r?\n/).findIndex(l => l.toUpperCase().includes(c)) + 1
      fail(rel(f), `遗留旧色值 ${c}（第 ${line} 行）`)
    }
  }
}

// 6) 小程序里不存在的 API
for (const f of [...vueFiles, ...jsFiles]) {
  const src = fs.readFileSync(f, 'utf8')
  for (const bad of ['document.', 'window.', 'localStorage', 'sessionStorage', 'scrollIntoView']) {
    if (src.includes(bad)) fail(rel(f), `用了小程序没有的 API：${bad}`)
  }
}

// 7) 动效必须能落到终态：页面上出现 .rise-in 就必须有对应的 motion.enter
for (const f of vueFiles) {
  if (path.basename(f) === 'App.vue') continue   // App.vue 只定义样式类
  const src = fs.readFileSync(f, 'utf8')
  if (src.includes('rise-in') && !src.includes('motion.enter')) {
    fail(rel(f), '用了 .rise-in 但没有 motion.enter，元素会停在 opacity 0')
  }
}

function rel(f) {
  return path.relative(ROOT, f).replace(/\\/g, '/')
}

console.log('=== 微光小程序静态自检 ===')
notes.forEach(n => console.log('· ' + n))
if (problems.length) {
  console.log(`\n发现 ${problems.length} 个问题：`)
  problems.forEach(p => console.log('  ✗ ' + p))
  process.exit(1)
}
console.log('\n全部通过：脚本语法、import 路径、页面注册、遗留色值、禁用 API、动效终态。')
