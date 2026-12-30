// 静态检索：合规用语 / 外链 / 动效实现约束 / 文档一致性
const fs = require('fs')
const path = require('path')

const DESIGN = 'D:/AI Code/MicroLight/design'
const html = fs.readFileSync(path.join(DESIGN, 'microlight-ui-v1.html'), 'utf8')
const spec = fs.readFileSync(path.join(DESIGN, 'ui-spec.md'), 'utf8')
const readme = fs.readFileSync(path.join(DESIGN, 'README.md'), 'utf8')

const out = {}
const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu
out.emoji = html.match(emojiRe) || []
out.scrollIntoView = (html.match(/scrollIntoView/g) || []).length
out.setInterval = (html.match(/setInterval/g) || []).length
out.keyframes = [...html.matchAll(/@keyframes\s+([\w-]+)/g)].map(m => m[1])
out.animationDecl = [...html.matchAll(/animation:\s*([^;{}]+);/g)].map(m => m[1].trim())
out.externalUrls = (html.match(/https?:\/\/[^\s"'<>)]+/g) || [])
out.anchorCount = (html.match(/<a\s/g) || []).length
out.judgement = html.match(/你适合|最适合|你应该成为/g) || []
out.frameIds = [...html.matchAll(/data-screen="(S[^"]+)"/g)].map(m => m[1])
out.phoneCount = (html.match(/class="phone/g) || []).length
out.stageCount = (html.match(/data-demo="/g) || []).length

// 绝对化用语逐条上下文（只取出现行，标注是否为注释）
const lines = html.split('\n')
const absRe = /最|第一|最佳|唯一|百分百|保证/
out.absHits = []
lines.forEach((l, i) => {
  if (!absRe.test(l)) { return }
  const inComment = /^\s*(\/\*|\*|\/\/)/.test(l) || /\/\*.*\*\/\s*$/.test(l)
  out.absHits.push({ line: i + 1, inComment: inComment, text: l.trim().slice(0, 90) })
})

// 文档：屏数表述
out.docScreenMentions = {
  readme12: /12 屏/.test(readme),
  spec12: /12 屏/.test(spec),
  htmlLedeTen: /十屏/.test(html),
  specSection06Ten: /06 S1~S10/.test(html),
  readmeScreenList: (readme.match(/01-home|11-mine-empty/g) || [])
}

// ui-spec 第五节覆盖的屏
const sec5 = spec.split('## 五、动效')[1] || ''
const covered = [...sec5.matchAll(/####\s*(S[\w/ ]+)/g)].map(m => m[1].trim())
out.spec5Covered = covered
out.spec5Missing = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S7b', 'S8', 'S9', 'S10', 'S11']
  .filter(id => !covered.some(c => c.includes(id)))

// preview 目录
out.preview = fs.readdirSync(path.join(DESIGN, 'preview')).sort()

// 文档频率：muted 值
out.mutedOld = /#8B8578/.test(html) ? 'html 仍有旧值' : 'html 无旧值'
out.mutedNew = /#6F6A5D/.test(html)

console.log(JSON.stringify(out, null, 1))
