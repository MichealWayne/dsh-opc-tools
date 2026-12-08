# 贡献指南 / Contributing

感谢你考虑为 DSH Plugin Development Workspace 贡献。仓库当前处于开源准备阶段：**许可证和公开仓库地址尚未确定，暂时不能据此推断代码可自由使用或外部贡献已获正式接收。** 维护者确定许可证和贡献条款后，应在这里更新状态。

## 开始之前

1. 阅读根目录 [README](README.md)、[项目指南](docs/project-guide.md) 和[工程设计](docs/engineering-design.md)。
2. 安装 Node.js `22.22.1+`（22.x）或 `24+`、pnpm `10.24.0`，在仓库根目录运行：

   ```sh
   corepack enable
   pnpm install --frozen-lockfile
   pnpm env:check
   ```

3. 新插件可用 `pnpm plugin:new <kebab-name>` 创建。生成器复制 Toolbox 示例，不是空白脚手架；提交前删除不需要的功能和依赖。

## 提交改动

- 一个变更聚焦一个目标；先检查同目录实现和现有模式，不混入无关重构。
- 为行为改动添加或更新测试。改动命令、包接口、数据访问或用户流程时同步更新 README/运维文档。
- 运行 `pnpm check`。改动包元数据、exports、peer 依赖或构建配置时，再运行 `pnpm pack:plugins <id>` 并检查 tarball。
- PR/MR 描述问题、方案、影响范围、执行过的检查、未验证内容和截图（如适用）。截图与测试数据不得包含真实会话日志、凭据或个人路径。
- 由另一位贡献者审阅后合并。仓库托管平台和分支保护尚未设置，因此该流程目前是协作目标，不是自动化强制策略。

## 代码边界

- 可复用纯逻辑放在 `plugins/<id>/src/logic/`，Host/Cordis 注册、客户端 UI 和独立 Web 入口分开维护。
- Host 服务保持 peer dependency；浏览器专属代码不得进入 Host bundle。
- 每个插件维护自己的 manifest、版本、README、bundle patch 和 `files` 白名单。
- Market 的上游源码基线与本地适配记录在 `plugins/toolbox/market-notices/UPSTREAM.md`。移植或刷新时保留 MIT 版权声明，并验证本地包名、路由、状态、自更新目标与上游目录条目没有混淆。
- 不提交 `node_modules/`、`.dev/`、`.cache/`、`dist/`、`artifacts/` 或本机日志；不要把任何用户会话数据复制到测试夹具。

## English

Thanks for considering a contribution. This repository is preparing for open-source collaboration. Its license and public repository URL are not yet set, so source visibility alone does not grant reuse rights or establish that external contributions are formally accepted.

Read the root [README](README.md), [project guide](docs/project-guide.md), and [engineering design](docs/engineering-design.md). Use Node.js `22.22.1+` (22.x) or `24+` and pnpm `10.24.0`; install with `pnpm install --frozen-lockfile`. Keep changes focused, update tests and operational documentation, and run `pnpm check`. For package metadata or build changes, also run `pnpm pack:plugins <id>` and inspect the archive. Submit a focused PR/MR with evidence and known limitations, and have another contributor review it before merge.
