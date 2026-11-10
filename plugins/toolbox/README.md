# DSH Toolbox / DSH 工具箱

Languages: [简体中文](#简体中文) · [English](#english)

## 简体中文

DeepSeek Harness 本地开发工具箱。支持 dsh `0.2.1-rc.2`、`0.2.1-rc.5` 与 `0.2.2-rc.1`；Cordis peer 支持 `~4.0.5` 与 `~4.1.0`。本地开发类型依赖以 dsh `0.2.2-rc.1` / Cordis `4.1.0` 为准；rc.2/rc.5 的 Host/Client API 文档此前已复核，rc.1 的真实桌面客户端运行仍需验收。

插件包名为 `@dsh-local/dsh-opc-tools`；Harness 中的插件 ID 和工作台入口仍为 `toolbox`。

## 工具

- **JSON**：格式化、校验、压缩、复制、下载。支持 `⌘/Ctrl + Enter`；上限 1,000,000 字符，超大整数请使用字符串。
- **时间**：秒/毫秒/带时区 ISO 互转、六个时区、一键当前时间。
- **颜色**：HEX/RGB/HSL 输入与 HSB 输出、颜色预览、黑白对比度。不支持透明度。
- **尺寸**：px/rem/vw 换算，根字号与视口宽度分别配置。
- **Tailwind → CSS**：常用 v3 类、断点、状态和部分任意值；未支持的类明确列出，不是完整编译器。最多 50,000 字符、1,000 个类。
- **二维码**：文本/链接、中文/Emoji、M/H 容错、PNG 导出；上限 1,000 UTF-8 字节。
- **图片压缩**：JPG/PNG/WebP 的格式、质量与最长边，预览和下载。仅静态图片，最多 30 MB、3,200 万像素、单边 16,384 像素。
- **Token 分析**：无需导入文件或选择目录，点击“扫描并分析”后由 DSH Host 自动读取其运行机器上的 Codex、Claude Code、OpenCode、DeepSeek Harness、Pi 默认日志目录。按日期和时区统计当前周期及前一等长周期，以 ECharts 交互图展示来源占比、日历热力图、来源堆叠日趋势、小时分布和 Token 分项构成；趋势支持缩放、图例筛选和悬停明细，扫描期间显示动态等待状态与已用时。另提供工作日/周末均值、Top 日期、Top 来源/项目组合、会话活动和采集覆盖。热力图颜色按所选区间的每日用量分位分级。周期总量变化只比较两期都可观测的来源。原始日志只在 Host 本地解析，界面仅接收聚合结果与来源状态；未找到或不可读的来源不会按 0 计入占比。不同来源的统计定义和覆盖可能不同，所有聚合及集中度指标只代表已观测数据，不推算费用。

扫描范围固定为 Host 用户目录下的 `~/.codex/sessions`、`~/.codex/archived_sessions`、`~/.claude/projects`、`~/.local/share/opencode`、`~/.dsh/sessions` 和 `~/.pi/agent/sessions`；Pi 也支持 Host 环境变量 `PI_CODING_AGENT_SESSION_DIR` 指定的会话目录。扫描不会接受客户端提供的任意路径，也不会跟随符号链接。仅连接到 DSH Host 的客户端可发起扫描，因此远程使用时读取的是 Host 机器上的日志，而非浏览器所在设备。统计区间使用 `[start, end)`，默认按 Asia/Shanghai 的最近完整自然周；排除项目名前缀默认为 `test-`，可在 Token 分析页编辑或清空，设置保存在当前浏览器本地，并在每次扫描时传给 Host 应用。不同来源的 total 和 usage 事件定义不同，结果是 Host 本地日志中的 token 活动，不代表账单或成本。

工作台支持工具搜索、分组导航和窄屏布局。嵌入 Harness 时会跟随客户端当前主题，并在客户端设置切换后即时同步；独立 Web 页面按系统深浅色初始化，也可在工作台内切换。所有转换在本地完成，不上传输入或图片。切换工具保留本次草稿；关闭面板或刷新后不保存。JPEG 透明区域填充白色；同格式同尺寸重编码变大时保留原图。

Agent 工具：

- `toolbox_format_json`：接受 `text` 和可选 `indent`（0–8）。
- `toolbox_convert_time`：接受时间值、输入格式和可选 IANA 时区；未指定时区按 UTC 输出。ISO 输入必须含 `Z` 或显式偏移。
- `toolbox_convert_size`：接受尺寸、`px` / `rem` / `vw` 单位；根字号默认 16px，视口默认 375px。
- `toolbox_convert_color`：接受 HEX、RGB 或 HSL，返回 HEX / RGB / HSL / HSB、建议文字色和黑白对比度；不支持透明度。
- `toolbox_convert_tailwind`：接受类名字符串 `input`，返回 `css`、`convertedCount`、`unsupported`；限制与界面一致，不执行或应用 CSS。

这些 Agent 工具只调用本地纯函数，不访问网络或文件系统；Agent 调用时，输入和工具结果仍会进入 Harness 对话及模型上下文。Harness 对话内的工具箱视图提供“和 AI 一起处理”：输入请求后可向当前对话提交模型请求。如果聊天输入框已有草稿（包括空白）、引用或附件，或正处于提交阶段，AI 发送会暂时禁用。提交成功与模型回复需在“聊天”视图检查。工具转换结果仍可逐项插入输入草稿；插件不会自动发送转换结果。独立 Web 页面不提供 Harness AI 发送功能。headless CLI 可使用 Agent 工具，不要求 WebServer 或 DOM。

在助手回复操作栏点击“工具箱”，只会暂存该回复的可见文本。切换到会话内“工具箱”后，可预览完整消息或有效的 JSON 代码块，明确点击“替换 JSON 输入”才会载入；“撤销载入”恢复最近一次载入前的输入、结果和提示。切换工具不会重复载入。暂存区可以移除，已载入的工具输入与原聊天消息不受影响。AI 请求默认附上暂存的**完整消息**，可取消勾选；请求最多 10,000 字符，附带消息最多 50,000 字符。取消勾选只是不再次附带该文本，当前对话本身的历史仍由 Harness 管理。

暂存不写入磁盘，每个会话保留最近一条，最多保留最近 32 个会话，单条最多 1,000,000 字符；超限拒绝，不静默截断，卸载插件时清理。切换会话会重置当前工具台的输入和 AI 请求，防止沿用上一会话的内容；这些工具草稿不会持久化。

## 开发与访问

在仓库根运行：

```sh
pnpm dev:ui    # 独立 UI 开发，http://127.0.0.1:5173
pnpm dev:web   # Harness 联调，http://127.0.0.1:3081
pnpm check
pnpm pack:plugins toolbox
```

Harness Web 客户端侧栏点击“工具箱”打开主面板；在对话内也可从对话视图切换到“工具箱”，使用“插入到对话”将结果放入当前草稿。独立页面为 `/plugins/toolbox/`。`ui/` 是各入口共享的 React 工作台。客户端通过 `./client`、`dsh.client` 注册，使用宿主 React 与 `main`、`sidebar.panellist`、`conversation.view` 插槽。

注意：开发启动器把 Harness 的 profile 数据放在仓库 `.dev/` 中，但 Token 分析按 Host 操作系统用户目录扫描日志，包括 `~/.dsh/sessions`。在本机开发环境启动后主动使用 Token 分析，可能会读取该用户真实的 Agent 会话日志。

## 安装本地包

在 DeepSeek Harness Desktop 的侧栏打开 **Plugins**，选择 **Add plugin**，把本地 `.tgz` 的绝对路径填入安装框，完成安装后选择 **Enable now**（或在已安装列表启用 bundle），然后重新加载客户端并点击侧栏“工具箱”。例如：

```text
/absolute/path/to/dsh-local-dsh-opc-tools-<version>.tgz
```

Desktop 的 `desktop` profile 由 Electron 客户端独占管理；从 npm 安装的 `dsh` CLI 执行 `dsh plugin --profile desktop ...` 会被拒绝。CLI 安装方式仅适用于可由 CLI 管理的 profile，例如：

```sh
dsh plugin --profile web add /absolute/path/to/plugin.tgz
```

headless 安装时改用 `--profile headless`。`pnpm dev:web` 只操作隔离 Web 开发 profile，不会更新 Desktop 已安装的包。

当前 `@dsh-local` 是占位 scope，未发布 npm，项目许可证和发布仓库尚待确定。第三方依赖许可证见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

优化依据与后续建议记录在源仓库的 `docs/toolbox-assessment.md`。

---

## English

> **Exploration build, pre-v1.0.** This plugin has not been published to npm. Its current package metadata version is `0.1.13`; this does not imply that the version has been released or is stable. The `@dsh-local` npm scope is a placeholder, and the license and repository URL are undecided.

DeepSeek Harness local developer toolbox. It supports dsh `0.2.1-rc.2`, `0.2.1-rc.5`, and `0.2.2-rc.1`, with Cordis peers `~4.0.5` and `~4.1.0`. Local development types use dsh `0.2.2-rc.1` / Cordis `4.1.0`. The rc.2/rc.5 Host and Client APIs were reviewed previously; real Desktop runtime acceptance for rc.1 is still outstanding.

### Tools

- **JSON:** format, validate, minify, copy, and download. Shortcut: `⌘/Ctrl + Enter`. Limit: 1,000,000 characters; use strings for very large integers.
- **Time:** convert seconds/milliseconds and timezone-aware ISO timestamps; six time zones and current-time insertion. ISO input must include `Z` or an explicit offset when used by the Agent tool.
- **Color:** HEX/RGB/HSL input, HSB output, preview, and black/white contrast. Transparency is unsupported.
- **Units:** convert px/rem/vw; root font size and viewport width are configurable.
- **Tailwind → CSS:** common Tailwind v3 classes, breakpoints, states, and some arbitrary values. This is a supported subset, not a full compiler. Unsupported classes are listed. Limits: 50,000 characters and 1,000 classes.
- **QR:** text/links, Chinese/Emoji, M/H error correction, PNG export. Limit: 1,000 UTF-8 bytes.
- **Image compression:** JPG/PNG/WebP format, quality, and maximum edge, with preview and download. Static images only; limits are 30 MB, 32 million pixels, and 16,384 pixels per edge.
- **Token Analysis:** no file import or directory picker is required. Clicking **Scan and analyze** asks the DSH Host to read its default Codex, Claude Code, OpenCode, DeepSeek Harness, and Pi session-log locations. It compares the selected period with the preceding period of equal length and uses ECharts for source share, daily calendar heatmap, stacked daily source trend, hour-of-day distribution, and token composition. Trend charts support zoom, legend filtering, and hover details. The page also shows weekday/weekend averages, top dates, top source/project combinations, session activity, and collection coverage. Heatmap colors represent quantiles of daily usage in the selected interval. Period totals compare only sources observable in both periods. Source definitions and coverage differ; results describe observed local log activity, not billing or cost. Missing/unreadable sources are not counted as zero in share calculations, and missing data is not extrapolated.

Token scanning is restricted to these Host paths: `~/.codex/sessions`, `~/.codex/archived_sessions`, `~/.claude/projects`, `~/.local/share/opencode`, `~/.dsh/sessions`, and `~/.pi/agent/sessions`. Pi also supports the Host environment variable `PI_CODING_AGENT_SESSION_DIR`. The scan does not accept arbitrary client paths and does not follow symbolic links. Only a client connected to the DSH Host can start the scan; a remote client scans the Host machine, not the browser device. The interval uses `[start, end)` boundaries and defaults to the most recent complete calendar week in Asia/Shanghai. The default case-insensitive project prefix exclusion is `test-`; users can edit or clear it. This setting is stored in the current browser and sent to the Host for each scan. Raw logs are parsed on the Host; the UI receives aggregate results and source status. The Host process needs operating-system read permission for the selected source files.

Different sources use different `total` and `usage` event definitions and may have incomplete coverage. Results represent token activity observed in readable local logs; they are not invoices or cost estimates. Aggregates may include date, source, and project metadata.

The workbench includes search, grouped navigation, and a narrow-screen layout. In Harness, it follows the client theme and updates when the theme changes. The standalone Web page initializes from the system theme and has an in-app theme switch. Apart from Token scanning, processing is local and does not upload inputs or images. Switching tools keeps the current draft; closing the panel or refreshing does not persist it. JPEG compression fills transparent areas with white; if re-encoding to the same format and dimensions increases size, the original is kept.

### Agent tools

- `toolbox_format_json`: accepts `text` and optional `indent` (0–8).
- `toolbox_convert_time`: accepts a time value, input format, and optional IANA timezone. Output defaults to UTC if no timezone is supplied. ISO input must include `Z` or an explicit offset.
- `toolbox_convert_size`: accepts a value and `px`, `rem`, or `vw`; root font size defaults to 16px and viewport width to 375px.
- `toolbox_convert_color`: accepts HEX, RGB, or HSL and returns HEX/RGB/HSL/HSB, suggested text color, and black/white contrast. Transparency is unsupported.
- `toolbox_convert_tailwind`: accepts class names in `input` and returns `css`, `convertedCount`, and `unsupported`; it shares the UI limits and does not execute or apply CSS.

These Agent tools call local pure functions and do not access the network or filesystem. However, their inputs and results become part of the Harness conversation and model context. The in-conversation Toolbox view can send a request to the current model. Sending is disabled when the chat composer has a draft (including whitespace), a quote or attachment, or is already submitting. Check the result in the chat view. Converted text can be inserted into the composer one item at a time; the plugin never sends it automatically. The standalone Web page does not provide this Harness AI request flow. Headless CLI can use Agent tools without WebServer or DOM.

The assistant-message action named **Toolbox** stages the visible message text. In the conversation Toolbox view, preview either the full message or a valid JSON code block, then explicitly choose **Replace JSON input** to load it. **Undo load** restores the input, result, and notice from immediately before the load. Switching tools does not load it again. The staged item can be removed; loaded input does not alter the original chat message. AI requests include the staged **full message** by default, with an opt-out checkbox. Request input is limited to 10,000 characters and attached message text to 50,000. Opting out prevents re-attaching that text; Harness still manages the conversation history.

Staging is memory-only: at most one recent message per conversation, up to 32 conversations, and up to 1,000,000 characters per message. Oversized items are rejected instead of silently truncated. Staged data is cleared on plugin unload. Switching conversations resets the current workbench input and AI request to avoid carrying content over; tool drafts are not persisted.

### Development and access

Run from the workspace root:

```sh
pnpm dev:ui    # Standalone UI at http://127.0.0.1:5173
pnpm dev:web   # Harness Web development at http://127.0.0.1:3081
pnpm check
pnpm pack:plugins toolbox
```

In the Harness Web client, select **Toolbox** in the sidebar to open the main panel. In a conversation, switch to the Toolbox conversation view to insert results into the current draft. The standalone route is `/plugins/toolbox/`. `ui/` contains the shared React workbench. The client bundle is exposed through `./client` and `dsh.client`, using the host React runtime and the `main`, `sidebar.panellist`, and `conversation.view` slots.

Note: the development launcher stores Harness profile data under the repository's `.dev/`, but Token Analysis scans supported log paths under the Host process's operating-system home directory, including `~/.dsh/sessions`. Starting the development instance and explicitly running Token Analysis may read that user's real Agent session logs.

### Install a local package

In DeepSeek Harness Desktop, open **Plugins**, select **Add plugin**, enter the absolute path to the local `.tgz`, install it, then choose **Enable now** (or enable the bundle in the installed list). Reload the client and select **Toolbox** in the sidebar. Example path:

```text
/absolute/path/to/dsh-local-dsh-opc-tools-<version>.tgz
```

The Electron client exclusively manages the Desktop `desktop` profile. Running `dsh plugin --profile desktop ...` from the npm CLI is rejected. CLI installation applies to profiles managed by the CLI, for example:

```sh
dsh plugin --profile web add /absolute/path/to/plugin.tgz
```

Use `--profile headless` for a headless installation. `pnpm dev:web` only operates on its isolated Web development profile and does not update a package installed in Desktop.

The `@dsh-local` scope is a placeholder, the npm package is unpublished, and the project license and repository are undecided. Third-party dependency licenses are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Design rationale and follow-up suggestions are in the source repository's `docs/toolbox-assessment.md`.
