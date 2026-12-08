#!/usr/bin/env bash
# npm audit for one package directory (argument), used by scripts/ci.sh:
#   - Runtime dependencies (what ships to users): high/critical vulnerabilities
#     fail the check.
#   - Development tools (ESLint, Vite, Vitest …): only reported. Fix them in
#     the repository (update package-lock.json), never by "npm audit fix" on a
#     single machine – the lock file would then differ from the repository.
# Without network access (registry unreachable) the check only warns, so
# offline commits still work. SKIP_AUDIT=1 skips it.
set -euo pipefail

dir="${1:?Paketverzeichnis fehlt}"
if [ "${SKIP_AUDIT:-}" = "1" ]; then
  exit 0
fi

# Prints "<high+critical> <total>" from npm audit --json, or "? ?" on errors.
count() {
  node -e '
    let s = "";
    process.stdin.on("data", (d) => (s += d)).on("end", () => {
      try {
        const v = JSON.parse(s).metadata.vulnerabilities;
        console.log(`${v.high + v.critical} ${v.total}`);
      } catch {
        console.log("? ?");
      }
    });'
}

# npm audit exits non-zero when it finds something; the JSON tells the rest.
runtime="$(cd "$dir" && npm audit --omit=dev --json 2>/dev/null | count)" || true
all="$(cd "$dir" && npm audit --json 2>/dev/null | count)" || true
runtime_high="${runtime%% *}"
dev_total="${all##* }"
runtime_high="${runtime_high:-?}"
dev_total="${dev_total:-?}"

if [ "$runtime_high" = "?" ] || [ "$dev_total" = "?" ]; then
  echo "Warnung: npm audit in $dir nicht möglich (Registry nicht erreichbar?) – übersprungen." >&2
  exit 0
fi
if [ "$runtime_high" -gt 0 ]; then
  echo "npm audit: $runtime_high hohe/kritische Lücke(n) in Laufzeitabhängigkeiten von $dir:" >&2
  (cd "$dir" && npm audit --omit=dev) >&2 || true
  exit 1
fi
if [ "$dev_total" -gt 0 ]; then
  echo "Hinweis: npm audit meldet $dev_total Lücke(n) nur in Entwicklungswerkzeugen von $dir" \
    "(nicht in Laufzeitabhängigkeiten). Im Repository package-lock.json aktualisieren," \
    "nicht per npm audit fix auf einzelnen Rechnern."
fi
