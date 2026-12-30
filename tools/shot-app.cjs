// 小程序页面截图：配合 tools/preview 的 vite 服务用
// 用法：先起 vite（见 tools/preview/README.md），再跑
//   NODE_PATH=<托管 node workspace>/node_modules node tools/shot-app.cjs
const puppeteer = require('puppeteer-core')
const fs = require('fs')
const path = require('path')
const OUT = process.argv[2] || 'D:/AI Code/MicroLight/design/app-preview'
const PAGES = [
  ['01-home', 'index', {}],
  ['02-quiz', 'quiz', {}],
  ['03-result', 'result', { from: 'history' }],
  ['04-detail', 'detail', { job: '数据分析师' }],
  ['05-verify', 'verify', { job: '数据分析师' }],
  ['06-mine', 'mine', {}]
]
;(async () => {
  fs.mkdirSync(OUT, { recursive: true })
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--hide-scrollbars'] })
  const pg = await b.newPage()
  await pg.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 })
  const errs = []
  pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()) })
  pg.on('pageerror', e => errs.push('pageerror: ' + e.message))
  for (const [name, page, opts] of PAGES) {
    const q = '?page=' + page + (Object.keys(opts).length ? '&opts=' + encodeURIComponent(JSON.stringify(opts)) : '')
    await pg.goto('http://localhost:5178/' + q, { waitUntil: 'networkidle0' })
    await new Promise(r => setTimeout(r, 900))
    await pg.screenshot({ path: path.join(OUT, name + '.png') })
    const info = await pg.evaluate(() => {
      const app = document.getElementById('app')
      return { h: document.body.scrollHeight, w: document.body.scrollWidth, text: (app.innerText || '').slice(0, 60) }
    })
    console.log(name, JSON.stringify(info))
  }
  console.log('ERRORS:', JSON.stringify(errs.slice(0, 10)))
  await b.close()
})().catch(e => { console.error(e); process.exit(1) })
