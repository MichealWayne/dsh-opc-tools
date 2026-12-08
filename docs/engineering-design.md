# 工程设计与开源协作

本文说明仓库的工程边界、多人协作流程和开源化前置条件。文中区分**当前已实现**与**建议建设**；建议项在落实前不应被当作现有能力。

## 项目定位

本仓库是一个 pnpm + TypeScript monorepo，用于开发和维护多个可独立安装的 DeepSeek Harness（DSH）插件。根目录负责工作区依赖、开发脚本、检查、插件生成和打包；可分发产品位于 `plugins/<id>`。

当前产品插件 `plugins/toolbox` 是面向 DSH 使用者的开发工具集，包含浏览器工作台、Harness 客户端入口、Agent 工具、本机历史 Token 日志分析及 Harness 当前会话诊断。它是仓库中的一个插件，不等同于整个开发工作区。

市场是 `plugins/toolbox` 的功能模块，基于 dsh-market 1.73.19 的 MIT 源码移植。`src/market` 承载目录、包管理和恢复逻辑，Toolbox 的 Host 入口负责注册它。客户端适配层 `src/client/market.tsx` 向工作台提供延后挂载的市场页面和宿主主题、语言与插件详情导航。独立静态预览和对话内工作台继续服务本地工具。

市场复用 `plugins.json` / `dsh-plugin-catalog`，通过同 Host 的 `/dsh-local-market/*` 路由操作当前 profile。已有市场数据继续使用 `.dsh-local-market/`。上游 `dshmarket` 仍是普通社区目录条目。单一安装包保留市场上游源码基线和 MIT 声明，见 [UPSTREAM.md](../plugins/toolbox/market-notices/UPSTREAM.md)。Host 市场编译使用独立 TypeScript 项目保留上游编译选项，Toolbox 其余代码继续使用工作区严格选项。

## 架构边界

```text
DSH Plugins Workspace
├── scripts/                 工作区诊断、开发启动、脚手架、打包、发布检查
├── docs/                    架构、验证、迁移和发布说明
└── plugins/<id>/            可独立构建、安装和发布的插件包
    ├── src/logic/           与宿主框架解耦的可复用逻辑
    ├── src/index.ts         Host/Cordis 插件注册入口
    ├── src/client/          DSH 客户端插槽与交互入口
    ├── ui/                  React 工作台组件
    ├── web/                 独立 Web 预览/工作台入口
    ├── tests/               插件行为和集成边界测试
    └── package.json         包导出、peer/runtime 依赖、打包白名单
```

依赖方向保持单向：共享纯逻辑不依赖 React 或 Cordis；Host 入口负责服务注册和生命周期；客户端入口负责 DSH UI 插槽；独立 Web 入口提供浏览器预览。宿主服务作为 peer dependency 使用，不打进插件 bundle。浏览器专属实现（例如 Canvas 图片处理）不得进入 Host 构建。

Toolbox 的历史 Token 分析遵循同一边界：`src/logic/token-report.ts` 负责各来源日志解析、统计聚合和可观测性判定；`src/token-scan-host.ts` 枚举 Host 固定目录并以流方式提供日志，`src/token-report-node.ts` 提供 SQLite 读取依赖；`src/token-scan-rpc.ts` 校验请求并把聚合结果返回客户端。客户端 `ui/TokenAnalysis.tsx` 管理日期/来源筛选与视图状态，`ui/TokenCharts.tsx` 绘制可交互图表，`ui/TokenExplore.tsx` 展示会话、模型和项目排行。浏览器不读取原始日志，也不接收任意路径参数；日期和来源筛选只投影现有报告，不会重新扫描。

每个插件拥有自己的 `package.json`、版本、导出、README、`files` 白名单和 bundle patch。插件只能依赖明确声明的公共接口；跨插件共享代码目前没有公共包，新增共享能力前应先比较复制小段稳定逻辑与引入 workspace 包的维护成本。

## 多人协作约定

### 贡献者工作流

1. 先读根 README、[项目指南](project-guide.md) 和本文件；功能性改动再读对应插件 README 与验证记录。
2. 从主开发分支创建短期主题分支。一个变更围绕一个可审阅目标，避免将格式化、无关重构和功能改动混在一起。
3. 在改动附近补充或更新测试。涉及命令、包导出、配置、数据访问或用户行为的改动，同时更新相应文档。
4. 提交前运行 `pnpm check`。涉及打包边界、依赖、exports 或包配置时，额外运行 `pnpm pack:plugins <id>` 并检查归档内容。
5. 通过 Pull Request / Merge Request 提交，说明问题、方案、影响范围、验证证据和已知限制。至少由另一位贡献者审阅后再合并；作者不自批自并。

当前仓库没有确认的远程平台和分支保护配置，因此主题分支、必需状态检查和审阅人数是目标协作规则，尚不能由平台强制执行。仓库托管平台确定后，应将这些规则配置为合并门禁。

### 代码所有权与评审范围

当前规模下不设 CODEOWNERS。评审者按变更影响范围负责：插件行为找对应插件维护者，工作区脚本/依赖找仓库维护者，发布和安全相关改动需由明确授权的维护者审阅。出现多插件共同依赖或接口时，PR 需说明兼容影响并更新相关插件文档。

## 质量门禁

### Pull Request 基础检查

当前本地统一检查是 `pnpm check`，由格式、TypeScript、Vitest 和构建组成。依赖安装使用 `pnpm install --frozen-lockfile`，pnpm 版本由根 `package.json` 固定。远程 CI 尚未配置；选择托管平台后，应先在 Pull Request 上运行冻结安装与 `pnpm check`，并在 Node 22.22.1 和 24 两个受支持主版本验证。

按改动风险增加检查：

| 改动                                                        | 额外验证                                                   |
| ----------------------------------------------------------- | ---------------------------------------------------------- |
| Cordis 注册、服务注入、客户端插槽或卸载逻辑                 | 生命周期测试；目标 DSH Host 加载 smoke check               |
| `package.json`、exports、peerDependencies、patch 或构建配置 | `pnpm pack:plugins <id>`；检查 tarball 文件、依赖和导出    |
| Web 路由、用户输入或文件读取                                | 错误路径、路径边界和权限行为测试                           |
| UI 交互、响应式布局、主题                                   | 自动化行为测试；关键界面在目标浏览器/DSH 客户端人工验收    |
| 用户数据或本地日志处理                                      | 更新数据边界说明，检查日志、错误消息和归档没有泄露输入内容 |

单元测试和打包成功不能替代目标 Desktop/Web 的真实安装与运行验收。验证结论要注明环境、版本、命令和未覆盖范围。

### 依赖与兼容性

- 保持 pnpm lockfile 与 manifest 同步；PR 不应使用临时 node_modules 链接作为安装成功证据。
- 运行时使用的 Harness/Cordis 包保持 peer dependency；开发时安装的精确版本不自动代表发布包兼容范围。
- peer 范围扩大前，核对对应 Host/Client API 差异并记录验证证据。文档声明、类型通过、真实加载是三种不同证据。
- 增加或升级依赖时说明用途、运行时位置和维护状态。浏览器 bundle 与 Host bundle 分别核对依赖是否进入产物。

## 版本、发布与安全

插件独立版本化；根工作区不发布为 npm 包。插件变更在其 README 和仓库 changelog 中说明。准备发布时执行 `pnpm release:check <id>`、`pnpm check`、打包和人工归档审阅；npm 发布、远程仓库创建和账号操作必须由获授权维护者执行。

开源发布目前存在阻塞项：根工作区为 `private`，插件 scope `@dsh-local` 是占位符，插件 license 为 `UNLICENSED`，仓库 URL 未配置；当前工作区副本也无法读取 Git 元数据或确认远程地址。源码可见不代表代码已获开源授权。确定许可证前，不要宣称项目可自由使用、分发或接受外部代码贡献；也不要擅自为迁移代码选择许可证。

公开接受外部贡献前，维护者需确定并公开：

- 仓库托管平台、canonical repository URL、默认分支与合并策略；
- 适用于每个包及迁入代码的许可证和版权归属；
- 外部贡献的权利条款（例如是否需要 DCO 或 CLA）；
- 私密安全问题报告渠道，以及漏洞处理和发布流程；
- 依赖更新、弃用支持版本和安全修复的维护责任。

Toolbox 的历史 Token 分析只在用户发起时扫描 Host 用户目录中的日志；当前会话诊断通过 DSH session projection 传递 token 计数和事件标记，不传递消息正文。上下文构成使用启发式估算，下一请求压力以最近 provider usage 为锚并结合上下文变化估算。开发 profile 放在 `.dev/` 并不隔离操作系统用户目录下的 Agent 日志。缺陷报告、测试样例、截图和 CI artifact 不应包含真实会话日志、凭据或个人项目路径。

## 建设顺序

1. **开源前置**：确认 Git 远程/托管平台、许可证、版权来源和贡献条款；将根 README 与包元数据中的占位信息清理完毕。
2. **协作自动化**：在选定平台上启用 PR CI（冻结安装、`pnpm check`）、合并审阅门禁、Issue/PR 模板和私密安全报告入口。
3. **扩展维护**：插件数量或贡献者增长到需要时，再增加 CODEOWNERS、changeset 自动版本管理、依赖机器人或发布自动化；先定义负责人和失败恢复路径。

不在仓库平台、许可证、贡献条款和维护者权限未明确时自动创建远程仓库或启用发布工作流。

## English summary

This repository is a pnpm and TypeScript monorepo for independently packaged DSH plugins. The root owns workspace tooling; `plugins/<id>` owns each distributable plugin. Keep reusable logic framework-independent, Cordis registration in the Host entry, UI integration in the client entry, and browser-only code out of Host builds. Each plugin owns its package metadata, exports, peer dependencies, version, README, bundle patch, and packed-file allowlist.

Toolbox Token analysis follows this separation: `src/logic/token-report.ts` parses and aggregates supported sources; `src/token-scan-host.ts` reads the Host's fixed log locations and `src/token-report-node.ts` supplies SQLite support; `src/token-scan-rpc.ts` validates the request and returns aggregate results. The shared React UI keeps filter and view state in `ui/TokenAnalysis.tsx`, renders charts in `ui/TokenCharts.tsx`, and presents model, project, and session rankings in `ui/TokenExplore.tsx`. The browser does not receive raw logs or arbitrary paths, and changing date/source filters does not start another scan.

The target contribution process uses topic branches, focused changes, `pnpm check`, package inspection for release-sensitive changes, and review by another contributor. CI, branch protection, repository hosting, license, contribution terms, and a private security-reporting channel are not configured yet. Treat these as prerequisites to public collaboration and publication, not as existing guarantees.
