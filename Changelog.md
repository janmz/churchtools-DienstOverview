# Changelog

Alle Änderungen an DienstOverview (Erweiterung und Kommandozeile). Die Version
steht in `version.go` und gilt für beide Teile.

## [1.0.4.29] - 2026-12-18 17:48:47

- Features: Mehr Tooltips und ausschluss von Personen, die nicht verfügbar sein können

### Geändert

- Einteilen: Nicht mehr angeboten wird, wer am selben Tag einen Dienst
  (angefragt oder zugesagt) an einem anderen Standort hat oder in diesem
  Termin schon einen anderen Dienst der gewählten Kategorie (z. B. Ton und
  Licht). Andere Dienste am selben Standort bleiben erlaubt (grau, „Macht
  schon …“); abgesagte Termine zählen nicht. Die ausgeblendeten Personen
  stehen mit Grund als Hinweis unter der Liste (`removeUnavailable`,
  `hiddenNote` in `extension/src/assign.ts`).
- Tooltips an allen Bedienelementen (Auswahlfelder, Haken, Knöpfe, Links,
  Plätze, Personen, Trennlinie, Dialog), zentral in `TIPS`
  (`extension/src/view.ts`): gleiche Funktion, gleicher Text. Alles, was
  einen Termin unten zum Planen öffnet (Termin, Uhrzeit, Position,
  „Planen“, Monats- und Jahresplan-Eintrag), zeigt „Termin unten zum Planen
  öffnen“; ein Platz eines anderen Dienstes zeigt denselben Text wie der
  Dienstname („Dienst auswählen …“). Ein Test prüft, dass jedes Element
  einen Tooltip hat und alle Termin-Elemente denselben.
- Tooltips: Wo nötig, steht der Zustand als zweite Zeile unter dem
  Funktionstext (Positionen: „Offene Position“ bzw. „Name: angefragt, noch
  nicht zugesagt“/„zugesagt“; Standortkürzel: voller Name; angefragte Namen
  im Jahresplan).
- Release: `update.config.example` (Vorlage für die lokale, nicht
  eingecheckte `update.config`) lässt releaseBuild nach der
  Versionserhöhung `npm run deploy` ausführen, damit lokal immer das Paket
  der aktuellen Version in `extension/releases/` liegt (nicht im Git; das
  Paket für Nutzer baut der Release-Workflow beim Push des Tags).
  `scripts/package.js` entfernt dort ältere Pakete.
- Beispieldaten (`VITE_MOCK=1`) nur noch bei `npm run dev`: Ein
  Release-Build enthält sie nie, auch wenn `extension/.env` sie einschaltet.

## [1.0.3.28] - 2026-12-08 20:47:26

- Fix: Vulnuarable includes and installation process

### Sicherheit

- Entwicklungswerkzeuge der Erweiterung: `cross-spawn` 7.1.2 (kritische
  Lücken unter Windows) und `minimatch` 11.0.10 (Override angehoben); die
  ausgelieferte Erweiterung war nicht betroffen. Lockfile mit npm 10.9.11
  erzeugt (npm 10 aus Node 22 in der CI).
- `scripts/npm-audit.sh` in `scripts/ci.sh` (CI und Pre-Commit-Hook): hohe
  und kritische Lücken in Laufzeitabhängigkeiten lassen die Prüfung
  scheitern, Lücken in Entwicklungswerkzeugen werden nur gemeldet; ohne
  Netz nur eine Warnung, `SKIP_AUDIT=1` überspringt.
- CI läuft zusätzlich wöchentlich (neu veröffentlichte Lücken auch ohne
  Push); Dependabot für GitHub Actions mit 14 Tagen Wartezeit.

### Dokumentation

- README: Hinweis zu „vulnerabilities“-Meldungen nach `npm ci` (kein
  `npm audit fix` auf einzelnen Rechnern, Zurücksetzen per
  `git checkout -- package-lock.json`).

## [1.0.2.27] - 2026-12-08 17:49:33

- Feature: Reworked README

### Geändert

- Entwicklungs-Proxy: Leitet ChurchTools auf `find.church.tools` weiter,
  meldet die Erweiterung jetzt ausdrücklich, dass es keine Instanz mit
  diesem Namen gibt, und nennt Nebeninstanz/`CT_MAIN_URL`.
- Kopfkommentar von `dienstoverview.go` mit `Description:`-Zeile, damit
  releaseBuild Version und ChangeLog im Kopf nachführt.

### Dokumentation

- README (DE/EN) neu gegliedert: Einleitung (Problem, Voraussetzungen),
  Nutzung (Kommandozeile, Erweiterung, lokale Erweiterung), Installation
  (Download, Einrichten, lokaler Start, Installation in ChurchTools, selbst
  bauen), Datenschutz, Hinweise, Lizenz. Schritt-für-Schritt-Anleitungen für
  Nicht-IT-Fachleute, Ordneraufbau nur wie durch den GitHub-Download
  vorgegeben, geschätzter Platzbedarf je Variante.

## [1.0.1.25] - 2026-11-30 16:13:19

Nutzt die Bibliothek `churchtools-utilities` v1.1.0.

### Neu

- Kandidaten: Haken „alle Gemeinden“ rechts oben im Kandidatenkasten. Er
  ergänzt nach den eigenen Kandidaten die Personen anderer Gemeinden, mit
  deren Kürzel: die aktiven Mitglieder der Gruppen, die beim gleichen Dienst
  (nach erstem Wort) der anderen Gemeinden hinterlegt sind, ohne die an dem
  Tag Abwesenden – auch an Tagen ohne Termin in der anderen Gemeinde. Erlaubt
  ein Dienst in ChurchTools nur Personen aus seinen eigenen Gruppen, erscheint
  stattdessen ein Hinweis. Die Einstellung wird im Browser gespeichert.
- Jahresplan: Die Terminnamen sind Links und öffnen den Termin in ChurchTools
  in einem neuen Tab; ein Klick neben den Namen (Uhrzeit) oder auf die
  Personen wählt den Termin für die Planung aus.

### Geändert

- Kandidaten: Wer den Dienst im Termin schon hat, wird nicht angezeigt. Wer am
  selben Tag einen anderen Dienst hat (in irgendeiner Gemeinde), ist grau und
  bekommt die Dienstgruppe (erstes Wort) in Klammern angehängt, z. B.
  „Person B (Ton)“. Wer für diesen Dienst im Termin schon angefragt war und
  nicht zugesagt hat, steht wie in ChurchTools in Klammern, z. B.
  „(Person F)“.
- Werkzeugleiste: Die Auswahlliste „Dienst“ zeigt nur Dienste (nach erstem
  Wort zusammengefasst), keine Dienstgruppen. „Aktuell“ statt „Heute“
  (aktueller Monat bzw. aktuelles Jahr). „Monat“, „Liste“ und „Jahresplan“
  sind eine Auswahlliste „Ansicht“. Der Abstand zwischen Kästchen und Text
  entspricht einem Leerzeichen.
- Jahresplan: Zeilen abwechselnd ohne Hintergrund und hellgrau (10 %
  Schwarz), Gemeinden abwechselnd ohne Hintergrund und hellblau.

## [1.0.0.21] - 2026-11-30 13:43:48

Erste stabile Version. Nutzt die Bibliothek `churchtools-utilities` v1.0.1.

### Neu

- Erweiterung: dritte Ansicht „Jahresplan“ – eine Zeile je Tag, an dem in
  irgendeiner Gemeinde ein Termin der Auswahl liegt, je Gemeinde eine Spalte
  mit dem Termin und eine mit den eingeteilten Personen. Offene Positionen
  färben die Personen und das Datum rot (mit der Zahl der offenen Positionen
  rechts unten in der Datumszelle), unbestätigte Anfragen gelb; Tage ohne
  Termin in einer Gemeinde bleiben dort leer und sind nicht anklickbar.
  Gemeindenamen und Datumsspalte bleiben beim Blättern stehen, der Plan
  öffnet beim heutigen Datum, ‹ › wechselt das Jahr. Ein Klick auf Termin oder
  Personen zeigt den Termin in der Planung. Standortfilter und „nur offene“
  gelten auch hier.

### Behoben

- Nach dem Einteilen werden auch die Nachbarmonate neu geladen (ihre
  Zusatztage können den Termin enthalten).
- CI: `extension/package-lock.json` um die fehlenden optionalen Einträge
  `@emnapi/core`/`@emnapi/runtime` 2.0.0-beta.2 ergänzt; `npm ci` mit dem
  npm 10 von Node 22 brach sonst mit „Missing … from lock file“ ab (lokal mit
  npm 11 unauffällig). Release-Workflow nutzt die Bibliothek `v1.0.1`.

### Sicherheit

- SECURITY: unterstützt wird 1.0.x.

## [0.3.3.17] - 2026-11-30 10:27:33

### Geändert

- Erweiterung: Die Terminliste unter dem Kalender entfällt auf breiten
  Bildschirmen, Termine werden direkt im Kalender angeklickt. Ein Klick in
  eine freie Stelle eines Tages plant dessen ersten Termin (offene zuerst).
  Auf dem Smartphone, dessen Kalender keine einzelnen Termine zeigt, bleibt
  die Liste des gewählten Tages.

## [0.3.3.16] - 2026-11-30 10:25:53

### Geändert

- Erweiterung: Ein Klick auf einen Termin im Kalender zeigt ihn unten in den
  Details (mit Dienst und verfügbaren Personen) und öffnet seinen Tag; der
  gewählte Termin ist im Kalender umrandet. Ein Klick in eine freie Stelle
  des Tages wählt wie bisher nur den Tag.

## [0.3.3.15] - 2026-11-30 10:24:24

### Geändert

- Erweiterung: In der Kalenderansicht bleibt die Zeile mit den Wochentagen
  beim Blättern oben stehen.

## [0.3.3.14] - 2026-11-30 10:22:10

### Geändert

- Erweiterung: Beim Blättern in der Liste bleibt das Datum der gerade
  sichtbaren Termine oben stehen; die Überschrift des nächsten Tages schiebt
  es weg (auch in der Tagesansicht unter dem Kalender und auf dem Smartphone).

## [0.3.3.13] - 2026-11-30 10:19:48

### Geändert

- Erweiterung: Der Trenner zwischen Übersicht und Planung steht anfangs bei
  zwei Dritteln für Liste/Kalender und einem Drittel für die Details und lässt
  sich mit Maus, Touch oder Pfeiltasten verschieben (Doppelklick setzt zurück);
  die Position wird im Browser gespeichert.
- Erweiterung: Werkzeugleiste und Statistikzeile bleiben fest stehen, nur
  Liste bzw. Kalender blättern.
- Erweiterung: Standortauswahl als Aufklappmenü wie ein Tabellenfilter hinter
  „nur offene“ – Häkchen je Standort, Schaltflächen „Alle“ (voreingestellt)
  und „Keine“. „Keine“ blendet jetzt wirklich alle Termine aus (vorher
  bedeutete ein leerer Filter „alle“).

## [0.3.2.12] - 2026-11-29 17:47:20

### Geändert

- Erweiterung: Beim Auswählen eines Termins wird der Dienst der gewählten
  Kategorie gleich aktiviert und die verfügbaren Personen werden im
  Hintergrund gesucht („Verfügbare Personen werden gesucht …“ mit
  Ladeanzeige). Hat ein Termin mehrere Dienste der Auswahl, wird der erste mit
  offenem Platz gewählt; ein Klick auf Dienst oder Platz wechselt weiterhin.

## [0.3.1.11] - 2026-11-29 17:41:53

### Geändert

- Bibliothek `churchtools-utilities` als stabile Version 1.0.0; der
  Release-Workflow holt sie jetzt fest von `v1.0.0`.

## [0.3.1.10] - 2026-11-29 14:11:51

### Sicherheit (Audit vom 2026-11-29, alle Funde mit Schweregrad niedrig)

- Entwicklungsserver gibt nur noch `extension/` und die verlinkte Bibliothek
  frei (vorher den ganzen Projektordner mit `config.json` und Exporten);
  Konfiguration und Exporte zusätzlich gesperrt, CORS aus.
- Entwicklungs-Proxy: Herkunft exakt mit Schema, Host und Port prüfen (andere
  lokale Server sind fremd), Schreibzugriffe nur mit passender Origin, eigene
  Host-Prüfung gegen DNS-Rebinding (auch `allowedHosts: true` wird abgelehnt),
  API-Pfade ohne `..`/kodierte Schrägstriche, Zeitlimit für alle eigenen
  Anmeldeanfragen.
- Produktions-Builds enthalten die Instanzadresse aus `.env` nicht mehr;
  `npm run deploy` bricht ab, wenn `dist/` die Adresse einer echten Instanz
  enthält.
- IDs aus ChurchTools werden vor dem Einsetzen in HTML-Attribute als Ganzzahl
  erzwungen (zusätzliche Absicherung).
- Release-Workflow holt die Bibliothek von einem festen Tag (`UTILITIES_REF`).
- `golang.org/x/sys` v0.44.0 (GO-2026-5024), `minimatch` 11.0.8 für
  typescript-eslint (GHSA-g3hv-75wg-m249) per `overrides`.

## [0.3.0.9] - 2026-11-29 13:51:28

### Neu

- Erweiterung: Dienste einteilen. Der Bildschirm ist geteilt: oben Kalender
  oder Liste, darunter links der gewählte Termin mit allen Diensten und
  Plätzen, rechts die möglichen Personen des gewählten Dienstes (laut
  ChurchTools). Abwesende Personen werden nicht angeboten; wer am selben Tag
  schon einen Dienst hat, erscheint grau mit dem Hinweis „Macht schon … am
  selben Tag“.
- Person auf einen Platz ziehen (oder antippen und dann den Platz wählen):
  Sie wird eingetragen und angefragt (noch nicht zugesagt); ChurchTools
  verschickt die Anfrage. Ist der Platz schon belegt (angefragt oder
  zugesagt), wird vorher nachgefragt, ob ersetzt werden soll.
- Auf Smartphones springt die Ansicht nach „Planen“ zum Planungsbereich.
- Beispieldaten (`VITE_MOCK`) unterstützen das Einteilen (im Speicher).

### Geändert

- Entwicklungs-Proxy: leitet jetzt auch Schreibzugriffe weiter – mit deutlicher
  Warnung im Terminal und in der Ansicht, dass die Produktivdaten geändert
  werden. Weiterhin nur Anfragen der eigenen Seite (Schreibzugriffe brauchen
  Origin/Sec-Fetch-Site), nur localhost.
- Fehlermeldungen zeigen die Meldung von ChurchTools; bei 403 beim Einteilen
  der Hinweis auf fehlende Planungsrechte.
- Beispieldaten: eindeutige Einträge je Dienst und Platz, feste Personen-IDs.
- README, SECURITY (DE/EN): Einteilen, Schreibzugriffe; unterstützte Version 0.3.x.

## [0.2.2.8] - 2026-11-29 13:28:42

### Neu

- Entwicklungs-Proxy für Nebeninstanzen: Mit `CT_MAIN_URL` meldet er sich mit
  `CT_USERNAME`/`CT_PASSWORD` an der Hauptinstanz an und übernimmt die Sitzung
  per OAuth in die Nebeninstanz aus `VITE_BASE_URL` (wie der Browser und wie
  die Go-Werkzeuge mit `main_url`). Weiterleitungen nur zwischen den beiden
  Instanzen über https; die Hauptinstanz-Sitzung wird nie an die Nebeninstanz
  geschickt.
- Bei HTTP 401 mit Login-Token weist der Proxy darauf hin, dass Tokens nur für
  ihre eigene Instanz gelten.
- README (DE/EN) und `.env.example`: Abschnitt zu Nebeninstanzen.

## [0.2.1.7] - 2026-11-29 13:13:55

### Behoben

- Erweiterung: Ladefehler werden nach Ursache erklärt. Der Hinweis auf fehlende
  Rechte erscheint nur noch bei HTTP 403; ohne Antwort („Network Error“) wird
  auf Verbindung bzw. im Entwicklungsmodus auf `VITE_BASE_URL` verwiesen, bei
  401 auf die Anmeldedaten.
- Entwicklungs-Proxy: Leitet die Instanz API-Anfragen um (z. B. unbekannter
  Instanzname → `find.church.tools`), antwortet der Proxy mit einer klaren
  Meldung statt der Umleitung, an der der Browser mit „Network Error“
  scheiterte. Beim Start prüft er die Verbindung und meldet im Terminal
  „Verbindung OK“, falsche Adresse oder ungültige Anmeldung.

## [0.2.1.6] - 2026-11-29 12:59:18

### Neu

- Erweiterung ohne Installation mit echten Daten testen: `npm run dev` leitet
  `/api` über einen Proxy des Vite-Servers an die Instanz aus `VITE_BASE_URL`
  weiter (`extension/dev-proxy.ts`). Kein CORS-Eintrag und keine Admin-Rechte
  nötig; die Ansicht zeigt, was das eigene Konto sehen darf.
- Der Proxy meldet sich selbst an (`CT_LOGIN_TOKEN` oder
  `CT_USERNAME`/`CT_PASSWORD` in `extension/.env`), leitet nur lesende Anfragen
  der eigenen Seite weiter, lehnt Anfragen anderer Webseiten ab, gibt keine
  ChurchTools-Cookies an den Browser weiter und läuft nur auf `localhost`.
- Tests: Proxy einzeln und als Durchlauf über einen echten Vite-Server gegen
  einen ChurchTools-Nachbau.

### Sicherheit

- Die Entwicklungsanmeldung über `VITE_USERNAME`/`VITE_PASSWORD` entfällt.
  Vite schreibt `VITE_*`-Werte in das gebaute Bundle; mit einer gefüllten
  `.env` wären Zugangsdaten so in die Erweiterungs-ZIP gelangt. Die neuen
  `CT_*`-Variablen bleiben im Node-Prozess (geprüft mit einem Produktions-Build
  mit gesetzten Test-Zugangsdaten).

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
