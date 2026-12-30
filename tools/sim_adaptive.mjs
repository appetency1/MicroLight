// 自适应引擎仿真：验收敛效果、题量分布、典型人格是否分得开
// 运行：node tools/sim_adaptive.mjs

import { CORE } from '../uniapp/MicroLight/common/bank.core.js'
import { BRANCHES } from '../uniapp/MicroLight/common/bank.branches.js'
import { FORM } from '../uniapp/MicroLight/common/bank.form.js'
import { CONSTRAINTS } from '../uniapp/MicroLight/common/engine.js'
import { nextQuestion, rankJobsAdaptive, buildAdaptiveResult, LIMITS } from '../uniapp/MicroLight/common/adaptive.js'

const DIMS = ['R', 'I', 'A', 'S', 'E', 'C']

// 用固定种子的伪随机，保证每次跑结果一样
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function run(answers, policy, maxQ = 40) {
  const trace = []
  for (let i = 0; i < maxQ; i++) {
    const nx = nextQuestion(answers)
    if (nx.done) break
    const q = nx.question
    const v = policy(q)
    if (v === undefined || v === null) break
    answers[q.id] = v
    trace.push({ id: q.id, phase: nx.phase, text: q.text, value: v, pair: q.pair || null })
  }
  return trace
}

// ---------- 1. 六种典型人格 ----------
const PERSONAS = DIMS.map(d => ({ dim: d, name: `偏${d}型` }))

console.log('\n=== 1. 典型人格 ===')
const top1s = []
for (const p of PERSONAS) {
  const answers = {}
  const policy = q => {
    if (q.phase === 'core' || q.phase === 'branch') {
      const dim = q.dim || (CORE.find(c => c.id === q.id) || {}).dim
      return dim === p.dim ? 5 : 2
    }
    if (q.phase === 'duel') {
      // 选与人格维度更贴的那一侧，返回该选项的真实分值
      const nameA = (q.options[0].label.match(/（(.+)）/) || [])[1]
      const jobsA = BRANCHES[p.dim] ? BRANCHES[p.dim].probes.flatMap(x => x.jobs.map(j => j.name)) : []
      return jobsA.indexOf(nameA) >= 0 ? q.options[0].score : q.options[3].score
    }
    // 形态 / 边界：一律选第 3 个选项，返回其分值
    return q.options[2].score
  }
  const trace = run(answers, policy)
  const r = buildAdaptiveResult(answers)
  const top1 = r.jobs[0]
  top1s.push(top1.name)
  console.log(
    `${p.name.padEnd(6)} 题量 ${String(trace.length).padStart(2)} | ` +
    `Top1 ${top1.name}（${top1.fit}）| 第4名 ${r.jobs[3] ? r.jobs[3].name + '（' + r.jobs[3].fit + '）' : '-'} | ` +
    `分差 ${r.gap}`
  )
}
const uniq = new Set(top1s)
console.log(`\nTop1 互不相同：${uniq.size === 6 ? '是' : '否'}（${uniq.size}/6 去重）`)

// ---------- 2. 随机画像：题量与分差分布 ----------
console.log('\n=== 2. 随机画像 2000 次 ===')
const rnd = mulberry32(20261024)
const qcounts = []
const gaps = []
for (let i = 0; i < 2000; i++) {
  const answers = {}
  const policy = q => {
    if (q.ui === 'scale5') return 1 + Math.floor(rnd() * 5)
    return q.options[Math.floor(rnd() * q.options.length)].score
  }
  const trace = run(answers, policy)
  const jobs = rankJobsAdaptive(answers)
  qcounts.push(trace.length)
  gaps.push(jobs.length >= 4 ? jobs[0].fit - jobs[3].fit : 0)
}
qcounts.sort((a, b) => a - b)
gaps.sort((a, b) => a - b)
const avg = a => (a.reduce((x, y) => x + y, 0) / a.length)
const pct = (a, p) => a[Math.floor(a.length * p)]
console.log(`题量  min ${qcounts[0]} / P25 ${pct(qcounts, .25)} / 中位 ${pct(qcounts, .5)} / P75 ${pct(qcounts, .75)} / max ${qcounts[qcounts.length - 1]}`)
console.log(`分差  min ${gaps[0]} / 中位 ${pct(gaps, .5)} / 均值 ${avg(gaps).toFixed(1)} / max ${gaps[gaps.length - 1]}`)

// ---------- 3. 分支覆盖是否均衡 ----------
console.log('\n=== 3. 分支覆盖（2000 次随机，看进入哪条支）===')
const rnd2 = mulberry32(77)
const branchHit = {}
for (let i = 0; i < 2000; i++) {
  const answers = {}
  const pick = (q) => (q.ui === 'scale5' ? 1 + Math.floor(rnd2() * 5) : q.options[Math.floor(rnd2() * q.options.length)].score)
  const policy = q => pick(q)
  run(answers, policy)
  const r = buildAdaptiveResult(answers)
  const b = r.jobs[0] && r.jobs[0].branch
  branchHit[b] = (branchHit[b] || 0) + 1
}
const total = Object.values(branchHit).reduce((a, b) => a + b, 0)
Object.keys(branchHit).sort().forEach(k => {
  console.log(`  ${k}: ${(branchHit[k] / total * 100).toFixed(1)}%`)
})

// ---------- 4. 对撞题是否真的会变化 ----------
console.log('\n=== 4. 对撞题动态性 ===')
const seen = new Set()
const rnd3 = mulberry32(9)
for (let i = 0; i < 300; i++) {
  const answers = {}
  const policy = q => (q.ui === 'scale5' ? 1 + Math.floor(rnd3() * 5) : q.options[Math.floor(rnd3() * q.options.length)].score)
  const trace = run(answers, policy)
  trace.filter(t => t.phase === 'duel' && t.pair).forEach(t => seen.add(t.pair.join(' vs ')))
}
console.log(`  300 次里出现的对撞题组合数：${seen.size}`)
