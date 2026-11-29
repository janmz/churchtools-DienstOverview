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
- `extension/test`: Übersichtsregeln (Dienstgruppen und Dienste), HTML-Ausgabe
  und Maskierung, Version aus `version.go`; Entwicklungs-Proxy einzeln und als
  Durchlauf über einen echten Vite-Server gegen einen ChurchTools-Nachbau
  (Token-Header, keine Browser-Cookies/-Herkunft, fremde Seiten
  abgewiesen; Schreibzugriffe nur von der eigenen Seite); Einteilen
  (`planning.test.ts`: Rückfrage bei belegtem Platz, Ablagepunkte, graue
  Personen mit Hinweis).

## Manuelle Abnahme

1. `VITE_MOCK=1 npm run dev` in `extension/`: Monats- und Listenansicht in
   Desktopbreite und bei 375 px prüfen (alle Knöpfe erreichbar, kein
   waagerechtes Scrollen).
2. `npm run dev` mit `extension/.env` (eigenes Konto, siehe README): echte Daten
   ohne Installation; Auswahl nach Dienstgruppe und nach Dienst prüfen.
   Einteilen zuerst mit `VITE_MOCK=1` prüfen (Ziehen, Antippen, Rückfrage) –
   mit echten Daten ändert es die Produktivdaten und verschickt Anfragen.
3. Gegen eine Testinstanz: `dienstoverview setup init`, `setup test`,
   `list categories`, `export -k <Kategorie> -o test.html`; offene Positionen mit
   der Dienstplanung in ChurchTools vergleichen.
4. `extension/releases/dienstoverview-<version>.zip` in einer Testinstanz
   hochladen und die Ansicht mit dem Export desselben Monats vergleichen.
