// 截取单个元素（用于设计稿局部评审）
// 用法：node tools/shot-el.cjs <html> <selector> <out.png> [dsf]
const puppeteer = require('puppeteer-core')

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'

;(async () => {
  const [file, selector, out, dsf] = process.argv.slice(2)
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: ['--allow-file-access-from-files', '--hide-scrollbars']
  })
  const page = await browser.newPage()
  await page.setViewport({ width: 1600, height: 1200, deviceScaleFactor: Number(dsf) || 2 })
  await page.goto('file:///' + file.replace(/\\/g, '/'), { waitUntil: 'networkidle0' })
  await new Promise(r => setTimeout(r, 1200))
  const el = await page.$(selector)
  if (!el) { console.error('not found: ' + selector); process.exit(2) }
  const box = await el.boundingBox()
  await page.screenshot({ path: out, clip: box })
  console.log(JSON.stringify(box))
  await browser.close()
})().catch(e => { console.error(e); process.exit(1) })
