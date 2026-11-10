# Toolbox 调研与优化记录

日期：2026-11-08。范围：当前唯一插件 `plugins/toolbox` 的共享 React 界面、七项工具、Agent 定义及 Harness 客户端生命周期。以本地 dsh `0.2.1-rc.2` / Cordis `4.0.5` 为实现基线；rc.5 仍只有已有接口文档复核，不能视为真实 Desktop 兼容验收。

## 判断与依据

插件已有本地计算、共享界面和四处客户端插槽，下一步价值主要在减少对话与工具间的复制、保护临时输入、明确模型调用边界。当前没有用户行为统计，以下优先级来自源码与接口契约审阅，不代表用户使用频率。

| 方面           | 源码发现与影响                                                                                                                              | 本轮处理                                                                                                                  |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| 助手消息载入   | `ui/TextTools.tsx` 原先在收到消息后直接替换输入；`ui/Workbench.tsx` 切走 JSON 时撤掉参数，再切回可触发重复载入，覆盖编辑                    | 暂存与载入分开；预览完整消息或有效 JSON 围栏代码块；用户明确替换，保留一次撤销；切换工具不重新载入                        |
| AI 上下文      | `AiCollaboration` 原先自动附带完整回复，仅显示字符数，不能排除；界面同时标注 ALL LOCAL，容易误解数据流向                                    | 上下文可预览、取消附带和移除；区分本地转换与模型请求；限制请求及附带文本长度，超限不截断                                  |
| 草稿保护       | `src/client/index.tsx` 使用 `draft.trim()` 放行空白草稿，并用 `setDraft` 替换整个语义文档；宿主契约说明此操作会移除引用                     | 检查原始草稿、附件、引用与阶段；使用 `captureInsertion/insertText`，插入拒绝则不提交；提交为 void，界面不再宣称消息已送达 |
| 能力覆盖       | `src/logic/tailwind.ts` 已有纯函数，原先只供 UI，模型无法直接使用                                                                           | 增加 `toolbox_convert_tailwind`，UI 与 Agent 共用逻辑和限制，返回未支持类；工具总数从四个变五个                           |
| 临时消息资源   | `src/client/handoff.ts` 原先的模块 Map 无上限、无清理                                                                                       | 每会话一条、最多 32 会话，单条 100 万字符；提供移除，`ctx.effect` 注册卸载清理；不落盘                                    |
| 会话隔离       | 工具台组件若被宿主复用于新 session，局部状态可能沿用；真实复用方式未实测                                                                    | 用 sessionId 作为工具台 key，切换会话重置临时输入；代价是未保存工具草稿不会跨会话保留                                     |
| 窄屏与可访问性 | CSS 中 embedded sidebar 的高度规则优先级高于窄屏规则；结果区通用 span 规则会把操作容器改为 block；末尾 hover 可覆盖此前 reduced-motion 行为 | 修正窄屏高度和操作区 flex；AI、结果区允许换行；最后统一禁用减少动画模式下的位移                                           |

JSON 导入仅提取标记为 json 或无语言标记、内容能被 `JSON.parse` 解析的 Markdown 围栏代码块。多个代码块逐项提供；不尝试从自然语言猜测对象边界，不自动修复 JSON。无效或未闭合代码块可从完整消息手动处理。载入选项不改变 AI 上下文：AI 勾选项附带的始终是完整暂存消息。

## Harness 结合方式

继续使用 `main`、`sidebar.panellist`、`conversation.view`、`conversation.chat.assistant-actions`，纯计算通过 `ctx.tools.register(defineTool(...))` 注册。宿主 React 保持 external，浏览器图片处理不进入 host 构建；本轮不增加 host service 或 peer 依赖。

接口核对来源：本地安装包 `@deepseek-ai/dsh-client-ui-conversation/lib/types/client/contract/input.d.ts` 的 InputActions/InputState，以及 [官方 Conversation 文档](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/client/ui-conversation/README.md)、[官方工具定义指南](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/cookbook/adding-a-tool.md)。线上 master 会变化，本轮没有据此扩大兼容版本范围。

建议的使用流程：助手回复 → 点击工具箱暂存 → 切换会话工具箱 → 预览并选择 JSON → 本地格式化 → 插入聊天草稿 → 检查并发送。需要模型解释时，可在协作区提交请求，选择是否附带完整暂存消息；对话历史仍由 Harness 管理，取消附带不能从已有对话中删除该消息。

## 后续建议与验收条件

1. **先完成真实客户端验收**：在 Desktop rc.5 与隔离 Web profile 验证插槽、JSON 载入/撤销/切换、空白草稿与引用保护、发送失败提示，以及 360/760/1280 宽度和深浅色。用开发实例账号验证五个工具的实际模型选择与调用。当前自动化不证明这些行为在宿主中已通过。
2. **工具结果卡片**：后续可按官方 `tool.call.toolview` 契约增加转换结果展示和明确的回填按钮；先核对 rc.2/rc.5 的实际 slot 类型与可用数据，再决定依赖，不直接照搬 master。
3. **JSON 精度**：当前 JavaScript 数字语义可能损失超大整数，已有提示。若需要保真，先确定解析库、重复 key、指数和格式保留策略，再以超过安全整数范围的数据验证；本轮不更换解析器。
4. **持久化与性能**：不默认把对话、JSON 或图片保存到浏览器存储。若要保留偏好或草稿，先明确数据范围和清除入口。Worker、按需挂载、图片 Agent 化先测实际阻塞和明确附件接口，不能凭功能数量判断有收益。
5. **安装与发布**：补做干净 `pnpm install --frozen-lockfile` 和目标 Desktop 安装；占位 scope、许可证与仓库地址仍按现有发布流程处理。本轮只生成本地归档。

## 验证边界

自动检查和归档结果见 [验证记录](verification.md)。本轮测试覆盖纯函数、临时消息边界、发送动作替身、React 静态输出和真实 Cordis 工具注册/执行/卸载。没有 DOM 事件测试，不能以 SSR 断言证明撤销按钮、Checkbox、宿主视图切换或实际浏览器布局已通过。
