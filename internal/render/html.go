package render

import (
	"html/template"
	"io"
	"time"

	"github.com/janmz/churchtools-DienstOverview/internal/overview"
	"github.com/janmz/churchtools-utilities/ctapi"
)

// htmlDay groups the events of one local day.
type htmlDay struct {
	Label  string
	Events []htmlEvent
}

type htmlEvent struct {
	Time     string
	Name     string
	Campus   string
	URL      string
	HasOpen  bool
	Counts   overview.Counts
	Services []overview.ServiceSlots
}

type htmlData struct {
	Category  string
	Range     string
	Generated string
	Totals    overview.Counts
	Count     int
	Days      []htmlDay
}

var htmlFuncs = template.FuncMap{
	"stateClass": func(s ctapi.SlotState) string { return string(s) },
	"slotLabel":  slotText,
	"isOpen":     func(s ctapi.SlotState) bool { return s == ctapi.SlotOpen },
}

// The page is self-contained (no external fonts, scripts or images) so it
// can be mailed, printed or opened offline.
var htmlTemplate = template.Must(template.New("page").Funcs(htmlFuncs).Parse(`<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Dienstübersicht {{.Category}}</title>
<style>
:root { --open:#b91c1c; --open-bg:#fee2e2; --req:#92400e; --req-bg:#fef3c7; --ok:#166534; --line:#d1d5db; --muted:#6b7280; }
* { box-sizing: border-box; }
body { font: 14px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; margin: 0; padding: 16px; color: #111827; background: #fff; }
h1 { font-size: 1.4rem; margin: 0 0 4px; }
.meta { color: var(--muted); margin: 0 0 12px; }
.summary { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px; }
.pill { border-radius: 999px; padding: 2px 10px; font-weight: 600; min-width: 0; overflow-wrap: anywhere; }
.pill.open { background: var(--open-bg); color: var(--open); }
.pill.requested { background: var(--req-bg); color: var(--req); }
.pill.confirmed { background: #dcfce7; color: var(--ok); }
.day { margin: 0 0 16px; break-inside: avoid; }
.day h2 { font-size: 1rem; border-bottom: 2px solid var(--line); margin: 0 0 8px; padding-bottom: 2px; }
.event { border: 1px solid var(--line); border-left: 6px solid var(--ok); border-radius: 6px; padding: 8px 10px; margin: 0 0 8px; min-width: 0; overflow-wrap: anywhere; }
.event.has-open { border-left-color: var(--open); background: #fff7f7; }
.event header { display: flex; flex-wrap: wrap; gap: 4px 12px; align-items: baseline; }
.event .time { font-weight: 700; }
.event .campus { background: #e5e7eb; border-radius: 4px; padding: 0 6px; font-size: .85rem; }
.event a { color: inherit; }
.svc { display: grid; grid-template-columns: minmax(0, 10rem) minmax(0, 1fr); gap: 4px 8px; margin-top: 6px; }
.svc dt { color: var(--muted); min-width: 0; overflow-wrap: anywhere; }
.svc dd { margin: 0; display: flex; flex-wrap: wrap; gap: 4px; min-width: 0; }
.slot { border-radius: 4px; padding: 0 6px; min-width: 0; overflow-wrap: anywhere; }
.slot.open { background: var(--open); color: #fff; font-weight: 700; }
.slot.requested { background: var(--req-bg); color: var(--req); border: 1px dashed var(--req); }
.slot.confirmed { background: #f3f4f6; }
.empty { color: var(--muted); font-style: italic; }
@media (max-width: 480px) { .svc { grid-template-columns: minmax(0, 1fr); } }
@media print { body { padding: 0; } .event { break-inside: avoid; } .slot.open { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
</style>
</head>
<body>
<h1>Dienstübersicht: {{.Category}}</h1>
<p class="meta">{{.Range}} · erstellt {{.Generated}}</p>
<div class="summary">
<span class="pill open">{{.Totals.Open}} offen</span>
<span class="pill requested">{{.Totals.Requested}} angefragt</span>
<span class="pill confirmed">{{.Totals.Confirmed}} zugesagt</span>
<span class="pill">{{.Count}} Termine</span>
</div>
{{if not .Days}}<p class="empty">Keine Termine mit Diensten dieser Kategorie im Zeitraum.</p>{{end}}
{{range .Days}}<section class="day">
<h2>{{.Label}}</h2>
{{range .Events}}<article class="event{{if .HasOpen}} has-open{{end}}">
<header><span class="time">{{.Time}}</span>{{if .URL}}<a href="{{.URL}}">{{.Name}}</a>{{else}}<span>{{.Name}}</span>{{end}}<span class="campus">{{.Campus}}</span>{{if .HasOpen}}<strong style="color:var(--open)">{{.Counts.Open}} offen</strong>{{end}}</header>
<dl class="svc">{{range .Services}}<dt>{{.Name}}</dt><dd>{{range .Slots}}<span class="slot {{stateClass .State}}">{{slotLabel .}}</span>{{end}}</dd>{{end}}</dl>
</article>
{{end}}</section>
{{end}}</body>
</html>
`))

func writeHTML(w io.Writer, r Report) error {
	data := htmlData{
		Category:  r.Category,
		Range:     r.From.Format("02.01.2006") + " – " + r.To.Format("02.01.2006"),
		Generated: r.Generated.In(r.Location).Format("02.01.2006 15:04"),
		Totals:    overview.Totals(r.Events),
		Count:     len(r.Events),
	}
	var current string
	for _, ev := range r.Events {
		start := ev.Start.In(r.Location)
		label := longDay(start)
		if label != current {
			data.Days = append(data.Days, htmlDay{Label: label})
			current = label
		}
		day := &data.Days[len(data.Days)-1]
		item := htmlEvent{
			Time: start.Format("15:04"), Name: ev.Name, Campus: ev.Campus.Name,
			HasOpen: ev.Counts.Open > 0, Counts: ev.Counts, Services: ev.Services,
		}
		if r.EventURL != nil {
			item.URL = r.EventURL(ev.EventID)
		}
		day.Events = append(day.Events, item)
	}
	return htmlTemplate.Execute(w, data)
}

var weekdaysLongDE = [...]string{"Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"}

func longDay(t time.Time) string {
	return weekdaysLongDE[t.Weekday()] + ", " + t.Format("02.01.2006")
}
