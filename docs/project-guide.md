# 项目指南 / Project Guide

## 中文

### 状态与范围

`dsh-opc-tools` 是供本地开发的 pnpm + TypeScript 工作区，目标是让 DeepSeek Harness 插件能够独立开发、检查、构建和打包；工作区本身不是一个可安装的单体插件。当前产品插件 Toolbox 提供本地开发工具和社区插件市场。项目处于 **v1.0 前探索阶段**，不是正式版，尚未发布到 npm。Toolbox 包 `@dsh-local/dsh-opc-tools` 的 `package.json` 当前版本为 `0.1.16`；这是工作区版本元数据，不代表已发布或获得稳定性承诺。`@dsh-local` 是占位 scope，许可证和仓库 URL 仍未定；执行 `pnpm release:check` 会检查这些发布前置条件。

本仓库维护的开发基线是 dsh `0.2.2-rc.1` / Cordis `4.1.0`。Toolbox peerDependencies 额外声明 dsh `0.2.1-rc.2`、`0.2.1-rc.5` 与对应 Cordis `~4.0.5` 的兼容范围。声明兼容不等于所有 Desktop/Web 组合都已完成真实客户端验收，具体证据和待办见[验证记录](verification.md)。

市场随 Toolbox 安装。在 DSH 主工作台打开「工具箱 → 插件市场」。用 `pnpm pack:plugins toolbox` 生成安装包，装入隔离 Web profile 验证完整客户端。API 前缀为 `/dsh-local-market/`。安装操作作用于当前 Host profile。参见 [市场指南](../plugins/toolbox/market-notices/README.md)。

### 环境与安装

- Node.js：`22.22.1+`（22.x）或 `24+`。
- pnpm：`10.24.0`，由根 `package.json` 的 `packageManager` 声明。
- 仓库配置 npm 官方 registry；不要将认证 token 写入项目 `.npmrc`。

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm env:check
```

`env:check` 检查 Node 版本、当前安装的 dsh 版本、插件清单和 lockfile 是否存在。冻结安装适用于已有匹配 lockfile 的环境。初始化记录中提到某些执行环境曾遇到 registry DNS、端口监听或依赖缓存限制；这些是历史环境记录，不说明所有机器必然遇到，也不证明干净安装已在当前环境成功。请阅读[验证记录](verification.md)中的日期、命令和限制，不要用临时依赖链接代替标准安装证据。

### 工作区布局

```text
plugins/<id>/             独立插件包、源码、包元数据和 README
  src/logic/              宿主与浏览器可复用的 TypeScript 逻辑
  src/client/             Harness 客户端入口与面板
  ui/                     Toolbox 共享 React 工作台
  web/                    独立 Web 页面入口
  tests/                  插件测试
  cordis.patch.yml        插件 bundle 注册配置
scripts/                  开发启动、诊断、新建、清理、打包与发布检查
docs/                     验证、发布、迁移评估与项目指南
artifacts/<run-id>/       独立打包归档与 SHA256 校验和
.dev/                     被忽略的开发 profile 配置、会话和日志
```

只有当前存在的文件/功能才适用相应布局说明；新插件由 `pnpm plugin:new <kebab-name>` 生成。生成器复制当前 toolbox 模板，并非空白最小模板，应删除新插件不需要的 UI 和依赖。插件包通过各自的 `package.json`、显式 `files` 白名单、Cordis patch 和构建脚本独立打包。宿主服务保持 peer dependency，不打入插件 bundle。

### 开发与验证命令

| 命令                                   | 行为                                                                                                                                      |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev:ui`                          | 启动 Toolbox React 页面 Vite 开发服务器，默认 `127.0.0.1:5173`，适合仅调 UI；不需要模型账号。                                             |
| `pnpm dev:web`                         | 先构建插件，再启动隔离的 dsh Web profile，默认 `127.0.0.1:3081`；工具箱页面为 `/plugins/toolbox/`。源码变化由启动器轮询，构建后重启 dsh。 |
| `DSH_DEV_PLUGINS=toolbox pnpm dev:web` | 仅加载指定的插件目录名；多个 ID 可用逗号分隔。                                                                                            |
| `DSH_DEV_PORT=3082 pnpm dev:web`       | 更改开发 Web 端口。                                                                                                                       |
| `pnpm dev:cli`                         | 构建并以官方 headless profile 执行一次 CLI；未传任务时打印帮助并退出，不是后台 TUI。                                                      |
| `pnpm debug:web` / `pnpm debug:cli`    | 在 `127.0.0.1:9230` 开启 Node Inspector。                                                                                                 |
| `pnpm config:web` / `pnpm config:cli`  | 输出组合配置，不启动对话。                                                                                                                |
| `pnpm typecheck`                       | 对工作区插件执行其 TypeScript 检查脚本。                                                                                                  |
| `pnpm test` / `pnpm test:watch`        | Vitest 单次运行 / 监听运行。                                                                                                              |
| `pnpm build`                           | 构建所有插件。                                                                                                                            |
| `pnpm check`                           | 依次执行格式检查、类型检查、测试和构建。                                                                                                  |
| `pnpm pack:plugins [id]`               | 调用 pnpm pack 打包全部插件或指定插件，并写入带时间戳目录及 SHA256 文件；插件的 `prepack` 会构建。                                        |
| `pnpm release:check [id]`              | 检查发布元数据；通过后运行完整 `pnpm check`。当前占位 scope/license/repository 条件会导致预期拒绝。                                       |

打包产物位于忽略目录 `artifacts/`，不会自动安装到客户端或发布 npm。`pnpm dev:web` 和 `pnpm dev:cli` 使用项目 `.dev/` 下相互隔离的 DSH profile 数据，不会用个人 `~/.dsh` 配置启动 Harness；但 Toolbox 的 Token 分析会按 Host 进程的操作系统用户目录扫描支持的 Agent 日志，其中包括 `~/.dsh/sessions`。测试 Token 分析时应意识到它可能读取真实用户日志。不要同时以同一 profile 启动多个实例。构建会重建插件的 `dist/`，不要在生成目录内保存手工文件。打包或发布前应检查归档实际内容，尤其是 source map、开发数据、凭据和本机路径；校验和只用于核对归档完整性，不代表安全审计。

### Toolbox 行为、数据与权限

Toolbox 包含本地 JSON、时间、颜色、尺寸、Tailwind 转 CSS、二维码、图片压缩和 Token 分析功能。除 Token 扫描外，转换和图片处理在浏览器本地完成，不上传输入或图片。Harness 对话内嵌“工具箱视图”通过 DSH 会话投影显示当前上下文构成、provider 上报的逐请求 usage 趋势、压缩/裁剪事件、上下文注入来源和 Plan 模式变化；注入事件只保留有限来源元数据，不含消息正文。上下文构成使用启发式估算，下一请求压力以最近 provider usage 为锚并结合上下文变化估算，最多保留 120 次请求和 60 个事件。独立 Web 工作台不提供当前会话诊断。助手回复旁的“送入工具箱”只暂存文本；需从对话视图切换器选择“工具箱视图”查看。Agent 转换工具调用不访问网络或文件系统，但其输入与结果会进入 Harness 对话和模型上下文。

Token 分析页可选今天、本周、上周或近 30 天，也可自定义时区和日期。选择日期会聚焦摘要与排行/明细，并在趋势图标记该日；趋势仍展示完整区间，小时分布和 Token 构成也仍按整期统计。选择来源会筛选摘要、趋势、周期对比、小时分布、Token 构成和排行/明细；来源占比饼图与总览热力图仍保留全部来源。总览显示前五个高用量会话；明细按当前来源/日期筛选范围整体排名，最多显示 20 项。采集诊断页显示覆盖与异常。CSV 和 JSON 下载使用上一次成功扫描的完整结果。

Token 分析由 DSH Host 读取其运行机器上的默认会话日志目录：Codex `~/.codex/sessions`、`~/.codex/archived_sessions`，Claude Code `~/.claude/projects`，OpenCode `~/.local/share/opencode`，DSH `~/.dsh/sessions`，Pi `~/.pi/agent/sessions`，以及 Google Antigravity `~/.gemini/{antigravity,antigravity-cli,antigravity-ide}/brain`；Pi 还读取 Host 环境变量 `PI_CODING_AGENT_SESSION_DIR` 指定目录。它不接受客户端任意路径，也不跟随符号链接。用户点击扫描后 Host 才执行读取；Host 进程必须对相应文件有系统级读取权限。远程客户端触发时分析的是 Host 机器日志，不是浏览器设备日志。

Host 解析原始日志，界面只接收聚合结果和来源状态。项目名前缀过滤默认 `test-`，忽略大小写，可在页面编辑；设置保存在当前浏览器本地，并在扫描时传给 Host。默认时间窗口是 Asia/Shanghai 的最近完整自然周；区间按 `[start, end)` 计算。来源日志的 `total`、`usage` 事件定义与覆盖范围可能不同；未找到或不可读来源不按 0 计入占比。结果仅描述成功读取的日志中可观察到的 Token 活动，不代表账单或费用，也不对缺失数据进行推算。聚合结果可能包含日期、来源和项目名等元数据；不要在共享截图、日志或工单中暴露个人敏感信息。

### 客户端安装与发布边界

本地测试建议通过 `pnpm pack:plugins toolbox` 生成 `.tgz`，再安装到独立 Harness 测试 profile。Desktop 客户端的 `desktop` profile 由 Electron 客户端管理；不要用 npm CLI 对它运行 profile 管理命令。Web/headless profile 则使用各自受支持的 CLI 管理方式。开发 Web profile 与 Desktop 已安装插件互相独立。

真实 npm 发布仍未准备好：必须先取得 scope、确定许可证和 repository URL、审阅 tarball、完成目标 Harness 客户端验收，并获得明确发布授权。根仓库的版本与插件包版本是不同概念；当前只有 Toolbox manifest 声明 `0.1.16`。所有历史 `artifacts/` 均只是本地构建归档，不能推断为 npm release。

### 相关文档

- [工程设计与开源协作约定](engineering-design.md)
- [贡献指南](../CONTRIBUTING.md)
- [Toolbox 完整功能与安装说明](../plugins/toolbox/README.md)
- [验证历史与未完成验收](verification.md)
- [独立插件发布流程](releasing.md)
- [Chrome 工具箱迁移边界](chrome-migration.md)
- [Toolbox 评估记录](toolbox-assessment.md)

## English

### Status and scope

`dsh-opc-tools` is a local pnpm and TypeScript workspace for developing, checking, building, and packing independent DeepSeek Harness plugins; the workspace itself is not a single installable plugin. Its current product, Toolbox, is a local developer toolkit for DSH users. It is in a **pre-v1.0 exploration phase**: it is not an official release and has not been published to npm. The only plugin package, `@dsh-local/dsh-opc-tools`, currently declares version `0.1.16` in its `package.json`. That is workspace metadata, not evidence of publication or a stability promise. `@dsh-local` is a placeholder scope; the license and repository URL are undecided. `pnpm release:check` checks these release prerequisites.

The workspace development baseline is dsh `0.2.2-rc.1` / Cordis `4.1.0`. Toolbox also declares peer ranges for dsh `0.2.1-rc.2`, `0.2.1-rc.5`, and the corresponding Cordis `~4.0.5` range. A declared peer range does not mean every Desktop/Web combination has passed real-client acceptance. See the [verification history](verification.md) for evidence and outstanding work.

### Environment and installation

- Node.js: `22.22.1+` (22.x) or `24+`.
- pnpm: `10.24.0`, declared in the root `package.json`.
- The repository selects the official npm registry. Do not put authentication tokens in the project `.npmrc`.

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm env:check
```

`env:check` checks the Node version, installed dsh version, plugin manifests, and presence of the lockfile. Frozen installation is for environments with a matching lockfile. The verification history records registry DNS, port binding, and dependency-cache limitations in some past execution environments. Those notes do not mean every machine will encounter the same issue, nor do they prove a clean install succeeded in the current environment. Consult the dated commands and limitations in [verification history](verification.md); temporary dependency links are not a substitute for evidence from a standard install.

### Workspace layout

```text
plugins/<id>/             Independent plugin package, source, metadata, README
  src/logic/              TypeScript logic reusable by host and browser
  src/client/             Harness client entry and panel
  ui/                     Shared React workbench for Toolbox
  web/                    Standalone Web page entry
  tests/                  Plugin tests
  cordis.patch.yml        Bundle registration configuration
scripts/                  Development, diagnostics, scaffolding, packing, release checks
docs/                     Verification, release, migration, and project guides
artifacts/<run-id>/       Plugin archives and SHA256 checksums
.dev/                     Ignored development profile config, sessions, and logs
```

Only the applicable parts of this layout exist in a given plugin. Create a plugin with `pnpm plugin:new <kebab-name>`. The generator copies the current Toolbox template, not a minimal empty scaffold; remove unneeded UI and dependencies. Each plugin is packed independently using its own `package.json`, explicit `files` allowlist, Cordis patch, and build scripts. Host services remain peer dependencies and are not bundled into plugin output.

### Development and verification commands

| Command                                | Behavior                                                                                                                                                                                       |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev:ui`                          | Starts the Toolbox React page through Vite, normally at `127.0.0.1:5173`; useful for UI-only work and does not require model credentials.                                                      |
| `pnpm dev:web`                         | Builds plugins, then starts an isolated dsh Web profile, normally at `127.0.0.1:3081`; the toolbox page is `/plugins/toolbox/`. The launcher polls source changes, rebuilds, and restarts dsh. |
| `DSH_DEV_PLUGINS=toolbox pnpm dev:web` | Loads only the selected plugin directory name; separate multiple IDs with commas.                                                                                                              |
| `DSH_DEV_PORT=3082 pnpm dev:web`       | Changes the development Web port.                                                                                                                                                              |
| `pnpm dev:cli`                         | Builds and runs one invocation of the official headless profile; without a task it prints help and exits. This is not a background TUI.                                                        |
| `pnpm debug:web` / `pnpm debug:cli`    | Enables the Node Inspector at `127.0.0.1:9230`.                                                                                                                                                |
| `pnpm config:web` / `pnpm config:cli`  | Dumps merged configuration without starting a conversation.                                                                                                                                    |
| `pnpm typecheck`                       | Runs each workspace plugin's TypeScript checks.                                                                                                                                                |
| `pnpm test` / `pnpm test:watch`        | Runs Vitest once / in watch mode.                                                                                                                                                              |
| `pnpm build`                           | Builds all plugins.                                                                                                                                                                            |
| `pnpm check`                           | Runs formatting checks, type checks, tests, and builds in sequence.                                                                                                                            |
| `pnpm pack:plugins [id]`               | Packs all plugins or the selected plugin and writes a timestamped output directory plus SHA256 file; the plugin `prepack` script builds it.                                                    |
| `pnpm release:check [id]`              | Checks release metadata and then runs `pnpm check` if the metadata passes. The current placeholder scope/license/repository conditions intentionally fail.                                     |

Pack output is written under ignored `artifacts/`; packing does not install the package in a client or publish to npm. `pnpm dev:web` and `pnpm dev:cli` use isolated DSH profile data under `.dev/` and do not start Harness with the personal `~/.dsh` configuration. However, Toolbox Token Analysis scans supported Agent log paths under the Host process's operating-system home directory, including `~/.dsh/sessions`. Keep this in mind when testing Token Analysis because it may read real user logs. Do not run the same profile twice concurrently. Builds recreate plugin `dist/`; do not save manual files there. Before packing or publishing, inspect the actual archive for source maps, development data, credentials, and local paths. A checksum checks archive integrity, not package security.

### Toolbox behavior, data, and permissions

Toolbox includes local JSON, time, color, unit conversion, Tailwind-to-CSS, QR, image compression, and Token Analysis tools. In the Harness **Toolbox View**, DSH session projections also show current context composition, provider-reported request usage, compaction/prune events, context-injection attribution, and Plan-mode changes; injection markers retain bounded source metadata without message bodies. Composition uses a heuristic estimate, and next-request pressure is anchored to recent provider usage with adjustments for context changes. The bounded recent timeline retains at most 120 requests and 60 events. Standalone Web does not provide current-session diagnostics. The **Send to Toolbox** action beside an assistant reply only stages text; choose **Toolbox View** from the conversation view switcher to see diagnostics. Except for Token scanning, conversions and image processing happen locally in the browser; inputs and images are not uploaded. Agent conversion tools do not access the network or filesystem, but their inputs and results become part of the Harness conversation and model context.

Token Analysis offers date presets and custom date ranges with time zones. Selecting a date focuses the summary and rankings/details and marks that date on the trend, while the trend, hourly distribution, and token composition retain the full period. Selecting a source filters the summary, trend, period comparison, hourly distribution, token composition, and rankings/details; the source-share pie and overview heatmap continue to show all sources. The overview shows the five highest-usage sessions. Full details list up to 20 entries overall, ranked within the current source/date filter scope. Open Collection diagnostics to inspect coverage. CSV and JSON downloads use the full result from the last successful scan.

Token Analysis reads default session-log locations on the machine running the DSH Host: Codex `~/.codex/sessions` and `~/.codex/archived_sessions`, Claude Code `~/.claude/projects`, OpenCode `~/.local/share/opencode`, DSH `~/.dsh/sessions`, Pi `~/.pi/agent/sessions`, and Google Antigravity `~/.gemini/{antigravity,antigravity-cli,antigravity-ide}/brain`. Pi also supports the Host environment variable `PI_CODING_AGENT_SESSION_DIR`. The scan does not accept arbitrary client paths and does not follow symbolic links. The Host reads files only after the user starts a scan, and its process must have operating-system read access. A remote client scans the Host's logs, not logs on the browser device.

The Host parses raw logs; the UI receives aggregated results and source status. The default project-name prefix filter is `test-`, case-insensitive, and can be edited in the page. Its setting is stored in the current browser and sent to the Host for each scan. The default interval is the most recent complete calendar week in Asia/Shanghai, using `[start, end)` boundaries. Event definitions (`total`, `usage`) and coverage differ by source. Missing or unreadable sources are not counted as zero in share calculations. Results describe Token activity observable in successfully read logs; they are not bills or costs, and missing data is not extrapolated. Aggregates may contain metadata such as dates, source names, and project names; do not expose personal sensitive information in shared screenshots, logs, or tickets.

### Client installation and release boundary

For local acceptance, create a `.tgz` with `pnpm pack:plugins toolbox` and install it into an isolated Harness test profile. The Desktop `desktop` profile is managed by the Electron client; do not use npm CLI profile commands against it. Use the supported CLI workflow for Web/headless profiles. The development Web profile is separate from a Toolbox package installed in Desktop.

An npm release is not ready: first obtain a scope, decide the license and repository URL, inspect the tarball, complete acceptance in the target Harness clients, and receive explicit release authorization. The root workspace version and plugin versions are separate; the Toolbox manifest declares `0.1.16`. Files under historical `artifacts/` are local build archives and do not imply an npm release.

### Related documents

- [Engineering design and open collaboration](engineering-design.md)
- [Contributing](../CONTRIBUTING.md)
- [Toolbox features and installation](../plugins/toolbox/README.md)
- [Verification history and outstanding acceptance](verification.md)
- [Independent plugin release process](releasing.md)
- [Chrome toolbox migration boundaries](chrome-migration.md)
- [Toolbox assessment](toolbox-assessment.md)
