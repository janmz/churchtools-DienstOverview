// Package render writes a service overview as text, CSV, HTML or iCalendar.
// All formats mark open positions explicitly; person names are only present
// when the overview was built with them.
package render

import (
	"encoding/csv"
	"fmt"
	"io"
	"strconv"
	"strings"
	"time"

	"github.com/janmz/churchtools-DienstOverview/internal/overview"
	"github.com/janmz/churchtools-utilities/csvutil"
	"github.com/janmz/churchtools-utilities/ctapi"
	"github.com/janmz/churchtools-utilities/textnorm"
)

// Format is an output format.
type Format string

const (
	FormatText Format = "text"
	FormatCSV  Format = "csv"
	FormatHTML Format = "html"
	FormatICS  Format = "ics"
)

// Formats lists the accepted --format values.
var Formats = []Format{FormatText, FormatCSV, FormatHTML, FormatICS}

// ParseFormat accepts a format name; an empty value is derived from the
// file extension of output (text for stdout).
func ParseFormat(value, output string) (Format, error) {
	value = strings.ToLower(strings.TrimSpace(value))
	if value == "" {
		switch {
		case strings.HasSuffix(strings.ToLower(output), ".html"), strings.HasSuffix(strings.ToLower(output), ".htm"):
			return FormatHTML, nil
		case strings.HasSuffix(strings.ToLower(output), ".csv"):
			return FormatCSV, nil
		case strings.HasSuffix(strings.ToLower(output), ".ics"):
			return FormatICS, nil
		default:
			return FormatText, nil
		}
	}
	for _, f := range Formats {
		if string(f) == value {
			return f, nil
		}
	}
	return "", fmt.Errorf("unbekanntes Format %q (erlaubt: text, csv, html, ics)", value)
}

// Report is the input of all renderers.
type Report struct {
	Category  string
	From, To  time.Time
	Location  *time.Location
	Events    []overview.EventOverview
	BaseURL   string
	Generated time.Time
	// EventURL builds the link to an event in ChurchTools ("" for none).
	EventURL func(eventID int) string
}

// Write renders the report in format f.
func Write(w io.Writer, f Format, r Report) error {
	if r.Location == nil {
		r.Location = time.Local
	}
	switch f {
	case FormatText:
		return writeText(w, r)
	case FormatCSV:
		return writeCSV(w, r)
	case FormatHTML:
		return writeHTML(w, r)
	case FormatICS:
		return writeICS(w, r)
	default:
		return fmt.Errorf("unbekanntes Format %q", f)
	}
}

// StateLabel is the German label of a slot state.
func StateLabel(state ctapi.SlotState) string {
	switch state {
	case ctapi.SlotOpen:
		return "OFFEN"
	case ctapi.SlotRequested:
		return "angefragt"
	default:
		return "zugesagt"
	}
}

func slotText(slot overview.Slot) string {
	if slot.State == ctapi.SlotOpen {
		return "OFFEN"
	}
	name := textnorm.Printable(slot.Name)
	if name == "" {
		name = "besetzt"
	}
	if slot.State == ctapi.SlotRequested {
		return name + " (angefragt)"
	}
	return name
}

var weekdaysDE = [...]string{"So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"}

func formatDay(t time.Time) string {
	return fmt.Sprintf("%s %s", weekdaysDE[t.Weekday()], t.Format("02.01.2006"))
}

func writeText(w io.Writer, r Report) error {
	total := overview.Totals(r.Events)
	fmt.Fprintf(w, "Dienstübersicht %s, %s – %s\n", textnorm.Printable(r.Category), r.From.Format("02.01.2006"), r.To.Format("02.01.2006"))
	fmt.Fprintf(w, "%d Termine, %d offen, %d angefragt, %d zugesagt\n", len(r.Events), total.Open, total.Requested, total.Confirmed)
	for _, ev := range r.Events {
		start := ev.Start.In(r.Location)
		marker := "  "
		if ev.Counts.Open > 0 {
			marker = "! "
		}
		fmt.Fprintf(w, "\n%s%s %s  %s  [%s]\n", marker, formatDay(start), start.Format("15:04"),
			textnorm.Printable(ev.Name), textnorm.Printable(ev.Campus.Name))
		for _, svc := range ev.Services {
			parts := make([]string, len(svc.Slots))
			for i, slot := range svc.Slots {
				parts[i] = slotText(slot)
			}
			fmt.Fprintf(w, "    %-20s %s\n", textnorm.Printable(svc.Name)+":", strings.Join(parts, ", "))
		}
	}
	return nil
}

// utf8BOM lets spreadsheet programs detect UTF-8 in CSV files.
const utf8BOM = "\ufeff"

func writeCSV(w io.Writer, r Report) error {
	// BOM so spreadsheet programs detect UTF-8; semicolon for German Excel.
	if _, err := io.WriteString(w, utf8BOM); err != nil {
		return err
	}
	cw := csv.NewWriter(w)
	cw.Comma = ';'
	if err := cw.Write([]string{"Datum", "Uhrzeit", "Standort", "Termin", "Dienst", "Platz", "Status", "Person", "EventID"}); err != nil {
		return err
	}
	for _, ev := range r.Events {
		start := ev.Start.In(r.Location)
		for _, svc := range ev.Services {
			for i, slot := range svc.Slots {
				record := []string{
					start.Format("02.01.2006"), start.Format("15:04"), ev.Campus.Name, ev.Name,
					svc.Name, strconv.Itoa(i + 1), StateLabel(slot.State), slot.Name, strconv.Itoa(ev.EventID),
				}
				for j := range record {
					record[j] = csvutil.EscapeFormula(record[j])
				}
				if err := cw.Write(record); err != nil {
					return err
				}
			}
		}
	}
	cw.Flush()
	return cw.Error()
}
