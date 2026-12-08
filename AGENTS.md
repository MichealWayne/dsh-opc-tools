# Repository conventions

- Goal: `dsh-opc-tools` is a pnpm + TypeScript workspace for independent DeepSeek Harness plugins.
- This repository is preparing for multi-contributor open-source development. Follow `CONTRIBUTING.md` and `docs/engineering-design.md`; hosting, license, contribution terms, and security-reporting channel remain maintainer decisions until explicitly set.
- Use pnpm 10.24.0. Runtime compatibility is dsh 0.2.2-rc.1 / Cordis 4.1.0; toolbox keeps peer support for dsh 0.2.1-rc.2 and rc.5 / Cordis 4.0.5.
- Plugins live in `plugins/<id>`. Root tooling lives in `scripts/`.
- Keep reusable tool logic separate from Cordis registration and browser UI. Use React for the Web UI to match the dsh client ecosystem; the potential Chrome migration source uses Vue, so its UI needs to be ported while framework-independent TypeScript logic can be reused.
- Named-export `name`, `inject`, and `apply` from Cordis function plugins. Declare service dependencies; register cleanup for owned resources with `ctx.effect`.
- Each npm package must have its own exports, explicit `files` allowlist, bundle patch, version and README. Keep host services as peers; do not bundle Cordis into plugin output.
- Shared toolbox React UI lives in `plugins/toolbox/ui/`; both `web/App.tsx` and `src/client/panel.tsx` re-export it. Keep browser-only image code out of the host TypeScript build. Scope CSS under `.dsh-toolbox` and inline it through a React-owned style element so unload removes it.
- New plugins: `pnpm plugin:new <kebab-name>`. Adapt generated example behavior and README before treating it as a product plugin.
- Market is a Toolbox feature under `plugins/toolbox/src/market`, ported from dsh-market 1.73.19. Keep its Host logic and React panel behind the Toolbox entry points. Preserve the notices in `plugins/toolbox/market-notices`, the local routes and state, and the shared community catalog mappings. The upstream market is a separate catalog entry.
- Check with `pnpm check`; then use `pnpm pack:plugins <id>` and inspect the archive for release-sensitive changes. Validate real dsh loading when registration changes.
- Dev data belongs to ignored `.dev/`; never read/copy personal dsh credentials as a shortcut. `node_modules/`, `.cache/`, `dist/`, and `artifacts/` are generated/local-only.
- See `docs/verification.md` for the initial sandbox installation limitation. Temporary dependency links are not proof that `pnpm install --frozen-lockfile` works.
- Update README and operational docs when commands or package interfaces change.
- Keep changes focused and reviewable. For behavior changes, update tests and plugin docs; for shared workflow or package-boundary changes, update the engineering design and contributor guide as needed.
- `@dsh-local` is a placeholder scope. Actual publication requires replacing it, setting the repository, deciding the license, inspecting packed files for secrets, and explicit authorization to publish.
- Do not migrate or edit the external Chrome extension repository as part of environment maintenance.
