#!/usr/bin/env bash
# Local and CI checks for DienstOverview:
#   Go:        tidy, gofmt, vet, staticcheck, tests, build
#   Extension: typecheck, ESLint, Vitest, production build, npm audit
#   Repo:      EN/DE doc pairs, version consistency
# Requires the shared library in ../utilities (Go module and ts/ package).
# SKIP_STATICCHECK=1 skips staticcheck (needs Go >= 1.26),
# SKIP_EXTENSION=1 skips the Node part (e.g. Go-only CI job), SKIP_AUDIT=1
# only npm audit.
set -euo pipefail

cd "$(dirname "$0")/.."
STATICCHECK_VERSION="v0.8.2"

if [ ! -f ../utilities/go.mod ]; then
  echo "../utilities fehlt (gemeinsame Bibliothek github.com/janmz/churchtools-utilities)." >&2
  exit 1
fi

for doc in README CONTRIBUTING SECURITY TESTING; do
  if [ ! -f "$doc.md" ] || [ ! -f "$doc.de.md" ]; then
    echo "$doc.md und $doc.de.md müssen beide vorhanden sein." >&2
    exit 1
  fi
done

# The header comment of dienstoverview.go must name the current version.
version="$(sed -n 's/.*Version   = "\([0-9.]*\)".*/\1/p' version.go)"
if ! grep -q "Version: ${version} " dienstoverview.go; then
  echo "Version ${version} aus version.go fehlt im Kopfkommentar von dienstoverview.go." >&2
  exit 1
fi
if ! grep -q "## \[${version}\]" Changelog.md; then
  echo "Changelog.md hat keinen Eintrag für Version ${version}." >&2
  exit 1
fi

# Check only: go.mod/go.sum must already be tidy (run "go mod tidy" locally).
if ! go mod tidy -diff; then
  echo "go.mod/go.sum nicht aufgeräumt – \"go mod tidy\" ausführen."
  exit 1
fi

# Only the module's package directories (not extension/node_modules).
unformatted="$(gofmt -l $(go list -f '{{.Dir}}' ./...))"
if [ -n "$unformatted" ]; then
  echo "gofmt: folgende Dateien sind nicht formatiert (gofmt -w ausführen):"
  echo "$unformatted"
  exit 1
fi

go vet ./...
if [ "${SKIP_STATICCHECK:-}" != "1" ]; then
  go run "honnef.co/go/tools/cmd/staticcheck@${STATICCHECK_VERSION}" ./...
fi
go test ./...
go build -o /dev/null .

if [ "${SKIP_EXTENSION:-}" != "1" ]; then
  (cd extension && npm run check)
  bash scripts/npm-audit.sh extension
fi

echo "CI checks passed."
