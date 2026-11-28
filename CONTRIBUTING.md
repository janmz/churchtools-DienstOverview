# Contributing

## Setup

1. Go 1.25 or newer (1.26+ for staticcheck), Node.js 22.12 or newer.
2. Clone this repository **and** `churchtools-utilities` side by side:
   `.../churchtools/DienstOverview` and `.../churchtools/utilities`.
3. `npm ci` in `../utilities/ts` and in `extension/`.
4. Copy `config.example.json` to `config.json` and `extension/.env.example` to
   `extension/.env` for local tests (never commit them).
5. Enable the pre-commit hook: `git config core.hooksPath .githooks`.

On Windows start Node tools from a path with an upper-case drive letter
(`cd /D/dev/churchtools/DienstOverview`), otherwise Vitest may load modules twice.

## Checks before submitting

```bash
scripts/ci.sh      # Windows: scripts/ci.ps1
```

Runs Go (tidy, gofmt, vet, staticcheck, tests, build), the extension
(typecheck, ESLint, Vitest, build), the EN/DE doc pairs and the version check.
Details: [TESTING.md](TESTING.md).

## Rules

- The rules for open/requested/confirmed slots and categories exist twice
  (`internal/overview` in Go, `extension/src/overview.ts`); change both and
  their tests together. Generic code belongs in `../utilities`.
- Bump the build number in `version.go` (single source of the version, also
  for the extension), update `BuildTime`, the header of `dienstoverview.go` and
  `Changelog.md`.
- User-facing text is German; code comments are English.
