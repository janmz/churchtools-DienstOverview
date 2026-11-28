# Tests

## Automatisch

```bash
scripts/ci.sh                      # alles (Go + Erweiterung + Doku/Version)
go test ./...                      # nur Go
go test ./internal/overview -run TestBuildAcrossCampuses -v
cd extension && npm test           # Vitest
```

- `internal/overview`: Kategorien, Standortzuordnung, Platzstatus, Filter,
  Zeitraum nach lokalem Datum (Europe/Berlin vs. UTC).
- `internal/render`: Text, CSV (BOM, Formel-Schutz), HTML (Maskierung,
  Markierung offener Plätze), iCal (Maskierung, Zeilenfaltung, CRLF).
- `cmd`: Zeitraum, Kategorie-Suche und ein vollständiger Export gegen einen
  `httptest`-Nachbau von ChurchTools (inkl. 403 auf `/calendars`).
- `extension/test`: Übersichtsregeln, HTML-Ausgabe und Maskierung, Version aus
  `version.go`.

## Manuelle Abnahme

1. `VITE_MOCK=1 npm run dev` in `extension/`: Monats- und Listenansicht in
   Desktopbreite und bei 375 px prüfen (alle Knöpfe erreichbar, kein
   waagerechtes Scrollen).
2. Gegen eine Testinstanz: `dienstoverview setup init`, `setup test`,
   `list categories`, `export -k <Kategorie> -o test.html`; offene Positionen mit
   der Dienstplanung in ChurchTools vergleichen.
3. `extension/releases/dienstoverview-<version>.zip` in einer Testinstanz
   hochladen und die Ansicht mit dem Export desselben Monats vergleichen.
