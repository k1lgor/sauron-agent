# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.2] - 2026-12-20

### Added

- `pi.image` gallery preview pointing at the hero banner.
- skills.sh badge in the README.

## [0.1.1] - 2026-12-20

### Added

- Project logo (`docs/assets/logo.png`) and hero banner (`docs/assets/hero.webp`), wired into the
  README with npm, CI, and license badges.
- Idempotent npm publish guard: the Publish workflow skips `npm publish` when the version is
  already live on npm.

### Changed

- Publish workflow uses npm Trusted Publishing (OIDC) instead of a stored `NPM_TOKEN`.
- Removed `docs/release.md`.

## [0.1.0] - 2026-12-20

### Added

- Standing Sauron persona with always-on doctrine injection and a mechanical recon guard
  (3 direct recon calls per turn before a servant must be dispatched).
- Eleven Ring-servant roles: `eye`, `nazgul-scout`, `celebrimbor`, `orc-worker`, `gatekeeper`,
  `palantir-seer`, `lore-master`, `quartermaster`, `witch-king`, `galadriel`, `mirror`.
- Seven invocation skills: `forge-the-ring`, `the-rings-of-power`, `palantir`,
  `summon-the-nine`, `mordor-mode`, `unleash-mordor`, `black-speech`.
- pi and omo adapter (`extensions/sauron.ts`, `pi` manifest): recon guard, status line and
  notices, `PI_SAURON_TRACE`, and `/sauron on|off|guard|rings|status` controls.
- OpenCode v2 plugin (`opencode/`): persona injection, recon guard, eleven subagents with
  permission rules, seven skills, `/sauron` command, and plugin options.
- Codex CLI adapter: plugin manifest and marketplace, `SessionStart` persona hook, opt-in
  `PreToolUse` guard, generated agent TOMLs, and the `sauron-agent codex install|uninstall` CLI.
- Optional `.dev/sauron` Ring ledger.
- Documentation split into `README.md` and `docs/pi.md`, `docs/opencode.md`, `docs/codex.md`.
- GitHub Actions CI (pull requests and `main`) and publish pipeline (npm publish with provenance
  and GitHub release on `v*` tags).

[Unreleased]: https://github.com/k1lgor/sauron-agent/compare/v0.1.2...HEAD
[0.1.2]: https://github.com/k1lgor/sauron-agent/releases/tag/v0.1.2
[0.1.1]: https://github.com/k1lgor/sauron-agent/releases/tag/v0.1.1
[0.1.0]: https://github.com/k1lgor/sauron-agent/releases/tag/v0.1.0
