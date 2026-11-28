# Mitwirken

## Einrichtung

1. Go 1.25 oder neuer (1.26+ für staticcheck), Node.js 22.12 oder neuer.
2. Dieses Repository **und** `churchtools-utilities` nebeneinander klonen:
   `.../churchtools/DienstOverview` und `.../churchtools/utilities`.
3. `npm ci` in `../utilities/ts` und in `extension/`.
4. `config.example.json` nach `config.json` und `extension/.env.example` nach
   `extension/.env` kopieren (nie committen).
5. Pre-Commit-Hook aktivieren: `git config core.hooksPath .githooks`.

Unter Windows Node-Werkzeuge aus einem Pfad mit großem Laufwerksbuchstaben
starten (`cd /D/dev/churchtools/DienstOverview`), sonst lädt Vitest Module doppelt.

## Prüfungen vor dem Einreichen

```bash
scripts/ci.sh      # Windows: scripts/ci.ps1
```

Prüft Go (tidy, gofmt, vet, staticcheck, Tests, Build), die Erweiterung
(Typecheck, ESLint, Vitest, Build), die EN/DE-Dokumentpaare und die Version.
Details: [TESTING.de.md](TESTING.de.md).

## Regeln

- Die Regeln für offen/angefragt/zugesagt und Kategorien gibt es zweimal
  (`internal/overview` in Go, `extension/src/overview.ts`); beide samt Tests
  gemeinsam ändern. Allgemeiner Code gehört nach `../utilities`.
- Buildnummer in `version.go` erhöhen (einzige Versionsquelle, auch für die
  Erweiterung), `BuildTime`, Kopf von `dienstoverview.go` und `Changelog.md`
  anpassen.
- Texte für Anwender auf Deutsch, Code-Kommentare auf Englisch.
