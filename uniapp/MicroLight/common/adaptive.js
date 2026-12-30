// 自适应出题引擎：每一题都由前面已答的内容决定，逐步收束到具体岗位
// 题量不固定：识别得快就早停，模棱两可就多问几题
//
// 流程：摸底(8) → 分支深挖(4~8) → 岗位对撞(2) → 工作形态(5) → 现实边界(4)

import { CORE, DIM_NAME } from './bank.core.js'
import { BRANCHES } from './bank.branches.js'
import { FORM, FORM_MAX, formProfile, BAND_TEXT } from './bank.form.js'
import { CONSTRAINTS, DIMS, scoreCore } from './engine.js'

export const LIMITS = {
  core: 8,
  perBranch: 3,        // 每支问几题
  branches: 3,         // 同时盯几支（真Top1落在前3支内的概率 87.9%，见 tools/analyze_riasec.py）
  branchMin: 6,
  branchMax: 9,
  duel: 2,
  gapForEarlyStop: 20
}

const r1 = n => Math.round(n * 10) / 10
const has = (answers, id) => typeof answers[id] === 'number'

export const PHASE_LABEL = {
  core: '先看看你偏哪边',
  branch: '往里面再问一层',
  duel: '两种日常，二选一',
  form: '你更适合哪种工作形态',
  constraint: '几条现实边界'
}

// ---------- 岗位打分（探针 + 对撞，纯函数可重放） ----------

export function probeJobs(answers) {
  const map = new Map()
  for (const d of DIMS) {
    const b = BRANCHES[d]
    if (!b) continue
    for (const p of b.probes) {
      const v = answers[p.id]
      if (typeof v !== 'number') continue
      const sc = (v - 1) * 25
      p.jobs.forEach((j, idx) => {
        const cur = map.get(j.name) || Object.assign({}, j, { score: 0, probes: [], branch: d })
        cur.score += sc - idx * 8
        if (cur.probes.indexOf(p.id) < 0) cur.probes.push(p.id)
        map.set(j.name, cur)
      })
    }
  }
  return [...map.values()].sort((a, b) => b.score - a.score)
}

// 对撞配对：由探针结果确定，因此可重放（不需要额外存状态）
export function duelPairs(answers) {
  const top = probeJobs(answers).slice(0, 4)
  if (top.length < 4) return []
  return [
    { id: 'X1', a: top[0], b: top[1] },
    { id: 'X2', a: top[2], b: top[3] }
  ]
}

export function rankJobsAdaptive(answers) {
  const list = probeJobs(answers)
  const byName = new Map(list.map(j => [j.name, j]))
  for (const pair of duelPairs(answers)) {
    const sc = answers[pair.id]
    if (typeof sc !== 'number') continue
    const A = byName.get(pair.a.name)
    const B = byName.get(pair.b.name)
    if (A) A.score += sc
    if (B) B.score -= sc
  }
  const sorted = [...byName.values()].sort((a, b) => b.score - a.score)
  const max = sorted.length ? sorted[0].score : 0
  // 按最高分归一：绝对分累加会一起顶到 100，看不出名次差
  return sorted.map(j => Object.assign({}, j, {
    fit: max > 0 ? Math.round((Math.max(0, j.score) / max) * 1000) / 10 : 0
  }))
}

// 反查某个岗位来自哪道探针——验证任务直接用探针原文当任务描述
export function probeOfJob(jobName) {
  for (const d of DIMS) {
    const b = BRANCHES[d]
    if (!b) continue
    for (const p of b.probes) {
      if (p.jobs.some(j => j.name === jobName)) {
        return { id: p.id, text: p.text, dim: d }
      }
    }
  }
  return null
}

export function gapOf(jobs) {
  if (jobs.length < 4) return jobs.length >= 2 ? jobs[0].fit - jobs[jobs.length - 1].fit : 0
  return jobs[0].fit - jobs[3].fit
}

// ---------- 出题 ----------

function coreNext(answers) {
  const n = CORE.filter(q => has(answers, q.id)).length
  if (n >= LIMITS.core) return null

  // 每维先保底 1 题（不依赖已答）
  for (const d of DIMS) {
    const answeredOne = CORE.some(q => q.dim === d && has(answers, q.id))
    if (!answeredOne) {
      const q = CORE.find(x => x.dim === d && !has(answers, x.id))
      if (q) return q
    }
  }

  // 6 题之后：补最强的那两维，每维各补一题 —— 从这一题开始，题目取决于前面的回答
  const s = scoreCore(answers)
  const cnt = d => CORE.filter(q => q.dim === d && has(answers, q.id)).length
  const dims = s.ranked.slice(0, 2).sort((a, b) => cnt(a) - cnt(b))
  for (const d of dims) {
    const q = CORE.find(x => x.dim === d && !has(answers, x.id))
    if (q) return q
  }
  for (const d of DIMS) {
    const q = CORE.find(x => x.dim === d && !has(answers, x.id))
    if (q) return q
  }
  return null
}

function activeDims(answers) {
  const s = scoreCore(answers)
  // 不再赌"唯一最强的维度"：1 题/维只能猜中 50.6%，
  // 但真 Top1 落在前 3 支里的概率是 87.9%，代价只是多问 2 道
  return s.ranked.filter(d => s.scores[d] !== null).slice(0, LIMITS.branches)
}

function branchAnswered(answers) {
  let n = 0
  for (const d of DIMS) {
    const b = BRANCHES[d]
    if (!b) continue
    b.probes.forEach(p => { if (has(answers, p.id)) n++ })
  }
  return n
}

// 探针层面是否已经分出高下：最好的那题给 5、第 4 好的给 2，就不用再问了
function probeSpread(answers) {
  const scores = []
  for (const d of DIMS) {
    const b = BRANCHES[d]
    if (!b) continue
    b.probes.forEach(p => {
      if (has(answers, p.id)) scores.push((answers[p.id] - 1) * 25)
    })
  }
  if (scores.length < 4) return 0
  scores.sort((a, b) => b - a)
  return scores[0] - scores[3]
}

function branchNext(answers) {
  const done = branchAnswered(answers)
  if (done >= LIMITS.branchMax) return null
  if (done >= LIMITS.branchMin) {
    if (gapOf(rankJobsAdaptive(answers)) >= LIMITS.gapForEarlyStop) return null
    if (probeSpread(answers) >= 75) return null
  }

  const dims = activeDims(answers)
  if (!dims.length) return null

  // 三条支轮转：谁的进度落后就先问谁，保证覆盖而不是把一支问透
  const counts = dims.map(d => {
    const b = BRANCHES[d]
    return b ? b.probes.filter(p => has(answers, p.id)).length : 0
  })
  const order = dims.map((d, i) => i).sort((a, b) => counts[a] - counts[b])
  for (const i of order) {
    const d = dims[i]
    if (counts[i] >= LIMITS.perBranch) continue
    const b = BRANCHES[d]
    if (!b) continue
    const p = b.probes.find(x => !has(answers, x.id))
    if (p) return Object.assign({}, p, { _dim: d })
  }
  return null
}

function duelNext(answers) {
  const pairs = duelPairs(answers)
  for (const p of pairs) {
    if (!has(answers, p.id)) return { phase: 'duel', pair: p }
  }
  return null
}

function formNext(answers) {
  return FORM.find(f => !has(answers, f.id)) || null
}

function constraintNext(answers) {
  return CONSTRAINTS.find(c => !has(answers, c.id)) || null
}

/**
 * 返回下一题，或 { done: true }
 */
export function nextQuestion(answers) {
  const coreQ = coreNext(answers)
  if (coreQ) {
    return {
      done: false,
      phase: 'core',
      question: { id: coreQ.id, phase: 'core', text: coreQ.text, ui: 'scale5' }
    }
  }

  const brQ = branchNext(answers)
  if (brQ) {
    return {
      done: false,
      phase: 'branch',
      question: { id: brQ.id, phase: 'branch', dim: brQ._dim, text: brQ.text, ui: 'scale5' }
    }
  }

  const du = duelNext(answers)
  if (du) {
    const a = du.pair.a
    const b = du.pair.b
    return {
      done: false,
      phase: 'duel',
      question: {
        id: du.pair.id,
        phase: 'duel',
        text: '如果只能在这两种日常里选一种，你更愿意——',
        ui: 'choice',
        options: [
          { key: 'A', label: `${a.daily}（${a.name}）`, score: 25 },
          { key: 'B', label: '略偏前一种', score: 6 },
          { key: 'C', label: '略偏后一种', score: -6 },
          { key: 'D', label: `${b.daily}（${b.name}）`, score: -25 }
        ],
        pair: [a.name, b.name]
      }
    }
  }

  const fq = formNext(answers)
  if (fq) {
    return {
      done: false,
      phase: 'form',
      question: {
        id: fq.id,
        phase: 'form',
        text: fq.text,
        ui: 'choice',
        options: fq.options.map((o, i) => ({ key: 'ABCD'[i], label: o[0], score: o[1] }))
      }
    }
  }

  const cq = constraintNext(answers)
  if (cq) {
    return {
      done: false,
      phase: 'constraint',
      question: {
        id: cq.id,
        phase: 'constraint',
        text: cq.text,
        ui: 'choice',
        options: cq.options.map((o, i) => ({ key: 'ABCD'[i], label: o[0], score: o[1] }))
      }
    }
  }

  return { done: true }
}

// ---------- 汇总结果 ----------

export function readConstraints(answers) {
  const out = {}
  for (const c of CONSTRAINTS) {
    const v = answers[c.id]
    const idx = typeof v === 'number' ? v : null
    out[c.key] = idx
  }
  return out
}

export function estimateProgress(answers) {
  const phases = ['core', 'branch', 'duel', 'form', 'constraint']
  const weights = [8, LIMITS.branchMax, 2, FORM.length, CONSTRAINTS.length]
  const total = weights.reduce((a, b) => a + b, 0)
  const counts = [
    CORE.filter(q => has(answers, q.id)).length,
    branchAnswered(answers),
    duelPairs(answers).filter(p => has(answers, p.id)).length,
    FORM.filter(f => has(answers, f.id)).length,
    CONSTRAINTS.filter(c => has(answers, c.id)).length
  ]
  let done = 0
  for (let i = 0; i < counts.length; i++) done += Math.min(counts[i], weights[i])
  return {
    index: counts.reduce((a, b) => a + b, 0),
    estimateTotal: total,
    percent: Math.min(100, Math.round((done / total) * 100))
  }
}

export function buildAdaptiveResult(answers) {
  const core = scoreCore(answers)
  const jobs = rankJobsAdaptive(answers)
  const form = formProfile(answers)
  const answeredIds = Object.keys(answers).filter(k => has(answers, k))

  const probes = []
  for (const d of DIMS) {
    const b = BRANCHES[d]
    if (!b) continue
    b.probes.forEach(p => {
      if (has(answers, p.id)) {
        probes.push({ id: p.id, dim: d, text: p.text, raw: answers[p.id], score: (answers[p.id] - 1) * 25 })
      }
    })
  }
  probes.sort((a, b) => b.score - a.score)

  return {
    core,
    dimName: DIM_NAME[core.top],
    jobs,
    probes,
    topJobs: jobs.slice(0, 3),
    avoidJobs: jobs.slice(-1),
    form,
    formText: BAND_TEXT[form.band],
    constraints: readConstraints(answers),
    answeredCount: answeredIds.length,
    gap: r1(gapOf(jobs))
  }
}
