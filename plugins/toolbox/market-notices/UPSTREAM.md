# Upstream source

- Project: https://github.com/dsh-market/dsh-market
- Version: 1.73.19
- Commit: da774820fd49f4915461ff2031eedbef9b48dfe7
- Source license: MIT; the original notice is preserved in `LICENSE.upstream`.

Toolbox vendors the upstream Host implementation, React client, dictionaries,
and selected regression tests under its market module.

- Toolbox owns the package and client identity. Its workbench mounts the
  market panel and supplies host theme, locale, navigation and operation toasts.
- HTTP paths, browser keys and profile storage retain the local market
  namespace. Community catalog mappings retain the upstream identities.
- The standalone market entries and self-uninstall control are retired.
  Source settings are available under Advanced in the market.
- The bundled market CSS is scoped through CSS modules and mounted by React.
- Runtime baseline: dsh 0.2.2-rc.1 / Cordis 4.1.0.

To refresh: inspect a specific upstream commit outside this repository, compare
its changes to this baseline, port them while retaining the local identities,
update this record, then run the workspace checks and inspect the package archive.
Do not copy upstream's generated client artifact or package lockfile. Catalog
updates require no source refresh because the catalog is fetched at runtime.
