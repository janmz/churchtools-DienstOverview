# DienstOverview

[English](README.md)

## Inhalt

1. [Einleitung](#1-einleitung)
2. [Nutzung](#2-nutzung)
3. [Installation](#3-installation)
4. [Datenschutz](#4-datenschutz)
5. [Hinweise](#5-hinweise)
6. [Lizenz](#6-lizenz)

---

## 1. Einleitung

### Worum geht es?

Eine Gemeinde mit mehreren Standorten (Predigtorten) plant ihre Dienste in
ChurchTools meist **je Standort getrennt**: Jeder Standort hat eigene
Dienstgruppen wie „Technik“ oder „Musik“ und eigene Dienste wie „Predigt A“,
„Predigt B“. Wer standortübergreifend verantwortlich ist – etwa für alle
Predigten oder die ganze Technik –, muss sich in ChurchTools jeden Standort
einzeln ansehen, um zu erkennen, wo noch jemand fehlt.

**DienstOverview** zeigt alle diese Dienste **zusammen auf einer Seite** – über
alle Standorte hinweg – und hebt hervor, wo noch Hilfe gebraucht wird:

| Darstellung | Bedeutung |
| --- | --- |
| <span style="background:#b91c1c;color:#fff;padding:0 4px">OFFEN</span> (rot) | Platz wird gebraucht, aber niemand ist eingetragen |
| Name gelb, gestrichelt | Person wurde angefragt, hat aber noch nicht zugesagt |
| Name grau | Person hat zugesagt |

Es gibt DienstOverview in zwei Formen, die nach denselben Regeln arbeiten:

1. **Als ChurchTools-Erweiterung:** eine zusätzliche Seite direkt in
   ChurchTools mit Monats-, Listen- und Jahresansicht. Hier kann man Personen
   auch gleich für Dienste **anfragen** (einteilen).
2. **Als Kommandozeilenprogramm** `dienstoverview`: erstellt Dateien
   (Text, Tabelle/CSV, Webseite/HTML, Kalender/iCal), z. B. für Aushänge,
   Rundmails oder zum Import in einen Kalender. Es **liest nur** und ändert
   nichts in ChurchTools.

### Wie werden Dienste zusammengefasst?

Sie wählen entweder eine **Dienstkategorie** oder einen **Dienst**. Groß- und
Kleinschreibung, Umlaute und Satzzeichen spielen beim Vergleich keine Rolle.

- **Dienstkategorie:** Alle **gleichnamigen Dienstgruppen** werden
  zusammengefasst. Hat jeder Standort eine Dienstgruppe „Technik“, erscheinen
  alle zusammen unter „Technik“.
- **Dienst:** Alle Dienste mit **demselben ersten Wort** werden
  zusammengefasst, auch aus verschiedenen Dienstgruppen. „Predigt A“ und
  „Predigt Standort B“ erscheinen also gemeinsam unter „Predigt“. Ein
  Bindestrich trennt dabei nicht: „Predigt-A“ bleibt „Predigt-A“.
- **Standort eines Termins:** ergibt sich aus dem Kalender, in dem der Termin
  liegt. Termine ohne Standort erscheinen als „Ohne Standort“.
- Abgesagte Termine sowie abgelehnte und ersetzte Anfragen werden nicht
  mitgezählt.
- Bei Diensten mit der ChurchTools-Einstellung „Personennamen verbergen“
  werden keine Namen angezeigt.

### Was wird vorausgesetzt?

- Eine **ChurchTools-Instanz** (z. B. `https://meine-gemeinde.church.tools`),
  sinnvollerweise mit mehreren Standorten (Multisite). Mit nur einem Standort
  funktioniert es auch, bringt aber weniger Nutzen.
- Ein **ChurchTools-Konto**, das die Dienstplanung (Dienstgruppen, Dienste,
  Termine) **lesen** darf, idealerweise auch die Kalender. DienstOverview zeigt
  immer genau das, was dieses Konto sehen darf – nicht mehr.
- Zum **Einteilen** von Personen (nur in der Erweiterung): das Recht, den
  jeweiligen Dienst zu planen.
- Für die **Erweiterung**: Jemand mit **Administrationsrechten** in ChurchTools
  muss sie einmalig hochladen.
- Für das **Kommandozeilenprogramm**: ein Computer mit Windows, macOS oder
  Linux. Ein fertiges Programm steht zum Herunterladen bereit; selbst bauen ist
  nicht nötig.

---

## 2. Nutzung

Wie Sie DienstOverview bekommen und einrichten, steht in
[Kapitel 3 Installation](#3-installation). Dieses Kapitel beschreibt die
Bedienung.

### 2.1 Als Kommandozeilenprogramm

Das Programm hat kein Fenster; man startet es in einem **Terminal** (unter
Windows „Terminal“ oder „PowerShell“, unter macOS „Terminal“) und gibt Befehle
ein. So öffnen Sie das Terminal direkt im richtigen Ordner:

- **Windows:** Ordner mit `dienstoverview.exe` im Explorer öffnen, mit der
  rechten Maustaste auf eine freie Stelle klicken → **„Im Terminal öffnen“**.
- **macOS:** Ordner im Finder mit der rechten Maustaste anklicken →
  **„Neues Terminal beim Ordner“** (ggf. unter „Dienste“).
- **Linux:** im Dateimanager per Rechtsklick → „Im Terminal öffnen“.

In den folgenden Beispielen steht `dienstoverview`. Je nach System tippen Sie:

| System | Befehl |
| --- | --- |
| Windows (PowerShell/Terminal) | `.\dienstoverview.exe` |
| macOS / Linux | `./dienstoverview` |

**Einmalig einrichten** (das Programm fragt alles nacheinander ab, siehe
[3.2](#32-kommandozeilenprogramm-einrichten)):

```bash
dienstoverview setup init     # Instanz, Anmeldung, Zeitzone, Standardauswahl
dienstoverview setup test     # prüft, ob Anmeldung und Lesezugriff klappen
```

**Nachsehen, was es gibt:**

```bash
dienstoverview list categories   # alle Dienstkategorien mit ihren Standorten
dienstoverview list services     # alle Dienste (nach erstem Wort) mit Standorten
dienstoverview list campuses     # alle Standorte
```

**Übersichten erstellen** – einige Beispiele:

```bash
# Technik der nächsten 3 Monate direkt im Terminal anzeigen
dienstoverview export -k Technik

# Alle Predigten aller Standorte als Webseite speichern
dienstoverview export -d Predigt -o predigt.html

# Technik der nächsten 2 Monate als Webseite
dienstoverview export -k Technik --months 2 -o technik.html

# Nur offene Plätze, ohne Namen – z. B. für einen öffentlichen Aushang
dienstoverview export -k Technik --only-open --no-names -o offen.html

# Musik zweier Standorte als Kalenderdatei (zum Import in Outlook, Google usw.)
dienstoverview export -k Musik --campus "Standort A" --campus "Standort B" -o musik.ics
```

Die erzeugte Datei liegt danach im selben Ordner; eine `.html`-Datei öffnen
Sie per Doppelklick im Browser, eine `.csv`-Datei z. B. mit Excel oder
LibreOffice. Eine schon vorhandene Datei wird nur mit `--force`
überschrieben.

Alle Möglichkeiten von `export`:

| Option | Bedeutung |
| --- | --- |
| `-k, --category` | Dienstkategorie (Name, Teil des Namens oder ID einer ihrer Dienstgruppen); ohne Angabe gilt die Einstellung aus der Einrichtung |
| `-d, --service` | Dienst (erstes Wort, Teil davon oder ID eines seiner Dienste); nicht zusammen mit `-k` |
| `--from`, `--to` | Zeitraum, z. B. `--from 01.03.2027 --to 31.05.2027` (auch `2027-03-01`); Standard: ab heute |
| `--months` | Länge des Zeitraums, wenn `--to` fehlt (1–12, Standard 3) |
| `--campus` | nur diese Standorte (mehrfach möglich; `0` = Termine ohne Standort) |
| `--only-open` | nur Termine mit offenen Plätzen |
| `--no-names` | keine Personennamen (für öffentliche Aushänge) |
| `--format` | `text`, `csv`, `html` oder `ics`; sonst nach der Dateiendung von `-o` |
| `-o, --output` | Name der Ausgabedatei (`-` = im Terminal anzeigen) |
| `--force` | vorhandene Ausgabedatei überschreiben |
| `--event-url` | Vorlage für den Link zum Termin (`{base}`, `{id}`; leer = keine Links) |
| `-c, --config` | andere Konfigurationsdatei als `config.json` verwenden |

Mit `dienstoverview --help` bzw. `dienstoverview export --help` zeigt das
Programm diese Hilfe selbst an.

### 2.2 Als Erweiterung in ChurchTools

Nach der Installation ([3.4](#34-erweiterung-in-churchtools-installieren))
erreichen Sie die Ansicht unter
`https://<ihre-instanz>/ccm/dienstoverview/` (z. B.
`https://meine-gemeinde.church.tools/ccm/dienstoverview/`). Sie arbeitet mit
Ihrer normalen ChurchTools-Anmeldung; zusätzliche Zugangsdaten sind nicht
nötig.

**Werkzeugleiste oben:**

- **Dienst:** Auswahl, welche Dienste angezeigt werden (z. B. „Predigt“ für
  alle „Predigt …“-Dienste aller Standorte).
- **‹ ›** blättert einen Monat (im Jahresplan: ein Jahr) vor oder zurück,
  **„Aktuell“** springt zum heutigen Monat bzw. Jahr.
- **Ansicht:** „Monat“ (Kalender), „Liste“ oder „Jahresplan“.
- **nur offene:** zeigt nur Termine, bei denen noch Plätze frei sind.
- **Standorte:** Häkchen je Standort, dazu „Alle“ (voreingestellt) und
  „Keine“ – wie ein Filter in einer Tabelle.

Ein Klick auf den **Terminnamen** öffnet den Termin in der Dienstplanung von
ChurchTools. Ihre Auswahl merkt sich der Browser (nur die Einstellungen, keine
Personendaten).

Auf dem **Smartphone** ist die Listenansicht voreingestellt. Der Kalender
zeigt dort je Tag nur die Zahl der offenen Plätze; ein Tippen auf einen Tag
listet dessen Termine darunter auf.

**Jahresplan:** eine Zeile für jeden Tag, an dem an irgendeinem Standort ein
passender Termin liegt. Je Standort gibt es zwei Spalten: den Termin und die
eingeteilten Personen.

- Personen **rot** = ein Platz ist offen (dann ist auch das Datum rot, mit der
  Zahl der offenen Plätze in der Ecke); **gelb** = jemand hat noch nicht
  zugesagt.
- Hat ein Standort an dem Tag keinen Termin, bleiben seine Spalten leer.
- Zeilen und Standorte sind zur besseren Lesbarkeit abwechselnd hinterlegt;
  Standortnamen und Datumsspalte bleiben beim Blättern stehen.
- Der Plan öffnet beim heutigen Datum. Er lädt zwölf Monate auf einmal – das
  erste Laden dauert daher etwas länger.
- Der Terminname öffnet den Termin in ChurchTools in einem neuen Tab; ein
  Klick auf die Uhrzeit oder die Personen zeigt den Termin unten in der
  Planung.

**Personen einteilen:** Der Bildschirm ist zweigeteilt – oben Kalender oder
Liste, unten links der gewählte Termin, unten rechts die möglichen Personen.
Den Trenner dazwischen können Sie mit der Maus (oder den Pfeiltasten)
verschieben; ein Doppelklick setzt ihn zurück.

1. **Termin wählen:** in der Liste (oder auf „Planen“) bzw. im Kalender auf
   den Termin klicken. Ein Klick auf eine freie Stelle eines Kalendertags
   wählt dessen ersten Termin (offene zuerst). Unten links erscheinen die
   Dienste und Plätze des Termins.
2. **Vorschläge ansehen:** Rechts erscheinen nach kurzer Suche
   („Verfügbare Personen werden gesucht …“) die Personen, die ChurchTools für
   diesen Dienst vorschlägt (Mitglieder der zugehörigen Gruppen).
   - Wer abwesend gemeldet oder schon für diesen Dienst eingeteilt ist, fehlt.
   - Wer am selben Tag einen anderen Dienst am selben Standort hat, ist
     **grau**, mit der Dienstgruppe in Klammern, z. B. „Person B (Kaffee)“.
   - Nicht angeboten wird, wer am selben Tag einen Dienst an einem
     **anderen Standort** hat (niemand kann an zwei Orten zugleich sein),
     oder wer in diesem Termin schon einen Dienst der **gewählten Kategorie**
     hat (z. B. nicht Ton und Licht in einem Gottesdienst). Wer Kaffee macht,
     kann dagegen am selben Ort auch predigen. Die ausgeblendeten Personen
     stehen mit Grund unter der Liste.
   - Wer für diesen Dienst schon einmal abgesagt hat, steht wie in
     ChurchTools in Klammern, z. B. „(Person F)“.
   - Hat ein Termin mehrere passende Dienste, wechseln Sie per Klick auf den
     Dienst oder Platz.
   - Der Haken **„alle Gemeinden“** (rechts oben) zeigt zusätzlich Personen
     anderer Standorte, gekennzeichnet mit deren Kürzel: Mitglieder der
     Gruppen, die beim gleichen Dienst der anderen Standorte hinterlegt sind,
     ohne die an dem Tag Abwesenden. Erlaubt ein Dienst nur Personen aus den
     eigenen Gruppen, erscheint beim Einteilen ein Hinweis.
3. **Einteilen:** Person mit der Maus auf einen Platz ziehen – oder Person
   antippen und dann den Platz wählen (Smartphone, Tastatur). Die Person wird
   **angefragt**; ChurchTools verschickt die Anfrage wie gewohnt.
4. Ist der Platz schon belegt, fragt DienstOverview vorher nach, ob die
   Person wirklich ersetzt werden soll.

Ohne Planungsrecht für den Dienst meldet ChurchTools „Keine Berechtigung“ und
schlägt nur Sie selbst vor.

### 2.3 Als lokale Erweiterung zum Ausprobieren

Die Erweiterung lässt sich auch **auf dem eigenen Computer** im Browser
starten – ohne sie in ChurchTools hochzuladen und ohne Administrationsrechte.
Das ist gedacht zum Ausprobieren und für die Weiterentwicklung. Einrichtung
siehe [3.3](#33-erweiterung-lokal-starten).

Es gibt zwei Betriebsarten:

- **Mit Beispieldaten:** ganz ohne ChurchTools, mit erfundenen Standorten
  und Personen. Ideal, um die Bedienung gefahrlos kennenzulernen – auch das
  Einteilen funktioniert, ändert aber nichts.
- **Mit echten Daten:** Ihr Computer meldet sich mit Ihrem Konto bei
  ChurchTools an und zeigt genau das, was dieses Konto sehen darf.
  **Achtung:** Einteilungen in dieser Betriebsart ändern die **echten Daten**
  in ChurchTools und lösen echte Anfragen an Personen aus. Ein Hinweis im
  Terminal und oben in der Ansicht erinnert daran.

Nach dem Start öffnen Sie im Browser
<http://localhost:5173/ccm/dienstoverview/>. Die Bedienung ist dieselbe wie in
[2.2](#22-als-erweiterung-in-churchtools). Beenden: im Terminal
<kbd>Strg</kbd>+<kbd>C</kbd> drücken.

---

## 3. Installation

### Übersicht und Platzbedarf

| Vorhaben | Was Sie brauchen | Platzbedarf (ca.) |
| --- | --- | --- |
| Kommandozeilenprogramm nutzen | fertiges Programm herunterladen ([3.1](#31-herunterladen)) | 20 MB |
| Erweiterung in ChurchTools installieren | fertige Erweiterungs-ZIP herunterladen ([3.4](#34-erweiterung-in-churchtools-installieren)) | 0,1 MB (nur zum Hochladen) |
| Erweiterung lokal ausprobieren | Quelltext + Node.js ([3.3](#33-erweiterung-lokal-starten)) | 500 MB |
| Kommandozeilenprogramm selbst bauen | Quelltext + Go ([3.5](#35-kommandozeilenprogramm-selbst-bauen-optional)) | 600 MB |

Für die normale Nutzung genügen die fertigen Downloads – Sie müssen nichts
selbst bauen.

### 3.1 Herunterladen

Alle fertigen Dateien finden Sie auf der GitHub-Seite des Projekts unter
**Releases**: <https://github.com/janmz/churchtools-DienstOverview/releases>.
Beim neuesten Release unter **„Assets“** die passende Datei anklicken:

| Datei | Für |
| --- | --- |
| `dienstoverview-v<Version>-windows-amd64.zip` | Windows (übliche PCs) |
| `dienstoverview-v<Version>-darwin-arm64.tar.gz` | Mac mit Apple-Chip (M1 und neuer) |
| `dienstoverview-v<Version>-darwin-amd64.tar.gz` | Mac mit Intel-Prozessor |
| `dienstoverview-v<Version>-linux-amd64.tar.gz` | Linux (übliche PCs) |
| `dienstoverview-v<Version>-linux-arm64.tar.gz` | Linux auf ARM, z. B. Raspberry Pi (64 Bit) |
| `dienstoverview-<Version>.zip` | die **ChurchTools-Erweiterung** (nicht entpacken!) |
| `SHA256SUMS` | Prüfsummen, um die Downloads auf Unversehrtheit zu prüfen |

**Kommandozeilenprogramm entpacken:**

- **Windows:** ZIP-Datei mit der rechten Maustaste anklicken → **„Alle
  extrahieren…“** und einen Ordner wählen, z. B. in „Dokumente“. Darin liegt
  ein Ordner mit `dienstoverview.exe`, dieser Anleitung, der Lizenz und der
  Vorlage `config.example.json`.
- **macOS:** Doppelklick auf die `.tar.gz`-Datei entpackt sie in den
  Downloads-Ordner. Den entstandenen Ordner können Sie verschieben, wohin Sie
  möchten.
- **Linux:** per Rechtsklick → „Hier entpacken“ oder im Terminal
  `tar -xzf dienstoverview-*.tar.gz`.

**Warnungen beim ersten Start:** Das Programm ist nicht bei Microsoft oder
Apple registriert, daher warnt das System beim ersten Start:

- **Windows** („Der Computer wurde durch Windows geschützt“): auf **„Weitere
  Informationen“** → **„Trotzdem ausführen“** klicken.
- **macOS** („kann nicht geöffnet werden“): im Terminal im Programmordner
  einmalig `xattr -d com.apple.quarantine dienstoverview` eingeben.
- **Linux:** falls „Keine Berechtigung“ erscheint, einmalig
  `chmod +x dienstoverview` eingeben.

### 3.2 Kommandozeilenprogramm einrichten

1. Terminal im Programmordner öffnen (siehe [2.1](#21-als-kommandozeilenprogramm)).
2. `dienstoverview setup init` eingeben (unter Windows
   `.\dienstoverview.exe setup init`). Das Programm fragt nacheinander:
   - **ChurchTools-Instanz:** der Name oder die Adresse, z. B.
     `meine-gemeinde` oder `https://meine-gemeinde.church.tools`.
   - **Zentralinstanz:** nur bei Gemeinden, deren Anmeldung über eine andere
     ChurchTools-Adresse läuft. Meist schlägt das Programm sie selbst vor;
     sonst einfach <kbd>Enter</kbd> drücken.
   - **Anmeldung per Token oder Passwort:** Ein **Login-Token** ist
     empfehlenswert (funktioniert auch mit Zwei-Faktor-Anmeldung). Sie finden
     ihn in ChurchTools im eigenen Profil unter **Sicherheit → Login-Token**.
     Alternativ Benutzername (E-Mail) und Passwort. Die Eingabe ist beim
     Tippen unsichtbar.
   - **Zeitzone:** <kbd>Enter</kbd> übernimmt `Europe/Berlin`.
   - **Standardkategorie oder Standarddienst:** Das Programm listet die
     vorhandenen auf; die Auswahl gilt, wenn Sie bei `export` nichts angeben.
3. `dienstoverview setup test` prüft, ob alles klappt.

Die Einstellungen landen in der Datei `config.json` im Programmordner. Das
Programm sucht sie immer im **aktuellen Ordner** des Terminals – starten Sie
es also aus dem Programmordner oder geben Sie den Pfad mit `-c` an.
Zugangsdaten werden beim ersten Laden verschlüsselt und sind nur auf diesem
Computer verwendbar; die Datei ist nur für Ihr Benutzerkonto lesbar. Statt mit
`setup init` können Sie die Datei auch selbst aus `config.example.json`
erstellen:

```json
{
  "base_url": "https://meine-gemeinde.church.tools",
  "login_token": "HIER_LOGIN_TOKEN_EINTRAGEN",
  "timezone": "Europe/Berlin",
  "category": "Technik"
}
```

Weitere mögliche Einträge: `main_url` (Zentralinstanz), `username` und
`password` statt `login_token`, `service` statt `category`. Für geplante
Aufgaben oder Server können die Werte auch über Umgebungsvariablen kommen
(`CT_BASE_URL`, `CT_MAIN_URL`, `CT_LOGIN_TOKEN`, `CT_USERNAME`, `CT_PASSWORD`,
`CT_TIMEZONE`); sie haben Vorrang vor der Datei und werden nie gespeichert.

### 3.3 Erweiterung lokal starten

Dafür brauchen Sie den **Quelltext** und das Programm **Node.js**.

**Schritt 1 – Node.js installieren:** Unter <https://nodejs.org> die Version
**„LTS“** herunterladen (mindestens 22.12) und mit den Standardeinstellungen
installieren. Prüfen: neues Terminal öffnen und `node -v` eingeben – es muss
eine Versionsnummer wie `v22.…` oder `v24.…` erscheinen.

**Schritt 2 – Quelltext herunterladen:** DienstOverview benötigt eine
gemeinsame Bibliothek aus einem zweiten Projekt. Beide müssen **nebeneinander
in einem gemeinsamen Ordner** liegen, und die Bibliothek muss **`utilities`**
heißen:

```text
ChurchTools/                  ← beliebiger Ordner, z. B. in „Dokumente“
├── churchtools-DienstOverview/
└── utilities/
```

Ohne Git (einfachster Weg):

1. Ordner anlegen, z. B. `ChurchTools` in „Dokumente“.
2. <https://github.com/janmz/churchtools-DienstOverview> öffnen →
   grüner Knopf **„Code“** → **„Download ZIP“**. Die ZIP-Datei in den neuen
   Ordner entpacken. (Der entstandene Ordner heißt z. B.
   `churchtools-DienstOverview-main`; der Name ist egal.)
3. <https://github.com/janmz/churchtools-utilities> öffnen → **„Code“** →
   **„Download ZIP“**, ebenfalls in den Ordner entpacken und den entstandenen
   Ordner **in `utilities` umbenennen**.

Mit Git (im Terminal, im gewählten Ordner):

```bash
git clone https://github.com/janmz/churchtools-DienstOverview.git
git clone https://github.com/janmz/churchtools-utilities.git utilities
```

**Schritt 3 – Bausteine laden** (einmalig, braucht Internet, dauert einige
Minuten). Terminal im Ordner `utilities/ts` öffnen und eingeben:

```bash
npm ci
```

Danach Terminal im Ordner `churchtools-DienstOverview/extension` öffnen und
dort ebenfalls `npm ci` eingeben.

> **Meldungen über „vulnerabilities“:** `npm ci` installiert genau die im
> Projekt festgelegten Versionen. Wird nach deren Festlegung eine
> Sicherheitslücke bekannt, meldet npm das, unabhängig von der
> installierten Node.js-Version. Bitte **nicht** `npm audit fix` ausführen:
> Das ändert die Datei `package-lock.json` nur auf Ihrem Rechner (spätere
> Updates per `git pull` scheitern dann daran) und holt möglicherweise erst
> vor Stunden veröffentlichte, ungeprüfte Versionen. Die Lücken betreffen
> fast immer nur Entwicklungswerkzeuge, nicht die Erweiterung in ChurchTools;
> das Projekt prüft das wöchentlich und aktualisiert die Versionen im
> Repository. Haben Sie `npm audit fix` schon ausgeführt, vor dem nächsten
> `git pull` mit `git checkout -- package-lock.json` (in beiden Ordnern)
> zurücksetzen.

**Schritt 4 – Einstellungen:** Im Ordner `extension` die Datei
`.env.example` kopieren und die Kopie `.env` nennen. (Unter Windows zeigt der
Explorer Dateien mit Punkt am Anfang ggf. erst nach **Ansicht → Einblenden →
Ausgeblendete Elemente**.) Öffnen Sie `.env` mit einem Texteditor
(z. B. Editor/Notepad) und tragen Sie ein:

- **Für Beispieldaten:** eine Zeile `VITE_MOCK=1` hinzufügen. Sonst nichts.
- **Für echte Daten:**
  - `VITE_BASE_URL=` die Adresse Ihrer ChurchTools-Instanz, unter der die
    Dienste liegen;
  - **entweder** `CT_LOGIN_TOKEN=` Ihren Login-Token (empfohlen, siehe
    [3.2](#32-kommandozeilenprogramm-einrichten)) **oder** `CT_USERNAME=` und
    `CT_PASSWORD=`;
  - nur falls die Anmeldung über eine andere Instanz läuft: `CT_MAIN_URL=`
    deren Adresse (dann mit Benutzername/Passwort, denn ein Login-Token gilt
    nur für die Instanz, für die er erzeugt wurde).

Die Datei `.env` enthält Ihre Zugangsdaten: nicht weitergeben und nach dem
Ausprobieren ggf. löschen.

**Schritt 5 – Starten:** Terminal im Ordner `extension` öffnen und eingeben:

```bash
npm run dev
```

Dann im Browser <http://localhost:5173/ccm/dienstoverview/> öffnen. Beenden
mit <kbd>Strg</kbd>+<kbd>C</kbd> im Terminal.

**Platzbedarf:** Node.js ca. 100 MB, Quelltext ca. 2 MB, die in Schritt 3
geladenen Bausteine ca. 200 MB (je ca. 90 MB in `utilities/ts` und
`extension`), Zwischenspeicher von npm ca. 100–200 MB – zusammen rund
**0,5 GB**.

### 3.4 Erweiterung in ChurchTools installieren

Dafür brauchen Sie **Administrationsrechte** in ChurchTools.

1. Die Datei `dienstoverview-<Version>.zip` aus dem neuesten Release
   herunterladen ([3.1](#31-herunterladen)). **Nicht entpacken** – ChurchTools
   erwartet die ZIP-Datei.
2. In ChurchTools **Administration → Erweiterungen → Erweiterung hochladen**
   wählen und die ZIP-Datei hochladen. Als Schlüssel `dienstoverview`
   angeben, falls danach gefragt wird.
3. In der Rechteverwaltung von ChurchTools festlegen, wer die Erweiterung
   sehen darf.
4. Fertig: Die Ansicht ist unter `https://<ihre-instanz>/ccm/dienstoverview/`
   erreichbar.

Für ein **Update** einfach die neuere ZIP-Datei auf dieselbe Weise hochladen.

Die Erweiterung lässt sich auch selbst bauen (z. B. nach eigenen Änderungen):
Schritte 1–3 aus [3.3](#33-erweiterung-lokal-starten) ausführen, dann im
Ordner `extension` `npm run deploy` eingeben. Die ZIP-Datei liegt danach in
`extension/releases/` (ältere Pakete dort werden entfernt). Fertige Pakete
hängen an jedem [Release](https://github.com/janmz/churchtools-DienstOverview/releases).
Beispieldaten (`VITE_MOCK=1`) gibt es nur bei `npm run dev`, nie im Paket.

### 3.5 Kommandozeilenprogramm selbst bauen (optional)

Nur nötig, wenn Sie den Quelltext ändern möchten oder es für Ihr System kein
fertiges Programm gibt.

1. **Go installieren:** unter <https://go.dev/dl/> das Installationsprogramm
   für Ihr System herunterladen (mindestens Go 1.25) und ausführen. Prüfen:
   neues Terminal öffnen, `go version` eingeben.
2. **Quelltext herunterladen:** wie in [3.3](#33-erweiterung-lokal-starten),
   Schritt 2 (beide Projekte nebeneinander, Bibliothek als `utilities`).
3. **Bauen:** Terminal im Ordner `churchtools-DienstOverview` öffnen und
   eingeben:

   ```bash
   go build -o dienstoverview.exe .    # Windows
   go build -o dienstoverview .        # macOS / Linux
   ```

   Beim ersten Mal lädt Go benötigte Bausteine aus dem Internet; das dauert
   etwas.
4. Das Programm `dienstoverview(.exe)` liegt danach im selben Ordner.
   Einrichten wie in [3.2](#32-kommandozeilenprogramm-einrichten).

**Platzbedarf:** Go ca. 250–300 MB, geladene Bausteine ca. 50–100 MB,
Zwischenspeicher des Compilers ca. 100–200 MB, Quelltext ca. 2 MB, fertiges
Programm ca. 16 MB – zusammen rund **0,5–0,6 GB**.

Für Entwicklerinnen und Entwickler: `bash scripts/ci.sh` (bzw.
`scripts/ci.ps1`) führt alle Prüfungen wie die CI aus; siehe auch
[CONTRIBUTING.de.md](CONTRIBUTING.de.md) und [TESTING.de.md](TESTING.de.md).

---

## 4. Datenschutz

- Ansicht und Exporte enthalten **Namen von Mitarbeitenden**. Exportdateien
  werden nur für Ihr eigenes Benutzerkonto lesbar angelegt. Geben Sie sie nur
  an Personen weiter, die sie sehen dürfen.
- Für **öffentliche Aushänge** `--no-names` verwenden: Dann enthält die Datei
  nur Termine und offene Plätze, keine Namen.
- DienstOverview zeigt nur, was das angemeldete Konto in ChurchTools ohnehin
  sehen darf, und **tritt keinen Gruppen bei**, um mehr Rechte zu bekommen.
- Die **Erweiterung** verwendet die bestehende ChurchTools-Anmeldung und
  speichert keine Zugangsdaten; im Browser merkt sie sich nur die
  Ansichtseinstellungen, keine Personendaten.
- Das **Kommandozeilenprogramm** speichert Zugangsdaten verschlüsselt und an
  diesen Computer gebunden in `config.json`.
- Beim **lokalen Start** der Erweiterung stehen die Zugangsdaten unverschlüsselt
  in `extension/.env` und bleiben auf Ihrem Computer; der Browser bekommt sie
  nicht zu sehen. Der lokale Server ist nur von Ihrem eigenen Computer aus
  erreichbar.
- Es werden keine Daten an Dritte übertragen – nur zwischen Ihrem Computer
  bzw. Browser und Ihrer ChurchTools-Instanz.

---

## 5. Hinweise

- **Links zum Termin:** Der Link in die Dienstplanung
  (`?q=churchservice&id=<Termin-ID>`) folgt dem bekannten Aufbau von
  ChurchTools, ist dort aber nicht offiziell dokumentiert. Ändert ChurchTools
  ihn, lässt er sich beim Kommandozeilenprogramm mit `--event-url` anpassen.
- **Zeitzonen:** ChurchTools wertet Datumsgrenzen in der Zeitzone des Servers
  aus. DienstOverview lädt deshalb je einen Tag mehr und filtert selbst nach
  dem lokalen Datum – so fehlen keine Termine am Rand des Zeitraums.
- **Nur lesen auf der Kommandozeile:** Personen einteilen kann nur die
  Erweiterung.
- **Nebeninstanzen:** Bei ChurchTools-Verbünden mit zentraler Anmeldung ist
  `base_url` bzw. `VITE_BASE_URL` immer die Instanz, in der die Dienste liegen
  (die Adresse, unter der die Erweiterung läuft), und `main_url` bzw.
  `CT_MAIN_URL` die Instanz, an der man sich anmeldet.
- **Fehler melden / mitmachen:** siehe [CONTRIBUTING.de.md](CONTRIBUTING.de.md);
  Sicherheitslücken bitte vertraulich wie in [SECURITY.de.md](SECURITY.de.md)
  beschrieben melden.
- Der gemeinsame Code liegt in der Bibliothek
  [churchtools-utilities](https://github.com/janmz/churchtools-utilities)
  (Go und TypeScript).

---

## 6. Lizenz

MIT mit Namensnennung, Donationware – siehe [LICENSE](LICENSE). Wenn Ihnen das
Projekt hilft, freut sich die CFI Kinderhilfe über eine Spende:
<https://cfi-kinderhilfe.de/?q=VAYADIENST>
