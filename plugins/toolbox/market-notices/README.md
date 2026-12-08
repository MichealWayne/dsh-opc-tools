# DSH Local Market

Toolbox 内的 DSH 社区插件市场，移植自 dsh-market 1.73.19。使用同一套
awesome-dsh-plugin 目录 JSON，不需要部署额外后端。源码基线与改动见
[UPSTREAM.md](UPSTREAM.md)，上游 MIT 声明见
[LICENSE.upstream](LICENSE.upstream)。

## 能力

- 浏览、搜索、分类、排序、兼容性筛选、README、截图与社区讨论。
- 安装、卸载、逐包或批量更新、进度反馈、构建脚本授权和兼容回滚。
- 插件启停、主题切换、收藏、分组、备注和更新提醒。
- 插件诊断、加载顺序校验、配置备份恢复、快照、预设。
- 可选 WebDAV / GitHub Gist 同步，以及宿主允许时的重启和恢复助手。
- 独立命名空间的更新 API v1（beta）；见 [UPDATE-API-V1.md](UPDATE-API-V1.md)。

以上来自移植的实现；具体运行能力由宿主接口、文件权限和网络决定。
目标基线为 dsh `0.2.2-rc.1` / Cordis `4.1.0`。实际验收范围见
[验证记录](../../../docs/verification.md)。当前包为本地开发版本，尚未发布。

## 开发与安装

运行 `pnpm pack:plugins toolbox` 生成安装包。将归档装入 DSH 后，打开
「工具箱 → 插件市场」。市场标签包含发现、收藏、主题和已安装等视图，
诊断、备份与下载设置位于「高级」。独立 UI 预览和对话工作台提供本地工具。

从早期本地独立版迁移时，在同一 profile 内先通过 DSH 移除
`@dsh-local/dsh-plugin-market`，再安装 Toolbox 归档。保留
`.dsh-local-market/` 即可继续使用原有收藏、备注和分组。

## 数据与操作边界

目录来自 `https://awesome-dsh-plugin.com/plugins.json` 或 npm 的
`dsh-plugin-catalog`，根据下载区域选择来源和回退线路。上游负责条目收录、
统计采集和发布；打开市场获取的是最新发布快照，各字段保留自己的采集时间。
目录获取失败会展示错误，不使用内置过期快照冒充成功。

安装只接受目录内的来源。安装、更新、卸载、启停和恢复操作作用于当前
DSH Host 的 profile，远程浏览器操作的也是 Host 机器。普通 Web 请求复用
宿主鉴权并进行来源校验；Desktop 由对应管理适配器处理。
不要同时从多个市场或终端修改同一 profile。

市场状态位于当前 profile 的 `.dsh-local-market/`；收藏、分组和备注留在本地。
备份可能包含 profile 中的密钥，只有用户发起导出或同步时才传出。
社区评论继续使用上游共享的 giscus / GitHub Discussions；打开评论会连接这些服务。
WebDAV 同步要求公开 HTTPS 地址；GitHub Gist 同步需要用户自己的授权。

原版 `dshmarket` 可作为普通社区插件显示。本地市场不会把原版视为自身，
不会使用原版 npm 包替换自身；普通 `link:` 开发包不会提供在线更新。

## 配置与接口

Cordis patch 中的配置示例：

```yaml
- id: local-opc-tools
  config:
    market:
      allowRestart: false
```

默认识别宿主当前 profile。受进程管理器托管时应关闭市场自行重启。
镜像可通过 `DSH_LOCAL_MARKET_REGISTRY_URL` 指向相同结构的 `plugins.json`；
GitHub 加速可通过市场设置或 `DSH_LOCAL_MARKET_GITHUB_PROXY` 配置。

接口前缀是 `/dsh-local-market/`，能力探测是
`GET /dsh-local-market/api/v1/capabilities`。市场页面由 Toolbox 的客户端入口挂载。

## English

The community Plugin Market ships with Toolbox. Build with
`pnpm pack:plugins toolbox`, install the archive in DSH, and open
**Toolbox → Plugin Market**. The market uses the upstream community JSON
and operates on the Host profile. Advanced contains diagnostics, backups,
and market settings.
