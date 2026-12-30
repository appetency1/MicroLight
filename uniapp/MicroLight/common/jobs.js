// 岗位查询与派生
// 数据全部来自既有题库（bank.branches.js / bank.core.js / engine.js），
// 不新增虚构岗位，也不编造数字；取不到就返回空，由页面决定怎么兜底。

import { BRANCHES } from './bank.branches.js'
import { DIM_NAME, DIM_DESC } from './bank.core.js'
import { CONSTRAINTS } from './engine.js'

// 维度 → 一句人话，用在详情页「为什么是它」
const DIM_LABEL = {
  R: '偏好动手做出结果',
  I: '偏好拆解问题、验证假设',
  A: '偏好原创表达与审美',
  S: '偏好助人、改善他人处境',
  E: '偏好说服、推动事情发生',
  C: '偏好秩序、精确与可重复'
}

// 现实四件事的展示顺序：按「对能不能干下去的影响」排，不按题号排
const REALITY_ORDER = [
  { key: 'learning_cost', label: '学习成本' },
  { key: 'income_expect', label: '起步收入' },
  { key: 'time', label: '时间强度' },
  { key: 'location', label: '地点要求' }
]

/** 按岗位名找到它在题库里的原始定义 */
export function jobInfo(name) {
  if (!name) return null
  const target = String(name)
  const dims = Object.keys(BRANCHES)
  for (let i = 0; i < dims.length; i++) {
    const dim = dims[i]
    const branch = BRANCHES[dim]
    const probes = branch.probes || []
    for (let p = 0; p < probes.length; p++) {
      const jobs = probes[p].jobs || []
      for (let j = 0; j < jobs.length; j++) {
        if (jobs[j].name === target) {
          return {
            name: jobs[j].name,
            daily: jobs[j].daily || '',
            entry: jobs[j].entry || '',
            dim: dim,
            dimName: DIM_NAME[dim] || '',
            dimDesc: DIM_DESC[dim] || '',
            branchName: branch.name || ''
          }
        }
      }
    }
  }
  return null
}

/** 日常拆成 2~4 条短句：写具体动作，不写形容词 */
export function dailyList(job) {
  if (!job || !job.daily) return []
  const parts = String(job.daily).split(/[、，,]/).map(s => s.trim()).filter(Boolean)
  return parts.slice(0, 4)
}

/** 进入要求拆成 2~3 条 */
export function entryList(job) {
  if (!job || !job.entry) return []
  const parts = String(job.entry).split(/[、，,]/).map(s => s.trim()).filter(Boolean)
  return parts.slice(0, 3)
}

/**
 * 现实四件事：用户自己在答题时对这四条边界的接受度
 * level 0~4 是「接受度」的格子数（0 = 完全不能接受），answer 是当时选的那句原文。
 * 没答到这一条时 level 为 null，页面要显示"没答到"，不能当成 0。
 */
export function realityStars(result) {
  const cons = (result && result.constraints) || {}
  const out = []
  REALITY_ORDER.forEach(o => {
    const c = CONSTRAINTS.filter(x => x.key === o.key)[0]
    const idx = typeof cons[o.key] === 'number' ? cons[o.key] : null
    if (!c || idx === null || !c.options || !c.options[idx]) {
      out.push({ key: o.key, label: o.label, level: null, answer: '这次没答到这一条' })
      return
    }
    const pair = c.options[idx]
    out.push({
      key: o.key,
      label: o.label,
      level: Math.round((pair[1] / 3) * 4),
      answer: pair[0]
    })
  })
  return out
}

/**
 * 「为什么是它」：最多两条，都来自真实数据
 * 1) 核心维度得分（0~100，来自 result.core.scores）
 * 2) 工作形态匹配（result.form.score + result.formText）
 * chip 是界面上显示的小标签：维度用分数，形态用档位名（分数在这里会误导）。
 */
export function reasonsFor(result, jobName) {
  if (!result) return []
  const out = []
  const job = jobInfo(jobName)
  const scores = (result.core && result.core.scores) || {}

  if (job && typeof scores[job.dim] === 'number') {
    const s = Math.round(scores[job.dim])
    out.push({
      key: 'dim',
      chip: String(s),
      label: DIM_LABEL[job.dim] || '这个方向的核心偏好',
      text: '你在「' + job.dimDesc + '」这一类上得分 ' + s + '，它占了这个方向日常的一大半。'
    })
  }

  const form = result.form || {}
  const ft = result.formText
  if (ft && typeof form.score === 'number') {
    out.push({
      key: 'form',
      chip: ft.title,
      label: '更适合哪种工作形态',
      text: ft.line
    })
  }

  return out
}
