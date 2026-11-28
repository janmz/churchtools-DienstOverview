# Changelog

Alle Änderungen an DienstOverview (Erweiterung und Kommandozeile). Die Version
steht in `version.go` und gilt für beide Teile.

## [0.2.0.5] - 2026-11-28 15:43:27

### Neu

- Auswahl nach **Dienst**: Dienste mit gleichem ersten Wort werden über alle
  Dienstgruppen und Standorte zusammengefasst („Predigt A“, „Predigt Standort B“
  → „Predigt“). Die Auswahl nach Dienstkategorie (gleichnamige Dienstgruppen)
  bleibt erhalten.
- Erweiterung: Die Auswahlliste hat die Abschnitte „Dienstgruppen“ und
  „Dienste“; gespeicherte Auswahlen früherer Versionen gelten weiter als
  Dienstgruppe. Beispieldaten (`VITE_MOCK`) enthalten Dienste „Predigt A/B/C“.
- Kommandozeile: `export -d/--service <Dienst>` (Name, Teil davon oder ID eines
  seiner Dienste; nicht zusammen mit `-k`), `list services`, Konfigurations-
  schlüssel `service` (nur einer von `category` und `service` erlaubt);
  `setup init` bietet einen Standarddienst an, wenn keine Standardkategorie
  gewählt wird.

## [0.1.0.4] - 2026-11-28 15:23:58

### Geändert

- Go-Modulpfad heißt jetzt `github.com/janmz/churchtools-DienstOverview`
  (wie das GitHub-Repository), damit Importe und `go`-Werkzeuge zum Repository
  passen.

## [0.1.0.3] - 2026-11-28 12:18:53

### Geändert

- Beispieldaten (`VITE_MOCK`), Tests und Doku-Beispiele verwenden nur noch
  neutrale Platzhalter („Standort A“, „Person A“) statt realistischer
  Personen- und Standortnamen.

## [0.1.0.2] - 2026-11-28 12:02:54

### Behoben

- `config.Validate` übernimmt die normalisierte `base_url`/`main_url` auch dann,
  wenn die Zugangsdaten fehlen (Test ergänzt).

### Geändert

- CI- und Release-Workflow: Die Bibliothek `churchtools-utilities` ist öffentlich,
  das Secret `UTILITIES_READ_TOKEN` entfällt.

## [0.1.0.1] - 2026-11-28 11:46:01

### Neu

- Projekt angelegt: ChurchTools-Erweiterung (`extension/`) und Go-Kommandozeile
  `dienstoverview`, beide auf Basis der gemeinsamen Bibliothek `../utilities`.
- Erweiterung: Dienstkategorie wählen (gleichnamige Dienstgruppen aller Standorte
  werden zusammengefasst), Monats- und Listenansicht über alle Standorte,
  offene Positionen rot, angefragte gelb, Standort-Filter, „nur offene“,
  Tagesdetail, Link in die Dienstplanung; schmale Bildschirme starten in der
  Listenansicht; Einstellungen im Browser gespeichert.
- Erweiterung: Entwicklungsmodus mit Beispieldaten (`VITE_MOCK=1`), Paket-Skript
  mit Prüfung des ChurchTools-Formats (`dist/` als einziger Wurzelordner, `/` als
  Trenner auch unter Windows).
- Kommandozeile: `setup init|test`, `whoami`, `list categories|campuses`,
  `export` als Text, CSV (Formel-Schutz), HTML (druckbar, eigenständig) und iCal
  mit Zeitraum, Standort-Filter, `--only-open` und `--no-names`; liest nur und
  tritt keinen Gruppen bei.
- CI-Workflow, Release-Workflow (5 Plattformen + Extension-ZIP), Pre-Commit-Hook,
  Dokumentation in Deutsch und Englisch.
