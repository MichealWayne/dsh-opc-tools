# DSH OPC Tools

> **Exploration workspace:** this project is pre-`v1.0`, is not an official release, and has not been published to npm. The current local Toolbox package metadata is `0.1.16`; this is a development snapshot, not evidence of a published or stable release.

`dsh-opc-tools` is a TypeScript and pnpm workspace for developing, checking, building, and packing DSH plugins; the workspace itself is not a single installable plugin. Plugins under `plugins/<id>` are independent packages. Its current product plugin is `toolbox`, packaged as `@dsh-local/dsh-opc-tools`, a local developer toolkit for DSH users with converters, content handling, image and QR tools, and Token log analysis. Compatibility, installation, and features may change while the project is being explored. No `1.0` release date or scope is promised.

## Documentation

- [简体中文 README](README.zh-CN.md)
- [Contributing](CONTRIBUTING.md)
- [Engineering design and open collaboration](docs/engineering-design.md)
- [Project development and usage guide (Chinese and English)](docs/project-guide.md)
- [Verification history and environment limitations](docs/verification.md)
- [Release process and prerequisites](docs/releasing.md)
- [Changelog (Chinese and English)](CHANGELOG.md)
- [Toolbox features and installation (Chinese and English)](plugins/toolbox/README.md)

## Current baseline

Open **Toolbox → Plugin Market** in DSH to browse and manage plugins from the shared community catalog. The [market](plugins/toolbox/market-notices/README.md) is included in the Toolbox archive and runs inside the DSH Host.

- Package manager: pnpm `10.24.0`; Node.js `22.22.1+` (22.x) or `24+`.
- Development dsh / Cordis baseline: dsh `0.2.2-rc.1` / Cordis `4.1.0`. Toolbox peer ranges also include dsh `0.2.1-rc.2`, `0.2.1-rc.5`, and Cordis `~4.0.5`.
- The npm scope `@dsh-local` is still a placeholder. The distribution license and repository URL have not been decided. `pnpm release:check` therefore blocks a release.
- The verification document records dependency installation, browser, and Desktop client acceptance limitations. Historical results are not a guarantee for the current environment or every build.

## Common commands

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm env:check
pnpm check
pnpm dev:ui
pnpm dev:web
pnpm pack:plugins toolbox
```

See the [project guide](docs/project-guide.md) for command details, isolated development data, plugin layout, and verification boundaries. Local packing does not publish to npm. A release requires resolving the scope, license, and repository details, then following the separately authorized release process.
