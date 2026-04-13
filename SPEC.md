# WebhookDev — SPEC.md

## 1. 谁用？
- SaaS 开发者调试第三方 webhooks（Stripe, GitHub, Slack, Twilio）
- 需要本地接收、记录、重放 webhooks 的开发者

## 2. 解决什么问题？
- 调试 webhook 时要在 ngrok + 终端 + Postman 之间来回切换
- 触发一次 webhook 需要手动操作很久
- 请求历史没有集中记录，出错难以追踪

## 3. 核心功能
```
webhookdev listen <port>
→ 启动本地代理，返回 public URL
→ 拦截所有发往该 URL 的 webhook 请求
→ 在 Dashboard 显示：请求头、body、时间戳、状态
→ 支持 Replay（重发任意请求）
→ 支持 Retry Failed（只重重发失败请求）
```

## 4. MVP 范围
- CLI 工具（Node.js）
- 本地 HTTP 代理服务器
- Web Dashboard（简单 HTML 页面）
- 请求记录和展示
- Replay 功能

## 5. 技术方案
- Node.js 单文件 CLI
- 内置简易 HTTP 服务器（不用 ngrok，自己做端口映射概念）
- 前端：单个 HTML 文件 + vanilla JS
- 数据存储：内存（MVP 阶段）

## 6. 构建时间
- 周末 MVP

## 7. 商业模式
- Free：本地一个 endpoint
- Pro ($9/mo)：多个 endpoint、历史记录持久化、团队协作

## 8. 竞争优势
- 不依赖 ngrok
- 一条命令就起，不需要配置
- Dashboard 直接看请求，不用切来切去
