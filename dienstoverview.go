package main

/*
 * Description: DienstOverview – Dienstübersicht für ChurchTools-Multisite
 *
 * Übersicht der Dienste einer Dienstkategorie über alle
 * Predigtorte (Standorte) einer Multisite-Instanz von ChurchTools, mit
 * deutlicher Markierung offener Positionen.
 *
 * Das Projekt besteht aus zwei Teilen:
 *   - extension/: ChurchTools-Erweiterung (läuft in ChurchTools, Kalenderansicht)
 *   - dieses Go-Programm: Kommandozeile für Exporte (HTML, CSV, iCal, Text),
 *     z. B. für Aushänge, E-Mails oder geplante Aufgaben.
 * Gemeinsamer Code liegt in ../utilities (github.com/janmz/churchtools-utilities).
 *
 * Version: 1.0.4.29 (in version.go zu ändern)
 *
 * Author: Jan Neuhaus, VAYA Consulting, https://vaya-consulting.de/development
 *
 * Repository: https://github.com/janmz/churchtools-DienstOverview
 *
 * ChangeLog:
 * 18.12.26	1.0.4	Features: Mehr Tooltips und ausschluss von Personen, die nicht verfügbar sein können
 * 08.12.26	1.0.3	Fix: Vulnuarable includes and installation process
 * 08.12.26	1.0.2	Feature: Reworked README
 *  29.11.26	0.3.1	Security: Haertung Entwicklungsserver/Proxy, keine Instanzadresse im Build, Abhaengigkeiten
 *  29.11.26	0.3.0	Feature: Dienste einteilen (geteilter Bildschirm, Personen per Drag & Drop anfragen)
 *  29.11.26	0.2.2	Feature: Entwicklungs-Proxy mit Anmeldung an Nebeninstanzen über die Hauptinstanz (OAuth)
 *  29.11.26	0.2.1	Fix: verständliche Ladefehler, Proxy meldet falsche Instanz-Adresse
 *  29.11.26	0.2.1	Feature: Entwicklungs-Proxy, Erweiterung mit echten Daten ohne Installation/Admin testen
 *  28.11.26	0.2.0	Feature: Auswahl nach Dienst (gleiches erstes Wort, z. B. Predigt A/B) neben Dienstkategorie
 *  28.11.26	0.1.0	Modulpfad github.com/janmz/churchtools-DienstOverview (wie das Repository)
 *  28.11.26	0.1.0	Beispiele und Testdaten nur mit neutralen Platzhaltern
 *  28.11.26	0.1.0	Fix: base_url wird auch ohne Zugangsdaten normalisiert
 *  28.11.26	0.1.0	Erste Version: Extension mit Monats-/Listenansicht, CLI mit Export
 *
 * (c)2026 Jan Neuhaus, VAYA Consulting
 */

import (
	"fmt"
	"os"

	"github.com/janmz/churchtools-DienstOverview/cmd"
	"github.com/janmz/churchtools-utilities/textnorm"
)

func main() {
	if err := cmd.Execute(fmt.Sprintf("%s (%s)", Version, BuildTime)); err != nil {
		// Errors may quote server text: no control sequences.
		fmt.Fprintf(os.Stderr, "\n%s\n", textnorm.Printable(err.Error()))
		os.Exit(1)
	}
}
