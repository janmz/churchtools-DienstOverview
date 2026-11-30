# DienstOverview

[English](README.md)

Übersicht aller Dienste einer **Dienstkategorie** (z. B. „Technik“) oder eines
**Dienstes** (z. B. „Predigt“) über **alle Standorte/Predigtorte** einer
ChurchTools-Multisite-Instanz – mit deutlich markierten **offenen Positionen**.

| Darstellung | Bedeutung |
| --- | --- |
| <span style="background:#b91c1c;color:#fff;padding:0 4px">OFFEN</span> (rot) | Platz angefordert, aber niemand eingetragen |
| Name gelb, gestrichelt | Person angefragt, hat noch nicht zugesagt |
| Name grau | Person hat zugesagt |

Das Projekt besteht aus zwei Teilen, die dieselben Regeln verwenden:

1. **ChurchTools-Erweiterung** (`extension/`): Monats- und Listenansicht direkt in
   ChurchTools. Sie läuft mit der Anmeldung und den Rechten der angemeldeten
   Person – kein eigener Server, keine Zugangsdaten.
2. **Kommandozeile** `dienstoverview` (Go): Exporte als Text, CSV, HTML oder
   iCal, z. B. für Aushänge, Rundmails oder geplante Aufgaben.

Gemeinsamer Code liegt in der Bibliothek
[`../utilities`](../utilities) (`github.com/janmz/churchtools-utilities`, Go und
TypeScript), die auch von `churchtools-invite` und `churchtools-dup` genutzt wird.

## Dienstkategorien, Dienste und Standorte

Die Auswahl ist auf zwei Arten möglich (Groß-/Kleinschreibung, Umlaute und
Satzzeichen werden jeweils ignoriert):

- Eine **Dienstkategorie** fasst alle **gleichnamigen Dienstgruppen** zusammen.
  Gibt es an jedem Standort eine Dienstgruppe „Technik“, erscheinen alle
  zusammen.
- Ein **Dienst** fasst alle **Dienste mit gleichem ersten Wort** zusammen, auch
  aus verschiedenen Dienstgruppen. Das passt zu Diensten, die nach dem Muster
  „<Dienst> <Kennung der Gemeinde>“ benannt sind: „Predigt A“ und
  „Predigt Standort B“ erscheinen zusammen unter „Predigt“. Ein Bindestrich
  trennt nicht („Predigt-A“ bleibt „Predigt-A“).
- Der **Standort** eines Termins ergibt sich aus dem Kalender des Termins
  (`campusId`). Wer den Kalender nicht lesen darf, bekommt den Standortnamen aus
  den Termindaten; Termine ohne Standort erscheinen als „Ohne Standort“.
- Abgesagte Termine, abgelehnte und ersetzte Anfragen werden nicht gezählt.
- Dienste mit „Personennamen verbergen“ werden ohne Namen angezeigt.

## Erweiterung installieren

Voraussetzung: ChurchTools mit Erweiterungen (Administration → Erweiterungen),
Node.js 22.12 oder neuer zum Bauen.

```bash
# Bibliothek und Erweiterung installieren (einmalig)
cd ../utilities/ts && npm ci
cd ../../DienstOverview/extension && npm ci
cp .env.example .env          # VITE_KEY=dienstoverview prüfen
npm run deploy                # prüft, baut und erzeugt releases/dienstoverview-<version>.zip
```

Die ZIP-Datei unter **Administration → Erweiterungen → Erweiterung hochladen**
installieren (Schlüssel `dienstoverview`). Danach ist die Ansicht unter
`https://<instanz>/ccm/dienstoverview/` erreichbar; Rechte zum Sehen der
Erweiterung werden in ChurchTools vergeben.

Bedienung: in der Auswahlliste „Dienst“ einen Dienst wählen (die Dienste
aller Gemeinden nach ihrem ersten Wort zusammengefasst, z. B. „Predigt“), mit
‹ › zwischen Monaten wechseln („Aktuell“ springt zum aktuellen Monat bzw.
Jahr), unter „Ansicht“ zwischen „Monat“, „Liste“ und „Jahresplan“ wählen;
„nur offene“ zeigt nur Termine mit offenen Positionen. Das Menü
„Standorte“ dahinter filtert wie ein Tabellenfilter: Häkchen je Standort, dazu
„Alle“ (voreingestellt) und „Keine“. Der Terminname führt in die Dienstplanung
von ChurchTools. Auf schmalen Bildschirmen (Smartphone) ist die Listenansicht
voreingestellt; der Kalender zeigt dort nur die offenen Plätze je Tag, ein
Tippen auf einen Tag listet seine Termine unter dem Kalender auf. Die Auswahl
wird im Browser gespeichert (nur Einstellungen, keine Personendaten).

**Jahresplan:** eine Zeile für jeden Tag, an dem in irgendeiner Gemeinde ein
Termin der Auswahl liegt, ‹ › wechselt das Jahr. Je Gemeinde gibt es zwei
Spalten: den Termin und die eingeteilten Personen. Die Personen sind rot, wenn
eine Position offen ist (dann auch das Datum, mit der Zahl der offenen
Positionen in der Ecke), gelb, wenn jemand noch nicht zugesagt hat. Hat eine
Gemeinde an dem Tag keinen Termin, bleiben ihre Spalten leer. Die Zeilen
wechseln zwischen ohne Hintergrund und hellgrau, die Gemeinden zwischen ohne
Hintergrund und hellblau. Gemeindenamen und Datumsspalte bleiben beim
Blättern stehen; der Plan
öffnet beim heutigen Datum. Der Terminname öffnet den Termin in ChurchTools in
einem neuen Tab; ein Klick daneben (Uhrzeit) oder auf die Personen zeigt den
Termin in der Planung darunter. Der Jahresplan lädt zwölf Monate auf einmal;
das erste Laden dauert daher etwas länger.

**Dienste einteilen:** Der Bildschirm ist geteilt – oben Kalender oder Liste,
darunter links der gewählte Termin, rechts die möglichen Personen. Der Trenner
steht anfangs bei zwei Dritteln für die Übersicht und lässt sich verschieben
(auch mit den Pfeiltasten; Doppelklick setzt ihn zurück); Werkzeugleiste und
Statistikzeile bleiben beim Blättern in der Liste stehen.

1. Termin anklicken – in der Liste (oder „Planen“) oder direkt im Kalender:
   unten links erscheinen seine Dienste und Plätze. Ein Klick in eine freie
   Stelle eines Kalendertags plant dessen ersten Termin (offene zuerst).
2. Der Dienst der gewählten Kategorie wird dabei gleich aktiviert, rechts
   erscheinen nach kurzer Suche („Verfügbare Personen werden gesucht …“) die
   Personen, die ChurchTools für diesen Dienst vorschlägt (Mitglieder der mit
   dem Dienst verbundenen Gruppen). Wer zum Termin abwesend gemeldet oder für
   diesen Dienst schon eingeteilt ist, fehlt. Wer am selben Tag einen anderen
   Dienst hat, ist grau, mit der Dienstgruppe in Klammern, z. B.
   „Person B (Ton)“; der Tooltip nennt den Dienst. Wer für diesen Dienst schon
   einmal abgesagt hat, steht wie in ChurchTools in Klammern, z. B.
   „(Person F)“. Hat ein Termin mehrere Dienste der Auswahl, wechselt ein Klick
   auf Dienst oder Platz.
   Der Haken „alle Gemeinden“ (rechts oben) ergänzt Personen anderer
   Gemeinden, gekennzeichnet mit deren Kürzel: die aktiven Mitglieder der
   Gruppen, die beim gleichen Dienst (nach erstem Wort) der anderen Gemeinden
   hinterlegt sind, ohne die an dem Tag Abwesenden. ChurchTools nennt
   Kandidaten nur für Dienste des Termins selbst; diese stammen daher aus
   Gruppenmitgliedschaften und Abwesenheiten – das klappt auch an Tagen ohne
   Termin in der anderen Gemeinde. Andere Dienste am selben Tag kommen aus den
   geladenen Terminen. Das Einteilen einer solchen Person funktioniert, und
   ChurchTools verschickt die Anfrage – außer der Dienst erlaubt nur eigene
   Gruppen („onlyAssignFromGroups“); dann erscheint ein Hinweis.
3. Person auf einen Platz ziehen – oder antippen und dann den Platz wählen
   (Smartphone, Tastatur). Die Person wird **angefragt** (noch nicht
   zugesagt); ChurchTools verschickt die Anfrage wie gewohnt.
4. Ist der Platz schon belegt (angefragt oder zugesagt), fragt DienstOverview
   vorher, ob die Person wirklich ersetzt werden soll.

Dafür braucht das Konto Rechte zum Planen des Dienstes; ohne sie meldet
ChurchTools „Keine Berechtigung“ und ChurchTools schlägt nur die eigene Person
vor.

### Testen ohne Installation (Entwicklung)

Die Erweiterung läuft auch lokal im Browser, ohne Upload nach ChurchTools und
ohne Admin-Rechte:

```bash
VITE_MOCK=1 npm run dev       # Beispieldaten, ganz ohne ChurchTools
npm run dev                   # echte Daten über den Entwicklungs-Proxy (siehe unten)
```

Dann `http://localhost:5173/ccm/dienstoverview/` öffnen.

Für echte Daten in `extension/.env` (Vorlage `.env.example`) eintragen:
`VITE_BASE_URL` (eure Instanz) und **entweder** `CT_LOGIN_TOKEN` **oder**
`CT_USERNAME`/`CT_PASSWORD` des eigenen Kontos. Der Vite-Server leitet `/api`
an die Instanz weiter und meldet sich selbst an (`extension/dev-proxy.ts`):

- kein CORS-Eintrag in ChurchTools nötig, die Ansicht zeigt genau das, was das
  eigene Konto sehen darf;
- die Zugangsdaten bleiben im Node-Prozess: `CT_*` sind bewusst keine
  `VITE_*`-Variablen (die würden ins Bundle geschrieben), und der Proxy gibt
  keine ChurchTools-Cookies an den Browser weiter;
- **Achtung:** Auch Schreibzugriffe werden weitergeleitet – Einteilungen im
  Entwicklungsmodus ändern die **Produktivdaten** und lösen echte Anfragen an
  Personen aus (Hinweis im Terminal und oben in der Ansicht);
- weitergeleitet wird nur, was von der eigenen Seite kommt: Anfragen anderer
  Webseiten lehnt der Proxy ab, Schreibzugriffe brauchen den Nachweis der
  Herkunft (Origin/Sec-Fetch-Site); er läuft nur auf `localhost` (nicht mit
  `--host` starten);
- bei aktiver Zwei-Faktor-Anmeldung `CT_LOGIN_TOKEN` verwenden.

**Nebeninstanzen** (zentrale Anmeldung an einer Hauptinstanz): `VITE_BASE_URL`
ist die Nebeninstanz, in der die Dienste liegen – also die Adresse, unter der
die Erweiterung später läuft, nicht die Anmeldeseite. Login-Tokens gelten nur
für die Instanz, für die sie erzeugt wurden. Ohne Token der Nebeninstanz
`CT_USERNAME`/`CT_PASSWORD` und `CT_MAIN_URL` (Hauptinstanz) setzen: Der Proxy
meldet sich an der Hauptinstanz an und übernimmt die Sitzung wie der Browser
per OAuth in die Nebeninstanz (Weiterleitungen nur zwischen diesen beiden
Adressen über https). Die Go-Kommandozeile nennt dieselben Adressen in
`config.json` als `base_url` und `main_url`.

`.env` ist von Git ausgeschlossen; sie enthält Zugangsdaten und gehört nur auf
den eigenen Rechner.

## Kommandozeile

```bash
go build -o dienstoverview .        # benötigt ../utilities
dienstoverview setup init           # Instanz, Login-Token/Passwort, Zeitzone, Standardkategorie oder -dienst
dienstoverview setup test           # Anmeldung und Lesezugriff prüfen
dienstoverview list categories      # Dienstkategorien mit Standorten
dienstoverview list services        # Dienste (erstes Wort) mit Standorten
dienstoverview list campuses
dienstoverview export -d Predigt -o predigt.html         # alle „Predigt …“-Dienste aller Standorte
dienstoverview export -k Technik                        # Text auf die Konsole, 3 Monate ab heute
dienstoverview export -k Technik --months 2 -o technik.html
dienstoverview export -k Technik --only-open --no-names -o offen.html   # z. B. für einen Aushang
dienstoverview export -k Musik --campus "Standort A" --campus "Standort B" -o musik.ics
```

| Option | Bedeutung |
| --- | --- |
| `-k, --category` | Dienstkategorie (Name, Teil des Namens oder ID einer ihrer Dienstgruppen); Standard aus `category` der Konfiguration |
| `-d, --service` | Dienst (erstes Wort, Teil davon oder ID eines seiner Dienste); Standard aus `service` der Konfiguration; nicht zusammen mit `-k` |
| `--from`, `--to` | Zeitraum (`JJJJ-MM-TT` oder `TT.MM.JJJJ`); Standard: heute bis heute + `--months` |
| `--months` | Länge des Zeitraums ohne `--to` (1–12, Standard 3) |
| `--campus` | nur diese Standorte (mehrfach; `0` = ohne Standort) |
| `--only-open` | nur Termine mit offenen Positionen |
| `--no-names` | keine Personennamen (für öffentliche Aushänge) |
| `--format` | `text`, `csv`, `html`, `ics`; sonst aus der Dateiendung von `-o` |
| `-o, --output` | Ausgabedatei (`-` = Konsole); vorhandene Dateien nur mit `--force` |
| `--event-url` | Link-Vorlage zum Termin (`{base}`, `{id}`; leer = keine Links) |

Konfiguration (`config.json`, Vorlage `config.example.json`): `base_url`,
optional `main_url` (Zentralinstanz bei Nebeninstanzen), `login_token` **oder**
`username`/`password`, `timezone` (Standard `Europe/Berlin`), `category`
**oder** `service` (Standardauswahl für `export`; Optionen haben Vorrang).
Zugangsdaten werden beim ersten Laden maschinengebunden verschlüsselt
(`janmz/sconfig`), die Datei ist nur für den eigenen Benutzer lesbar.
Umgebungsvariablen `CT_BASE_URL`, `CT_MAIN_URL`, `CT_LOGIN_TOKEN`,
`CT_USERNAME`, `CT_PASSWORD`, `CT_TIMEZONE` überschreiben die Datei (werden nie
gespeichert).

Die Kommandozeile **liest nur** (Einteilen geht nur in der Erweiterung). Anders
als die anderen Tools tritt sie keinen Gruppen bei, um Rechte zu bekommen – sie
zeigt genau, was der konfigurierte Benutzer sehen darf. Benötigt werden Leserechte für die Dienstplanung
(Dienstgruppen, Dienste, Termine) und idealerweise für die Kalender.

## Datenschutz

Exporte und die Ansicht enthalten Namen von Mitarbeitenden. Exportdateien werden
nur für den eigenen Benutzer lesbar angelegt; `*.csv`, `*.ics` und `*.html` im
Projektordner sind von Git ausgeschlossen. Für öffentliche Aushänge `--no-names`
verwenden.

## Hinweise

- Der Link zum Termin (`?q=churchservice&id=<eventId>`) folgt dem bekannten
  Muster der ChurchTools-Dienstplanung, ist aber nicht offiziell dokumentiert;
  bei Bedarf mit `--event-url` anpassen.
- Termine werden mit je einem Tag Puffer geladen und nach lokalem Datum
  gefiltert, weil ChurchTools Datumsgrenzen in der Zeitzone des Servers
  auswertet.

## Lizenz

MIT mit Namensnennung, Donationware – siehe [LICENSE](LICENSE). Wenn dir das
Projekt hilft, freut sich die CFI Kinderhilfe über eine Spende:
<https://cfi-kinderhilfe.de/?q=VAYADIENST>
