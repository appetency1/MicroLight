// DeepSeek 调用 + 证据包 + 校验 + 模板兜底
// 输出契约：定位 / 简述 / 3 个岗位 / 1 个不建议 —— 不给分数，不给"方向族"

import { CONFIG } from './config.js'
import { CORE, DIM_NAME } from './bank.core.js'
import { BRANCHES } from './bank.branches.js'
import { BAND_TEXT, FORM } from './bank.form.js'

const BANNED = ['最适合', '最佳', '天生适合', '你一定会', '保证', '注定', '完美', '绝对', '必然', '适合创业', '创业成功', '一定能做成']

export const SYSTEM_PROMPT = `你是「微光」的结果解释员。用户刚答完一份职业兴趣测评，你要给出一个明确结论，不是一份报告。

【铁律】
1. 只能使用证据包里的事实，包外的一律不写。
2. 岗位名只能从 allowed_job_names 里选，不得自己发明任何职业或岗位。
3. 严禁出现：最适合、最佳、天生适合、你一定会、保证、注定、完美、绝对。
4. 严禁编造薪资、学历、就业率、行业前景、晋升速度。
5. 不用感叹号，不用排比句，不写鼓励语，不写结束语。
6. 不要复述分数，不要写"你的X维度得分为Y"。

【怎么写】
- headline：一句定位。要具体到"他在什么情境下会怎样"，不能写成标签（不要"你是XX型的人"）。
- summary：第一句直接给结论。中间两三句给依据，每一句都要指到具体那道题（用 [Q08] 这样的标记）。最后一句说一个现实提醒，比如门槛、或他可能会难受的地方。
- insight：这次最该让他知道、但他自己可能没意识到的一点。优先写"两个选择互相矛盾"的地方（比如一边说喜欢自己琢磨，一边说希望有人定好方法）。没有矛盾就写一个他自己没说出口的倾向。必须引用题号。
- jobs：3 个具体岗位。why 说清"为什么是他"，必须指到题，不超过 40 字。
- avoid：从候选中挑一个排在后面、但他可能误以为适合自己的，说清为什么先别选。

【什么叫做到了】
读者看完应该能指着某一句说"对，就是这样"，而不是"嗯，挺准"。前者是具体的，后者是模糊的。
所以禁止写"你是个有想法的人""你比较内向"这类谁都能套的话。

【输出】
只返回 JSON，不要任何前后缀：
{
  "headline": "定位，不超过18字",
  "summary": "150~220字",
  "insight": "一句他最该知道但可能没意识到的事，30~60字",
  "jobs": [
    {"name": "岗位名", "why": "理由，不超过40字", "refs": ["Q08"]},
    {"name": "岗位名", "why": "理由，不超过40字", "refs": ["A03"]},
    {"name": "岗位名", "why": "理由，不超过40字", "refs": ["A08"]}
  ],
  "avoid": {"name": "岗位名", "why": "为什么先别选，不超过40字"}
}`

// 组装给模型的封闭世界
export function buildPack(result, answers) {
  const answered = []
  CORE.forEach(q => {
    if (typeof answers[q.id] === 'number') {
      answered.push({ q: q.id, text: q.text, raw: answers[q.id] })
    }
  })
  for (const d of Object.keys(BRANCHES)) {
    BRANCHES[d].probes.forEach(p => {
      if (typeof answers[p.id] === 'number') {
        answered.push({ q: p.id, text: p.text, raw: answers[p.id] })
      }
    })
  }
  FORM.forEach(f => {
    if (typeof answers[f.id] === 'number') {
      answered.push({ q: f.id, text: f.text, raw: answers[f.id] })
    }
  })

  const form = result.form || {}
  return {
    dim_scores: result.core.scores,
    focus: result.dimName,
    probes: result.probes.slice(0, 5).map(p => ({ id: p.id, text: p.text, score: p.score })),
    jobs: result.jobs.slice(0, 6).map(j => ({ name: j.name, daily: j.daily, entry: j.entry, fit: j.fit })),
    form: {
      score: form.score,
      band: form.band,
      band_text: (BAND_TEXT[form.band] || {}).title || '',
      low_items: form.low || []
    },
    constraints: result.constraints,
    answers: answered,
    allowed_job_names: result.jobs.slice(0, 8).map(j => j.name),
    allowed_refs: answered.map(a => a.q),
    low_refs: FORM.filter(f => typeof answers[f.id] === 'number' && answers[f.id] <= 1).map(f => f.id)
  }
}

function request(messages, pack) {
  const useProxy = !!CONFIG.proxyUrl
  return new Promise((resolve, reject) => {
    uni.request({
      url: useProxy ? CONFIG.proxyUrl : `${CONFIG.baseUrl}/chat/completions`,
      method: 'POST',
      timeout: CONFIG.timeout,
      header: useProxy
        ? { 'Content-Type': 'application/json' }
        : { 'Content-Type': 'application/json', Authorization: `Bearer ${CONFIG.apiKey}` },
      data: useProxy
        ? { pack }
        : {
            model: CONFIG.model,
            messages,
            response_format: { type: 'json_object' },
            temperature: CONFIG.temperature,
            max_tokens: CONFIG.maxTokens
          },
      success: res => {
        if (res.statusCode !== 200) { reject(new Error('HTTP ' + res.statusCode)); return }
        const d = res.data || {}
        const content = typeof d.content === 'string'
          ? d.content
          : (d.choices && d.choices[0] && d.choices[0].message && d.choices[0].message.content)
        if (!content) { reject(new Error('empty_content')); return }
        const fr = d.choices && d.choices[0] && d.choices[0].finish_reason
        if (fr === 'length') { reject(new Error('truncated')); return }
        resolve(content)
      },
      fail: err => reject(new Error('network:' + (err.errMsg || 'fail')))
    })
  })
}

function parseJson(content) {
  return JSON.parse(String(content).trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim())
}

export function validate(out, pack) {
  const errors = []
  const names = new Set(pack.allowed_job_names || [])
  const refs = new Set(pack.allowed_refs || [])

  if (!out || typeof out !== 'object') return { ok: false, errors: ['输出不是对象'] }
  if (!out.headline) errors.push('缺少 headline')
  if (!out.summary) errors.push('缺少 summary')
  if (!out.insight) errors.push('缺少 insight')
  if (!Array.isArray(out.jobs) || out.jobs.length < 3) errors.push('jobs 不足 3 个')
  if (!out.avoid || !out.avoid.name) errors.push('缺少 avoid')
  if (errors.length) return { ok: false, errors }

  if (String(out.headline).length > 18) errors.push('headline 超过 18 字')
  if (out.insight) {
    const il = String(out.insight).length
    if (il < 20 || il > 80) errors.push(`insight 长度 ${il}，应为 20~80`)
    if (Array.isArray(out.insight_refs)) {
      out.insight_refs.forEach(r => { if (!refs.has(r)) errors.push(`insight 引用了不存在的题 ${r}`) })
    }
  }
  // 人格标签禁用词：A 版只描述情境，不下类型判定
  const LABELS = ['型人格', '你是那种', '属于', 'ISTJ', 'ENFP']
  for (const w of LABELS) {
    if (String(out.headline).indexOf(w) >= 0) errors.push(`headline 出现类型标签「${w}」`)
  }
  const sl = String(out.summary).length
  if (sl < 120 || sl > 300) errors.push(`summary 长度 ${sl}，应为 120~300`)

  out.jobs.slice(0, 3).forEach((j, i) => {
    if (!names.has(j.name)) errors.push(`jobs[${i}] 岗位「${j.name}」不在候选里`)
    if (!j.why || String(j.why).length > 45) errors.push(`jobs[${i}].why 缺失或超过 45 字`)
    if (Array.isArray(j.refs)) {
      j.refs.forEach(r => { if (!refs.has(r)) errors.push(`jobs[${i}] 引用了不存在的题 ${r}`) })
    }
  })
  if (!names.has(out.avoid.name)) errors.push(`avoid 岗位「${out.avoid.name}」不在候选里`)

  const all = [out.headline, out.summary, out.avoid.why]
    .concat(out.jobs.map(j => j.why)).join('')
  for (const w of BANNED) if (all.indexOf(w) >= 0) errors.push(`出现禁用词「${w}」`)
  if (all.indexOf('!') >= 0 || all.indexOf('！') >= 0) errors.push('出现感叹号')
  if (/\d+\s*(元|k|万)/i.test(all)) errors.push('出现疑似薪资数字')

  return { ok: errors.length === 0, errors }
}

// 兜底：不调模型也能给出结论（岗位来自排序结果，事实准确）
export function templateResult(result, pack) {
  const j = result.topJobs
  const d = result.dimName || DIM_NAME[result.core.top]
  const best = result.probes[0]
  const scene = best ? best.text : '具体做事'
  return {
    headline: `你更像把${d}做扎实的人`,
    summary: `你在这份测评里最明显的一点，是对「${scene}」这类事反应最强。` +
      `这决定了你更适合做能看见具体产出、并且需要自己动手把细节做对的岗位。` +
      `下面三个方向都和这一点有关，其中第一个最贴。` +
      `提醒一句：这类岗位入门看的是作品或实操能力，学历只是门槛，进得去靠的是能拿出东西。`,
    jobs: j.map(x => ({
      name: x.name,
      why: `和你在「${scene}」上的偏好对得上`,
      refs: best ? [best.id] : []
    })),
    avoid: {
      name: (result.avoidJobs[0] || j[j.length - 1] || {}).name || '',
      why: '这行要的日常状态，和你答题时表现出的偏好差得比较远'
    },
    insight: best
      ? `你在「${best.text}」这类事上反应最强，但同一批题里也有你明显想避开的；这两件事放在一起，比单独看分数更能说明你适合什么样的日常。`
      : '',
    insight_refs: best ? [best.id] : [],
    form_note: result.formText && result.formText.title
      ? `工作形态上，${result.formText.title}：${result.formText.line}`
      : '',
    _source: 'template'
  }
}

export async function analyze(result, answers) {
  const pack = buildPack(result, answers)
  if (!CONFIG.apiKey && !CONFIG.proxyUrl) {
    return Object.assign(templateResult(result, pack), { _fallback_reason: 'no_api_key', _errors: [] })
  }

  let lastErrors = []
  for (let i = 0; i < 2; i++) {
    try {
      let user = '证据包：\n' + JSON.stringify(pack)
      if (lastErrors.length) user += '\n\n上次输出有以下问题，请修正：\n- ' + lastErrors.join('\n- ')
      const content = await request([
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: user }
      ], pack)
      const out = parseJson(content)
      const v = validate(out, pack)
      if (v.ok) return Object.assign(out, { _source: 'ai', _errors: [] })
      lastErrors = v.errors
    } catch (e) {
      lastErrors = [String(e.message || e)]
    }
  }
  return Object.assign(templateResult(result, pack), {
    _fallback_reason: 'validation_failed',
    _errors: lastErrors
  })
}
