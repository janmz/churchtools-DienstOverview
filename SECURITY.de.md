# Sicherheitsrichtlinie

## Unterstützte Versionen

| Version | Unterstützt |
| --- | --- |
| 1.0.x | ja |
| < 1.0 | nein |

## Schwachstellen melden

Sicherheitsprobleme bitte vertraulich an den Maintainer melden, keine
öffentlichen Issues mit Zugangsdaten oder Angriffsdetails.

## Aufbau

- Die Erweiterung hat keine eigenen Zugangsdaten: Sie läuft in ChurchTools mit
  Sitzung und Rechten der angemeldeten Person. Alle Werte aus ChurchTools werden
  vor der Ausgabe HTML-maskiert.
- Die Erweiterung schreibt genau eine Art von Änderung: Einteilen einer Person
  in einen Dienstplatz (`PUT /events/{id}/servicerequests/{id}`, mit
  CSRF-Token). Ob das erlaubt ist, entscheidet ChurchTools anhand der Rechte.
- Der Entwicklungs-Proxy (`npm run dev`) leitet nur Anfragen der eigenen Seite
  weiter (Host, Origin mit Port und Sec-Fetch-Site werden geprüft, nur
  API-Pfade ohne `..`), läuft nur auf localhost und hält die Zugangsdaten im
  Node-Prozess; Schreibzugriffe über ihn ändern die Produktivdaten. Der
  Entwicklungsserver gibt nur `extension/` und die Bibliothek frei, ohne CORS.
- Builds enthalten keine Instanzadresse aus `.env`; `npm run deploy` prüft das.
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
