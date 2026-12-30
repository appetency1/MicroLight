// 工作形态：判断用户更适合「被雇佣」还是「自己干」
// 注意：这里测的是偏好与耐受度，不是「你能不能创业成功」，结果文案必须守住这条线

export const FORM = [
  {
    id: 'F1', key: 'goal_source', label: '目标来源',
    text: '没人给你派活的时候，你通常——',
    options: [
      ['自己找事做，能排出先后顺序', 3],
      ['知道该做什么，但需要有人确认一下', 2],
      ['先歇着，等有明确任务再说', 1],
      ['完全不知道从哪下手', 0]
    ]
  },
  {
    id: 'F2', key: 'structure_need', label: '结构需求',
    text: '进一个全新的环境，你最需要的是——',
    options: [
      ['自己先把规则摸出来', 3],
      ['先观察一阵，再慢慢上手', 2],
      ['有人带一遍流程', 1],
      ['一份写清楚的规矩', 0]
    ]
  },
  {
    id: 'F3', key: 'income_tolerance', label: '收入波动',
    text: '收入可能这个月多、下个月少，你能接受吗',
    options: [
      ['能接受，我更怕一成不变', 3],
      ['能接受，但要有底线', 2],
      ['希望每个月差不多', 1],
      ['必须有稳定收入', 0]
    ]
  },
  {
    id: 'F4', key: 'feedback_tolerance', label: '无反馈耐受',
    text: '你做一件事，半年内没人告诉你做得对不对',
    options: [
      ['我自己能判断好坏', 3],
      ['能撑住，但会有点不安', 2],
      ['会开始怀疑自己，需要有人确认', 1],
      ['撑不下去，我需要及时反馈', 0]
    ]
  },
  {
    id: 'F5', key: 'outreach_willing', label: '主动获客',
    text: '为了把东西卖出去，你要主动去找陌生的人谈',
    options: [
      ['可以，我不怵这个', 3],
      ['能谈，但不享受', 2],
      ['很勉强', 1],
      ['完全不想做', 0]
    ]
  }
]

export const FORM_MAX = FORM.length * 3

/**
 * @returns {{score:number, band:'employed'|'neutral'|'self', items:Array, low:string[]}}
 */
export function formProfile(answers) {
  let sum = 0
  let n = 0
  const items = []
  const low = []
  for (const f of FORM) {
    const v = answers[f.id]
    if (typeof v !== 'number') continue
    sum += v
    n++
    items.push({ id: f.id, key: f.key, label: f.label, score: v })
    if (v <= 1) low.push(f.label)
  }
  const score = n ? Math.round((sum / (n * 3)) * 100) : null
  let band = 'neutral'
  if (score !== null) {
    if (score < 35) band = 'employed'
    else if (score > 65) band = 'self'
  }
  return { score, band, items, low, answered: n }
}

export const BAND_TEXT = {
  employed: {
    title: '更像被雇佣型',
    line: '有明确的目标、清楚的流程、稳定的收入，你会更省力。',
    caution: '这不代表你能力差，只说明你需要一个能给你框架的环境。'
  },
  neutral: {
    title: '两种都行',
    line: '给你框架你能做好，没人管你也能推进，取决于具体做什么事。',
    caution: '这类人换工作形态的成本最低，但也很容易一直在观望。'
  },
  self: {
    title: '更像自雇型',
    line: '你受得了没人派活、没人确认、收入起伏，也愿意自己去找人买单。',
    caution: '自雇倾向高不等于该去创业。它只说明"被别人安排"这件事会让你消耗更大。'
  }
}
