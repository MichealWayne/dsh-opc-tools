# DSH OPC Tools

> **探索版工作区**：项目处于 `v1.0` 之前，不是正式版，也未发布到 npm。当前本地 Toolbox 包元数据版本是 `0.1.16`；这是开发快照，不代表已发布或稳定。

`dsh-opc-tools` 是用于开发、检查、构建和打包 DSH 插件的 TypeScript/pnpm 工作区，本身不是可安装的单体插件；`plugins/<id>` 下的插件可独立构建和打包。当前的产品插件 ID 仍为 `toolbox`，包名为 `@dsh-local/dsh-opc-tools`：一个面向 DSH 使用者的本地开发工具集，提供转换、内容整理、图片与二维码处理，以及 Token 日志分析。项目仍在探索中，兼容性、安装方式和功能可能在未来的 `1.0.0` 之前变化；目前没有承诺 `1.0` 的发布日期或发布范围。

## 文档

- [English README](README.en.md)
- [贡献指南](CONTRIBUTING.md)
- [工程设计与开源协作](docs/engineering-design.md)
- [项目开发与使用指南（中英双语）](docs/project-guide.md)
- [验证记录与环境限制](docs/verification.md)
- [发布流程与发布前置条件](docs/releasing.md)
- [变更日志（中英双语）](CHANGELOG.md)
- [Toolbox 功能与安装说明（中英双语）](plugins/toolbox/README.md)
- [插件市场](plugins/toolbox/market-notices/README.md) 内置在 Toolbox，通过「工具箱 → 插件市场」打开，复用社区目录 JSON。打包命令为 `pnpm pack:plugins toolbox`。

## 当前基线

- 包管理器：pnpm `10.24.0`；Node.js `22.22.1+`（22.x）或 `24+`。
- 开发时 dsh / Cordis 基线：dsh `0.2.2-rc.1` / Cordis `4.1.0`。Toolbox 的 peer 范围还兼容 dsh `0.2.1-rc.2`、`0.2.1-rc.5` 与 Cordis `~4.0.5`。
- npm scope `@dsh-local` 仍为占位值；发布许可证和仓库 URL 未确定。`pnpm release:check` 会据此拒绝正式发布。
- 初始化验证文档记录了依赖安装、浏览器与桌面客户端验收限制。不要把历史验证结果当成当前环境或每次构建的保证。

## 常用命令

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm env:check
pnpm check
pnpm dev:ui
pnpm dev:web
pnpm pack:plugins toolbox
```

命令作用、开发数据隔离、插件结构和验证边界见[项目指南](docs/project-guide.md)。本地打包不会自动发布 npm；发布需先解决 scope、许可证和仓库信息，并完成单独授权的发布流程。
