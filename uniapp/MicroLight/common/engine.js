// 测评分支引擎：18 题定方向 → 10 题深挖 → 岗位排序
// 设计原则：题目与岗位直连，不做"方向族"这种中间层

import { CORE, DIM_NAME, DIM_DESC } from './bank.core.js'
import { BRANCHES } from './bank.branches.js'

export const DIMS = ['R', 'I', 'A', 'S', 'E', 'C']

export const CONSTRAINTS = [
  { id: 'K1', key: 'learning_cost', text: '一份工作需要你先投入两年学习才能入门，期间收入很低',
    options: [['可以接受', 3], ['看这个方向值不值', 2], ['最多接受一年', 1], ['不能接受，我需要尽快有收入', 0]] },
  { id: 'K2', key: 'location', text: '工作地点这件事',
    options: [['只要能做这件事，去哪都行', 3], ['可以离开家，但希望在大城市', 2], ['最好在离家近的城市', 1], ['必须在家乡', 0]] },
  { id: 'K3', key: 'income_expect', text: '起步阶段的收入',
    options: [['够生活就行，我更看重成长', 3], ['略低于同龄人也可以', 2], ['要和同龄人差不多', 1], ['必须明显高于同龄人', 0]] },
  { id: 'K4', key: 'time', text: '每周能投入到工作上的时间',
    options: [['愿意投入很多，前期拼一拼', 3], ['正常强度，偶尔加班可以', 2], ['希望时间规律，尽量不加班', 1], ['必须有大量自己的时间', 0]] }
]

const r1 = n => Math.round(n * 10) / 10

// 第一段：6 维打分
export function scoreCore(answers) {
  const sum = {}, cnt = {}
  for (const q of CORE) {
    const v = answers[q.id]
    if (typeof v !== 'number') continue
    sum[q.dim] = (sum[q.dim] || 0) + (v - 1)
    cnt[q.dim] = (cnt[q.dim] || 0) + 1
  }
  const scores = {}
  for (const d of DIMS) {
    scores[d] = cnt[d] ? r1((sum[d] / cnt[d]) / 4 * 100) : null
  }
  const ranked = DIMS.filter(d => scores[d] !== null).sort((a, b) => scores[b] - scores[a])
  return { scores, ranked, top: ranked[0], second: ranked[1] }
}

// 第二段：该维度下的 10 个探针排序
export function rankProbes(dim, answers) {
  const b = BRANCHES[dim]
  if (!b) return []
  return b.probes
    .map(p => {
      const v = answers[p.id]
      return Object.assign({}, p, {
        raw: typeof v === 'number' ? v : null,
        score: typeof v === 'number' ? (v - 1) * 25 : null
      })
    })
    .filter(p => p.score !== null)
    .sort((a, b2) => b2.score - a.score)
}

// 岗位排序：探针得分越高，其对应岗位越靠前；同一题第二个岗位略降权
export function rankJobs(dim, answers) {
  const probes = rankProbes(dim, answers)
  const map = new Map()
  for (const p of probes) {
    p.jobs.forEach((j, idx) => {
      const cur = map.get(j.name) || Object.assign({}, j, { score: 0, probes: [] })
      cur.score += p.score - idx * 8
      if (cur.probes.indexOf(p.id) < 0) cur.probes.push(p.id)
      map.set(j.name, cur)
    })
  }
  const list = [...map.values()].sort((a, b) => b.score - a.score)
  // 用绝对分而不是相对最大值：否则第一名永远 100，看不出他跟第二名差多少
  return list.map(j => Object.assign({}, j, {
    fit: Math.max(0, Math.min(100, Math.round(j.score)))
  }))
}

export function readConstraints(answers) {
  const out = {}
  for (const c of CONSTRAINTS) {
    const v = answers[c.id]
    out[c.key] = typeof v === 'number' ? v : null
  }
  return out
}

// 汇总：给结果页和 AI 使用的完整结构
export function buildResult(answers) {
  const core = scoreCore(answers)
  const dim = core.top
  const probes = rankProbes(dim, answers)
  const jobs = rankJobs(dim, answers)
  return {
    core,
    branch: dim,
    branchName: BRANCHES[dim] ? BRANCHES[dim].name : '',
    dimName: DIM_NAME[dim],
    dimDesc: DIM_DESC[dim],
    probes,
    jobs,
    constraints: readConstraints(answers),
    topJobs: jobs.slice(0, 3),
    avoidJobs: jobs.slice(-1)
  }
}

// 题目清单：按当前进度返回下一题
export function buildSequence() {
  const seq = []
  CORE.forEach(q => seq.push({ phase: 'core', id: q.id, dim: q.dim, text: q.text, ui: 'scale5' }))
  // 分支题在答完 core 后动态插入
  CONSTRAINTS.forEach(c => seq.push({
    phase: 'constraint', id: c.id, text: c.text, ui: 'choice',
    options: c.options.map((o, i) => ({ key: 'ABCD'[i], label: o[0], score: o[1] }))
  }))
  return seq
}

export function branchQuestions(dim) {
  const b = BRANCHES[dim]
  if (!b) return []
  return b.probes.map(p => ({
    phase: 'branch', id: p.id, dim, text: p.text, ui: 'scale5'
  }))
}

export const TOTAL_INTEREST = CORE.length
export const BRANCH_LEN = 10
export const TOTAL_QUESTIONS = CORE.length + BRANCH_LEN + CONSTRAINTS.length
