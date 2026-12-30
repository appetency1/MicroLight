# 同类产品调研 · GitHub 扫描 v1

> 扫描时间：2026-10-23
> 方法：GitHub 仓库搜索（RIASEC / career interest assessment / career guidance / 职业测评 / 霍兰德 / occupation matching 等 8 组关键词）+ 重点仓库 README 逐份阅读
> 完整结果：`tools/github_scan.json`（受 API 限流影响，部分关键词未取到，以搜索页与 WebSearch 结果补足）

---

## 一、结论先说

1. **"RIASEC 测评 + 职业匹配 + AI 解释"这条路已经被做烂了。** GitHub 上能找到十余个同类项目，其中至少一个（career-compass）完成度超过我们当前设计。
2. **但所有项目都停在"测完给报告"。没有一个做"测完给任务、做完改判"。** 我们设计的「兴趣证据卡」是空白区。
3. **开源无强者**：同类项目 star 普遍 3~7，都是课程作业或练手项目。真正的竞争在商业侧，不在 GitHub。
4. **意外收获**：career-compass 把 923 个 O*NET 职业整理成了可直接用的数据文件，能省掉我们 3~4 人日的中文映射工作。

---

## 二、同类项目清单

| 项目 | Star | 技术 | 做了什么 | 与微光重合度 |
|---|---|---|---|---|
| **deniskostadinov1995/career-compass** | — | JS（零依赖） | RIASEC（O*NET IP 短版）+ Big Five（14 情境题）+ 工作价值，匹配 **923 个 O*NET 职业**，AI 旁白且明确禁止编造 | **极高** |
| eugene-maina72/SmartPath | — | Python + Streamlit | RIASEC + 技能 + 学历，余弦相似度 + KMeans 聚类，Top10 推荐 | 中高 |
| pengwen101/riasec-assessment | — | Python + LlamaIndex | RIASEC 测试 + Qdrant 向量库 + 招聘岗位聊天机器人 | 中 |
| manaspros/Aicareer | 0 | React + FastAPI | Big Five + RIASEC + 技能差距，多智能体，Gemini | 中 |
| shivammchaudhary1/career_explorer | — | React + Node | DISC + RIASEC + 简历生成 + Stripe 付费 | 中 |
| muratyaman/holland-codes-onet-careers-api | 5 | JS | 按 Holland code 从 O*NET 推职位的 API | 中 |
| auttomus/pilar-project | 3 | TypeScript | RIASEC 向量算法推荐专业 | 中 |
| JuliaZamaitat/riasec-personality-test | 7 | Java | Decision-Engine 驱动的 RIASEC 测评 | 低 |
| medihebfaiza/riasec-test | 7 | HTML | Holland 在线测试 | 低 |
| clarkjanndy/career-recommender | 6 | PHP | RIASEC 职业推荐网站 | 低 |
| Adityalokesh003/RIASEC-test | 6 | PHP | 简易心理测量测试 | 低 |
| Disil/edubridge | 3 | PHP | 模糊逻辑选专业 | 低 |
| kvhsn/RIASEC、hardcoded/RIASEC | 各 3 | PHP | 法国高校课程作业 | 低 |

**读法**：star 3~7 说明这个方向在开源世界没有形成产品。这不代表没人做，而说明真正的玩家在商业侧（北森、各类志愿填报 App、学职平台等），开源项目只是学生的练手作业。

---

## 三、最接近的那个：career-compass 拆解

它是唯一一个"能直接对照"的项目，值得逐项看。

### 3.1 它有什么

| 层 | 它的做法 |
|---|---|
| 兴趣 | O*NET Interest Profiler 短版题目（60 题） |
| 人格 | 14 道情境判断题，每道对应 Big Five 一个维度 |
| 工作价值 | O*NET Work Importance Locator 题目，映射到 6 个工作价值 |
| 职业库 | **923 个 O*NET 职业**，每个带 RIASEC 画像、Job Zone、学历要求 |
| 匹配 | 用户向量 × 职业 RIASEC 画像 |
| AI 解释 | `POST /api/narrate`，把已算好的分数写成 3~4 段 |
| AI 约束 | **明确要求"只能措辞、不得发明职业/数字/特质"，不得下"你会成为一个优秀的 X"这类判定** |
| 部署 | Cloudflare Workers，零 npm 依赖 |
| 变现 | 免费看 Top 匹配，完整排名需解锁码 |

### 3.2 我们和它的逐项对比

| 能力 | career-compass | 微光 v1.1 | 谁强 |
|---|---|---|---|
| 兴趣量表 | O*NET 官方 60 题 | 自研 60 题（其中兴趣 30 题） | **它**（权威性） |
| 人格/工作方式 | Big Five 14 情境题 | 4 轴 12 情境题 | 相当 |
| 工作价值 | O*NET WIL 原版 | 8 值迫选 8 题 | 相当 |
| 职业库 | 923 个职业 | 16 个方向族 | **它完胜** |
| 匹配算法 | 向量匹配 | 加权绝对差 | 相当 |
| AI 解释 | 有，禁止编造 | 有，九步自动校验 | 我们略强（校验是程序断言） |
| **行为证据** | **无** | **兴趣证据卡** | **我们唯一领先** |
| 反作弊 | 无 | 效度检测 + 三档降级 | 我们有 |
| 中文与本土语境 | 无（保加利亚语/英语） | 有 | 我们有 |
| 移动端 | Web | uni-app 安卓 | 我们有 |
| 定位 | Job matching（找工作） | Direction finding（找方向） | 不同 |

**必须直说的一句话**：如果砍掉「行为证据」和「中文本土化」，我们做出来的东西就是 career-compass 的劣化版——职业库更小、量表自研没它权威、上线还更晚。

---

## 四、可复用的资产（这次扫描最实际的收获）

### 4.1 923 个职业的现成数据

career-compass 的 `public/careers.js` 结构如下，可直接拿来用：

```js
{
  soc: "13-2011.00",              // O*NET/SOC 职业代码
  title: "Accountants and Auditors",
  desc: "Examine, analyze, and interpret accounting records...",
  riasec: [0.0233, 0.4285, 0.0150, 0.1883, 0.4767, 1],  // R I A S E C，0~1
  code: "CEI",                    // Holland 三字母代码
  zone: 4,                        // Job Zone 1~5（准备层级）
  edu: "Bachelor's degree"
}
```

**价值**：这正是我上一版方案里估算需要 3~4 人日、且需要 LLM 预映射 + 人工抽检的那件事。现在有现成的了。

**代价**：全英文。923 条 title + desc 需要翻译，可用 LLM 批量翻 + 抽检，约 1 人日。中文译名还要做一层人文校准（比如 "Actuaries" 译"精算师"而不是"保险计算员"）。

### 4.2 许可证：这里我上一版写错了，需要更正

| 资产 | 许可证 | 要求 |
|---|---|---|
| O*NET **数据库**（职业画像、Job Zone） | **CC BY 4.0** | 署名即可，可商用、可修改 |
| O*NET **Career Exploration Tools**（Interest Profiler 题目本身） | O*NET Tools Developer License | 单独许可，另有条款 |

我上一版方案（v0.2 第五章）笼统写成"O*NET Tools Developer License"，不准确。**我们用职业数据 → CC BY 4.0；如果要用它的题目 → 另一套许可。**

CC BY 4.0 的署名写法（必须出现在"关于"页）：

> 本产品使用 O*NET 数据库（版本 29.2）信息，由美国劳工部就业与培训管理局（USDOL/ETA）提供，依 CC BY 4.0 许可使用。USDOL/ETA 未对本产品的修改作出认可、背书或测试。

### 4.3 一个可以直接抄的设计

它那句约束值得原样借鉴：**AI "只能措辞、不得发明职业/数字/特质"，不得输出"你会成为一个优秀的 X"**。这和我们的九步校验是同一件事的两种实现——它靠提示词，我们靠程序断言。两者可以叠加。

---

## 五、真正的空白在哪

把 13 个项目放在一起看，它们的流程完全一致：

```
答题 → 算分 → 匹配 → 出一份报告 → 结束
```

**没有一个做了"之后"**。没有项目做到：

- 让用户真的去做一件 30 分钟的事
- 记录他做得下去还是 20 分钟就想逃
- 用这个行为数据**推翻**测评结论
- 把"测评说我喜欢"和"我做了 8 分钟就烦"的冲突显式呈现给用户

这正是 v0.1 文档第十五章写的东西，也是我在 v0.2 里做成「兴趣证据卡」的东西。**它是这个品类里唯一的空白，也是我们唯一可能建立差异化的地方。**

反过来说：如果这块不做，微光就只是"又一个 RIASEC 测试"。

---

## 六、对当前计划的四处修改

| # | 修改 | 理由 | 工时影响 |
|---|---|---|---|
| 1 | 职业库直接复用 923 条 O*NET 数据 + LLM 翻译 | 省掉从零映射 | **−3 人日**（原估 3~4 人日映射） |
| 2 | 「兴趣证据卡」从"后续版本"提到 MVP 核心 | 它是唯一差异化，不是加分项 | 已在 MVP 五项内，不变 |
| 3 | 定位从"职业匹配"改为"方向探索 + 行为验证" | 避开已被做烂的赛道 | 文案层，0 |
| 4 | 增加 O*NET CC BY 4.0 署名页 | 合规必需 | +0.2 人日 |

净效果：**工期少 3 天，差异化更清楚。**

---

## 七、下一步建议

1. **先补商业侧调研**（这次只扫了 GitHub）。真正的对手不在开源：北森、学职平台、各类志愿填报 App、16personalities 中文版、以及各高校就业中心的测评系统。这些决定了用户会不会觉得"这个我见过"。
2. **验证 923 条数据的可用性**：本次沙箱网络对 raw.githubusercontent.com 的 TLS 握手失败（curl exit 35），数据是通过文档页确认结构的，**尚未实际下载**。需要在本机网络下重新取一次。
3. **决定要不要 fork 而不是重写**：career-compass 是零依赖单文件架构，界面是单页 HTML，不适合直接改造为 uni-app。**建议只取数据，不 fork 代码。**

---

本方案为产品设计参考，具体实施请结合公司合规与法务要求确认。
