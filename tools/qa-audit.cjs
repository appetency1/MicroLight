/**
 * 微光 MicroLight · 界面设计稿 v0 验收脚本（只读，不修改设计稿）
 * 用法：
 *   NODE_PATH=<node_modules> node tools/qa-audit.cjs <html> <outDir>
 * 产出：
 *   outDir/audit.json —— 全部量化证据
 *   outDir/*.png      —— 关键截图（焦点态、游标、遮挡）
 */
const puppeteer = require('puppeteer-core')
const fs = require('fs')
const path = require('path')

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'

const [file, outDir] = process.argv.slice(2)
if (!file || !outDir) {
  console.error('usage: node qa-audit.cjs <file.html> <outDir>')
  process.exit(1)
}
fs.mkdirSync(outDir, { recursive: true })
const URL = 'file:///' + encodeURI(file.replace(/\\/g, '/'))

/* ---------------------------------------------------------------- 页面内工具 */
const IN_PAGE = `
window.__qa = (function () {
  var _cv = null;
  function parseColor(str) {
    // 用 canvas 像素回读，兼容 rgb()/rgba()/color(srgb …)/oklab() 等所有 CSS 色值语法
    if (!_cv) { _cv = document.createElement('canvas'); _cv.width = 1; _cv.height = 1; }
    var ctx = _cv.getContext('2d', { willReadFrequently: true });
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = str;
    ctx.fillRect(0, 0, 1, 1);
    var d = ctx.getImageData(0, 0, 1, 1).data;
    return { r: d[0], g: d[1], b: d[2], a: d[3] / 255 };
  }
  function over(top, bot) { // top over bottom
    var a = top.a;
    return {
      r: top.r * a + bot.r * (1 - a),
      g: top.g * a + bot.g * (1 - a),
      b: top.b * a + bot.b * (1 - a),
      a: 1
    };
  }
  function lum(c) {
    function ch(v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
    return 0.2126 * ch(c.r) + 0.7152 * ch(c.g) + 0.0722 * ch(c.b);
  }
  function ratio(a, b) {
    var l1 = lum(a), l2 = lum(b);
    if (l1 < l2) { var t = l1; l1 = l2; l2 = t; }
    return (l1 + 0.05) / (l2 + 0.05);
  }
  function effBg(el) {
    var layers = [], node = el, gradient = false;
    while (node && node.nodeType === 1) {
      var cs = getComputedStyle(node);
      if (cs.backgroundImage && cs.backgroundImage !== 'none') { gradient = true; }
      var c = parseColor(cs.backgroundColor);
      if (c.a > 0) { layers.push(c); }
      if (c.a >= 1) { break; }
      node = node.parentElement;
    }
    var base = { r: 255, g: 255, b: 255, a: 1 };
    for (var i = layers.length - 1; i >= 0; i--) { base = over(layers[i], base); }
    return { color: base, gradient: gradient };
  }
  function desc(el) {
    var s = el.tagName.toLowerCase();
    if (el.id) { s += '#' + el.id; }
    if (el.className && typeof el.className === 'string') {
      s += '.' + el.className.trim().split(/\\s+/).join('.');
    }
    var scr = el.closest('[data-screen]');
    if (scr) { s = scr.getAttribute('data-screen') + ' ' + s; }
    else if (el.closest('.lab')) { s = 'LAB ' + s; }
    return s;
  }
  function visible(el) {
    var cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') { return false; }
    var r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) { return false; }
    // 祖先 opacity 为 0
    var o = 1, n = el;
    while (n && n.nodeType === 1) { o *= parseFloat(getComputedStyle(n).opacity); n = n.parentElement; }
    if (o < 0.05) { return false; }
    return true;
  }
  function contrast(scopeSel) {
    var scope = scopeSel ? document.querySelector(scopeSel) : document.body;
    var out = [], all = scope.querySelectorAll('*');
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      var text = '';
      for (var j = 0; j < el.childNodes.length; j++) {
        if (el.childNodes[j].nodeType === 3) { text += el.childNodes[j].nodeValue; }
      }
      text = text.replace(/\\s+/g, ' ').trim();
      if (!text) { continue; }
      if (!visible(el)) { continue; }
      if (el.closest('.phone') && el.closest('.statusbar')) { /* 状态栏也算文字 */ }
      var cs = getComputedStyle(el);
      var fg = parseColor(cs.color);
      var bg = effBg(el);
      var fgC = over(fg, bg.color);
      var r = ratio(fgC, bg.color);
      var fs = parseFloat(cs.fontSize), fw = parseInt(cs.fontWeight, 10) || 400;
      var need = fs >= 18 ? 3 : 4.5;
      var wcagLarge = fs >= 24 || (fs >= 18.66 && fw >= 700);
      var needW = wcagLarge ? 3 : 4.5;
      out.push({
        el: desc(el), text: text.slice(0, 24), fs: fs, fw: fw,
        fg: cs.color, bg: 'rgb(' + Math.round(bg.color.r) + ',' + Math.round(bg.color.g) + ',' + Math.round(bg.color.b) + ')',
        ratio: Math.round(r * 100) / 100, need: need, needW: needW,
        pass: r >= need - 0.001, passW: r >= needW - 0.001, gradient: bg.gradient
      });
    }
    return out;
  }
  return { parseColor: parseColor, ratio: ratio, effBg: effBg, desc: desc, contrast: contrast, visible: visible };
})();
`

const sleep = ms => new Promise(r => setTimeout(r, ms))

async function newPage(browser, opts = {}) {
  const page = await browser.newPage()
  const log = { console: [], pageerror: [], requestfailed: [], external: [] }
  page.on('console', m => { if (m.type() === 'error') { log.console.push(m.text()) } })
  page.on('pageerror', e => log.pageerror.push(e.message))
  page.on('requestfailed', r => log.requestfailed.push(r.url()))
  page.on('request', r => {
    const u = r.url()
    if (/^https?:/.test(u)) { log.external.push(u) }
  })
  await page.setViewport({ width: opts.w || 1600, height: opts.h || 1200, deviceScaleFactor: opts.dpr || 2 })
  if (opts.reduced) {
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  }
  await page.goto(URL, { waitUntil: 'networkidle0' })
  await page.evaluate(IN_PAGE)
  await sleep(1500)
  return { page, log }
}

;(async () => {
  const result = {}
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: ['--allow-file-access-from-files', '--hide-scrollbars', '--font-render-hinting=none']
  })

  /* ================= A1 A2 结构 ================= */
  {
    const { page, log } = await newPage(browser)
    result.run = log
    result.structure = await page.evaluate(() => {
      const phones = [...document.querySelectorAll('.phone')]
      const frames = [...document.querySelectorAll('.frame')]
      const rows = {}
      frames.forEach(f => {
        const t = Math.round(f.getBoundingClientRect().top)
        rows[t] = (rows[t] || 0) + 1
      })
      return {
        phoneCount: phones.length,
        frameCount: frames.length,
        sizes: phones.map((p, i) => {
          const r = p.getBoundingClientRect()
          const scroller = p.querySelector('.detail-body') || p.querySelector('.screen')
          return {
            n: i + 1,
            screen: frames[i] ? frames[i].getAttribute('data-screen') : '',
            w: Math.round(r.width), h: Math.round(r.height),
            scrollH: scroller.scrollHeight, clientH: scroller.clientHeight,
            scrollW: scroller.scrollWidth, clientW: scroller.clientWidth,
            overflowY: scroller.scrollHeight - scroller.clientHeight
          }
        }),
        rowCounts: rows,
        canvasCols: getComputedStyle(document.querySelector('.canvas')).gridTemplateColumns,
        docScrollW: document.documentElement.scrollWidth,
        winW: window.innerWidth
      }
    })

    /* ================= A4 文字裁切 / 横向溢出 ================= */
    result.clipping = await page.evaluate(() => {
      const bad = []
      document.querySelectorAll('.phone *').forEach(el => {
        const cs = getComputedStyle(el)
        if (cs.display === 'none' || cs.visibility === 'hidden') { return }
        let hasText = false
        el.childNodes.forEach(n => { if (n.nodeType === 3 && n.nodeValue.trim()) { hasText = true } })
        if (!hasText) { return }
        if (el.scrollWidth > el.clientWidth + 1 && cs.overflowX !== 'visible') {
          bad.push({ el: __qa.desc(el), type: 'scrollW>clientW', sw: el.scrollWidth, cw: el.clientWidth })
        }
        if (cs.overflow === 'hidden' && el.scrollHeight > el.clientHeight + 1) {
          bad.push({ el: __qa.desc(el), type: 'clipped-Y', sh: el.scrollHeight, ch: el.clientHeight })
        }
      })
      return bad
    })

    /* ================= A 首屏容纳 / 底部渐隐遮挡 ================= */
    result.firstScreen = await page.evaluate(() => {
      return [...document.querySelectorAll('.frame')].map(f => {
        const phone = f.querySelector('.phone')
        const pr = phone.getBoundingClientRect()
        const screen = f.querySelector('.screen')
        const sr = screen.getBoundingClientRect()
        const kids = [...screen.children]
        const last = kids[kids.length - 1]
        const lr = last ? last.getBoundingClientRect() : null
        return {
          screen: f.getAttribute('data-screen'),
          phoneH: Math.round(pr.height),
          contentBottom: lr ? Math.round(lr.bottom - pr.top) : null,
          lastEl: last ? last.className : null,
          bottomPadding: Math.round(pr.bottom - (lr ? lr.bottom : pr.bottom)),
          isLong: phone.classList.contains('is-long'),
          gradientZoneTop: phone.classList.contains('is-long') ? Math.round(pr.height - 34) : null,
          overlapGradient: phone.classList.contains('is-long') && lr ? Math.round(lr.bottom - pr.top - (pr.height - 34)) : null
        }
      })
    })

    /* ================= B5 对比度 ================= */
    result.contrast = await page.evaluate(() => {
      const all = __qa.contrast('body')
      return {
        total: all.length,
        fail: all.filter(x => !x.pass),
        failWcag: all.filter(x => !x.passW),
        minRatio: all.reduce((m, x) => Math.min(m, x.ratio), 99),
        mutedValue: getComputedStyle(document.documentElement).getPropertyValue('--muted').trim(),
        under11px: all.filter(x => x.fs < 11).map(x => ({ el: x.el, fs: x.fs, text: x.text }))
      }
    })

    /* ================= B6 点击区 ================= */
    result.tap = await page.evaluate(() => {
      const sel = '.btn,.opt,.duel-card,.card-tap,.dot,.chip,.replay,.seg-btn,.e-link,.ghost-link,.foot-links span,.compact-row'
      const inPhone = [], inChrome = []
      document.querySelectorAll(sel).forEach(el => {
        const r = el.getBoundingClientRect()
        if (r.width < 1) { return }
        const rec = { el: __qa.desc(el), w: Math.round(r.width), h: Math.round(r.height) }
        if (el.closest('.phone')) { inPhone.push(rec) } else { inChrome.push(rec) }
      })
      return { inPhone, inChrome }
    })

    /* ================= B7 焦点态（v2：不去重，全量 Tab 走位） ================= */
    {
      // 1) 静态：可点元素是否都可聚焦
      result.focusStatic = await page.evaluate(() => {
        const sel = ['.nav-back', '.card-tap', '.btn', '.opt', '.duel-card', '.ghost-link',
          '.foot-links span', '.dir', '.compact-row', '.chip', '.dots5 .dot', '.e-link', '.card-link']
        const all = new Set()
        sel.forEach(s => document.querySelectorAll('.phone ' + s).forEach(el => all.add(el)))
        let withTab = 0, noTab = 0, roles = {}
        const missing = []
        all.forEach(el => {
          const ti = el.getAttribute('tabindex')
          if (ti !== null && Number(ti) >= 0) { withTab++ } else { noTab++; missing.push(__qa.desc(el)) }
          const r = el.getAttribute('role') || el.tagName.toLowerCase()
          roles[r] = (roles[r] || 0) + 1
        })
        const focusRules = []
        for (const ss of document.styleSheets) {
          let rs = []
          try { rs = [...ss.cssRules] } catch (e) { }
          rs.forEach(r => { if (r.selectorText && /:focus/.test(r.selectorText)) { focusRules.push(r.cssText.slice(0, 90)) } })
        }
        return {
          interactiveTotal: all.size, withTabindex: withTab, missingTabindex: noTab,
          missingSample: missing.slice(0, 10), roles, focusRules
        }
      })

      // 2) 动态：Tab 走位（最多 80 站，不去重）
      await page.evaluate(() => { document.body.setAttribute('tabindex', '-1'); document.body.focus(); window.scrollTo(0, 0) })
      const tabs = []
      for (let i = 0; i < 80; i++) {
        await page.keyboard.press('Tab')
        const info = await page.evaluate(() => {
          const a = document.activeElement
          if (!a || a === document.body) { return null }
          const cs = getComputedStyle(a)
          return {
            el: __qa.desc(a),
            text: (a.innerText || a.getAttribute('aria-label') || '').replace(/\s+/g, ' ').slice(0, 14),
            focusVisible: a.matches(':focus-visible'),
            outline: cs.outlineStyle + ' ' + cs.outlineWidth + ' ' + cs.outlineColor,
            offset: cs.outlineOffset
          }
        })
        if (!info) { break }
        if (tabs.length && tabs[tabs.length - 1].el === info.el && tabs[tabs.length - 1].outline === info.outline && info.el === '') { break }
        tabs.push(info)
      }
      result.focusTab = {
        stops: tabs.length,
        inPhone: tabs.filter(t => !/^LAB|^button#twToggle|^div\.tweaks/.test(t.el)).length,
        allFocusVisible: tabs.every(t => t.focusVisible),
        outlineSample: [...new Set(tabs.map(t => t.outline + ' offset ' + t.offset))],
        first12: tabs.slice(0, 12).map(t => t.el + ' «' + t.text + '»')
      }

      // 3) Enter / Space 是否真的触发点击（S9 chip 组：聚焦第 2 个 chip → Space → 选中应转移）
      result.keyActivate = await page.evaluate(async () => {
        const chips = [...document.querySelectorAll('[data-screen="S9"] .chip')]
        if (!chips.length) { return { ok: false, why: 'no chips' } }
        const before = chips.map(c => c.classList.contains('on'))
        chips[0].focus()
        const ev = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true })
        chips[0].dispatchEvent(ev)
        await new Promise(r => setTimeout(r, 60))
        const after = chips.map(c => c.classList.contains('on'))
        return { ok: after[0] === true && before[0] === false, before, after }
      })

      // 4) 焦点环截图：纸底元素 / 墨底元素各一张
      const ringShot = async (sel, name) => {
        const found = await page.evaluate(sel => {
          const el = document.querySelector(sel)
          if (!el) { return false }
          el.setAttribute('tabindex', el.getAttribute('tabindex') || '0')
          el.scrollIntoView({ block: 'center' })
          el.focus()
          return true
        }, sel)
        if (!found) { return }
        await sleep(120)
        const b = await page.evaluate(sel => {
          const el = document.querySelector(sel)
          const r = el.getBoundingClientRect()
          return { x: r.x, y: r.y, w: r.width, h: r.height, fv: el.matches(':focus-visible'), ring: getComputedStyle(el).outline }
        }, sel)
        await page.screenshot({
          path: path.join(outDir, name),
          clip: { x: Math.max(0, b.x - 12), y: Math.max(0, b.y - 12), width: b.w + 24, height: b.h + 24 }
        })
        return b
      }
      result.ringPaper = await ringShot('[data-screen="S1"] .btn-ink', 'focus-ring-on-paper.png')
      result.ringInk = await ringShot('[data-screen="S2"] .opt.on', 'focus-ring-on-ink.png')
    }

    /* ================= C8 四 demo 结构 ================= */
    result.demos = await page.evaluate(() => {
      return [...document.querySelectorAll('.stage')].map(st => ({
        demo: st.getAttribute('data-demo'),
        hasRuler: !!st.querySelector('.ruler'),
        hasPh: !!st.querySelector('.ruler .ph'),
        hasPlay: !!st.querySelector('[data-play]'),
        rulerLabels: [...st.querySelectorAll('.ruler u')].map(u => u.textContent),
        tickCount: st.querySelectorAll('.ruler i.tk').length,
        dotCount: st.querySelectorAll('.ruler i.dot').length,
        marks: st.querySelector('.ruler').getAttribute('data-marks')
      }))
    })

    /* ================= C9 终态 ================= */
    const stageStats = () => page.evaluate(() => {
      const out = {}
      document.querySelectorAll('.stage').forEach(st => {
        const low = [], hidden = []
        st.querySelectorAll('*').forEach(el => {
          const cs = getComputedStyle(el)
          if (cs.display === 'none') { return }
          const o = parseFloat(cs.opacity)
          if (o < 1) { low.push(__qa.desc(el).replace('LAB ', '') + ' op=' + o) }
          if (cs.visibility === 'hidden') {
            const cls = (el.className && el.className.baseVal !== undefined) ? el.className.baseVal : el.className
            hidden.push(el.tagName.toLowerCase() + (cls ? '.' + String(cls).trim().split(/\s+/).join('.') : ''))
          }
        })
        const anims = st.getAnimations({ subtree: true })
        out[st.getAttribute('data-demo')] = {
          low: low, lowCount: low.length,
          hiddenCount: hidden.length, hidden: hidden,
          animCount: anims.length,
          animRunning: anims.filter(a => a.playState === 'running').length,
          animDurations: anims.map(a => a.effect && a.effect.getTiming().duration)
        }
      })
      return out
    })

    await page.evaluate(() => {
      document.querySelectorAll('[data-play]').forEach(b => b.click())
    })
    await sleep(1500)
    result.terminal = await stageStats()

    /* ================= C10 连点 3 次 ================= */
    const replayStats = []
    for (const d of ['swap', 'pick', 'reveal', 'evidence']) {
      await page.evaluate(d => {
        const b = document.querySelector('[data-play="' + d + '"]')
        b.click(); b.click(); b.click()
      }, d)
      await sleep(60)
      const mid = await page.evaluate(d => {
        const st = document.querySelector('[data-demo="' + d + '"]')
        const a = st.getAnimations({ subtree: true })
        return {
          animCount: a.length,
          running: a.filter(x => x.playState === 'running').length,
          lowCount: [...st.querySelectorAll('*')].filter(el => {
            const cs = getComputedStyle(el)
            return cs.display !== 'none' && parseFloat(cs.opacity) < 1
          }).length
        }
      }, d)
      await sleep(1600)
      const after = await page.evaluate(d => {
        const st = document.querySelector('[data-demo="' + d + '"]')
        const low = [], hidden = []
        st.querySelectorAll('*').forEach(el => {
          const cs = getComputedStyle(el)
          if (cs.display === 'none') { return }
          if (parseFloat(cs.opacity) < 1) { low.push(__qa.desc(el).replace('LAB ', '') + ' op=' + cs.opacity) }
          if (cs.visibility === 'hidden') { hidden.push(el.tagName.toLowerCase() + '.' + String(el.className.baseVal !== undefined ? el.className.baseVal : el.className).trim()) }
        })
        const ph = st.querySelector('.ruler .ph')
        return {
          lowCount: low.length, low: low, hiddenCount: hidden.length,
          phVisible: ph ? getComputedStyle(ph).visibility : null,
          btnText: (st.querySelector('[data-role="sbtn"]') || {}).textContent || null,
          onRow: st.querySelectorAll('.mini-opts > span.on').length
        }
      }, d)
      replayStats.push({ demo: d, mid, after })
    }
    result.replay3x = replayStats

    /* ================= C13 游标 300ms 截图 ================= */
    await page.evaluate(() => document.querySelector('[data-play="reveal"]').click())
    await sleep(300)
    result.playheadMid = await page.evaluate(() => {
      const ph = document.querySelector('[data-demo="reveal"] .ruler .ph')
      const cs = getComputedStyle(ph)
      return { visibility: cs.visibility, transform: cs.transform, width: cs.width }
    })
    {
      const el = await page.$('[data-demo="reveal"] .ruler')
      const box = await el.boundingBox()
      await page.screenshot({
        path: path.join(outDir, 'ruler-playhead-300ms.png'),
        clip: { x: box.x - 6, y: box.y - 8, width: box.width + 12, height: box.height + 16 }
      })
    }
    await sleep(1200)
    result.playheadEnd = await page.evaluate(() => {
      const ph = document.querySelector('[data-demo="reveal"] .ruler .ph')
      return { visibility: getComputedStyle(ph).visibility }
    })

    /* ================= D19 S7b 吸底不遮字 ================= */
    result.s7b = await page.evaluate(() => {
      const frame = document.querySelector('[data-screen="S7b"]')
      const body = frame.querySelector('.detail-body')
      const bar = frame.querySelector('.detail-bar')
      const btn = bar.querySelector('.btn')
      const last = frame.querySelector('.stars')
      const br = body.getBoundingClientRect(), barR = bar.getBoundingClientRect()
      const lastR = last.getBoundingClientRect(), btnR = btn.getBoundingClientRect()
      return {
        scrolledToEnd: Math.abs(body.scrollTop + body.clientHeight - body.scrollHeight) <= 1,
        scrollTop: Math.round(body.scrollTop),
        scrollH: body.scrollHeight, clientH: body.clientHeight,
        lastBlockBottom: Math.round(lastR.bottom),
        barTop: Math.round(barR.top),
        btnTop: Math.round(btnR.top),
        gapBar: Math.round(barR.top - lastR.bottom),
        gapBtn: Math.round(btnR.top - lastR.bottom),
        insideBody: Math.round(br.bottom)
      }
    })

    /* ================= D19b S7 顶部 veil 与导航 ================= */
    result.s7veil = await page.evaluate(() => {
      const frame = document.querySelector('[data-screen="S7"]')
      const veil = frame.querySelector('.detail-veil').getBoundingClientRect()
      const nav = frame.querySelector('.navbar').getBoundingClientRect()
      const back = frame.querySelector('.nav-back').getBoundingClientRect()
      return {
        veil: [Math.round(veil.top), Math.round(veil.bottom)],
        navbar: [Math.round(nav.top), Math.round(nav.bottom)],
        navBack: [Math.round(back.top), Math.round(back.bottom)],
        overlapPx: Math.round(Math.max(0, Math.min(veil.bottom, back.bottom) - Math.max(veil.top, back.top)))
      }
    })
    {
      const el = await page.$('[data-screen="S7"] .nav-back')
      const box = await el.boundingBox()
      await page.screenshot({
        path: path.join(outDir, 's7-navbar-veil.png'),
        clip: { x: box.x - 10, y: box.y - 12, width: 260, height: box.height + 24 }
      })
    }

    /* ================= D20 S9 / S11 文本 ================= */
    result.texts = await page.evaluate(() => {
      const t = {}
      document.querySelectorAll('[data-screen]').forEach(f => {
        t[f.getAttribute('data-screen')] = f.querySelector('.phone').innerText.replace(/\s+\n/g, '\n')
      })
      return t
    })

    /* ================= A3 外链 ================= */
    result.links = await page.evaluate(() => ({
      anchors: [...document.querySelectorAll('a')].map(a => a.getAttribute('href')),
      svgUse: document.querySelectorAll('use').length,
      imgs: [...document.querySelectorAll('img')].map(i => i.getAttribute('src')),
      imgCount: document.querySelectorAll('img').length
    }))

    await page.close()
  }

  /* ================= A4b 多视口横向溢出（390 / 800 / 1200 / 1600） ================= */
  {
    result.viewports = {}
    for (const w of [390, 460, 800, 1200, 1340, 1600]) {
      const { page } = await newPage(browser, { w, h: w < 900 ? 844 : 1200, dpr: 1 })
      result.viewports[w] = await page.evaluate(() => {
        const de = document.documentElement
        const phones = [...document.querySelectorAll('.phone')]
        return {
          docScrollW: de.scrollWidth, docClientW: de.clientWidth,
          overflow: de.scrollWidth - de.clientWidth,
          canvasCols: getComputedStyle(document.querySelector('.canvas')).gridTemplateColumns,
          labCols: getComputedStyle(document.querySelector('.lab-grid')).gridTemplateColumns,
          stageW: Math.round(document.querySelector('.stage-box').getBoundingClientRect().width),
          labOverflow: (() => {
            const g = document.querySelector('.lab-grid')
            return g.scrollWidth - g.clientWidth
          })(),
          phoneScrollMax: Math.max(...phones.map(p => {
            const s = p.querySelector('.detail-body') || p.querySelector('.screen')
            return s.scrollWidth - s.clientWidth
          })),
          offending: [...document.querySelectorAll('body *')].filter(el => {
            const r = el.getBoundingClientRect()
            return r.right > de.clientWidth + 1 && r.width > 0
          }).slice(0, 5).map(el => ({ el: __qa.desc(el), right: Math.round(el.getBoundingClientRect().right) }))
        }
      })
      await page.close()
    }
  }

  /* ================= C11 prefers-reduced-motion ================= */
  {
    const { page } = await newPage(browser, { reduced: true })
    await page.evaluate(() => document.querySelectorAll('[data-play]').forEach(b => b.click()))
    await sleep(1200)
    result.reducedMotion = await page.evaluate(() => {
      const out = { stages: {}, cssAnims: 0, transitions: 0 }
      document.querySelectorAll('.stage').forEach(st => {
        const low = [], hidden = []
        st.querySelectorAll('*').forEach(el => {
          const cs = getComputedStyle(el)
          if (cs.display === 'none') { return }
          if (parseFloat(cs.opacity) < 1) { low.push(__qa.desc(el).replace('LAB ', '') + ' op=' + cs.opacity) }
          if (cs.visibility === 'hidden') { hidden.push('hidden') }
        })
        const a = st.getAnimations({ subtree: true })
        out.stages[st.getAttribute('data-demo')] = {
          lowCount: low.length, low: low, hiddenCount: hidden.length,
          animCount: a.length,
          maxDur: a.reduce((m, x) => Math.max(m, (x.effect && x.effect.getTiming().duration) || 0), 0)
        }
      })
      document.getAnimations().forEach(a => {
        const t = a.effect && a.effect.getTiming()
        if (t && t.duration > 1) { out.cssAnims++ }
      })
      return out
    })
    await page.close()
  }

  /* ================= C12 Tweaks 动效关 / 开 ================= */
  {
    const { page } = await newPage(browser)
    await page.click('#twToggle')
    await sleep(150)
    await page.click('.seg[data-seg="motion"] .seg-btn[data-value="off"]')
    await sleep(400)
    const read = () => page.evaluate(() => {
      const out = { stages: {}, dataMotion: document.documentElement.getAttribute('data-motion') }
      document.querySelectorAll('.stage').forEach(st => {
        const low = []
        let hidden = 0
        st.querySelectorAll('*').forEach(el => {
          const cs = getComputedStyle(el)
          if (cs.display === 'none') { return }
          if (parseFloat(cs.opacity) < 1) { low.push(__qa.desc(el).replace('LAB ', '') + ' op=' + cs.opacity) }
          if (cs.visibility === 'hidden') { hidden++ }
        })
        out.stages[st.getAttribute('data-demo')] = {
          lowCount: low.length, low: low, hiddenCount: hidden,
          animMaxDur: st.getAnimations({ subtree: true }).reduce((m, x) => Math.max(m, (x.effect && x.effect.getTiming().duration) || 0), 0)
        }
      })
      return out
    })
    result.motionOff = await read()
    await page.click('.seg[data-seg="motion"] .seg-btn[data-value="on"]')
    await sleep(300)
    // 再点一次重播，验证恢复
    await page.evaluate(() => document.querySelector('[data-play="reveal"]').click())
    await sleep(120)
    result.motionOnAgain = await read()
    await page.close()
  }

  await browser.close()
  fs.writeFileSync(path.join(outDir, 'audit.json'), JSON.stringify(result, null, 2))
  console.log('written', path.join(outDir, 'audit.json'))
})().catch(e => { console.error(e); process.exit(1) })
