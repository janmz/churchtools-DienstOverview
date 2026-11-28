package render

import (
	"bytes"
	"encoding/csv"
	"strings"
	"testing"
	"time"

	"github.com/janmz/churchtools-DienstOverview/internal/overview"
	"github.com/janmz/churchtools-utilities/ctapi"
)

func sampleReport() Report {
	berlin, _ := time.LoadLocation("Europe/Berlin")
	start := time.Date(2026, 12, 6, 9, 30, 0, 0, time.UTC)
	return Report{
		Category:  "Technik",
		From:      time.Date(2026, 12, 1, 0, 0, 0, 0, berlin),
		To:        time.Date(2026, 12, 31, 0, 0, 0, 0, berlin),
		Location:  berlin,
		BaseURL:   "https://gemeinde.church.tools",
		Generated: time.Date(2026, 11, 28, 10, 0, 0, 0, time.UTC),
		EventURL:  EventURLFunc("https://gemeinde.church.tools/", DefaultEventURLTemplate),
		Events: []overview.EventOverview{{
			EventID: 7, Name: "Gottesdienst; Advent, 2.", Start: start, End: start.Add(90 * time.Minute),
			Campus: overview.CampusRef{ID: 1, Name: "Standort A", Short: "A"},
			Services: []overview.ServiceSlots{
				{ServiceID: 3, Name: "Ton", Slots: []overview.Slot{{State: ctapi.SlotOpen}, {State: ctapi.SlotRequested, Name: "=Anna<b>"}}},
				{ServiceID: 4, Name: "Licht", Slots: []overview.Slot{{State: ctapi.SlotConfirmed, Name: "Bernd"}}},
			},
			Counts: overview.Counts{Open: 1, Requested: 1, Confirmed: 1},
		}},
	}
}

func render(t *testing.T, f Format) string {
	t.Helper()
	var buf bytes.Buffer
	if err := Write(&buf, f, sampleReport()); err != nil {
		t.Fatal(err)
	}
	return buf.String()
}

func TestParseFormat(t *testing.T) {
	cases := map[[2]string]Format{
		{"", "-"}:         FormatText,
		{"", "plan.HTML"}: FormatHTML,
		{"", "x.csv"}:     FormatCSV,
		{"", "x.ics"}:     FormatICS,
		{"ICS", "x.html"}: FormatICS,
	}
	for in, want := range cases {
		got, err := ParseFormat(in[0], in[1])
		if err != nil || got != want {
			t.Errorf("%v: %q, %v", in, got, err)
		}
	}
	if _, err := ParseFormat("pdf", ""); err == nil {
		t.Fatal("pdf accepted")
	}
}

func TestText(t *testing.T) {
	out := render(t, FormatText)
	for _, want := range []string{"1 Termine, 1 offen, 1 angefragt", "! So 06.12.2026 10:30", "[Standort A]", "OFFEN, =Anna<b> (angefragt)", "Bernd"} {
		if !strings.Contains(out, want) {
			t.Errorf("missing %q in:\n%s", want, out)
		}
	}
}

func TestCSVEscapesFormulasAndHasBOM(t *testing.T) {
	out := render(t, FormatCSV)
	if !strings.HasPrefix(out, utf8BOM) {
		t.Fatal("BOM missing")
	}
	r := csv.NewReader(strings.NewReader(strings.TrimPrefix(out, utf8BOM)))
	r.Comma = ';'
	rows, err := r.ReadAll()
	if err != nil {
		t.Fatal(err)
	}
	if len(rows) != 4 || rows[0][0] != "Datum" {
		t.Fatalf("rows = %v", rows)
	}
	if rows[1][6] != "OFFEN" || rows[2][7] != "'=Anna<b>" || rows[1][1] != "10:30" {
		t.Fatalf("rows = %v", rows)
	}
}

func TestHTMLEscapesAndMarksOpen(t *testing.T) {
	out := render(t, FormatHTML)
	for _, want := range []string{
		`class="event has-open"`, `<span class="slot open">OFFEN</span>`, `class="slot requested"`,
		"=Anna&lt;b&gt; (angefragt)", `href="https://gemeinde.church.tools/?q=churchservice&amp;id=7"`, "Sonntag, 06.12.2026",
	} {
		if !strings.Contains(out, want) {
			t.Errorf("missing %q", want)
		}
	}
	if strings.Contains(out, "<b>") {
		t.Fatal("unescaped person name")
	}
}

func TestICSEscapesFoldsAndUsesCRLF(t *testing.T) {
	out := render(t, FormatICS)
	if !strings.HasSuffix(out, "END:VCALENDAR\r\n") || strings.Contains(strings.ReplaceAll(out, "\r\n", ""), "\n") {
		t.Fatal("lines must end with CRLF only")
	}
	unfolded := strings.ReplaceAll(out, "\r\n ", "")
	for _, want := range []string{
		`SUMMARY:1 offen – Gottesdienst\; Advent\, 2. (A)`,
		"DTSTART:20261206T093000Z",
		"UID:dienstoverview-7@gemeinde.church.tools",
		`DESCRIPTION:Ton: OFFEN\, =Anna<b> (angefragt)\nLicht: Bernd`,
	} {
		if !strings.Contains(unfolded, want) {
			t.Errorf("missing %q in\n%s", want, unfolded)
		}
	}
	for _, line := range strings.Split(out, "\r\n") {
		if len(line) > 75 {
			t.Errorf("line longer than 75 octets: %q", line)
		}
	}
}

func TestFoldICSLineKeepsUTF8(t *testing.T) {
	line := "SUMMARY:" + strings.Repeat("ä", 60)
	folded := foldICSLine(line)
	for _, part := range strings.Split(folded, "\r\n") {
		if len(part) > 75 {
			t.Fatalf("part too long: %d", len(part))
		}
		if !strings.HasPrefix(part, "SUMMARY") && !strings.HasPrefix(part, " ") {
			t.Fatalf("continuation without space: %q", part)
		}
	}
	if strings.ReplaceAll(folded, "\r\n ", "") != line {
		t.Fatal("unfolding changed content")
	}
	if icsText("a\r\nb\x01c\\") != `a\nbc\\` {
		t.Fatalf("icsText = %q", icsText("a\r\nb\x01c\\"))
	}
}

func TestParseDateAndLinks(t *testing.T) {
	for _, in := range []string{"2026-12-24", "24.12.2026"} {
		got, err := ParseDate(in, time.UTC)
		if err != nil || got.Day() != 24 {
			t.Errorf("%q: %v %v", in, got, err)
		}
	}
	if _, err := ParseDate("24/12/2026", time.UTC); err == nil {
		t.Fatal("invalid date accepted")
	}
	if EventURLFunc("https://x", "") != nil {
		t.Fatal("empty template must disable links")
	}
}
