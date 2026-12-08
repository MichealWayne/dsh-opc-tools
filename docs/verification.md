# 验证记录与已知限制

## Toolbox Token 分析交互更新（2026-12-08）

- `pnpm check` 通过：Prettier、workspace 类型检查、19 个测试文件共 311 项测试，以及两套生产构建。
- `pnpm pack:plugins toolbox` 成功生成本地 Toolbox `0.1.16` 包；这不代表已发布到 npm。
- Web 构建的 Vite 主 chunk 约 1.15 MB，触发大于 500 kB 的非阻断体积警告。
- 未在实际 DSH Host 中手工点测；浏览器图表和交互行为不据此视为已验收。

## Toolbox 0.1.16 市场整合验证（2026-11-21）

- `pnpm install --frozen-lockfile --offline` 在已有缓存上成功。`pnpm check` 通过格式检查、Host 和客户端类型检查、19 个测试文件的 305 项测试以及生产构建。主界面注册、延后挂载、本地状态和鉴权均有回归覆盖。
- `pnpm pack:plugins toolbox` 生成单一归档 `dsh-local-dsh-opc-tools-0.1.16.tgz`，共 183 个文件、1,501,959 字节。检查了包入口、市场恢复和更新 API 文件、Toolbox 静态页及上游 MIT 声明。归档不含源码、测试、依赖目录或 TypeScript 增量缓存。SHA256 为 `230535a6b3c1b42a0e4e117528a93a3321a40d8d0e0f7e5a00e05d3ab787696f`。
- 将最终归档单独安装到隔离 DSH Web profile。主页面与客户端资源均返回 200。匿名市场 API 返回 401。登录后，能力接口报告 Toolbox 版本 0.1.16，已安装接口和目录接口返回 200，目录含 12,392 条记录。
- 用 React 和模拟 DOM 运行编译产物，宿主控件用替身，GET 数据来自隔离 DSH。验证 ToolBox 主工作台的唯一市场入口、进入后才请求目录、搜索筛选、样式选择器对应组件、进入高级设置、返回后保留 JSON 输入，以及离开时卸载市场。
- Chrome 工具调用失败，内置浏览器不可用。未验收真实浏览器布局、窄屏、Desktop 或第三方插件的实际安装和更新。隔离 Host 仍记录已知的 DSH 核心依赖版本不一致警告。

## 历史记录：独立 Market 0.1.0 移植验证（2026-11-13）

新增独立包 `@dsh-local/dsh-plugin-market`，上游基线为 dsh-market 1.73.19 /
`da774820fd49f4915461ff2031eedbef9b48dfe7`。完整来源和本地适配见
[UPSTREAM.md](../plugins/toolbox/market-notices/UPSTREAM.md)。本节不覆盖工作区原有 Toolbox 改动。

- `pnpm install --no-frozen-lockfile` 完成新增依赖解析；随后
  `pnpm install --frozen-lockfile --offline` 通过。后者使用当前安装与缓存，
  不代表在空缓存环境完成了干净安装。相对本轮开始时 lockfile 仅新增 Market
  importer 和所需依赖；原有 Toolbox lockfile 改动保留。
- `pnpm check` 通过：格式、各插件类型检查、19 个测试文件共 304 项测试及两个
  插件的生产构建。Market 占 9 个文件、264 项测试：目录来源与下载回退、包来源、
  patch、更新操作记录、同源校验、宿主鉴权；新增真实 HTTP 测试验证本地 API 命名、
  收藏落盘、拒绝跨源写入、保留原版状态文件，以及卸载后撤销 HTTP 注册。
- 客户端产物在 Node VM 中按真实模块工厂调用，使用宿主 React、界面原语替身和
  客户端服务替身。确认 `localMarket.render()` 返回有效 React 元素，设置分区、
  插件 Tab、配置卡的注册标识独立，未注册原版 `market` 服务或分区 ID。客户端仅
  外引 React、React DOM、JSX runtime 和宿主 UI primitives；CSS 内联并标记包所有权。
  这不是浏览器渲染或真实 UI 原语验收。
- 本地归档通过官方 `dsh plugin --profile web add` 安装到新建的
  `.dev/market-acceptance/home`，未使用个人 DSH profile 或模型密钥。真实 dsh
  `0.2.2-rc.1` 启动后，匿名 Market API 返回 401；通过该测试进程正常登录后，
  index、能力探测、已安装列表和社区目录均返回 200。能力接口报告本地版本
  `0.1.0`、profile `web` 和独立 API schema。社区目录返回 10,778 条，声明数量
  与明细数量一致，目录标记日期为 `2026-11-12`；这不是对所有条目内容的审核。
  最终归档重新安装后，index 与能力接口再次返回 200；按 index 实际声明的 URL
  获取三个客户端脚本批次均为 200，其中应用批次包含本地市场的模块工厂。
- 测试宿主仍报告原有核心依赖混用：sandbox 和 DeepSeek provider 包缺少预期导出，
  部分服务等待依赖。Market 接口已响应，但不据此宣称整个 DSH 对话运行时健康；
  此轮未修改工作区已有核心依赖选择。
- `pnpm pack:plugins market` 通过。最终归档为
  `artifacts/2026-11-13T08-23-05-534Z-23276/dsh-local-dsh-plugin-market-0.1.0.tgz`，
  128 个文件、829,107 字节；SHA256 为
  `c97eb29ca47f56b518519f0297ec7ac04d06ebdc4104fdae047e995f8391bf17`，与伴随文件一致。
  归档包含 MIT 原文与来源记录，不含 src、tests、node_modules、开发数据或 source maps。
  常见密钥与本机个人路径模式扫描未发现匹配；模式扫描不证明不存在所有敏感内容。

待验收：浏览器自动化的创建标签页接口连续返回 `timeoutMs` 错误，未完成桌面/窄屏、
深浅色和真实客户端交互验收。未实际执行第三方插件安装/更新/卸载、Host 重启恢复、
Desktop 适配或外部 Gist/WebDAV 上传；这些能力来自移植实现，不等同于本轮已完成
真实场景验证。未发布 npm、推送远程或修改个人 DSH 配置。

## Toolbox 0.1.15 对话入口文案（2026-11-11）

- 用户确认 0.1.14 已能在 Desktop 安装和打开。使用时点到的是助手回复操作栏的“工具箱”快捷动作，它会暂存回复文本并提示切换视图，不会打开工作台。
- 为区分入口，助手回复动作改为“送入工具箱”，对话视图插槽改为“工具箱视图”；README 和项目指南已同步说明。新增客户端插槽标签断言。
- `pnpm check` 通过：40 项测试、三组 TypeScript 检查及 Host/Web/Client 构建。`pnpm pack:plugins toolbox` 生成 `artifacts/2026-11-11T13-10-48-687Z-70492/dsh-local-dsh-opc-tools-0.1.15.tgz`，共 60 个归档文件，client bundle 含两个新标签；常见凭据/本机路径模式扫描无命中，SHA256：`5a5740eb9c5c3c2920252ad2686c8f064d692c9a9482754f9eb502acfc220423`。
- 0.1.15 尚未在真实 Desktop 中重新安装验收。

## Toolbox 0.1.14 启动回归修复（2026-11-11）

- Desktop 启动日志记录 Harness `0.2.2-rc.1` 的 Web boot 中 `@dsh-local/dsh-opc-tools` 未激活；插件操作历史将 0.1.13 的 enable 记为 `operation-error`。日志没有保留更底层异常，因此具体缺失服务仍是推断。
- 已把 `sessionProjections` 从 Toolbox 顶层必需注入移到可选注入；会话投影服务不存在时，基础工具注册和侧栏入口可以继续激活。`dsh-session` 与 `dsh-session-projection` peer 标记为 optional。新增 Cordis 生命周期回归用例覆盖没有投影服务的情况。
- `pnpm check` 通过：格式检查、Host/Web/Client 类型检查、40 项测试和 Web/Client 生产构建。Web bundle 仍有超过 500 kB 的 Vite 提示。
- `pnpm pack:plugins toolbox` 生成 `artifacts/2026-11-11T12-34-55-244Z-43993/dsh-local-dsh-opc-tools-0.1.14.tgz`。归档共 60 个文件，身份为 `@dsh-local/dsh-opc-tools@0.1.14`，包含 client bundle；常见凭据和本机路径模式扫描无命中。包含 26 个 source map，归档 allowlist 扫描未发现额外文件。SHA256：`e278dfddd6f02d7e6fe176cfc9e859fb2a5debdba595c13cabc614955d8508eb`。
- 后续用户确认 0.1.14 已能在 Desktop 安装并打开。启动日志支持“插件没有激活”这一事实，但不单独证明缺少 `sessionProjections` 就是原始异常的唯一原因。

## 当前状态说明（2026-11-10）

工作区 lockfile 已存在；`pnpm install --frozen-lockfile` 在 2026-11-10 的记录中通过。因此下方 2026-11-06 的“未生成 lockfile”、registry DNS 错误及 Vue 检查均为当时的历史状态，不代表当前状态。以下逐项保留历史证据，并标注其适用版本和日期。

截至 2026-11-10，Toolbox `0.1.15` 已完成当时的工程检查与本地打包。真实 Electron Desktop 插件安装/卸载，以及实际浏览器中的 Web/窄屏交互检查仍未完成；版本 peer 范围和本地打包成功本身不替代这些验收。

## 工作区与插件包改名（2026-11-10）

- 工作区包名更新为 `dsh-opc-tools`，插件包名更新为 `@dsh-local/dsh-opc-tools`。Harness 插件 ID `toolbox`、工具名称、Web 路径和工作台标题保持不变；新插件生成器会继续生成独立的 `@dsh-local/dsh-plugin-<id>` 包名。
- `pnpm check` 通过：格式检查、Host/Web/Client 类型检查、34 项测试及两种生产构建。Vite 保留既有的 Web bundle 大于 500 kB 提示。
- `pnpm pack:plugins toolbox` 生成 `artifacts/2026-11-10T13-29-59-058Z-45954/dsh-local-dsh-opc-tools-0.1.13.tgz`。已检查归档中的 `package.json`、README、Cordis patch、客户端 loader 名称和文件清单，包身份均为 `@dsh-local/dsh-opc-tools`。
- 本地归档未发布到 npm。前文旧包名和旧 tarball 路径是当时打包记录，保留为历史证据。

## Toolbox 0.1.13 可维护性整理（2026-11-10）

- `pnpm check` 通过：Prettier、Host/Web/Client TypeScript 检查、9 个测试文件共 34 项测试，以及 Web 与 Harness client 生产构建。
- Token 报告新增 Claude Code、Codex 和 Pi 日志解析测试，覆盖累计快照增量、项目过滤、损坏 JSON 行跳过与半开日期区间。更新了已有 UI 测试中的工具数量和主题服务 fixture，使其匹配当前实现。
- 构建成功。Vite 提示 Web bundle 压缩前超过 500 kB（当前约 1,076.70 kB，gzip 332.09 kB）；这只是体积告警，不影响构建结果。
- `pnpm pack:plugins toolbox` 生成 `artifacts/2026-11-10T13-13-25-021Z-33969/dsh-local-dsh-plugin-toolbox-0.1.13.tgz`。归档包含 package allowlist 中的 `dist`、`cordis.patch.yml`、README 与第三方声明，没有测试源码；归档元数据版本为 `0.1.13`。SHA256：`d831ccdae98b59ed903c386648aec0dc473bba513ff25d44437aaf3df9f822b6`，与 `.sha256` 文件一致。

此次未发布 npm 包，也未完成真实 Desktop 安装/卸载或浏览器交互验收。

## DSH 0.2.2-rc.1 插件兼容性（2026-11-10）

- 用户在 Desktop 0.2.2-rc.1 安装 toolbox 0.1.6 时被 peerDependencies 拦截。将 toolbox 升至 0.1.7，允许 UI、tools、WebServer peer 使用 `0.2.1-rc.2`、`0.2.1-rc.5` 或 `0.2.2-rc.1`；Cordis 同时支持 `~4.0.5` 和 `~4.1.0`。将工作区类型/运行时基线更新为 dsh `0.2.2-rc.1` / Cordis `4.1.0`。
- `npm view` 确认七个 peer 包的 `0.2.2-rc.1` 与 Cordis `4.1.0` 已发布；npm 元数据显示新 UI/工具/WebServer 包要求 Cordis `~4.1.0`。这只证明包版本与 peer 元数据存在，不代表已在 Electron Desktop 中加载。
- dsh-tools `0.2.2-rc.1` 将执行器选择与批量调用加入接口。生命周期验证改用官方 NativeToolExecutor，并按 `ToolBatchInput` 结构发起调用。
- `pnpm install --frozen-lockfile` 通过；pnpm 对 dsh 运行时包内部若干旧版 peer（例如 dsh-scope/session-persistence）仍报告版本不匹配。它们不属于 toolbox 对安装器声明的七个客户端/工具 peer；工作区类型检查、测试和构建均通过，但未验证 dev:cli 的完整运行时组合。
- `pnpm check` 通过：Prettier、三个 TypeScript profile、7 个测试文件共 30 项测试、Web 与 client 生产构建。
- `pnpm pack:plugins toolbox` 生成 `artifacts/2026-11-10T03-01-26-813Z-62106/dsh-local-dsh-plugin-toolbox-0.1.7.tgz`。归档清单与显式 `files` 范围相符；读取归档内 package.json 确认版本和 peer 范围；SHA256 校验通过。

待验收：将 0.1.7 tgz 安装到 DSH Desktop 0.2.2-rc.1 测试 profile，启用插件后确认工具箱侧栏/会话视图与工具调用，再测试卸载。此次未发布 npm 包，也未验证真实 Electron 插件加载。

## Toolbox 0.1.6 优化验证（2026-11-08）

调研与改动依据见 [优化记录](toolbox-assessment.md)。本节为本轮结果，下方历史环境限制不代表此次检查结果。

- `pnpm check` 通过：Prettier、Host/Web/Client 类型检查、7 个文件共 30 项测试、独立 Web 与 Harness client 生产构建。
- 新增检查覆盖 Markdown JSON 代码块选择、无效与未闭合代码块回退、暂存文本上限/会话上限/移除/卸载清理；会话发送动作使用替身验证空白草稿、附件、引用与忙碌阶段保护，以及插入拒绝后不提交。React SSR 验证暂存区与编辑器独立，不等同于 DOM 交互测试。
- 真实 Cordis `ToolRuntime` 验证五项工具注册与逐项卸载，执行 JSON、时间及新增 Tailwind 工具，确认未支持类返回。
- `pnpm dev:cli` 通过：真实 dsh rc.2 headless 加载五项工具并打印帮助后退出；没有模型请求。
- `pnpm pack:plugins toolbox` 通过。最终归档：`artifacts/2026-11-08T08-34-30-588Z-32012/dsh-local-dsh-plugin-toolbox-0.1.6.tgz`；共 36 个文件，SHA256 与伴随文件一致。检查了版本、Tailwind 工具产物、客户端 loader 及宿主 React 引用；无 tests、node_modules、开发数据。常见凭据与本机绝对路径模式扫描未发现匹配，模式扫描不能证明不存在任何敏感内容。
- `pnpm dev:ui` 首次被沙箱拒绝监听；获准在沙箱外运行后 Vite 启动成功，HTTP GET `/` 返回 200，检查后已停止。浏览器工具报告 iab 不可用，Chrome 打开调用随后返回 timeoutMs 错误，未取得页面截图或完成浏览器交互。

当时待验收：JSON 载入/撤销的实际 DOM 操作、深浅色与窄屏视觉效果、真实 Harness Web/Desktop rc.5 的消息暂存/会话切换/发送/卸载，以及模型实际调用五项工具。当时未重新验证干净依赖安装，也未发布 npm 包。

> 本节中的初始化结果记录于 React UI 切换之前；其中 Vue 类型检查和构建只验证了旧版本，不能作为当前 React 版本的验证结论。

日期：2026-11-06。环境：macOS，Node 22.22.1，pnpm 10.24.0，dsh 0.2.1-rc.2。以下内容是该日期的历史记录。

## 已执行并通过

- `pnpm check`：格式检查、TypeScript 与 Vue 类型检查、6 项测试、生产构建通过。
- 测试使用真实 Cordis `Context`、`SystemPrompt` 和 `ToolRuntime`，验证工具注册、执行结果和卸载移除；不调用模型。
- Web 路由处理测试覆盖 HTML、HEAD、重定向、找不到文件、编码路径越界、非法 URI、非读取方法和 disposer 注册。这里使用请求/响应替身，不能替代真实 HTTP/browser 验证。
- `pnpm config:web`、`pnpm config:cli`：组合配置包含本地插件绝对路径。
- `pnpm dev:cli`：真实官方 headless profile 加载插件并打印帮助后退出。日志在忽略目录 `.cache/cli-help-check.log`。
- `pnpm dev:web`：真实 dsh 加载了 `toolbox_format_json`；随后 WebServer 绑定失败，见下方限制。
- `pnpm pack:plugins toolbox`：生成独立 `.tgz` 与 SHA256。归档仅含 22 个预期文件；常见凭据模式和本机绝对路径扫描未发现匹配，校验和一致。模式扫描不能证明不存在任何形式的敏感内容。
- 从 `.tgz` 解出实际模块，使用真实 Cordis 服务验证导入、工具执行和卸载，均通过。这不是 npm registry 安装或 Plugin Manager 激活测试。
- `pnpm plugin:new verify-scaffold`：临时生成第二插件，其类型检查和独立打包通过；名称与 Web 路由独立。生成器拒绝已有名称与非法路径。临时源码已移到 `.cache/generated-plugin-validation`，不保留在正式插件目录。
- `pnpm release:check`：按预期拒绝占位 scope、未决定的许可证和缺少仓库地址，未发布任何 npm 包。

## 限制与待验收项

1. **标准依赖安装未完成**：`pnpm install` 返回 registry DNS `ENOTFOUND`。本次用现有本机包、pnpm 缓存中的 TypeScript/Prettier/Node 类型和单独下载的 Vite 6.4.1 准备了忽略目录中的临时依赖。根直接依赖版本与 package.json 对齐，但尚未验证正常 pnpm 依赖解析、原生依赖构建或干净安装，未生成 `pnpm-lock.yaml`。`pnpm env:check` 会因此返回非零。
2. **Web 端口被沙箱禁止**：启动失败原因为 `listen EPERM: operation not permitted 127.0.0.1:3081`。未完成浏览器页面访问、前端热更新、Web 联调、服务端调试端口连接或保存后的完整自动重启验收。
3. **该版本没有默认 TUI profile**：已检查安装包 `dsh-app-boot` 的 `PROFILE_TEMPLATES`，只有 web、headless、acp、sdk、sdk-minimal。实际启动 tui 返回 profile 不存在。当前接入官方 headless CLI，交互式 TUI 留待确认兼容实现。
4. 未配置模型账号，未测试真实模型选择/调用工具。未读取个人 dsh 凭据。
5. 未执行 npm 发布、远程仓库创建、Git 提交或 Chrome 插件业务迁移。

## 后续验收建议

当前 lockfile 已存在；验证依赖安装时请使用 `pnpm install --frozen-lockfile`，不需要重新生成 lockfile。针对当时 `0.1.13` 快照的建议是运行 `pnpm env:check` 与 `pnpm check` 并记录结果，再重新打包、核对归档和 SHA256；当前本地 Toolbox manifest 为 `0.1.16`，后续验收应按当前 manifest 打包。

随后运行 `pnpm dev:web`，访问 `http://127.0.0.1:3081/plugins/toolbox/`，验证主要操作和刷新；修改插件源码确认构建与自动重启。用 `pnpm dev:ui` 验证 React 热更新。若测试 Token 分析，注意开发实例仍会扫描 Host 操作系统用户目录下的真实 Agent 日志。

需要验收模型调用时，配置开发实例后使用 `pnpm dev:cli "调用 toolbox_format_json 格式化 JSON"`，并逐项验证其他 Agent 工具。最后将当前归档安装到隔离的 Harness 测试 profile，确认 bundle 激活、工具调用、Web 页面与卸载；Desktop profile 由 Electron 客户端管理，应在对应 Desktop 客户端完成安装验收。

## React UI 切换（2026-11-06）

示例 Web 页面、Vite React 插件、JSX 类型配置及操作文档已切换为 React。客户端 bundle 声明 `dsh.client`，将“工具箱”入口注册到 Harness 侧栏，并在主面板复用 JSON 格式化逻辑。客户端 bundle 曾用 Vite 6.4.1 单独构建，产物包含 DSH loader wrapper、包名及两个插槽注册；`pnpm install --lockfile-only --offline --frozen-lockfile` 也通过，确认当时的锁文件与 workspace manifest 一致。当时的自动化会话无法解析 npm registry（`ENOTFOUND registry.npmjs.org`），临时依赖缺少 React 类型与 `@vitejs/plugin-react`，所以全量 typecheck、生产构建、独立 React 页面及真实 Harness 客户端加载尚未验证。此前生成的 Vue 页面与归档是旧产物，不能用于 React 版本发布。后续 2026-11-10 的验证状态见本文开头与后续记录。

## Chrome 工具箱功能迁移（2026-11-07）

已从用户原 Chrome 仓库审阅真实工具注册表和相关组件，迁入 JSON、时间、颜色、px/rem/vw、Tailwind v3 子集、UTF-8 二维码与静态图片压缩；截图、活动页探测、Postman、配额、远程资料/查询、SVG 编辑和在线翻译的取舍记录见 `chrome-migration.md`。两套 React 入口复用同一工作台；图片算法和 Tailwind 转换来源均在代码注释标注。样式限定在 `.dsh-toolbox`，跟随面板卸载移除；本地转换不上传数据。迁移初版仅向 Agent 开放 JSON 工具，后续新增的转换工具记录见下文。

已执行且通过：`pnpm check`（Prettier、Host/Web/Client 三项 TypeScript 检查、20 项测试和两种生产构建）、`pnpm install --lockfile-only --offline --frozen-lockfile`、构建 bundle 的 DSH loader/React external/七工具渲染/插槽注册与卸载 smoke check、`pnpm pack:plugins toolbox`。归档含 `dist/client.js`、Web 产物和第三方许可文本，无测试源码或 QR npm 运行时依赖。包位于 `artifacts/`；尚未发布。

此次依赖验证沿用会话已有工具链并以官方 registry tarball 临时补齐 React、React types、React plugin 和二维码库，未完成完整全新环境 `pnpm install --frozen-lockfile`。`pnpm release:check` 仍按预期因 `@dsh-local` 占位 scope、未定 license 与仓库地址失败。

真实浏览器验收未完成：Vite 本地 Web 服务监听被执行环境以 `listen EPERM` 拒绝；浏览器自动审批拒绝打开 `file://` 构建预览（只允许 HTTP(S) 导航），没有尝试绕过。因而没有直接查看屏幕效果、测试 Canvas 编码/文件下载或 Desktop 客户端安装。本次 client bundle 使用 Node React SSR、真实 loader wrapper 和插槽生命周期 smoke check，不等同于目标 Harness 进程渲染。需在普通本地开发终端运行 `pnpm dev:ui` 与 `DSH_DEV_PLUGINS=toolbox pnpm dev:web`，分别验收 Web 页面和 Desktop/Web Harness 面板。

## Agent 工具与对话草稿插入（2026-11-07）

Agent 工具新增本地时间戳、px/rem/vw 与颜色转换；客户端新增会话内工具箱视图，结果行可插入当前输入草稿，需用户自行检查和发送。原侧栏主面板入口及独立 Web 页保留。Conversation 客户端依赖按 dsh `0.2.1-rc.2` 声明为可选 peer，并加入客户端注入清单。

已执行且通过：`pnpm check`（格式、Host/Web/Client 类型检查、22 项测试、两种生产构建）、`pnpm pack:plugins toolbox`（生成包含客户端 bundle 与更新后的包元数据的 `.tgz`）。归档没有发布。

当时的环境限制：`pnpm install --lockfile-only --offline` 因本机缺少 `qrcode-generator@1.4.4` 的 registry 元数据失败；随后冻结锁文件安装报告缺少 `@deepseek-ai/cordis@4.0.5` 解析项，按根 workspace filter 重试仍出现同样错误。当时的本地依赖可完成全量类型检查和构建，但未能验证干净依赖安装。`pnpm dev:ui` 监听 `127.0.0.1:5173` 被环境以 `listen EPERM` 拒绝，所以当时未能在浏览器中检查新增会话视图和窄屏布局。后续实际浏览器验收仍需在可运行本地服务的环境中完成。

## Desktop rc.5 安装兼容性修正（2026-11-07）

用户在 DSH Desktop `0.2.1-rc.5` 安装时发现插件 peer 依赖精确锁定 `0.2.1-rc.2`。将客户端、工具与 WebServer peer 声明改为仅接受 `0.2.1-rc.2` 或 `0.2.1-rc.5`；本地开发依赖和编译类型仍为 rc.2。检查了 Desktop 包内 rc.5 的 Host/Client 文档：`defineTool`、侧栏面板注册、Conversation `inputActions.captureInsertion/insertText` 与当时实现相符。该接口检查不等于真实 Electron 插件加载验证；当前版本的真实安装验收仍未记录。
