// 设计稿截图与体检工具：逐屏截图 + 溢出/报错检查
// 用法：NODE_PATH=<node_modules> node tools/shot-design.cjs <html绝对路径> <输出目录>
const puppeteer = require('puppeteer-core')
const fs = require('fs')
const path = require('path')

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'

;(async () => {
  const [file, outDir] = process.argv.slice(2)
  if (!file || !outDir) {
    console.error('usage: node shot-design.cjs <file.html> <outDir>')
    process.exit(1)
  }
  fs.mkdirSync(outDir, { recursive: true })

  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: ['--allow-file-access-from-files', '--hide-scrollbars', '--font-render-hinting=none']
  })
  const page = await browser.newPage()
  const errors = []
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()) })
  page.on('pageerror', e => errors.push('pageerror: ' + e.message))
  page.on('requestfailed', r => errors.push('requestfailed: ' + r.url()))

  await page.setViewport({ width: 1600, height: 1200, deviceScaleFactor: 2 })
  const url = 'file:///' + file.replace(/\\/g, '/')
  await page.goto(url, { waitUntil: 'networkidle0' })
  await new Promise(r => setTimeout(r, 1200))

  const info = await page.evaluate(() => {
    const phones = [...document.querySelectorAll('.phone')]
    return {
      title: document.title,
      docW: document.documentElement.scrollWidth,
      winW: innerWidth,
      bodyFont: getComputedStyle(document.body).fontFamily,
      phones: phones.map((p, i) => {
        const r = p.getBoundingClientRect()
        const scroller = p.querySelector('.screen') || p
        const cap = p.nextElementSibling
        return {
          n: i + 1,
          w: Math.round(r.width),
          h: Math.round(r.height),
          scrollH: scroller.scrollHeight,
          clientH: scroller.clientHeight,
          caption: cap ? cap.innerText.replace(/\s+/g, ' ').slice(0, 40) : ''
        }
      })
    }
  })

  const els = await page.$$('.phone')
  for (let i = 0; i < els.length; i++) {
    const box = await els[i].boundingBox()
    if (!box) continue
    await page.screenshot({
      path: path.join(outDir, `s${String(i + 1).padStart(2, '0')}.png`),
      clip: box
    })
  }

  fs.writeFileSync(path.join(outDir, '_report.json'), JSON.stringify({ info, errors }, null, 2))
  console.log(JSON.stringify({ info, errors }, null, 2))
  await browser.close()
})().catch(e => { console.error(e); process.exit(1) })
