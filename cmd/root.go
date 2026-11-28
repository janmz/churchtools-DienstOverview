// Package cmd contains the Cobra commands of the DienstOverview CLI. User
// facing text is German; prompts and hints go to stderr because stdout may
// carry export data (export -o -).
package cmd

import (
	"github.com/janmz/churchtools-utilities/ctcli"
	"github.com/spf13/cobra"
)

var configPath string

var rootCmd = &cobra.Command{
	Use:   "dienstoverview",
	Short: "Dienstübersicht einer Dienstkategorie oder eines Dienstes über alle Standorte",
	Long: `DienstOverview zeigt alle Dienste einer Dienstkategorie (gleichnamige
Dienstgruppen, z. B. "Technik") oder eines Dienstes (gleiches erstes Wort, z. B.
"Predigt" für "Predigt A", "Predigt B") über alle Standorte/Predigtorte einer
ChurchTools-Multisite-Instanz und markiert offene Positionen deutlich.

Die Kalenderansicht läuft als ChurchTools-Erweiterung (Ordner extension/).
Diese Kommandozeile erzeugt Exporte (Text, CSV, HTML, iCal), z. B. für Aushänge
oder geplante Aufgaben.

Ersteinrichtung: 'setup init', danach 'list categories' bzw. 'list services'
und 'export'.`,
	Version: "undefined",
}

var app = &ctcli.App{Root: rootCmd}

// Execute runs the root command.
func Execute(versionString string) error {
	rootCmd.Version = versionString
	app.Configure()
	stop := ctcli.InstallInterruptHandler("Abbruch angefordert – laufender Schritt wird beendet (erneut Strg+C beendet sofort).")
	defer stop()
	return app.Finalize(rootCmd.Execute())
}

func init() {
	rootCmd.PersistentFlags().StringVarP(&configPath, "config", "c", "config.json", "Pfad zur Konfigurationsdatei")
	rootCmd.AddCommand(setupCmd, whoamiCmd, listCmd, exportCmd)
}
