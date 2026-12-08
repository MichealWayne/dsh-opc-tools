# 变更日志 / Changelog

本日志记录工作区可确认的状态。当前项目处于 **v1.0 前探索阶段**，不是正式版，尚未发布到 npm。历史 `artifacts/` 目录中的 tarball 是本地打包文件，不等于已发布版本。由于早期开发没有完整的、逐版本的发布记录，本文件不将未核实的历史改动归入某个版本。

This changelog records the workspace state that can be verified. The project is in a **pre-v1.0 exploration phase**; it is not an official release and has not been published to npm. Tarballs in historical `artifacts/` directories are local build outputs, not published releases. Earlier development did not maintain a complete version-by-version release record, so unverified historical changes are not assigned to a version here.

## 未发布 / Unreleased

### Toolbox Token 分析 / Token Analytics

- 历史 Token 分析覆盖 Codex、Claude Code、OpenCode、DeepSeek Harness、Pi 和 Google Antigravity 的本地日志。点击日趋势或热力图日期，会聚焦摘要和排行/明细并在趋势图标记选中日；趋势仍展示完整区间，小时分布和 Token 构成仍按整期统计。点击来源占比饼图扇区或图例后，摘要、趋势、周期对比、小时分布、Token 构成和排行/明细按来源筛选；饼图与总览热力图仍展示完整来源。筛选只投影现有扫描结果，不会重新读取日志。总览展示前五个高用量会话，完整明细在当前筛选范围内整体展示会话、模型或项目的前二十项。CSV 导出两期来源汇总和每日总量，JSON 为两期分别包含小时、项目和排行明细及来源采集异常计数。
- Historical Token analysis covers local logs from Codex, Claude Code, OpenCode, DeepSeek Harness, Pi, and Google Antigravity. Selecting a daily trend or heatmap date focuses the summary and rankings/details and marks the date on the trend, while retaining the full interval; hourly distribution and token composition remain period-wide. Selecting a source pie slice or legend item filters the summary, trend, period comparison, hourly distribution, token composition, and rankings/details by source; the pie and overview heatmap continue to show all sources. Filters project the existing scan result without rereading logs. The overview shows the top five high-usage sessions; full details show up to 20 sessions, models, or projects overall within the selected scope. CSV exports source summaries and daily totals for both periods. JSON includes hourly, project, and ranking details for each period, plus source collection-error counts.

### Toolbox 插件市场 / Plugin Market

- Toolbox 0.1.16 内置插件市场。工作台统一提供入口，市场 Host 和工具随同一个包安装。
- 复用 dsh-market 1.73.19 的目录、插件管理、主题、分组、诊断与备份流程。高级区集中提供诊断、备份与市场设置。
- Toolbox 0.1.16 includes the community market. It uses the same upstream JSON and retains the local market routes and profile data.

### 文档 / Documentation

- 增加中英双语仓库首页入口、项目指南和初始变更日志。
- 明确区分本地包版本元数据、探索版开发快照与正式发布状态。
- 增补工作区命令、插件结构、Token 扫描数据边界、验证限制与发布前置条件说明。
- 新增开源协作工程设计与贡献指南，区分当前工程能力和待完成的托管、许可、CI 与安全报告配置。
- 工作区与当前插件包改名为 `dsh-opc-tools` / `@dsh-local/dsh-opc-tools`；保留 Harness 插件 ID `toolbox` 和现有工具名。

- Added a bilingual repository landing page, project guide, and initial changelog.
- Clarified the distinction between local package version metadata, exploration snapshots, and an official release.
- Documented workspace commands, plugin structure, Token scan data boundaries, verification limitations, and release prerequisites.
- Added an open-collaboration engineering design and contributor guide, distinguishing existing workflow from pending hosting, licensing, CI, and security-reporting setup.
- Renamed the workspace and current plugin package to `dsh-opc-tools` / `@dsh-local/dsh-opc-tools`; the Harness plugin ID remains `toolbox`, as do existing tool names.

## `0.1.13` 工作区快照 / Workspace snapshot

This section records an earlier Toolbox workspace snapshot at manifest version `0.1.13`; it is not the current manifest version and does **not** assert that a `0.1.13` release was published or that every feature listed in the Toolbox README was first introduced in that snapshot. The current local manifest version is `0.1.16`. Use the dated [verification history](docs/verification.md) for specific validation evidence.

本节记录较早的 Toolbox 工作区快照，manifest 版本为 `0.1.13`；它不是当前 manifest 版本，**不表示** `0.1.13` 已发布，也不表示 Toolbox README 中列出的每项功能都是该快照首次加入。当前本地 manifest 版本为 `0.1.16`。具体验证证据请查阅带日期的[验证记录](docs/verification.md)。

### 当前能力概览 / Current capability inventory

- The Toolbox package currently documents JSON, time, color, unit conversion, Tailwind-to-CSS, QR, image compression, and local Token log analysis. See the [bilingual package README](plugins/toolbox/README.md) for limits, inputs, and data handling.
- 当前 Toolbox 包文档列有 JSON、时间、颜色、尺寸换算、Tailwind 转 CSS、二维码、图片压缩和本机 Token 日志分析。限制、输入方式与数据处理见[双语插件 README](plugins/toolbox/README.md)。

### 发布状态 / Release status

- Unreleased; no npm publication is claimed. The `@dsh-local` scope is a placeholder, and the license and repository URL are undecided. `pnpm release:check` is expected to block until those fields are resolved.
- 尚未发布，不声称已上传 npm。`@dsh-local` 仍是占位 scope，许可证与仓库 URL 尚未确定；在这些信息解决前，`pnpm release:check` 预期会阻止发布。
