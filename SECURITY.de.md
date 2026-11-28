# Sicherheitsrichtlinie

## Unterstützte Versionen

| Version | Unterstützt |
| --- | --- |
| 0.1.x | ja |

## Schwachstellen melden

Sicherheitsprobleme bitte vertraulich an den Maintainer melden, keine
öffentlichen Issues mit Zugangsdaten oder Angriffsdetails.

## Aufbau

- Die Erweiterung hat keine eigenen Zugangsdaten: Sie läuft in ChurchTools mit
  Sitzung und Rechten der angemeldeten Person. Alle Werte aus ChurchTools werden
  vor der Ausgabe HTML-maskiert.
- Die Kommandozeile liest nur. Zugangsdaten in `config.json` werden
  maschinengebunden verschlüsselt (`janmz/sconfig`); Datei und Exporte sind nur
  für den eigenen Benutzer lesbar. Nur https (http nur für localhost).
- Weiterleitungen auf andere Hosts werden abgelehnt; eine Zentralinstanz
  (`main_url`) wird nur verwendet, wenn sie ausdrücklich eingetragen ist.

## Umgang mit Zugangsdaten und Personendaten

- `config.json`, `.env`, Exporte (`*.csv`, `*.ics`, `*.html`) und
  `securityreport.md` nie committen.
- Für Exporte, die das Team verlassen, `--no-names` verwenden.
- Login-Tokens erneuern, falls sie bekannt geworden sein könnten.
