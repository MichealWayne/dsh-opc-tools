# 独立插件的 npm 发布流程

## 发布前配置

1. 确定有权限的 npm scope，例如 `@your-name`。替换插件 `package.json`、`cordis.patch.yml` 和根 `dev:ui` 选择器中的占位名称。
2. 在插件 `package.json` 设置真实 `repository.url` 与 `repository.directory`。
3. 决定许可证，设置 `license`，必要时添加 `LICENSE`；不要擅自为迁入代码更换许可证。
4. 更新该插件版本和变更说明。每个插件独立维护版本；初期用手动版本即可，无需预先引入发布平台。
5. 完成标准 pnpm 安装并提交 lockfile。发布验证应在没有临时依赖链接的安装结果上执行。

## 检查与打包

```sh
pnpm check
pnpm release:check
pnpm pack:plugins toolbox
tar -tzf artifacts/<timestamp>/<package>-<version>.tgz
```

打包目录包含 `.tgz` 和 SHA256，目录带时间与进程号，重复打包不覆盖历史归档。`prepack` 会重新构建选定插件；`files` 白名单只允许构建产物、bundle patch 和包说明。npm 自带规则还会包含 package.json 等元数据。

检查实际包内容是否包含意外的凭据、`.env`、开发会话、日志或本机绝对路径。source map 便于调试，但也可能携带源码和路径，必须一起检查。不要只检查源目录便认为发布包安全。

使用独立测试 profile 安装 `.tgz`，确认插件加载、工具执行、Web 资源和卸载。npm tarball 的安装与 bundle 激活需要分别确认；配置树中应出现该包的条目。

## 真正发布（需明确授权）

先核对 `npm whoami`、scope 权限、版本与目标 registry。首次或试用版本建议使用 `next` tag；正式稳定后再决定是否设为 latest。

```sh
# 在选定插件目录运行；prepublishOnly 会执行发布检查
pnpm publish --access public --tag next
```

不要使用 `--ignore-scripts` 绕过发布检查。不要给整个仓库运行无差别批量发布，也不要将 npm token 写入项目 `.npmrc`。已发布版本不能作为普通文件覆盖；发现问题应撤下适用的 tag / 标记弃用并发修复版本，根据 npm 当时的政策处理。

实际 npm 发布、账号登录和远程仓库创建均不属于本次工程初始化。
