/**
 * 微光 MicroLight · 界面设计稿 v0 视觉证据截图
 * 用法：NODE_PATH=<node_modules> node tools/qa-shots.cjs <html> <outDir>
 * 所有 clip 均在 scrollTo(0,0) 之后按 viewport 坐标截取，避免坐标错位。
 */
const puppeteer = require('puppeteer-core')
const fs = require('fs')
const path = require('path')
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'

const [file, outDir] = process.argv.slice(2)
fs.mkdirSync(outDir, { recursive: true })
const URL = 'file:///' + encodeURI(file.replace(/\\/g, '/'))
const sleep = ms => new Promise(r => setTimeout(r, ms))

;(async () => {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: ['--allow-file-access-from-files', '--hide-scrollbars', '--font-render-hinting=none']
  })
  const page = await browser.newPage()
  await page.setViewport({ width: 1600, height: 1200, deviceScaleFactor: 3 })
  await page.goto(URL, { waitUntil: 'networkidle0' })
  await sleep(1800)

  const shot = async (sel, name, pad = 8, w = null, h = null) => {
    await page.evaluate(() => window.scrollTo(0, 0))
    await sleep(60)
    const box = await page.evaluate(sel => {
      const el = document.querySelector(sel)
      if (!el) { return null }
      const r = el.getBoundingClientRect()
      return { x: r.x, y: r.y, w: r.width, h: r.height }
    }, sel)
    if (!box) { console.log('missing', sel); return }
    const clip = {
      x: Math.max(0, box.x - pad),
      y: Math.max(0, box.y - pad),
      width: w || box.w + pad * 2,
      height: h || box.h + pad * 2
    }
    await page.screenshot({ path: path.join(outDir, name), clip })
    console.log('ok', name, JSON.stringify(clip))
  }

  // 1. S7 顶部导航与 veil 的关系
  await shot('[data-screen="S7"] .screen--detail', 'S7-top.png', 0, null, 140)
  // 2. 四个舞台终态（整体）
  await page.evaluate(() => document.querySelectorAll('[data-play]').forEach(b => b.click()))
  await sleep(1600)
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.evaluate(() => document.querySelector('#lab').scrollIntoView({ block: 'start' }))
  await sleep(200)
  const labBox = await page.evaluate(() => {
    const r = document.querySelector('#lab').getBoundingClientRect()
    return { x: r.x, y: r.y, w: r.width, h: r.height }
  })
  await page.screenshot({
    path: path.join(outDir, 'lab-terminal.png'),
    clip: { x: labBox.x, y: Math.max(0, labBox.y), width: labBox.w, height: Math.min(labBox.h, 400) }
  })
  // 3. 舞台 1 终态（旧题隐藏后）
  await page.evaluate(() => window.scrollTo(0, 0))
  await sleep(100)
  await shot('[data-demo="swap"] .stage-box', 'stage1-terminal.png')
  // 4. 游标 300ms
  await page.evaluate(() => document.querySelector('[data-play="reveal"]').click())
  await sleep(300)
  await page.evaluate(() => window.scrollTo(0, 0))
  const rb = await page.evaluate(() => {
    const r = document.querySelector('[data-demo="reveal"] .ruler').getBoundingClientRect()
    return { x: r.x, y: r.y, w: r.width, h: r.height }
  })
  await page.screenshot({
    path: path.join(outDir, 'ruler-300ms.png'),
    clip: { x: rb.x - 8, y: rb.y - 10, width: rb.w + 16, height: rb.h + 20 }
  })
  console.log('ok ruler-300ms.png')
  await sleep(1200)
  const rb2 = rb
  await page.screenshot({
    path: path.join(outDir, 'ruler-done.png'),
    clip: { x: rb2.x - 8, y: rb2.y - 10, width: rb2.w + 16, height: rb2.h + 20 }
  })

  // 5. 焦点态：Tab 到重播按钮
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.evaluate(() => { document.body.focus() })
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab')
    const hit = await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-play'))
    if (hit) { break }
  }
  const fbox = await page.evaluate(() => {
    const r = document.activeElement.getBoundingClientRect()
    return { x: r.x, y: r.y, w: r.width, h: r.height, el: document.activeElement.outerHTML.slice(0, 80) }
  })
  console.log('focused:', fbox.el)
  await page.screenshot({
    path: path.join(outDir, 'focus-replay.png'),
    clip: { x: Math.max(0, fbox.x - 90), y: Math.max(0, fbox.y - 12), width: 190, height: fbox.h + 24 }
  })

  // 6. 逐屏整体截图（1x，文档坐标）
  await page.setViewport({ width: 1600, height: 1200, deviceScaleFactor: 1 })
  await page.evaluate(() => window.scrollTo(0, 0))
  await sleep(200)
  const frames = await page.$$('.frame')
  for (let i = 0; i < frames.length; i++) {
    const id = await page.evaluate(el => el.getAttribute('data-screen'), frames[i])
    const v = await page.evaluate(el => {
      window.scrollTo(0, 0)
      const r = el.getBoundingClientRect()
      return { x: r.x, y: r.y + window.scrollY, w: r.width, h: r.height }
    }, frames[i])
    await page.screenshot({
      path: path.join(outDir, `screen-${id}.png`),
      clip: { x: v.x - 2, y: Math.max(0, v.y - 2), width: v.w + 4, height: v.h + 34 }
    })
  }
  console.log('screens done')
  await browser.close()
})().catch(e => { console.error(e); process.exit(1) })
