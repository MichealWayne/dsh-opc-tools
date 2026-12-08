# DSH OPC Tools

> **Exploration workspace · 探索版工作区** — This project is pre-v1.0, is not an official release, and has not been published to npm. / 本项目仍处于 v1.0 前探索阶段，不是正式版，也未发布到 npm。

The current Toolbox package manifest says `0.1.16`. This identifies the local package metadata only; it does not mean a release was published or is stable. / 当前 Toolbox 包元数据版本为 `0.1.16`，仅表示本地包版本，不代表已正式发布或稳定。

**Languages / 语言：** [简体中文](#简体中文) · [English](#english)  
More detail / 更多细节：[中文 README](README.zh-CN.md) · [English README](README.en.md) · [Contributing](CONTRIBUTING.md) · [工程设计](docs/engineering-design.md) · [Project guide](docs/project-guide.md) · [Toolbox README](plugins/toolbox/README.md) · [Changelog](CHANGELOG.md) · [Verification history](docs/verification.md)

---

## 简体中文

### 项目与当前插件

本项目名为 `dsh-opc-tools`，是用 pnpm + TypeScript 开发、检查、构建和打包 DSH 插件的工作区，本身不是一个可安装的单体插件。独立插件位于 `plugins/<id>`。当前提供的产品插件是 `@dsh-local/dsh-opc-tools`（包元数据版本 `0.1.16`）：面向 DSH 使用者的本地开发工具集，包含常用转换、内容整理、图片/二维码处理和 Token 日志分析。

Toolbox 当前提供：

- **JSON 工作台**：格式化、校验、压缩、复制和下载。
- **时间、颜色和尺寸转换**：时间戳/时区、HEX/RGB/HSL、px/rem/vw。
- **Tailwind 转 CSS**：支持 Tailwind v3 常见类及部分变体/任意值；不是完整编译器，未支持类会列出。
- **二维码和图片压缩**：二维码可导出 PNG；图片支持 JPG/PNG/WebP 的质量和尺寸调整。
- **Token 分析**：扫描 Host 上多种 AI 编码工具的会话日志，按所选区间展示来源占比、每日热力图、趋势、时段、Token 构成及周期比较等统计。
- **Harness 集成**：侧栏工作台、会话内工具视图、向当前草稿插入转换结果，以及供 Agent 调用的本地转换工具。插件不会自动发送插入的草稿。

功能限制、快捷键和消息暂存行为见 [Toolbox README](plugins/toolbox/README.md)。

Toolbox 内置[插件市场](plugins/toolbox/market-notices/README.md)。在 DSH 侧栏打开「工具箱 → 插件市场」，即可浏览社区插件、安装更新、管理主题与备份。目录沿用上游 JSON，包管理由当前 DSH Host 执行。用 `pnpm pack:plugins toolbox` 生成包含市场的安装包。

### 在 DSH Desktop 安装本地包

先在本仓库根目录打包：

```sh
pnpm pack:plugins toolbox
```

脚本会输出 `artifacts/<时间戳>-<进程号>/` 目录，其中包含 `.tgz` 和 SHA256 文件。选择 `dsh-local-dsh-opc-tools-0.1.16.tgz`，在 DeepSeek Harness Desktop 侧栏打开 **Plugins → Add plugin**，填入该 `.tgz` 的绝对路径。安装完成后点 **Enable now**（或在已安装插件列表启用 bundle），重新加载客户端，再从侧栏打开 **工具箱**。若要在对话中使用，进入对话视图并切换到“工具箱”。

### 通过 DSH CLI 安装到 Web 或 headless profile

CLI 只管理它支持的 profile。例如把本地 tarball 安装到 Web profile：

```sh
dsh plugin --profile web add /absolute/path/to/dsh-local-dsh-opc-tools-0.1.16.tgz
```

headless profile 使用 `--profile headless`。Web profile 中可从 Harness Web 客户端的侧栏打开工具箱，也可访问 `/plugins/toolbox/` 页面。headless CLI 可调用 Agent 工具，但不提供浏览器工作台。Desktop 的 `desktop` profile 由 Electron 客户端管理，不能使用 npm 安装的 `dsh` CLI 来管理；桌面端请使用上面的 Desktop 插件界面。更多 profile 边界和安装说明见 [Toolbox README](plugins/toolbox/README.md)。

### Token 扫描会读取什么

点击“扫描并分析”后，由 **运行 DSH Host 的机器**读取固定会话日志位置：Codex `~/.codex/sessions` 与 `~/.codex/archived_sessions`、Claude Code `~/.claude/projects`、OpenCode `~/.local/share/opencode`、DSH `~/.dsh/sessions`、Pi `~/.pi/agent/sessions`、Google Antigravity `~/.gemini/{antigravity,antigravity-cli,antigravity-ide}/brain`。Pi 也支持 Host 环境变量 `PI_CODING_AGENT_SESSION_DIR` 指向的目录。

扫描不会接受浏览器传入的任意目录，也不跟随符号链接；Host 进程需要操作系统允许读取对应日志。若通过远程客户端使用，读取的是 Host 上的日志，不是浏览器设备上的日志。原始日志在 Host 本地解析，界面只收到聚合结果和来源状态。默认排除项目名以 `test-` 开头的记录（忽略大小写），可以在页面修改或清空；该设置保存在当前浏览器本地并随扫描请求传给 Host。

默认统计最近一个完整的 Asia/Shanghai 自然周，区间采用 `[start, end)`。各来源事件定义和日志覆盖范围不同；未找到或不可读的来源不会按 0 计入占比。结果是可读取日志中观测到的 Token 活动，不是费用或账单，也不会推算缺失数据。聚合结果可能含日期、来源和项目名等元数据。完整数据边界见 [Toolbox README](plugins/toolbox/README.md)。

### 本地开发

需要 Node.js `22.22.1+`（22.x）或 `24+`，pnpm `10.24.0`。仓库的 dsh/Cordis 开发基线是 `0.2.2-rc.1` / `4.1.0`；Toolbox 还声明了部分较早 dsh rc 版本的 peer 兼容范围，但不代表所有客户端组合均已完成真实验收。

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm env:check
pnpm check
```

常用开发和打包命令：

| 命令                                   | 用途                                                                                                       |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `pnpm dev:ui`                          | 独立 React UI 开发服务器，默认 `http://127.0.0.1:5173`，无需模型账号。                                     |
| `pnpm dev:web`                         | 构建插件并启动隔离的 Harness Web profile，默认 `http://127.0.0.1:3081`；工具箱页面为 `/plugins/toolbox/`。 |
| `DSH_DEV_PLUGINS=toolbox pnpm dev:web` | 开发时只加载 toolbox 插件。                                                                                |
| `pnpm dev:cli`                         | 构建后运行一次官方 headless CLI；不传任务时打印帮助并退出，不是 TUI。                                      |
| `pnpm typecheck` / `pnpm test`         | 执行 TypeScript 检查 / Vitest。                                                                            |
| `pnpm build`                           | 构建所有插件。                                                                                             |
| `pnpm pack:plugins toolbox`            | 生成 toolbox 本地 `.tgz` 和 SHA256 文件。                                                                  |

`pnpm check` 会运行格式检查、类型检查、测试和构建。`pnpm pack:plugins` 只生成本地归档，**不会自动安装或发布到 npm**。开发 Web/headless 的 Harness profile 数据保存在被忽略的 `.dev/` 中；但若在开发实例中主动运行 Toolbox Token 分析，它仍会按 Host 的操作系统用户目录扫描 Agent 日志，包括 `~/.dsh/sessions`。安装限制、命令说明和开发结构见[项目指南](docs/project-guide.md)。

### 发布状态

项目尚未发布到 npm。`@dsh-local` 是占位 scope，许可证和 repository URL 尚未决定，因此当前 `pnpm release:check` 会阻止发布。v1.0 前的功能与兼容性仍可能变化；不要把 `artifacts/` 中的历史 tarball 当成正式发布。验证证据及未完成验收见[验证记录](docs/verification.md)，已确认的变更摘要见[CHANGELOG](CHANGELOG.md)。

---

## English

### Project and current plugin

This project is named `dsh-opc-tools`. It is a pnpm and TypeScript workspace for developing, checking, building, and packing DSH plugins; the workspace itself is not a single installable plugin. Independent plugins live under `plugins/<id>`. Its current product plugin is `@dsh-local/dsh-opc-tools` (package metadata version `0.1.16`), a local developer toolkit for DSH with common converters, content handling, image/QR tools, and Token log analysis.

Toolbox currently provides:

- **JSON workbench:** format, validate, minify, copy, and download JSON.
- **Time, color, and unit conversion:** timestamps/time zones, HEX/RGB/HSL, and px/rem/vw.
- **Tailwind to CSS:** common Tailwind v3 classes plus some variants and arbitrary values. It is not a full compiler and reports unsupported classes.
- **QR and image compression:** export QR codes as PNG; adjust JPG/PNG/WebP image quality and dimensions.
- **Token Analysis:** scan session logs from several AI coding tools on the Host and show source share, daily heatmap, trends, time-of-day distribution, token composition, and period comparisons.
- **Harness integration:** sidebar workbench, in-conversation view, insertion of converted results into the current draft, and local conversion tools available to Agents. The plugin does not send inserted drafts automatically.

See the [Toolbox README](plugins/toolbox/README.md) for limits, shortcuts, and message staging behavior.

Toolbox includes the [Plugin Market](plugins/toolbox/market-notices/README.md). Open **Toolbox → Plugin Market** in DSH to browse and manage community plugins using the shared upstream catalog. The Toolbox archive includes the market Host and client.

### Install a local package in DSH Desktop

Pack the plugin from the repository root:

```sh
pnpm pack:plugins toolbox
```

The command prints an `artifacts/<timestamp>-<pid>/` directory containing a `.tgz` and a SHA256 file. Choose `dsh-local-dsh-opc-tools-0.1.16.tgz`. In DeepSeek Harness Desktop, open **Plugins → Add plugin** in the sidebar and enter the absolute path to that `.tgz`. After installation, click **Enable now** (or enable the bundle in the installed-plugin list), reload the client, then open **Toolbox** from the sidebar. To use it in a conversation, switch the conversation view to **Toolbox**.

### Install with DSH CLI into a Web or headless profile

The CLI manages supported profiles. For example, install the local tarball into a Web profile:

```sh
dsh plugin --profile web add /absolute/path/to/dsh-local-dsh-opc-tools-0.1.16.tgz
```

Use `--profile headless` for a headless profile. In a Web profile, open Toolbox from the Harness Web sidebar or visit `/plugins/toolbox/`. The headless CLI can call Agent tools but does not provide the browser workbench. The Electron client manages the Desktop `desktop` profile; the npm-installed `dsh` CLI cannot manage it. Use the Desktop plugin UI described above. See the [Toolbox README](plugins/toolbox/README.md) for profile and installation details.

### What Token scanning reads

When the user clicks **Scan and analyze**, the machine running the **DSH Host** reads fixed session-log locations: Codex `~/.codex/sessions` and `~/.codex/archived_sessions`, Claude Code `~/.claude/projects`, OpenCode `~/.local/share/opencode`, DSH `~/.dsh/sessions`, Pi `~/.pi/agent/sessions`, and Google Antigravity `~/.gemini/{antigravity,antigravity-cli,antigravity-ide}/brain`. Pi also supports a directory set by the Host environment variable `PI_CODING_AGENT_SESSION_DIR`.

The scan does not accept arbitrary paths from the browser and does not follow symbolic links. The Host process must have operating-system permission to read the logs. When used from a remote client, it scans logs on the Host, not on the browser device. Raw logs are parsed locally on the Host; the UI receives aggregated results and source status. By default, projects whose names start with `test-` are excluded, case-insensitively. This prefix can be changed or cleared in the page; the setting is stored in the current browser and sent with each scan request.

The default interval is the most recent complete calendar week in Asia/Shanghai, with `[start, end)` boundaries. Sources have different event definitions and log coverage. Missing or unreadable sources are not counted as zero in share calculations. Results represent Token activity observed in readable logs; they are not costs or bills, and missing data is not extrapolated. Aggregates may contain dates, source names, and project names. See the [Toolbox README](plugins/toolbox/README.md) for full data boundaries.

### Local development

Requirements: Node.js `22.22.1+` (22.x) or `24+`, and pnpm `10.24.0`. The workspace development baseline is dsh/Cordis `0.2.2-rc.1` / `4.1.0`. Toolbox also declares peer compatibility with some earlier dsh release candidates; that does not mean every client combination has passed real-client acceptance.

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm env:check
pnpm check
```

Common development and packing commands:

| Command                                | Purpose                                                                                                                         |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev:ui`                          | Standalone React UI dev server, normally `http://127.0.0.1:5173`; no model account needed.                                      |
| `pnpm dev:web`                         | Builds plugins and starts an isolated Harness Web profile, normally `http://127.0.0.1:3081`; Toolbox is at `/plugins/toolbox/`. |
| `DSH_DEV_PLUGINS=toolbox pnpm dev:web` | Loads only the Toolbox plugin during development.                                                                               |
| `pnpm dev:cli`                         | Builds and runs one invocation of the official headless CLI; without a task it prints help and exits. This is not a TUI.        |
| `pnpm typecheck` / `pnpm test`         | Run TypeScript checks / Vitest.                                                                                                 |
| `pnpm build`                           | Builds all plugins.                                                                                                             |
| `pnpm pack:plugins toolbox`            | Creates a local Toolbox `.tgz` and SHA256 file.                                                                                 |

`pnpm check` runs formatting checks, type checks, tests, and builds. `pnpm pack:plugins` only creates a local archive; it does **not** install the plugin or publish it to npm. Development Web/headless Harness profile data is kept under ignored `.dev/`; however, if you explicitly run Toolbox Token Analysis in that instance, it still scans Agent logs under the Host operating-system user's home directory, including `~/.dsh/sessions`. See the [project guide](docs/project-guide.md) for installation limitations, commands, and workspace layout.

### Release status

This project has not been published to npm. `@dsh-local` is a placeholder scope, and the license and repository URL have not been decided, so the current `pnpm release:check` blocks release. Features and compatibility may change before v1.0. Do not treat historical tarballs under `artifacts/` as official releases. See the [verification history](docs/verification.md) for evidence and outstanding acceptance, and the [CHANGELOG](CHANGELOG.md) for the confirmed change summary.
