# 微光 MicroLight · 界面设计稿 v0 验收报告

**结论：PASS WITH ISSUES（P0 = 0，P1 = 1，P2 = 7）** — 方向可确认；唯一 P1 是「焦点态 / 键盘可达性」在设计系统里整块缺项，建议补进 ui-spec 再进开发。
被测：`design/microlight-ui-v1.html`（3637 行，单文件零外链）· `design/ui-spec.md` · `design/README.md` · `design/preview/`（12 + 7 张）
环境：Chrome 无头（`--hide-scrollbars`）、1600×1200 / 390×844、DPR 2~3
脚本：`tools/qa-audit.cjs`（量化）、`tools/qa-shots.cjs`（截图）、`tools/qa-static.cjs`（静态检索）；原始数据 `tools/qa-out/audit.json`
**未修改任何设计稿文件**（唯一例外：`ruler-fixed-test.png` 是在测试浏览器里注入一条临时 CSS 做的对照组，磁盘文件未动）

---

## A. 结构与运行

| # | 项 | 判定 | 证据 |
|---|---|---|---|
| A1 | 12 个 `.phone`，均 390×844 | **PASS** | `phoneCount=12`，`frameCount=12`，每台 390×844；`.screen` 内宽 388、内高 842 |
| A1 | 每屏 scrollH / clientH | **PASS** | S1~S6、S8~S11：842 / 842（溢出 0）；S7 与 S7b 的 `.detail-body`：1123 / 780（溢出 343，按 spec 3.2 设计为可滚动）；S7/S7b 底部按钮条另占 62px |
| A2 | 1600 宽 3 列 × 4 行，末行 3 台 | **PASS** | `grid-template-columns: 390px 390px 390px`；四行 frame 顶坐标 824 / 1741 / 2659 / 3604，各 3 台；无落单 |
| A3 | 0 error / 0 pageerror / 0 failed request | **PASS** | 三者数组均为空；`request` 事件里 `http(s)` 请求 0 条；`<a>` 0 个、`<img>` 0 个、`<use>` 0 个 |
| A4 | 390 宽无横向溢出 | **PASS（屏内）** | 12 屏 `.screen` 全为 `scrollWidth 388 / clientWidth 388`（over = 0） |
| A4 | 文字不被裁切 | **PASS** | 遍历`.phone` 内所有含文本节点：`scrollW>clientW` 或 `clipped-Y` 命中 **0** 条 |
| A4b | 画布外壳在 390 视口 | **P2-2** | `docScrollW 406 / clientW 390`（+16px），来源 `.canvas` padding 16 + 固定 390 的 `.phone`。设计画布是桌面评审件，非移动页面；若需在 390 视口预览需 `transform: scale()` 或允许横滚 |

## B. 可读性 / 可点性

| # | 项 | 判定 | 证据 |
|---|---|---|---|
| B5 | 对比度（脚本遍历全部可见文本节点，就近不透明背景合成，WCAG 算） | **PASS** | 文本节点 **356** 个，不达标 **0**；最低 **4.82:1**（`--muted` on `--paper`）。按「<18px ≥4.5 / ≥18px ≥3」与严格 WCAG（≥24px 或 ≥18.66px 粗体 3:1）两种口径**均为 0 失败** |
| B5 | `--muted` 值 | **PASS** | 计算值 `#6F6A5D`；全文无旧值 `#8B8578` |
| B5 | 小字号强调色 | **PASS** | `.dir-why / .dir-idx / .kicker / .card-link / .chip-stat / .numchip / .cap-pick.is-on` 全部解析为 `--ember-deep #7C4712`（6.78:1），未见 `--ember` 落到 <17px 文字 |
| B6 | 手机内点击区 ≥44px | **PASS** | 手机内 10 类可点元素共 **44** 个，全部 ≥44 高：`.dot`/`.chip`/`.ghost-link`/`.compact-row`/`.e-link`/页脚文字链均 44、`.btn` 48、`.opt` 56、`.card-tap` 82~121、`.duel-card` 163；<44px 命中 **0**（最窄 `.chip` 43×44） |
| B6 | 桌面层控件单列（不判失败） | **P2-6** | `.replay` 44×**24**、`.seg-btn` **30**、`#twToggle` **30**、`.cap-replay` **20** —— 均低于 32px 放宽线；只在评审画布内，不影响手机内点击区 |
| B7 | Tab 可达 + 可见焦点态 | **FAIL（P1-1）** | 交互元素 **69** 个，可聚焦 **14** 个（全是原生 `<button>`），**55 个不可 Tab 到达**：`.btn`×8、`.opt`×5、`.duel-card`×2、`.card-tap`×3、`.chip`×11、`.dot`×5、`.compact-row`×2、`.foot-links span`×4、`.e-link`×2、`.ghost-link`×2、`.nav-back`×8、`.dir-cta`×3。全稿 `:focus` / `:focus-visible` 规则 **0** 条（`hasFocusCssRule=false`）。实际 Tab 顺序仅 16 站：4×`.replay` → 2×`.detail-body` → `#twToggle` → 9×`.seg-btn`。另：UA 默认描边为 `1px auto rgb(16,16,16)`，一旦 `.btn-ink` 改成真按钮，描边在 `#191814` 上等于不可见 |

## C. 动效

| # | 项 | 判定 | 证据 |
|---|---|---|---|
| C8 | 四 demo 齐全 | **PASS** | `swap / pick / reveal / evidence` 各 1 个，均含 `.ruler` + `.ruler .ph` + `[data-play]`；刻度文字 4 条尺全部为 `0/120/240/360/480/600`；关键点 `i.dot` 数量 3/4/6/3 与 `data-marks` 一致 |
| C9 | 播完 1.5s 终态 | **PASS** | 四舞台 `opacity<1` 计数 **0/0/0/0**；running 动画 **0**。`visibility:hidden` 计数 4/9/1/1，逐项核对均为设计内：swap 的旧题干（spec 5.5 明写留 `visibility:hidden`）、pick 的 8 个未选中 `.mini-tick`、每舞台播放结束后隐藏的游标 `.ph` —— **不存在停在半透明的元素** |
| C9 | 关于验收口径 | 说明 | 「`visibility:hidden` 也须为 0」与 ui-spec 5.5 明确要求的「旧题干留 `visibility:hidden`」互斥，本报告按「无半透明残留」判 PASS，建议把验收口径改为「`0<opacity<1` 计数 = 0」 |
| C10 | 连点重播 3 次 | **PASS** | 每舞台连点 3 次后 60ms 采样：动画对象数 **8 / 2 / 8 / 4**（swap 恰为 spec 记的 8 = 1 出 + 1 进 + 5 选项 + 1 游标，说明无叠加）；1.6s 后再采样：`opacity<1` 全 0、游标 `hidden`、evidence 按钮文案 `已存下`、pick `.on` 行恒为 1 |
| C11 | `prefers-reduced-motion: reduce` | **PASS** | 四舞台 `opacity<1` = 0；`getAnimations()` 内最大 duration **1ms**；全文档 duration>1 的 CSS 动画 **0** |
| C12 | Tweaks「动效 关」/ 再打开 | **PASS** | 关：`data-motion=off`，四舞台 `opacity<1` = 0，动画 maxDur 1ms；开：重播后动画恢复真实时长（600ms 游标动画在跑），12 屏与舞台完整可读 |
| C13 | 时间轴与游标 | **PASS** | 6 个刻度文字齐全；播放到 300ms 时 `.ph` `visibility:visible`、`translateX(145px)`（290 宽的一半）；播完 `hidden`。证据：`tools/qa-out/ruler-300ms.png`、`ruler-done.png` |
| C14 | 代码检索 | **PASS** | `scrollIntoView` **0**；`setInterval` **0**；`@keyframes` 5 个：`mini-slide`（设计系统条，一次性 `1 forwards`）、`breathe`+`ring-out`+`dot-blink`（均属 S4 计算中，唯一的循环场景）、`rise-in`（画布片头一次性）。无越界循环 |

## D. 文案与合规

| # | 项 | 判定 | 证据 |
|---|---|---|---|
| D15 | 免责句逐字 | **PASS** | S5、S6 的 `.disclaimer` 均为 `这不是对你的定论，只是几个值得你进一步探索的方向。`（含句末 `。`），且在首屏内（S5 内容底 810 / 844、S6 813 / 844） |
| D16 | 绝对化用语 | **PASS（附 5 处命中清单）** | 用户可见命中 5 处：①S1「不会告诉你「唯一正确的职业」」= 允许的否定句；②S9「最有意思的环节」③「最烦的环节」= 允许例外；④S2「按第一反应，不用想太久」⑤S10「最近一次测评」= **待产品确认**（均为「第一反应 / 最近一次」的时间义，不是排他性主张，本报告判非违规）。其余命中只在 CSS/JS 注释里（第 722/964/1852/3374/3453/3532/3566 行） |
| D17 | 无 emoji | **PASS** | 正则 `[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]` 命中 0 |
| D18 | 无判定句 | **PASS** | `最适合 / 你应该成为` 0 处；「你适合」仅 1 处，位于画布 lede「这一版**不判定**「你适合什么」」——否定句且不在结果页/详情页 |
| D19 | S7b 吸底不遮字 | **PASS** | 已滚到底（`scrollTop 343 + clientH 780 = scrollH 1123`）；`.stars` 底 3198 → 按钮条顶 3317 → **间隙 120px**（要求 ≥8）。`screen-S7b.png` 可见四星四行完整 |
| D19b | S7 顶部 veil 与导航 | **PASS** | veil 与 `.navbar` 外框重叠 10px，但重叠段落在文字上方留白区；`S7-top.png` 实测「‹ 结果」未被纸色洗白 |
| D20 | S11 双空态 / S9 无证据卡块 | **PASS** | S11 文案：还没有测评过 + `28 道题，约 4 分钟，先看看你偏哪一类` + `开始 ›`；还没有真做过的方向 + `等你看完结果，挑一个花 30 分钟试试` —— 与 spec 3.2 一致；S9 innerText 无「证据 / 提交后」，证据卡只在 S10（2 张，含 sage「想继续」） |

## E. 文档一致性

| # | 项 | 判定 | 证据 |
|---|---|---|---|
| E21 | 屏数与预览图 | **PASS（附 1 处口径不一致）** | README「12 屏」✓、ui-spec 首行「12 屏」✓、HTML `.frame` 12 个 ✓；`preview/` 12 张屏图（01→11 + 07b，顺序与 S1→S11 + S7b 一一对应）+ 7 张动效图（motion-1~4 / motion-playing / motion-playing-zoom / motion-reduced）。**P2-4**：画布 lede 与两处区注释仍写「十屏 / S1~S10」，与 12 屏不一致 |
| E22 | ui-spec §5.3 覆盖度 | **P2-3** | 已覆盖 S1、S2/S3、S4、S5、S6、S7、S8、S9、S10；**缺 S11（空态入场，HTML 里 SCREEN_TL.S11 已实现）与 S7b**（S7b 可归入 S7，但需一句说明） |

---

## 问题清单（按优先级）

**P0（0 项）**：无 —— 对比度 0 失败、动效终态无残留、免责句齐全、无判定句。

**P1（1 项）**
1. **P1-1 焦点态整块缺失**（B7 FAIL）。所有手机内可点元素是 `div/span`，无 `tabindex`、无 `:focus-visible`；ui-spec 第四节组件状态表也缺「焦点」列。
   复现：打开设计稿 → 连按 Tab，只会停在 4 个「重播」、2 个可滚动容器、Tweaks 与 9 个分段按钮上；点 `.btn`「重新开始」后再按 Tab，焦点不会回来。
   建议：规范补一列「焦点」= 1px `--ink` 内描边 + 2px `--paper` 外扩（或 2px `--accent-deep` 环），并在 HTML 给可点元素加 `role="button" tabindex="0"` + `:focus-visible` 样式。

**P2（7 项）**
1. **P2-1 刻度尺关键点周围多出一圈空心圆**（视觉 bug，已在 `preview/motion-1..4.png` 里带出）。根因：`.ruler i.dot` 同时命中 S9 圆点量表的 `.dot::before`（14×14、1px `ink 26%` 圆环），被 `display:flex` 压成 5×14 椭圆。
   证据：`tools/qa-out/ruler-zoom.png`（现状）对比 `ruler-fixed-test.png`（测试浏览器注入 `.ruler i.dot::before{content:none}` 后）。样式实测：`::before{width:5px;height:14px;border-radius:50%;border:1px solid color(srgb .098 .094 .078 /.26)}`。
   修法（二选一）：把刻度点改名为 `.rk-dot`；或把规则收窄为 `.dots5 .dot::before`。
2. **P2-2** 390 视口下画布外壳横向溢出 +16px（见 A4b）。
3. **P2-3** ui-spec §5.3 缺 S11 / S7b（见 E22）。
4. **P2-4** 画布 lede 与区注释「十屏 / S1~S10」与 12 屏不一致（见 E21）。
5. **P2-5** S1 提示句引号嵌套为「「唯一正确的职业」」，按中文排版应为「『唯一正确的职业』」（ui-spec 7.2 即用『』）。
6. **P2-6** 桌面层控件高度 20~30px，低于 32px 放宽线（见 B6 备注）。
7. **P2-7** 10px 字号 46 处（色板色值 12、字阶注 4、`.mini-row` 3、Tweaks 标签 4、`.tag-sage` 2、`.cap-pick` 1、刻度数字 24 等）与 ui-spec 1.1「`--muted` 最小字号 11px」相抵；其中刻度数字 10px 已由 5.5 显式允许，其余建议抬到 11px 或明确豁免。

## 移植前的两条前瞻提醒（非本轮缺陷）
- S3 对撞卡交互后，未选中卡停在 `opacity .45`（spec 第四节有意为之），但此时卡内 `--ink-2` 文字合成后对比度约 **2.3:1**，低于 AA。若真机把该状态做成终态，建议改为「描边弱化 + 文字不降透明度」。
- 结果页 `.foot-links` 末 3px 落在 `.phone.is-long::after` 的 34px 渐隐带内（文字本体未被覆盖，实测安全）；换机型或改字号后需复核。

## 判定路由
**→ Engineer（Alex）**：修 P1-1（焦点态：HTML + ui-spec 第四节）、P2-1（刻度点类名冲突，1 行改动）、P2-4 / P2-5（文案与屏数口径）、P2-3（补 §5.3 S11 动效）。
P2-2 / P2-6 / P2-7 属评审画布自身，可在下一版一并整理，不阻塞。
测试脚本侧无需自修（首轮 `color(srgb …)` 解析失败、截图坐标系错位两个脚本 bug 已自行修正并复跑）。

---

# 第二轮回归（修完复跑，2026-10-24 17:15）

> 复跑方式：`node tools/qa-audit.cjs design/microlight-ui-v1.html tools/qa-out` + 定向复核脚本（同一 Chrome 无头环境、DPR 2）。
> 原始数据：`tools/qa-out/audit.json`。

| 项 | 首轮 | 回归 | 说明 |
|---|---|---|---|
| P0 | 0 | **0** | 对比度、免责句、动效终态、文案判定句均无问题 |
| P1 | 1 | **0** | 焦点态已补齐（下方明细） |
| 运行时错误 | 0 | **0** | console / pageerror / requestfailed / 外部请求全空 |
| 屏数与栅格 | 12 台 3×4 | **12 台 3×4** | 行顶 824 / 1741 / 2659 / 3604，各 3 台，末行不落单 |
| 视口溢出 | 390 下 +16px | **390 / 460 / 800 / 1600 均 0** | `docScrollW == docClientW` |
| 文本对比度 | 356 节点 / 0 失败 / 最低 4.82:1 | **同** | `--muted` = `#6F6A5D` |
| 点击区 | 44 个全部 ≥44 | **同** | 最小高度 44 |
| **焦点态（P1-1）** | 14/69 可聚焦、0 条 `:focus-visible` | **56/56 可聚焦、Tab 停靠 61 站、焦点环 `1px solid ink + offset 2px`、Enter 可激活** | 手机内可点元素全部补 `role="button"` + `tabindex="0"`；纸底与墨底上焦点环都可见 |
| 动效终态 | 0/0/0/0 | **0/0/0/0** | 播完 1.5s 无半透明残留、running 动画 0 |
| 重播 3 次 | 不叠加 | **动画对象 8 / 2 / 8 / 4，不叠加** | 播完仍归零 |
| 降级 | 通过 | **通过** | `prefers-reduced-motion` 下 maxDur 1ms、CSS 动画 0；Tweaks「动效 关」同样 0 |
| 时间轴游标 | 通过 | **300ms 时 visible / translateX(145px)，播完 hidden** | 刻度文字 0/120/240/360/480/600 齐全 |
| **刻度点 bug（P2-1）** | 16 个点各带一个被压扁的空心圈 | **16 个 `.rk-dot` 均为 5×5，`::before: content = none`** | 类名撞 `.dot` 已解开；7 张动效预览图已重出 |
| S7b 吸底 | 间隙 120px | **四星底 3321 → 按钮条顶 3440，间隙 119px** | `scrollTop 343 = 1123 − 780`，确为滚到底 |
| S3 对撞卡 | 未选中卡 `opacity .45` → 文字 2.3:1 | **改为 `.is-dim`（文字 → `--muted` 4.82:1 + 边框/底色弱化），不再降整体透明度** | 前瞻提醒已闭环 |

**回归结论：PASS（P0 = 0，P1 = 0）。** 剩余 P2-6（桌面层控件 20~30px）、P2-7（10px 色板标注）只存在于评审画布外壳，不进入小程序界面，可留到下一版整理。

**唯一待产品拍板（非缺陷）**：衬线大标题依赖 `Songti SC`，Android 无此字体，需决定是否内嵌思源宋体子集（约 200KB），详见 `ui-spec.md` 8.2。
