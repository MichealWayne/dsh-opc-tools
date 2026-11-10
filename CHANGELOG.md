# 变更日志 / Changelog

本日志记录工作区可确认的状态。当前项目处于 **v1.0 前探索阶段**，不是正式版，尚未发布到 npm。历史 `artifacts/` 目录中的 tarball 是本地打包文件，不等于已发布版本。由于早期开发没有完整的、逐版本的发布记录，本文件不将未核实的历史改动归入某个版本。

This changelog records the workspace state that can be verified. The project is in a **pre-v1.0 exploration phase**; it is not an official release and has not been published to npm. Tarballs in historical `artifacts/` directories are local build outputs, not published releases. Earlier development did not maintain a complete version-by-version release record, so unverified historical changes are not assigned to a version here.

## 未发布 / Unreleased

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

Toolbox `package.json` currently declares version `0.1.13`. This section identifies the current manifest version only; it does **not** assert that a `0.1.13` release was published or that every feature listed in the Toolbox README was first introduced in this version. Use the dated [verification history](docs/verification.md) for specific validation evidence.

Toolbox 的 `package.json` 当前声明版本 `0.1.13`。本节仅标识当前 manifest 版本；**不表示** `0.1.13` 已发布，也不表示 Toolbox README 中列出的每项功能都是该版本首次加入。具体验证证据请查阅带日期的[验证记录](docs/verification.md)。

### 当前能力概览 / Current capability inventory

- The Toolbox package currently documents JSON, time, color, unit conversion, Tailwind-to-CSS, QR, image compression, and local Token log analysis. See the [bilingual package README](plugins/toolbox/README.md) for limits, inputs, and data handling.
- 当前 Toolbox 包文档列有 JSON、时间、颜色、尺寸换算、Tailwind 转 CSS、二维码、图片压缩和本机 Token 日志分析。限制、输入方式与数据处理见[双语插件 README](plugins/toolbox/README.md)。

### 发布状态 / Release status

- Unreleased; no npm publication is claimed. The `@dsh-local` scope is a placeholder, and the license and repository URL are undecided. `pnpm release:check` is expected to block until those fields are resolved.
- 尚未发布，不声称已上传 npm。`@dsh-local` 仍是占位 scope，许可证与仓库 URL 尚未确定；在这些信息解决前，`pnpm release:check` 预期会阻止发布。
