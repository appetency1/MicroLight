# 微光 DeepSeek 接入规范 v1

> 配套：`微光AI分析方案-v1.md`（证据包、输出契约、System Prompt、评估集）
> 本文只讲工程侧：选哪个模型、怎么调、有哪些必须防的坑。
> 接口参数以接入时的官方文档为准，本文标注了需要现场复核的项。

---

## 一、模型选择：线上用 chat，离线用 reasoner

| 用途 | 模型 | 理由 |
|---|---|---|
| 线上结果分析 | `deepseek-chat` | 非思考模式，延迟低；JSON Output 支持好 |
| 离线批量评估（50 份评估集） | `deepseek-reasoner` | 思考模式，判断更稳；离线不在乎延迟 |

两者对应同一代底模的不同模式（官方文档标注为 DeepSeek-V3.2，128K 上下文）。

**接入前必做**：跑一次官方 Quick Start，确认当前 `model` 字段可用的名称。模型命名会随版本变化，不要硬编码在业务代码里，放配置表。

---

## 二、基础调用

```python
from openai import OpenAI

client = OpenAI(
    api_key=os.environ["DEEPSEEK_API_KEY"],
    base_url="https://api.deepseek.com",   # OpenAI SDK 兼容
)

resp = client.chat.completions.create(
    model="deepseek-chat",
    messages=[
        {"role": "system", "content": SYSTEM_PROMPT},   # 固定不变，见下
        {"role": "user",   "content": json.dumps(pack, ensure_ascii=False)},
    ],
    response_format={"type": "json_object"},
    temperature=0.6,
    max_tokens=1000,
    frequency_penalty=0.0,
    presence_penalty=0.0,
    stream=False,
    timeout=8,
)
```

小程序端走自己的后端转发，**API Key 绝对不能出现在小程序代码里**。

---

## 三、五个必须防的坑

### 坑 1：JSON Output 会偶发返回空内容

**官方文档明确写了**：使用 JSON Output 时，API 可能偶尔返回空 content。

所以代码里必须有：

```python
content = resp.choices[0].message.content
if not content or not content.strip():
    # 直接重试一次，不要试图解析
    return retry_once()
```

不做这个判断，线上会出现零星的"结果页空白"，且极难复现。

### 坑 2：JSON Output 有三个前提，少一个就不保证

| 前提 | 做法 |
|---|---|
| `response_format` 设为 `{"type": "json_object"}` | 必设 |
| prompt 里必须出现 "json" 这个词 | 在 system prompt 里写"只返回 JSON" |
| prompt 里给一个输出格式示例 | 把五段结构写成示例贴进 prompt |

第二条最容易被忽略。没写 "json" 这个词，模型可能返回带 ``` 包裹的代码块，解析直接失败。

### 坑 3：`max_tokens` 给小了会截断 JSON

450 字中文 ≈ 700~900 token。加上 JSON 结构开销，`max_tokens` 至少给 **1000**。给 500 会稳定截断。

截断的表现是 `finish_reason == "length"` 且 JSON 不闭合——必须判这个字段，不能只靠 try/except。

### 坑 4：不要用流式

流式（`stream: true`）和 JSON Output 组合会让前端拿到半截 JSON，没法增量渲染，也没法在渲染前校验。

**建议**：非流式一次拿全 → 校验 → 通过再渲染。等 4~6 秒是可以接受的，前提是前端有真实的等待反馈（见第五章）。

### 坑 5：DeepSeek 的中文写作偏好

不加约束的话，容易写出排比句、"愿你…"式的祝福、"相信自己"式鼓励。这些在职业分析里都是噪音。

System prompt 里已经禁了感叹号和打鸡血，但建议再加一条：**"不要用排比句，不要用三个以上并列的形容词，不要写结束语。"**

---

## 四、参数建议

| 参数 | 值 | 说明 |
|---|---|---|
| `temperature` | 0.6 | 低于 0.4 会写得干巴、套模板；高于 0.8 开始编。评估时**固定这个值**，否则结果不可复现 |
| `max_tokens` | 1000 | 见坑 3 |
| `frequency_penalty` / `presence_penalty` | 0 | 开了会破坏结构化输出 |
| `top_p` | 默认 | 不要和 temperature 同时调 |
| `timeout` | 8 s | 超过就降级模板 |
| 重试 | 1 次 | 空内容 / 校验不过，各重试 1 次，仍不过降级 |

---

## 五、延迟与体验

| 环节 | 目标 | 做法 |
|---|---|---|
| 首屏反馈 | < 300 ms | 立刻切到分析页骨架 |
| 等待过程 | 4~6 s | **不要转圈**。做一个"正在读你的第 X 题"的动画，按 60 题匀速走，走到 40 左右时结果刚好回来 |
| 超时兜底 | 8 s | 先展示模板版，AI 版回来后静默替换（用户无感） |

那个"正在读你的第 X 题"不是装饰。它把 6 秒的等待变成"它真的在读我的答案"，是这套 AI 分析可信度的一部分。

---

## 六、成本估算

单次调用 token 量（估算）：

| 部分 | tokens |
|---|---|
| System prompt（固定） | ~900 |
| 证据包（60 题 + 画像 + 方向） | ~1800 |
| 输出（450 字 JSON） | ~800 |
| **合计** | **~3500 / 次** |

System prompt 完全固定、且放在最前，可以命中上下文缓存，实际计费会低于上表。具体单价按接入时的官方价目表计算，量级上单次在"分"以下。

MVP 阶段成本不构成约束，但**评估阶段要注意**：50 份评估集 × 多轮 prompt 迭代，跑几百次是常态，先算好预算。

---

## 七、校验顺序（不要跳步）

```
1. content 非空？
2. json.loads 成功？
3. 必需字段齐全（headline / evidence / tension / next_step / uncertainty）？
4. refs_used ⊆ allowed_refs？          ← 幻觉检测
5. 禁用词命中 = 0？
6. 职业名 ⊆ allowed_direction_names？
7. 字数区间（320~450）？
8. uncertainty ≥ 12 字？
9. 无感叹号 / 无薪资数字？
```

任何一步失败 → 带失败原因重试 1 次 → 仍失败 → 降级模板引擎。

**第 4 步是整套方案的命门**。它把"AI 有没有编"从人工判断变成了程序断言。没有这一步，前面所有设计都只是提示词层面的期望。

---

## 八、日志与可复现

每次调用必须落一条记录，否则出问题无法定位：

| 字段 | 用途 |
|---|---|
| `pack_id` | 关联证据包 |
| `model` / `temperature` / `max_tokens` | 复现条件 |
| `prompt_version` | prompt 改了要知道是哪版 |
| `pack_hash` | 校验证据包有没有变 |
| `raw_response` | 原始返回（含空返回的情况） |
| `validation_result` | 过了哪几步、卡在哪一步 |
| `latency_ms` / `usage` | 性能与成本 |
| `fallback_used` | 是否降级到模板 |

**prompt_version 尤其重要**：后面做 A/B、做回归时，没有版本号就没法比较"这次效果好是不是因为改了 prompt"。

---

## 九、上线检查清单

- [ ] API Key 只在后端，小程序侧无泄漏
- [ ] `base_url` 与 `model` 名称已按官方文档复核
- [ ] `response_format` 已设 `json_object`，prompt 含 "json" 字样与格式示例
- [ ] 空 content 有重试分支（坑 1）
- [ ] `finish_reason == "length"` 有告警（坑 3）
- [ ] `max_tokens` ≥ 1000
- [ ] 未使用流式
- [ ] 九步校验全部实现，第 4 步白名单校验有单测
- [ ] 8 秒超时 + 模板降级可用
- [ ] 全量日志落库，含 prompt_version
- [ ] 50 份评估集跑通，五维均分 ≥ 4.0、证据一致性 ≥ 4.5
- [ ] A/B 对比模板版，AI 版显著更优才上线

---

本方案为产品设计参考，具体实施请结合公司合规与法务要求确认。
