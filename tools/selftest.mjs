// 新引擎自测：题库结构 / 分支选择 / 岗位排序区分度 / 校验器
// 运行：node tools/selftest.mjs

import { CORE } from '../uniapp/MicroLight/common/bank.core.js'
import { BRANCHES } from '../uniapp/MicroLight/common/bank.branches.js'
import { DIMS, scoreCore, rankJobs, rankProbes, buildResult, CONSTRAINTS, branchQuestions, TOTAL_QUESTIONS } from '../uniapp/MicroLight/common/engine.js'
import { validate, templateResult, buildPack } from '../uniapp/MicroLight/common/ai.js'
import { nextQuestion, buildAdaptiveResult, rankJobsAdaptive, LIMITS } from '../uniapp/MicroLight/common/adaptive.js'
import { FORM, formProfile } from '../uniapp/MicroLight/common/bank.form.js'

let pass = 0, fail = 0
const check = (n, c, x) => { if (c) { pass++; console.log('  PASS  ' + n) } else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '  → ' + JSON.stringify(x) : '')) } }

// 按目标维度造答案
function answersFor(target, targetVal = 5, otherVal = 2) {
  const a = {}
  for (const q of CORE) a[q.id] = q.dim === target ? targetVal : otherVal
  for (const d of DIMS) for (const p of BRANCHES[d].probes) a[p.id] = d === target ? targetVal : otherVal
  for (const c of CONSTRAINTS) a[c.id] = 2
  return a
}

console.log('\n[1] 题库结构')
check('核心题 18 道', CORE.length === 18, CORE.length)
for (const d of DIMS) check(`核心 ${d} 维 3 题`, CORE.filter(q => q.dim === d).length === 3)
check('分支 6 个', Object.keys(BRANCHES).length === 6)
for (const d of DIMS) {
  const b = BRANCHES[d]
  check(`${d} 分支 10 题`, b.probes.length === 10, b.probes.length)
  check(`${d} 每题 2 个岗位`, b.probes.every(p => p.jobs && p.jobs.length === 2))
}
const allProbes = DIMS.reduce((n, d) => n + BRANCHES[d].probes.length, 0)
check('分支题合计 60', allProbes === 60, allProbes)
check('总题数 = 18+10+4', TOTAL_QUESTIONS === 32, TOTAL_QUESTIONS)

console.log('\n[2] 分支判定：六种典型人格各归其位')
for (const d of DIMS) {
  const a = answersFor(d)
  const s = scoreCore(a)
  check(`${d} 型落到 ${d} 分支`, s.top === d, { top: s.top, scores: s.scores })
}

console.log('\n[3] 岗位排序：同一分支内按探针拉开差距')
{
  const a = answersFor('A')
  // 让 A 分支只有第 3 题最高
  a['A03'] = 5; a['A01'] = 1; a['A02'] = 2; a['A04'] = 2; a['A05'] = 2
  a['A06'] = 2; a['A07'] = 2; a['A08'] = 2; a['A09'] = 2; a['A10'] = 2
  const jobs = rankJobs('A', a)
  check('A03 对应岗位排第一', ['内容编辑', '文案策划'].includes(jobs[0].name), jobs.slice(0, 3).map(j => j.name))
  const fits = jobs.map(j => j.fit)
  check('fit 有区分度（首尾差 > 40）', fits[0] - fits[fits.length - 1] > 40, { top: fits[0], last: fits[fits.length - 1] })
}

console.log('\n[4] 不同人格拿到不同岗位')
{
  const res = {}
  for (const d of DIMS) {
    const r = buildResult(answersFor(d))
    res[d] = r.topJobs[0].name
  }
  console.log('   各维度第一名岗位：', res)
  const uniq = new Set(Object.values(res))
  check('六种人格的 Top1 岗位互不相同', uniq.size === 6, res)
}

console.log('\n[5] 岗位覆盖面')
{
  const names = new Set()
  for (const d of DIMS) for (const p of BRANCHES[d].probes) p.jobs.forEach(j => names.add(j.name))
  check('岗位总数 ≥ 100', names.size >= 100, names.size)
  // 跨分支允许同名（同一岗位可以同时属于多条路径），只校验同一分支内不重复
  const dupIn = []
  for (const d of DIMS) {
    const seen = new Set()
    for (const p of BRANCHES[d].probes) {
      for (const j of p.jobs) {
        if (seen.has(j.name)) dupIn.push(`${d}:${j.name}`)
        seen.add(j.name)
      }
    }
  }
  check('同一分支内岗位不重名', dupIn.length === 0, dupIn.slice(0, 5))
}

console.log('\n[6] 校验器')
{
  const a = answersFor('I')
  const r = buildResult(a)
  const pack = buildPack(r, a)
  const good = {
    headline: '你更像把问题挖到底的人',
    insight: '你在「弄明白原理」上给了高分，但又希望方法被人定好；这两件事放一起，说明你要的是结论清楚、过程有人兜底。',
    summary: '你在这份测评里最明显的一点，是遇到没现成答案的事会想弄明白它为什么这样。' +
      '你在几道追因题上都给了高分，说明你享受的是把混乱的信息整理成能判断的结论这个过程，而不是快速给出一个大概的说法。' +
      '比起拍脑袋决定，你更愿意多花半天把情况搞清楚再动手。' +
      '要提醒的是，这条路入门门槛不低，多数岗位要求相关专业或硕士，前两年做的也多是整理和跑数的活。',
    jobs: [
      { name: pack.allowed_job_names[0], why: '和你在追因类题目上的偏好对得上', refs: [pack.allowed_refs[0]] },
      { name: pack.allowed_job_names[1], why: '你喜欢把复杂信息理清后再下判断', refs: [] },
      { name: pack.allowed_job_names[2], why: '这类工作每天都要面对没现成答案的问题', refs: [] }
    ],
    avoid: { name: pack.allowed_job_names[3], why: '这行更看重快速成交，和你偏好的节奏不同' }
  }
  check('合格输出通过', validate(good, pack).ok === true, validate(good, pack).errors)

  const badName = JSON.parse(JSON.stringify(good)); badName.jobs[0].name = '不存在的岗位'
  check('虚构岗位被拦', validate(badName, pack).ok === false)

  const badBad = JSON.parse(JSON.stringify(good)); badBad.summary = good.summary + '你一定会成功，这是最适合你的。'
  check('禁用词被拦', validate(badBad, pack).ok === false)

  const badRef = JSON.parse(JSON.stringify(good)); badRef.jobs[0].refs = ['X99']
  check('虚构引用被拦', validate(badRef, pack).ok === false)

  const shortSum = JSON.parse(JSON.stringify(good)); shortSum.summary = '太短了'
  check('summary 过短被拦', validate(shortSum, pack).ok === false)

  const excl = JSON.parse(JSON.stringify(good)); excl.summary = good.summary + '真的很棒！'
  check('感叹号被拦', validate(excl, pack).ok === false)
}

console.log('\n[7] 模板兜底')
{
  const a = answersFor('R')
  const r = buildResult(a)
  const t = templateResult(r, buildPack(r, a))
  check('兜底有定位', !!t.headline && t.headline.length <= 18, t.headline)
  check('兜底 3 个岗位', t.jobs.length === 3, t.jobs.length)
  check('兜底岗位名来自排序结果', t.jobs.every(j => r.topJobs.some(x => x.name === j.name)))
  check('兜底有 avoid', !!t.avoid.name)
  check('兜底简述长度合规', t.summary.length >= 120 && t.summary.length <= 300, t.summary.length)
}

console.log('\n[8] 分支题数量与总数')
{
  check('branchQuestions 返回 10 题', branchQuestions('S').length === 10)
  check('未知维度返回空', branchQuestions('Z').length === 0)
}

console.log('\n[9] 题号唯一性（防 ID 冲突回归）')
{
  const ids = []
  CORE.forEach(q => ids.push(q.id))
  Object.keys(BRANCHES).forEach(d => BRANCHES[d].probes.forEach(p => ids.push(p.id)))
  FORM.forEach(f => ids.push(f.id))
  const dup = ids.filter((v, i) => ids.indexOf(v) !== i)
  check('所有题号唯一', dup.length === 0, dup)
  check('CORE 不与 C 支撞号', !CORE.some(q => ids.filter(x => x === q.id).length > 1))
}

console.log('\n[10] 自适应：题量浮动且能收敛')
{
  const run = (answers, policy) => {
    for (let i = 0; i < 40; i++) {
      const nx = nextQuestion(answers)
      if (nx.done) break
      const v = policy(nx.question)
      if (v === undefined) break
      answers[nx.question.id] = v
    }
    return answers
  }
  const pick = (q, seed) => (q.ui === 'scale5') ? seed : q.options[seed % q.options.length].score

  const LOW = LIMITS.core + LIMITS.branchMin + LIMITS.duel + FORM.length + CONSTRAINTS.length
  const HIGH = LIMITS.core + LIMITS.branchMax + LIMITS.duel + FORM.length + CONSTRAINTS.length

  const a1 = run({}, q => pick(q, 5))
  const n1 = Object.keys(a1).length
  check(`极端作答题量在 ${LOW}~${HIGH}`, n1 >= LOW && n1 <= HIGH, n1)

  const a2 = run({}, q => pick(q, 1 + (q.id.charCodeAt(1) % 5)))
  const n2 = Object.keys(a2).length
  check(`另一种作答题量在 ${LOW}~${HIGH}`, n2 >= LOW && n2 <= HIGH, n2)

  const r = buildAdaptiveResult(a2)
  check('结果含工作形态', r.form && typeof r.form.score === 'number', r.form)
  check('结果含岗位分差', typeof r.gap === 'number', r.gap)
  check('Top3 齐全', r.topJobs.length === 3, r.topJobs.length)
  check('岗位 fit 在 0~100', r.jobs.every(j => j.fit >= 0 && j.fit <= 100))
}

console.log('\n[11] 工作形态计分')
{
  const allHigh = {}; FORM.forEach(f => { allHigh[f.id] = 3 })
  const allLow = {}; FORM.forEach(f => { allLow[f.id] = 0 })
  const noFeed = {}
  check('全选偏自雇 → self', formProfile(allHigh).band === 'self', formProfile(allHigh))
  check('全选偏雇佣 → employed', formProfile(allLow).band === 'employed', formProfile(allLow))
  check('全 3 分 = 满分 100', formProfile(allHigh).score === 100)
  check('全 0 分 = 0', formProfile(allLow).score === 0)
  check('未作答不报错', formProfile(noFeed).score === null)
}

console.log('\n[12] 岗位归一化')
{
  const answers = {}
  for (let i = 0; i < 30; i++) {
    const nx = nextQuestion(answers)
    if (nx.done) break
    answers[nx.question.id] = nx.question.ui === 'scale5' ? 5 : nx.question.options[0].score
  }
  const jobs = rankJobsAdaptive(answers)
  const maxFit = Math.max(...jobs.map(j => j.fit))
  check('最高分归一为 100', Math.abs(maxFit - 100) < 0.2, maxFit)
  const tops = jobs.slice(0, 4).map(j => j.fit)
  check('第 4 名不再并列 100', tops[3] < 100 || tops.length < 4, tops)
}

console.log(`\n结果：${pass} passed, ${fail} failed\n`)

process.exit(fail ? 1 : 0)
