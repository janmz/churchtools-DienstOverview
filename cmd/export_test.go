package cmd

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/janmz/churchtools-DienstOverview/internal/config"
	"github.com/janmz/churchtools-DienstOverview/internal/overview"
)

func TestMain(m *testing.M) {
	config.SetTestEnvironment(os.TempDir())
	os.Exit(m.Run())
}

func resetExportOpts() {
	exportOpts.category, exportOpts.service, exportOpts.from, exportOpts.to = "", "", "", ""
	exportOpts.months = config.DefaultMonths
	exportOpts.campuses = nil
	exportOpts.onlyOpen, exportOpts.noNames, exportOpts.force = false, false, false
	exportOpts.format, exportOpts.output = "", "-"
}

func TestExportRange(t *testing.T) {
	defer resetExportOpts()
	berlin, _ := time.LoadLocation("Europe/Berlin")
	// 23:30 UTC on Nov 30 is Dec 1 in Berlin: "today" must be the local day.
	now := time.Date(2026, 11, 30, 23, 30, 0, 0, time.UTC)

	resetExportOpts()
	from, to, err := exportRange(berlin, now)
	if err != nil || from.Format(time.DateOnly) != "2026-12-01" || to.Format(time.DateOnly) != "2027-02-28" {
		t.Fatalf("default range = %s – %s, %v", from, to, err)
	}

	exportOpts.from, exportOpts.to = "24.12.2026", "2026-12-26"
	from, to, err = exportRange(berlin, now)
	if err != nil || from.Day() != 24 || to.Day() != 26 {
		t.Fatalf("explicit range = %s – %s, %v", from, to, err)
	}

	exportOpts.to = "2026-12-01"
	if _, _, err := exportRange(berlin, now); err == nil {
		t.Fatal("reversed range accepted")
	}
	exportOpts.to = "2028-01-01"
	if _, _, err := exportRange(berlin, now); err == nil {
		t.Fatal("too long range accepted")
	}
}

func TestResolveCategoryByNameOrAnyGroupID(t *testing.T) {
	cats := []overview.Category{
		{Name: "Technik", GroupIDs: []int{100, 200}},
		{Name: "Musik", GroupIDs: []int{300}},
	}
	for _, value := range []string{"technik", "100", "200", "Tech"} {
		cat, err := resolveCategory(cats, value, categoryKind)
		if err != nil || cat.Name != "Technik" {
			t.Errorf("%q: %+v, %v", value, cat, err)
		}
	}
	if _, err := resolveCategory(cats, "Küche", categoryKind); err == nil || !strings.Contains(err.Error(), "300 = Musik") {
		t.Fatalf("unknown category: %v", err)
	}
}

func TestResolveServiceByNameOrAnyServiceID(t *testing.T) {
	cats := []overview.Category{
		{Kind: overview.KindService, Name: "Predigt", GroupIDs: []int{1}, ServiceIDs: []int{11, 21}},
		{Kind: overview.KindService, Name: "Moderation", GroupIDs: []int{1}, ServiceIDs: []int{12}},
	}
	for _, value := range []string{"predigt", "11", "21", "Pred"} {
		cat, err := resolveCategory(cats, value, serviceKind)
		if err != nil || cat.Name != "Predigt" {
			t.Errorf("%q: %+v, %v", value, cat, err)
		}
	}
	// Group IDs do not select a service category.
	if _, err := resolveCategory(cats, "1", serviceKind); err == nil || !strings.Contains(err.Error(), "Dienst mit ID 1") {
		t.Fatalf("group id as service: %v", err)
	}
}

// TestExportEndToEnd runs the export command against a mock ChurchTools.
func TestExportEndToEnd(t *testing.T) {
	defer resetExportOpts()
	mux := http.NewServeMux()
	reply := func(path, body string) {
		mux.HandleFunc(path, func(w http.ResponseWriter, r *http.Request) { _, _ = w.Write([]byte(body)) })
	}
	mux.HandleFunc("/api/whoami", func(w http.ResponseWriter, r *http.Request) {
		_ = json.NewEncoder(w).Encode(map[string]any{"data": map[string]any{"id": 1}})
	})
	reply("/api/csrftoken", `{"data":"csrf"}`)
	reply("/api/servicegroups", `{"data":[{"id":100,"name":"Technik","campusId":1},{"id":200,"name":"Technik","campusId":2},
	 {"id":300,"name":"Verkündigung A","campusId":1},{"id":400,"name":"Verkündigung Ü","campusId":2}]}`)
	reply("/api/services", `{"data":[{"id":10,"name":"Ton","serviceGroupId":100},{"id":20,"name":"Ton","serviceGroupId":200},
	 {"id":30,"name":"Predigt A","serviceGroupId":300},{"id":40,"name":"Predigt Ü","serviceGroupId":400}]}`)
	reply("/api/campuses", `{"data":[{"id":1,"name":"Standort A"},{"id":2,"name":"Standort Ü"}]}`)
	mux.HandleFunc("/api/calendars", func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(http.StatusForbidden) })
	var eventsQuery string
	mux.HandleFunc("/api/events", func(w http.ResponseWriter, r *http.Request) {
		eventsQuery = r.URL.RawQuery
		_, _ = w.Write([]byte(`{"data":[
		 {"id":1,"name":"GD","startDate":"2026-12-06T09:30:00Z","endDate":"2026-12-06T11:00:00Z","calendar":{"domainIdentifier":"5","domainAttributes":{"campusName":"Standort A"}},
		  "eventServices":[{"serviceId":10,"isValid":true,"person":null,"name":null},{"serviceId":30,"isValid":true,"isAccepted":true,"person":{"title":"Cem","domainIdentifier":"9"}}]},
		 {"id":2,"name":"GD","startDate":"2026-12-06T09:30:00Z","endDate":"2026-12-06T11:00:00Z","calendar":{"domainIdentifier":"6","domainAttributes":{"campusName":"Standort Ü"}},
		  "eventServices":[{"serviceId":20,"isValid":true,"isAccepted":true,"person":{"title":"Bea","domainIdentifier":"8"}},{"serviceId":40,"isValid":true,"person":null,"name":null}]}]}`))
	})
	server := httptest.NewServer(mux)
	defer server.Close()

	dir := t.TempDir()
	configPath = filepath.Join(dir, "config.json")
	if err := config.Save(configPath, config.Config{BaseURL: server.URL, LoginTokenPassword: "tok", Category: "Technik"}); err != nil {
		t.Fatal(err)
	}
	resetExportOpts()
	exportOpts.from, exportOpts.to = "2026-12-01", "2026-12-31"
	exportOpts.output = filepath.Join(dir, "plan.html")
	if err := runExport(exportCmd, nil); err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(eventsQuery, "from=2026-11-30") || !strings.Contains(eventsQuery, "to=2027-01-01") {
		t.Fatalf("events query = %q (one extra day on both sides expected)", eventsQuery)
	}
	html, err := os.ReadFile(exportOpts.output)
	if err != nil {
		t.Fatal(err)
	}
	for _, want := range []string{"Dienstübersicht: Technik", "1 offen", "Standort A", "Standort Ü", "Bea"} {
		if !strings.Contains(string(html), want) {
			t.Errorf("missing %q", want)
		}
	}
	if strings.Contains(string(html), "Cem") || strings.Contains(string(html), "Predigt") {
		t.Error("services of other groups must not appear in the category export")
	}
	// A second export to the same file needs --force.
	if err := runExport(exportCmd, nil); err == nil || !strings.Contains(err.Error(), "--force") {
		t.Fatalf("overwrite without --force: %v", err)
	}

	// --service merges "Predigt A" and "Predigt Ü" from different groups.
	exportOpts.service = "predigt"
	exportOpts.output = filepath.Join(dir, "predigt.html")
	if err := runExport(exportCmd, nil); err != nil {
		t.Fatal(err)
	}
	html, err = os.ReadFile(exportOpts.output)
	if err != nil {
		t.Fatal(err)
	}
	for _, want := range []string{"Dienstübersicht: Predigt", "Predigt A", "Predigt Ü", "Cem", "1 offen"} {
		if !strings.Contains(string(html), want) {
			t.Errorf("service export: missing %q", want)
		}
	}
	if strings.Contains(string(html), "Bea") {
		t.Error("service export must not contain other services")
	}
}
