# Atoms-Demo

[![CI](https://github.com/hkx303/atoms-demo/actions/workflows/ci.yml/badge.svg)](https://github.com/hkx303/atoms-demo/actions/workflows/ci.yml)

Atoms-Demo 是一个可在线体验的 AI 产品工作室原型。用户描述产品需求后，Product、Engineer、Review 三个阶段会依次完成产品规格、可运行应用源码和交付审查；生成结果在隔离的浏览器画布中运行，并连同源码、Agent 记录和版本关系保存到 D1。产品同时提供真实模型和明确标注的模拟体验模式。

- 在线 Demo：https://atoms-demo.hkx303.workers.dev
- GitHub：https://github.com/hkx303/atoms-demo

## 两分钟体验路径

1. 创建一个轻量工作区。
2. 保持默认模型，或在右上角切换 Demo Agent / 平台模型 / 自定义 Key。
3. 输入“为销售团队创建一个可筛选并新增客户的 CRM”。
4. 观察 Product、Engineer、Review 三个阶段的流式执行记录。
5. 在右侧预览中搜索客户、切换筛选并新增一条记录。
6. 输入修改要求执行 Remix，确认生成 v2；刷新页面后历史版本仍然存在。

## 核心流程

```text
自然语言需求
  -> Product Agent：结构化产品规格
  -> Engineer Agent：生成完整 HTML/CSS/JavaScript
  -> Runtime：安全检查并注入 CSP
  -> Review Agent：根据验收标准审查交付
  -> sandbox iframe：运行真实交互
  -> D1：保存源码、规格、执行记录和版本
```

## 已完成功能

- 轻量工作区初始化，刷新后可恢复并读取历史项目。
- 真实 Agent 生成链路，由用户选择的模型完成规格、源码和审查。
- 明确标注 `SIMULATED` 的 Demo Agent，无 Key 时也能体验完整流程和可交互产物。
- 流式展示 Product、Engineer、Review 三个阶段的状态和产物。
- BYOK 模型配置，支持 OpenAI、DeepSeek、OpenRouter 和自定义 OpenAI-compatible HTTPS Endpoint。
- 支持模型 ID 手动输入和连接测试。
- API Key 仅保存在当前页面内存，不写入 D1、localStorage 或仓库。
- 平台模型按访问来源每天限制 3 次完整生成，避免公开 Demo 产生不可控成本。
- 平台额度用完或计数服务异常时透明切换 Demo Agent，流程不会中断。
- 模型生成完整单文件 Web App，包含真实表单、筛选和状态交互。
- 生成应用在无同源权限的 sandbox iframe 中运行。
- 持久化产品规格、源码、审查结果、模型信息和 Agent 事件。
- 支持在现有源码上 Remix，创建保留父版本关系的新版本。
- 支持桌面/手机预览、刷新、源码查看、HTML 下载和新窗口运行。
- 保留旧版本模板记录的兼容预览。
- 响应式工作台、错误状态、加载状态和空状态。

## 模型配置

### Demo Agent

Demo Agent 是默认兜底的体验模式，不调用外部模型，也不需要 API Key。它会根据需求匹配 CRM、工作流、报价、产品发布页或数据看板等预置场景，并生成带真实表单、筛选、状态变更或计算逻辑的确定性单文件应用。

该模式复用与真实模型相同的流式进度、沙箱检查、D1 持久化和 Remix 版本链路，但界面、Agent 角色和保存的模型元数据都会标记为 `Simulated`、`provider=demo`、`model=simulation-v1`，不会将模板生成伪装成真实 AI。未配置平台 Key 且用户没有保存偏好时默认选择此模式。

### BYOK

在线 Demo 允许用户配置自己的模型：

1. 打开右上角模型设置。
2. 选择 Provider 并填写模型 ID。
3. 输入 API Key，执行连接测试。
4. 保存后生成应用。

Key 会随生成请求通过 HTTPS 发送到服务端模型代理，但不会持久化。刷新页面后需要重新填写。

自定义 Endpoint 必须使用 HTTPS，且服务端会拒绝 localhost、`.local`、回环地址、链路本地地址和常见私网 IPv4 地址，降低 SSRF 风险。

### 平台模型

也可以在服务端配置一个开箱即用的 OpenAI 模型：

```bash
OPENAI_API_KEY=...
OPENAI_MODEL=gpt-5-mini
```

本地 Cloudflare 开发环境可参考 `.dev.vars.example`。线上值通过 Worker
Secret 配置，密钥不进入源码。

当服务端配置了平台 Key，首次访问会优先选择平台模型；用户保存过的模型偏好始终优先。
平台额度使用 D1 原子计数，并只保存加盐哈希后的访问身份。默认每日 3 次，
可通过 `PLATFORM_DAILY_LIMIT` 调整，上限为 20。

## 数据与安全

- `workspaces` 保存轻量工作区身份。
- `generated_apps` 保存 prompt、源码、产品规格、Agent 事件、审查结果、Provider、模型和版本关系。
- `generation_quotas` 保存平台模型每日调用计数，不保存原始 IP。
- D1 schema 位于 `db/schema.ts`，迁移位于 `drizzle/`。
- 模型源码限制为完整 HTML，并设置体积上限。
- 在进入预览前拒绝 iframe、object、embed、外部脚本、网络请求、宿主窗口访问和 Cookie 访问。
- 注入 CSP，默认禁止资源和网络访问；预览 iframe 不启用 `allow-same-origin`。
- 模型错误信息会对常见 API Key 形式进行脱敏。
- 平台 API Key 和限额哈希盐通过 Cloudflare Secret 管理。

## 关键取舍

- 生成产物采用单文件 HTML，而不是在服务端执行任意 Node 项目。这样仍能生成高度差异化、可交互的应用，同时将在线代码执行风险控制在浏览器沙箱内。
- 真实模型模式下，三个 Agent 当前由同一个用户选择的模型以不同角色和上下文顺序执行。它提供真实的多阶段产物和可观测性，但没有引入复杂的分布式 Agent 编排。
- Review Agent 当前生成审查证据和评分，不自动触发无限修复循环，避免不可控成本和延迟。
- 工作区使用昵称和邮箱恢复，没有实现密码、OAuth 和团队权限；挑战重点放在 Agent 核心流程。
- 历史模板继续可读；新生成可以选择真实模型，或使用明确标注的 Demo Agent 体验模式。

## 完成度与限制

挑战要求中的工作区初始化、核心生成流程、真实交互、平台持久化、可视化网页预览、版本衍生能力、在线部署和源码交付均已覆盖。

当前未实现：

- 生成应用自己的后端、数据库和第三方集成。
- Review 失败后的自动代码修复循环。
- 账号认证、共享项目和协作权限。
- 每个生成应用的独立线上 URL。
- GitHub 自动导出。

## 后续优先级

1. 增加验证失败后的单次自动修复，并展示修改前后 diff。
2. 为每个生成应用创建独立可分享 URL。
3. 引入受控的后端能力描述，生成 D1 数据模型和 API。
4. 增加工作区成本面板和管理员额度调整。
5. 增加 GitHub Export 和可审阅提交。
6. 完善登录、团队空间和项目共享。

## 本地运行

```bash
npm install
npm run dev
npm test
```

主要命令：

- `npm run build`：生成 Cloudflare Worker 兼容产物。
- `npm run test`：构建并执行交付断言。
- `npm run db:generate`：根据 Drizzle schema 生成迁移。
- `npm run db:migrate:remote`：将迁移应用到公开部署使用的 D1。
- `npm run deploy:cloudflare`：构建并部署到公开的 Cloudflare Worker。

公开部署使用 `wrangler.deploy.jsonc` 记录 D1 迁移配置，生产构建生成的
Worker 配置负责静态资源和运行时绑定。首次部署前依次运行：

```bash
npx wrangler secret put OPENAI_API_KEY --name atoms-demo
npx wrangler secret put RATE_LIMIT_SALT --name atoms-demo
npm run db:migrate:remote
npm run deploy:cloudflare
```

`OPENAI_MODEL` 和 `PLATFORM_DAILY_LIMIT` 可以作为 Worker 环境变量配置。
公开环境不应把任何密钥写入 `.dev.vars`、GitHub Actions 或仓库文件。
