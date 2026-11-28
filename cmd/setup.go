package cmd

import (
	"fmt"
	"os"
	"strings"

	"github.com/janmz/churchtools-DienstOverview/internal/config"
	"github.com/janmz/churchtools-DienstOverview/internal/overview"
	"github.com/janmz/churchtools-utilities/ctapi"
	"github.com/janmz/churchtools-utilities/ctcli"
	"github.com/janmz/churchtools-utilities/ctconfig"
	"github.com/janmz/churchtools-utilities/textnorm"
	"github.com/spf13/cobra"
)

var setupCmd = &cobra.Command{
	Use:   "setup",
	Short: "Konfiguration anlegen oder prüfen",
	Args:  ctcli.NoSubcommandArgs,
	RunE:  ctcli.SubcommandRequired,
}

var setupInitCmd = &cobra.Command{
	Use:   "init",
	Short: "Instanz, Anmeldung und Standardkategorie interaktiv einrichten",
	Args:  ctcli.NoSubcommandArgs,
	RunE:  func(*cobra.Command, []string) error { return runSetupInit() },
}

var setupTestCmd = &cobra.Command{
	Use:   "test",
	Short: "Anmeldung und Lesezugriff auf die Dienstplanung prüfen",
	Args:  ctcli.NoSubcommandArgs,
	RunE:  func(cmd *cobra.Command, _ []string) error { return runSetupTest(cmd) },
}

func init() {
	setupCmd.AddCommand(setupInitCmd, setupTestCmd)
}

// askDefault asks for a value; an empty answer keeps current.
func askDefault(prompt, current string) (string, error) {
	shown := ""
	if current != "" {
		shown = " [" + current + "]"
	}
	line, err := ctcli.ReadLine(prompt + shown + ": ")
	if err != nil {
		return "", err
	}
	if line = strings.TrimSpace(line); line != "" {
		return line, nil
	}
	return current, nil
}

func runSetupInit() error {
	// Load only the file: values from CT_* must never be written to disk.
	var cfg config.Config
	if config.Exists(configPath) {
		var err error
		if cfg, err = config.LoadFile(configPath); err != nil {
			return err
		}
	}

	instance, err := askDefault("ChurchTools-Instanz (Name oder URL)", cfg.BaseURL)
	if err != nil {
		return err
	}
	cfg.BaseURL = ctconfig.NormalizeBaseURL(instance)
	if err := ctconfig.ValidateInstanceURL("base_url", cfg.BaseURL); err != nil {
		return err
	}

	// A sub-instance names its central instance itself (OAuth); offer it,
	// but never use a host derived from the name.
	suggestion := cfg.MainURL
	if suggestion == "" {
		if discovered, err := ctapi.DiscoverMainInstanceURL(cfg.BaseURL); err == nil {
			suggestion = discovered
			fmt.Fprintf(os.Stderr, "Hinweis: %s meldet die Zentralinstanz %s.\n", cfg.BaseURL, discovered)
		}
	}
	mainURL, err := askDefault("Zentralinstanz für die Anmeldung (leer = keine, - = entfernen)", suggestion)
	if err != nil {
		return err
	}
	switch strings.TrimSpace(mainURL) {
	case "", "-":
		cfg.MainURL = ""
	default:
		cfg.MainURL = ctconfig.NormalizeBaseURL(mainURL)
	}

	method, err := askDefault("Anmeldung: (t)oken oder (p)asswort", "t")
	if err != nil {
		return err
	}
	if strings.HasPrefix(strings.ToLower(method), "p") {
		user, err := askDefault("Benutzername / E-Mail", cfg.Username)
		if err != nil {
			return err
		}
		pass, err := ctcli.ReadPassword("Passwort: ")
		if err != nil {
			return err
		}
		cfg.UsePassword(user, pass)
	} else {
		token, err := ctcli.ReadPassword("Login-Token (ChurchTools: Profil → Sicherheit → Login-Token): ")
		if err != nil {
			return err
		}
		cfg.UseLoginToken(token)
	}

	tz, err := askDefault("Zeitzone für Exporte", firstNonEmpty(cfg.Timezone, config.DefaultTimezone))
	if err != nil {
		return err
	}
	cfg.Timezone = tz
	if err := cfg.Validate(); err != nil {
		return err
	}

	client, err := connect(cfg)
	if err != nil {
		return fmt.Errorf("verbindungstest fehlgeschlagen: %w", err)
	}
	groups, err := client.ListServiceGroups()
	if err != nil {
		return fmt.Errorf("dienstgruppen nicht lesbar (Berechtigung für die Dienstplanung?): %w", err)
	}
	campuses, _ := client.ListCampuses()
	names := campusNames(campuses)
	// Default selection for export: a service category, or else a service.
	categories := overview.Categories(groups)
	if len(categories) > 0 {
		fmt.Fprintln(os.Stderr, "\nVerfügbare Dienstkategorien (gleichnamige Dienstgruppen):")
		printCategories(os.Stderr, categories, names)
		value, err := askDefault("Standardkategorie für export (Name oder ID, leer = keine)", cfg.Category)
		if err != nil {
			return err
		}
		if value != "" {
			cat, err := resolveCategory(categories, value, categoryKind)
			if err != nil {
				return err
			}
			value = cat.Name
		}
		cfg.Category = value
	}
	if cfg.Category != "" {
		cfg.Service = ""
	} else if err := askDefaultService(client, groups, names, &cfg); err != nil {
		return err
	}

	if err := config.Save(configPath, cfg); err != nil {
		return err
	}
	fmt.Fprintf(os.Stderr, "Konfiguration gespeichert (Zugangsdaten verschlüsselt): %s\n", configPath)
	return nil
}

// askDefaultService offers the services (merged by their first word) as the
// default selection for export when no default category was chosen.
func askDefaultService(client *ctapi.Client, groups []ctapi.ServiceGroup, campuses map[int]string, cfg *config.Config) error {
	services, err := client.ListServices()
	if err != nil {
		return fmt.Errorf("dienste nicht lesbar (Berechtigung für die Dienstplanung?): %w", err)
	}
	serviceCategories := overview.ServiceCategories(services, groups)
	if len(serviceCategories) == 0 {
		return nil
	}
	fmt.Fprintln(os.Stderr, "\nVerfügbare Dienste (gleiches erstes Wort, z. B. \"Predigt A\", \"Predigt B\" → \"Predigt\"):")
	printCategories(os.Stderr, serviceCategories, campuses)
	value, err := askDefault("Standarddienst für export (Name oder ID, leer = keiner)", cfg.Service)
	if err != nil {
		return err
	}
	if value != "" {
		cat, err := resolveCategory(serviceCategories, value, serviceKind)
		if err != nil {
			return err
		}
		value = cat.Name
	}
	cfg.Service = value
	return nil
}

func runSetupTest(cmd *cobra.Command) error {
	_, client, err := loadAndConnect()
	if err != nil {
		return fmt.Errorf("login fehlgeschlagen: %w", err)
	}
	user, err := client.WhoAmI()
	if err != nil {
		return err
	}
	out := cmd.OutOrStdout()
	fmt.Fprintf(out, "Verbindung OK: %s als %s %s\n", client.BaseURL(), textnorm.Printable(user.FirstName), textnorm.Printable(user.LastName))

	groups, err := client.ListServiceGroups()
	if err != nil {
		return fmt.Errorf("dienstgruppen nicht lesbar: %w", err)
	}
	campuses, err := client.ListCampuses()
	if err != nil {
		return fmt.Errorf("standorte nicht lesbar: %w", err)
	}
	fmt.Fprintf(out, "Sichtbar: %d Dienstkategorien, %d Standorte\n", len(overview.Categories(groups)), len(campuses))
	if _, err := client.ListCalendars(); err != nil {
		fmt.Fprintf(out, "Hinweis: Kalender nicht lesbar (%v) – Standorte werden aus den Termindaten bestimmt.\n", err)
	}
	return nil
}

func firstNonEmpty(values ...string) string {
	for _, v := range values {
		if strings.TrimSpace(v) != "" {
			return v
		}
	}
	return ""
}
