# 微光 MicroLight · 职业兴趣测评 App

基于霍兰德 RIASEC 模型的职业兴趣测评 App：60 题作答后由 DeepSeek 大模型生成职业分析，已打包安卓 APK 小范围试填。

## 核心设计

- **作答可信度检测**：5 项指标（指令题、连续同选、个人内标准差等）加权分档，在调用大模型之前拦截乱填作答，见 `微光作答可信度检测方案-v1.md`
- **DeepSeek 接入规范**：统一 `common/ai.js` 调用层，密钥不入库，支持无密钥降级与 proxyUrl 代理，见 `微光DeepSeek接入规范-v1.md`
- **60 题测评题库**：`questions.v1.1.json`（含分段版本），体系设计见 `微光测评体系升级方案-v0.2.md`

## 目录结构

```
├─ uniapp/MicroLight/        uni-app 工程（Vue），HBuilderX 打开
├─ design/                   UI 设计稿
├─ tools/                    自测脚本（38 项断言覆盖计分与效度）、QA 截图、RIASEC 分析
├─ 微光题库-v1.1-完整60题.md   题库定稿
├─ 微光MVP路线图-v2.md        里程碑与任务拆解
├─ 测试计划.md                测试方案
└─ 启动说明.md / 打包说明.md   本地运行与 APK 打包步骤
```

## 运行

见 `启动说明.md`（HBuilderX 运行到浏览器/真机）与 `打包说明.md`（云打包 APK）。

## 安全说明

`common/config.js` 的 `apiKey` 不入库：本地调试填入自己的 DeepSeek Key，或配置 `proxyUrl` 走代理；未配置时接口自动降级，不影响界面演示。
