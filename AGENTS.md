# Stock-Flow Admin — AGENTS.md

## 项目范围

本文件仅适用于 `stock-flow-admin/` 前端项目。后端专用说明位于 `../stock-flow/AGENTS.md`，不适用于本项目。

## 项目概述

Stock-Flow Admin 是 Stock-Flow 库存管理系统的前端管理应用，直接对接相邻目录 `../stock-flow` 提供的 API。

## 前端技术栈

- Vue 3 + TypeScript + Vite
- Naive UI
- Pinia
- Vue Router
- ECharts（`echarts` + `vue-echarts`）
- `@vueuse/core`
- 图标：`@lucide/vue`
- 测试：Vitest + Vue Test Utils（jsdom）、Playwright（端到端）
- 质量工具：ESLint + Prettier

## 必须执行的命令

请在 `stock-flow-admin/` 目录下使用 pnpm 执行命令（Node.js 22+，pnpm 10+）。

```bash
pnpm install
pnpm dev
pnpm check
```

`pnpm check` 串行执行 `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test:run && pnpm build`。其他常用命令：

```bash
pnpm test:run          # 单元测试运行一次（pnpm test 为 watch 模式）
pnpm test:coverage     # 单元测试覆盖率
pnpm test:e2e          # Playwright 端到端测试（首次前先 pnpm exec playwright install chromium）
pnpm format [路径]     # 格式化（不带参数作用于全仓库；传路径则只处理这些路径）
pnpm lint / pnpm typecheck / pnpm build
pnpm api:generate      # 从后端 openapi/swagger.json 生成契约快照 contracts/openapi-schema.ts
pnpm api:verify        # 校验契约快照是否与后端一致（漂移检查）
```

在交付工作前，迭代期间先运行与改动最相关且范围最小的测试，然后运行 `pnpm check`。对于浏览器可见的改动，当 Playwright 浏览器可用时，还需运行 `pnpm test:e2e`，并检查桌面端和移动端布局。端到端测试不依赖后端与数据库：`tests/support/api-mock.ts` 用 `page.route` 拦截 `/api/v1/**` 造桩。

## 源码目录结构

```text
src/api/           共享传输层（client.ts 唯一）、错误处理、error-messages.ts 与各端点封装
src/app/           根级提供者、主题和应用级视图
src/components/    可复用的展示组件和布局组件
  common/          AsyncState、DataTable（适配层 + data-table.ts 列描述）、DrawerShell、
                   FilterBar、PageHeader、PaginationBar、ReferenceSelect、StatusTag 等
  form/            EntityForm、FieldControl 表单组件
  layout/          AdminShell 外壳、标签条（shell-tabs.ts）、进度条、侧栏折叠等纯函数
src/features/      业务功能；按功能组织页面、局部组件和 store：
  api-keys、api-monitor、api-test（开发调试页，受构建期开关控制）、audit、auth、
  dashboard、inventory（batches/movements/reservations/stocks）、
  master-data（categories/materials/skus/units/warehouses）
src/lib/           ECharts 配置（echarts-setup.ts）、统计工具、use-polling-stats
src/router/        路由定义和全局守卫
src/stores/        Pinia 安装配置和真正跨功能共享的 store
src/styles/        全局设计令牌和基础样式
src/test/          测试 setup（补齐 ResizeObserver / matchMedia）与 Naive 测试辅助
src/types/         共享 API 类型和领域类型
contracts/         后端契约快照（生成物，只用于漂移告警）
scripts/           契约生成与校验脚本、格式化脚本
docs/              架构文档（architecture.md、forced-password-change.md）
tests/             Playwright 端到端测试（support/api-mock.ts 为接口造桩）
tasks/             可直接供 Agent 执行的实现任务说明
```

## 架构规则

- 视图应调用功能模块的 API 或 store，禁止直接调用 `fetch`。
- `src/api/client.ts` 是唯一的共享 HTTP 传输层。错误中必须保留后端响应封装结构和跟踪 ID。
- 身份认证使用后端的 HttpOnly 会话 Cookie。禁止在浏览器存储中持久化会话令牌。`must_change_password=true` 时强制进入修改密码页，详细流程见 `docs/forced-password-change.md`。
- 路由专属状态应保留在对应功能模块内。只有当状态需要跨路由共享或在导航后继续保留时，才将其提升至 Pinia。
- 服务端数据应保持为服务端数据。若没有明确的缓存失效设计，禁止在长期存活的 Pinia store 中复制 API 记录。
- 优先使用带类型的请求/响应模型。后端契约发生变化时，运行 `pnpm api:generate`，并有意识地核对项目实际使用的类型。
- 业务术语应与 `../stock-flow/openapi/swagger.json` 及后端模块名称保持一致。
- 应用控件使用 Naive UI，图标使用 `@lucide/vue`；业务操作表格使用 Naive UI DataTable，并通过 `src/components/common/DataTable.vue` 适配层接入（列描述见 `src/components/common/data-table.ts`），页面不直接调用表格库的列 API。
- 列表/详情中的关联列（物料、单位、分类、仓库、SKU 等）渲染后端随行返回的引用快照，统一走 `src/components/common/reference-display.ts`，不在前端按 ID 拼接；只有下拉候选才走整表取数（`reference-cache.ts`、`unit-catalog.ts`）。
- 数量字段保持后端 decimal string，不要转成 JavaScript `number` 后再参与计算。
- 每个异步页面都必须包含加载、空数据、错误和重试状态（使用 `AsyncState` 等公共组件）。
- 保持键盘可访问性、清晰可见的焦点状态、语义化标签，并确保响应式布局支持低至 320 px 的宽度。
- 应用外壳（`AdminShell.vue`）固定顶栏与标签条，内容区 `.app-content` 是全应用唯一滚动容器；多标签不缓存页面状态（未启用 KeepAlive）。外壳与表格布局的详细契约见 `docs/architecture.md`，改样式前必读。

## 环境变量

见 `.env.example`：

- `VITE_API_BASE_URL`：浏览器使用的 API 路径前缀，默认 `/api/v1`
- `VITE_API_PROXY_TARGET`：本地 Vite 代理目标，默认 `http://localhost:8181`（须与后端实际监听地址一致）
- `VITE_ENABLE_API_TEST`：仅开发用，设为 `true` 时「系统设置」出现 API 测试调试页（会真实变更库存数据）；关闭时菜单项不渲染、`/settings/api-test` 路由不存在。构建期变量，修改后需重启 dev server 或重新构建。

## 变更边界

- 除非任务明确同时涉及前后端项目，否则处理前端任务时不得编辑 `../stock-flow/`。
- 后端契约快照放在 `contracts/openapi-schema.ts`，由 `pnpm api:generate` 生成，禁止手动编辑。
- **禁止在业务代码中 import 契约快照**：它只用于漂移告警（CI 的 `contract` job 在 PR 与手动触发时执行 `pnpm api:verify`）。
  业务类型在 `src/types/api.ts`，端点声明在 `src/api/*.ts`，两者人工维护并显式核对。
- 后端契约变化时，顺序是先在后端 `make swagger` 并提交，再在前端 `pnpm api:generate` 并核对业务类型。
- 禁止提交 `.env`、构建产物、覆盖率报告或 Playwright 报告。
- 除非现有技术栈无法清晰解决需求，否则避免引入新依赖。

## 完成标准

- 满足相关 `tasks/` 任务说明中的验收标准。
- 未引入虚假的生产数据或静默 API 降级方案。
- `pnpm check` 执行通过。
- 面向用户的工作流具备适当的加载、空数据、错误、成功以及权限/会话状态。
- UI 改动已在桌面端和移动端宽度下完成检查。
- 当命令、架构或配置发生变化时，已同步更新文档和 `.env.example`。

## 项目边界

- 前端 UI、状态管理、路由和 API 客户端代码应保留在本项目中。
- 将后端 API 视为本项目的外部依赖。
- 不得将后端架构、持久化、迁移或 Go 专用规则应用于前端代码。

## Git 提交与推送规范

### 提交与推送授权（硬性约束）

- **绝对不可擅自执行 `git commit`**。
- **绝对不可擅自执行 `git push`**。
- 只有当用户在**当次对话中明确要求**提交或推送时，才可以执行对应的操作。
- **禁止丢弃用户改动**：不得擅自执行 `git restore`、`git checkout -- <path>`、`git reset --hard`、`git stash`、`git clean`；需要清理未提交改动时必须先取得用户明确同意。

### Commit message 格式（必须严格遵守）

- 始终使用**中文**编写 commit message。
- 严格遵循 Conventional Commits 规范，格式为：`<type>(<scope>): <subject>`。
- `type` 必须是以下之一：`feat`、`fix`、`docs`、`style`、`refactor`、`perf`、`test`、`build`、`ci`、`chore`、`revert`。
- `subject` 需用祈使句简要概括核心改动，不超过 72 字符，确保能清晰体现修改内容和意图。
