package cmd

import (
	"bufio"
	"fmt"
	"io"
	"os"
	"strings"
	"time"

	"github.com/janmz/churchtools-DienstOverview/internal/config"
	"github.com/janmz/churchtools-DienstOverview/internal/overview"
	"github.com/janmz/churchtools-DienstOverview/internal/render"
	"github.com/janmz/churchtools-utilities/ctapi"
	"github.com/janmz/churchtools-utilities/ctcli"
	"github.com/janmz/churchtools-utilities/fileacl"
	"github.com/spf13/cobra"
)

var exportOpts struct {
	category string
	service  string
	from     string
	to       string
	months   int
	campuses []string
	onlyOpen bool
	noNames  bool
	format   string
	output   string
	force    bool
	eventURL string
}

var exportCmd = &cobra.Command{
	Use:   "export",
	Short: "Dienstübersicht einer Kategorie exportieren (Text, CSV, HTML, iCal)",
	Long: `Exportiert alle Termine mit Diensten der gewählten Auswahl über alle
Standorte:
  -k/--category  Dienstkategorie: gleichnamige Dienstgruppen aller Standorte
  -d/--service   Dienst: alle Dienste mit gleichem ersten Wort, z. B. "Predigt"
                 für "Predigt A", "Predigt Standort B"
Offene Positionen werden markiert (Text: "OFFEN", HTML: rot,
iCal: "n offen" im Titel); angefragte, noch nicht zugesagte Plätze gelten als
"angefragt".

Das Format ergibt sich aus --format oder der Dateiendung von --output
(.html, .csv, .ics; sonst Text).`,
	Example: `  dienstoverview export -k Technik
  dienstoverview export -k Technik --months 2 -o technik.html
  dienstoverview export -k 12 --only-open --no-names -o offen.html
  dienstoverview export -d Predigt -o predigt.html
  dienstoverview export -k Musik --campus "Standort A" --campus "Standort B" -o musik.ics`,
	Args: ctcli.NoSubcommandArgs,
	RunE: runExport,
}

func init() {
	f := exportCmd.Flags()
	f.StringVarP(&exportOpts.category, "category", "k", "", "Dienstkategorie: Name oder ID (Standard: \"category\" aus der Konfiguration)")
	f.StringVarP(&exportOpts.service, "service", "d", "", "Dienst (erstes Wort des Dienstnamens): Name oder ID (Standard: \"service\" aus der Konfiguration)")
	exportCmd.MarkFlagsMutuallyExclusive("category", "service")
	f.StringVar(&exportOpts.from, "from", "", "Erster Tag (JJJJ-MM-TT oder TT.MM.JJJJ, Standard: heute)")
	f.StringVar(&exportOpts.to, "to", "", "Letzter Tag (Standard: --from plus --months)")
	f.IntVar(&exportOpts.months, "months", config.DefaultMonths, fmt.Sprintf("Zeitraum in Monaten, wenn --to fehlt (1–%d)", config.MaxMonths))
	f.StringArrayVar(&exportOpts.campuses, "campus", nil, "Nur diese Standorte (Name oder ID, mehrfach möglich)")
	f.BoolVar(&exportOpts.onlyOpen, "only-open", false, "Nur Termine mit offenen Positionen")
	f.BoolVar(&exportOpts.noNames, "no-names", false, "Keine Personennamen ausgeben (z. B. für öffentliche Aushänge)")
	f.StringVar(&exportOpts.format, "format", "", "Ausgabeformat: text, csv, html, ics")
	f.StringVarP(&exportOpts.output, "output", "o", "-", "Ausgabedatei (- = Standardausgabe)")
	f.BoolVar(&exportOpts.force, "force", false, "Vorhandene Ausgabedatei überschreiben")
	f.StringVar(&exportOpts.eventURL, "event-url", render.DefaultEventURLTemplate, "Link-Vorlage zum Termin ({base}, {id}; leer = keine Links)")
}

func runExport(cmd *cobra.Command, _ []string) error {
	if err := ctcli.ValidatePathFlag(cmd, "--output", exportOpts.output); err != nil {
		return err
	}
	format, err := render.ParseFormat(exportOpts.format, exportOpts.output)
	if err != nil {
		return ctcli.UsageErrorf(cmd, "%s", err.Error())
	}
	if exportOpts.months < 1 || exportOpts.months > config.MaxMonths {
		return ctcli.UsageErrorf(cmd, "--months muss zwischen 1 und %d liegen", config.MaxMonths)
	}
	if exportOpts.output != "-" && !exportOpts.force && config.Exists(exportOpts.output) {
		return fmt.Errorf("%s existiert bereits – --force zum Überschreiben", exportOpts.output)
	}

	cfg, err := loadConfig()
	if err != nil {
		return err
	}
	loc, err := cfg.Location()
	if err != nil {
		return err
	}
	from, to, err := exportRange(loc, time.Now())
	if err != nil {
		return ctcli.UsageErrorf(cmd, "%s", err.Error())
	}
	byService, selection := exportSelection(cfg)
	if err := ctcli.RequireNonEmptyFlag(cmd, "--category (-k) oder --service (-d)", selection); err != nil {
		return err
	}

	client, err := connect(cfg)
	if err != nil {
		return err
	}
	data, groups, err := loadOverviewData(client, from, to)
	if err != nil {
		return err
	}
	var category overview.Category
	if byService {
		category, err = resolveCategory(overview.ServiceCategories(data.Services, groups), selection, serviceKind)
	} else {
		category, err = resolveCategory(overview.Categories(groups), selection, categoryKind)
	}
	if err != nil {
		return err
	}
	campusIDs, err := resolveCampuses(data.Campuses, exportOpts.campuses)
	if err != nil {
		return err
	}

	events := overview.Build(data, category, overview.Options{
		CampusIDs: campusIDs, OnlyOpen: exportOpts.onlyOpen, HideNames: exportOpts.noNames,
		From: from, To: to, Location: loc,
	})
	report := render.Report{
		Category: category.Name, From: from, To: to, Location: loc, Events: events,
		BaseURL: client.BaseURL(), Generated: time.Now(),
		EventURL: render.EventURLFunc(client.BaseURL(), exportOpts.eventURL),
	}
	if err := writeReport(cmd.OutOrStdout(), format, report); err != nil {
		return err
	}
	total := overview.Totals(events)
	fmt.Fprintf(os.Stderr, "%d Termine, %d offene Positionen, %d angefragt.\n", len(events), total.Open, total.Requested)
	return nil
}

// exportRange computes the local date range from --from/--to/--months.
func exportRange(loc *time.Location, now time.Time) (time.Time, time.Time, error) {
	local := now.In(loc)
	from := time.Date(local.Year(), local.Month(), local.Day(), 0, 0, 0, 0, loc)
	if exportOpts.from != "" {
		parsed, err := render.ParseDate(exportOpts.from, loc)
		if err != nil {
			return from, from, err
		}
		from = parsed
	}
	to := from.AddDate(0, exportOpts.months, -1)
	if exportOpts.to != "" {
		parsed, err := render.ParseDate(exportOpts.to, loc)
		if err != nil {
			return from, to, err
		}
		to = parsed
	}
	if to.Before(from) {
		return from, to, fmt.Errorf("--to liegt vor --from")
	}
	if to.After(from.AddDate(0, config.MaxMonths, 0)) {
		return from, to, fmt.Errorf("zeitraum zu lang: höchstens %d Monate", config.MaxMonths)
	}
	return from, to, nil
}

// exportSelection returns what to export: a service (true) or a service
// category (false), and the name or ID given. Flags win over the config
// (which holds at most one of category and service, see config.Validate).
func exportSelection(cfg config.Config) (byService bool, value string) {
	switch {
	case strings.TrimSpace(exportOpts.service) != "":
		return true, exportOpts.service
	case strings.TrimSpace(exportOpts.category) != "":
		return false, exportOpts.category
	case strings.TrimSpace(cfg.Service) != "":
		return true, cfg.Service
	default:
		return false, cfg.Category
	}
}

// loadOverviewData loads everything needed for an overview. Events are
// requested with one extra day on both sides, because ChurchTools interprets
// the dates in the server's time zone; Build filters by local date.
func loadOverviewData(client *ctapi.Client, from, to time.Time) (overview.Data, []ctapi.ServiceGroup, error) {
	var data overview.Data
	groups, err := client.ListServiceGroups()
	if err != nil {
		return data, nil, err
	}
	if data.Services, err = client.ListServices(); err != nil {
		return data, nil, err
	}
	if data.Campuses, err = client.ListCampuses(); err != nil {
		return data, nil, err
	}
	// Without calendar rights the campus comes from the event's calendar
	// attributes instead, so a 403 here is not fatal.
	if data.Calendars, err = client.ListCalendars(); err != nil {
		if !ctapi.IsForbidden(err) {
			return data, nil, err
		}
		fmt.Fprintln(os.Stderr, "Hinweis: Kalender nicht lesbar – Standorte werden aus den Termindaten bestimmt.")
	}
	if err := ctcli.Interrupted(); err != nil {
		return data, nil, err
	}
	data.Events, err = client.ListEventsWithServices(from.AddDate(0, 0, -1), to.AddDate(0, 0, 1), false)
	return data, groups, err
}

func resolveCampuses(campuses []ctapi.Campus, values []string) ([]int, error) {
	if len(values) == 0 {
		return nil, nil
	}
	items := []ctcli.NamedItem{{ID: overview.NoCampusID, Name: overview.NoCampusName}}
	for _, c := range campuses {
		items = append(items, ctcli.NamedItem{ID: c.ID, Name: c.Name})
	}
	ids := make([]int, 0, len(values))
	for _, value := range values {
		if value == "0" {
			ids = append(ids, overview.NoCampusID)
			continue
		}
		id, err := ctcli.ResolveNamedItem(campusKind, items, value)
		if err != nil {
			return nil, err
		}
		ids = append(ids, id)
	}
	return ids, nil
}

// writeReport writes to stdout or atomically to an owner-only file (exports
// may contain person names).
func writeReport(stdout io.Writer, format render.Format, report render.Report) error {
	if exportOpts.output == "-" {
		bw := bufio.NewWriter(stdout)
		if err := render.Write(bw, format, report); err != nil {
			return err
		}
		return bw.Flush()
	}
	if err := fileacl.WriteAtomic(exportOpts.output, func(w io.Writer) error {
		return render.Write(w, format, report)
	}); err != nil {
		return fmt.Errorf("%s schreiben: %w", exportOpts.output, err)
	}
	fmt.Fprintf(os.Stderr, "Gespeichert: %s\n", exportOpts.output)
	return nil
}
