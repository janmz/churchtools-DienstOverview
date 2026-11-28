package overview

import (
	"strconv"
	"testing"
	"time"

	"github.com/janmz/churchtools-utilities/ctapi"
)

func intPtr(v int) *int       { return &v }
func strPtr(v string) *string { return &v }

func testData() Data {
	campusA, campusU := 1, 2
	cal := func(id int) *ctapi.DomainObject {
		return &ctapi.DomainObject{DomainIdentifier: strconv.Itoa(id), DomainType: "calendar"}
	}
	person := func(name string) *ctapi.DomainObject { return &ctapi.DomainObject{Title: name, DomainIdentifier: "9"} }
	day := func(d, h int) time.Time { return time.Date(2026, 12, d, h, 0, 0, 0, time.UTC) }
	return Data{
		Services: []ctapi.Service{
			{ID: 10, Name: "Ton", ServiceGroupID: 100, SortKey: 2},
			{ID: 11, Name: "Licht", ServiceGroupID: 100, SortKey: 1},
			{ID: 12, Name: "Ton", ServiceGroupID: 200, SortKey: 1, HidePersonName: true},
			{ID: 13, Name: "Lobpreis", ServiceGroupID: 300},
		},
		Calendars: []ctapi.Calendar{{ID: 5, CampusID: &campusA}, {ID: 6, CampusID: &campusU}, {ID: 7}},
		Campuses:  []ctapi.Campus{{ID: 1, Name: "Standort A", Shorty: strPtr("A")}, {ID: 2, Name: "Standort Ü"}},
		Events: []ctapi.Event{
			{ID: 1, Name: "GD Standort Ü", StartDate: day(6, 9), Calendar: cal(6), EventServices: []ctapi.EventService{
				{ServiceID: 12, IsValid: true, Person: person("Bea"), IsAccepted: true},
				{ServiceID: 12, IsValid: true},
			}},
			{ID: 2, Name: "GD Standort A", StartDate: day(6, 9), Calendar: cal(5), EventServices: []ctapi.EventService{
				{ServiceID: 10, IsValid: true, Person: person("Anna")},
				{ServiceID: 11, IsValid: true, Name: strPtr("Gast"), IsAccepted: true},
				{ServiceID: 10, IsValid: false, Person: person("Alt"), IsAccepted: true},
				{ServiceID: 13, IsValid: true},
			}},
			{ID: 3, Name: "Nur Musik", StartDate: day(7, 9), Calendar: cal(5), EventServices: []ctapi.EventService{
				{ServiceID: 13, IsValid: true},
			}},
			{ID: 4, Name: "Abgesagt", StartDate: day(8, 9), Calendar: cal(5), IsCanceled: true, EventServices: []ctapi.EventService{
				{ServiceID: 10, IsValid: true},
			}},
			{ID: 5, Name: "Ohne Ort", StartDate: day(20, 9), Calendar: cal(7), EventServices: []ctapi.EventService{
				{ServiceID: 10, IsValid: true, Person: person("Carl"), IsAccepted: true},
			}},
		},
	}
}

func technik() Category {
	return Categories([]ctapi.ServiceGroup{
		{ID: 100, Name: "Technik", CampusID: intPtr(1), SortKey: 1},
		{ID: 200, Name: "technik", CampusID: intPtr(2), SortKey: 3},
		{ID: 300, Name: "Musik", SortKey: 2},
	})[0]
}

func TestCategoriesMergeByFoldedName(t *testing.T) {
	cats := Categories([]ctapi.ServiceGroup{
		{ID: 100, Name: "Technik", CampusID: intPtr(1), SortKey: 1},
		{ID: 300, Name: "Musik", SortKey: 2},
		{ID: 200, Name: "TECHNIK ", CampusID: intPtr(2), SortKey: 3},
	})
	if len(cats) != 2 || cats[0].Name != "Technik" || cats[1].Name != "Musik" {
		t.Fatalf("categories = %+v", cats)
	}
	if len(cats[0].GroupIDs) != 2 || cats[0].CampusIDs[0] != 1 || cats[0].CampusIDs[1] != 2 {
		t.Fatalf("technik = %+v", cats[0])
	}
	if cats[1].CampusIDs[0] != NoCampusID {
		t.Fatalf("musik campus = %v", cats[1].CampusIDs)
	}
}

func TestBuildAcrossCampuses(t *testing.T) {
	events := Build(testData(), technik(), Options{Location: time.UTC})
	if len(events) != 3 {
		t.Fatalf("events = %d, want 3 (music-only and cancelled dropped): %+v", len(events), events)
	}
	// Same start: sorted by campus name (Standort A before Standort Ü).
	campusA, campusU, none := events[0], events[1], events[2]
	if campusA.EventID != 2 || campusU.EventID != 1 || none.EventID != 5 {
		t.Fatalf("order = %d %d %d", campusA.EventID, campusU.EventID, none.EventID)
	}
	if campusA.Campus.Short != "A" || campusU.Campus.Name != "Standort Ü" || none.Campus.ID != NoCampusID {
		t.Fatalf("campuses = %+v / %+v / %+v", campusA.Campus, campusU.Campus, none.Campus)
	}
	// Services sorted by sortKey: Licht (1) before Ton (2); invalid record ignored.
	if campusA.Services[0].Name != "Licht" || campusA.Services[1].Name != "Ton" || len(campusA.Services[1].Slots) != 1 {
		t.Fatalf("campusA services = %+v", campusA.Services)
	}
	if campusA.Counts != (Counts{Requested: 1, Confirmed: 1}) {
		t.Fatalf("campusA counts = %+v", campusA.Counts)
	}
	if campusA.Services[1].Slots[0] != (Slot{State: ctapi.SlotRequested, Name: "Anna"}) {
		t.Fatalf("anna slot = %+v", campusA.Services[1].Slots[0])
	}
	// hidePersonName on the service hides names.
	if campusU.Services[0].Slots[0].Name != "" || campusU.Counts.Open != 1 {
		t.Fatalf("campusU = %+v", campusU)
	}
	total := Totals(events)
	if total != (Counts{Open: 1, Requested: 1, Confirmed: 3}) || total.Total() != 5 {
		t.Fatalf("totals = %+v", total)
	}
}

func TestBuildFilters(t *testing.T) {
	data := testData()
	if got := Build(data, technik(), Options{OnlyOpen: true}); len(got) != 1 || got[0].EventID != 1 {
		t.Fatalf("only open = %+v", got)
	}
	if got := Build(data, technik(), Options{CampusIDs: []int{1}}); len(got) != 1 || got[0].EventID != 2 {
		t.Fatalf("campus filter = %+v", got)
	}
	if got := Build(data, technik(), Options{CampusIDs: []int{NoCampusID}}); len(got) != 1 || got[0].EventID != 5 {
		t.Fatalf("no campus filter = %+v", got)
	}
	if got := Build(data, technik(), Options{HideNames: true}); got[0].Services[1].Slots[0].Name != "" {
		t.Fatalf("names not hidden: %+v", got[0].Services)
	}
	from := time.Date(2026, 12, 7, 0, 0, 0, 0, time.UTC)
	if got := Build(data, technik(), Options{From: from, Location: time.UTC}); len(got) != 1 || got[0].EventID != 5 {
		t.Fatalf("from filter = %+v", got)
	}
}

func TestBuildUsesLocalDateForRange(t *testing.T) {
	berlin, err := time.LoadLocation("Europe/Berlin")
	if err != nil {
		t.Fatal(err)
	}
	data := testData()
	// 23:30 UTC on Dec 5 is already Dec 6 in Berlin.
	data.Events[0].StartDate = time.Date(2026, 12, 5, 23, 30, 0, 0, time.UTC)
	day := time.Date(2026, 12, 6, 0, 0, 0, 0, berlin)
	got := Build(data, technik(), Options{From: day, To: day, Location: berlin})
	if len(got) != 2 {
		t.Fatalf("events on Dec 6 (Berlin) = %+v", got)
	}
}

func TestCampusResolverFallsBackToCalendarAttribute(t *testing.T) {
	resolve := NewCampusResolver(nil, []ctapi.Campus{{ID: 2, Name: "Standort Ü"}})
	ref := resolve(ctapi.Event{Calendar: &ctapi.DomainObject{DomainIdentifier: "99", DomainAttributes: map[string]any{"campusName": "standort ue"}}})
	if ref.ID != 2 {
		t.Fatalf("ref = %+v", ref)
	}
	ref = resolve(ctapi.Event{Calendar: &ctapi.DomainObject{DomainIdentifier: "99", DomainAttributes: map[string]any{"campusName": "Standort X"}}})
	if ref.ID != NoCampusID || ref.Name != "Standort X" {
		t.Fatalf("unknown name ref = %+v", ref)
	}
	if ref := resolve(ctapi.Event{}); ref.Name != NoCampusName {
		t.Fatalf("nil calendar ref = %+v", ref)
	}
}

func TestServicePrefix(t *testing.T) {
	cases := map[string]string{
		"Predigt A":               "Predigt",
		"  Predigt   Standort B ": "Predigt",
		"Predigt: A":              "Predigt",
		"Predigt-A":               "Predigt-A",
		"Moderation":              "Moderation",
		"   ":                     "",
	}
	for in, want := range cases {
		if got := ServicePrefix(in); got != want {
			t.Errorf("ServicePrefix(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestServiceCategoriesMergeFirstWordAcrossGroups(t *testing.T) {
	a, b := 1, 2
	groups := []ctapi.ServiceGroup{{ID: 1, Name: "Verkündigung A", CampusID: &a}, {ID: 2, Name: "Verkündigung B", CampusID: &b}}
	services := []ctapi.Service{
		{ID: 10, Name: "Predigt A", ServiceGroupID: 1, SortKey: 1},
		{ID: 11, Name: "Moderation A", ServiceGroupID: 1, SortKey: 2},
		{ID: 20, Name: "predigt Standort B", ServiceGroupID: 2, SortKey: 1},
		{ID: 30, Name: "Predigt X", ServiceGroupID: 99, SortKey: 1},
	}
	cats := ServiceCategories(services, groups)
	if len(cats) != 2 || cats[0].Key != "service:moderation" || cats[1].Key != "service:predigt" {
		t.Fatalf("categories = %+v", cats)
	}
	predigt := cats[1]
	if predigt.Kind != KindService || predigt.Name != "Predigt" ||
		len(predigt.ServiceIDs) != 3 || len(predigt.GroupIDs) != 3 || len(predigt.CampusIDs) != 2 {
		t.Fatalf("predigt = %+v", predigt)
	}

	// Build keeps only the selected services, from all groups.
	data := Data{
		Services:  services,
		Campuses:  []ctapi.Campus{{ID: 1, Name: "Standort A"}, {ID: 2, Name: "Standort B"}},
		Calendars: []ctapi.Calendar{{ID: 5, CampusID: &a}, {ID: 6, CampusID: &b}},
		Events: []ctapi.Event{
			{ID: 1, Name: "GD", StartDate: time.Date(2026, 12, 6, 9, 0, 0, 0, time.UTC), Calendar: &ctapi.DomainObject{DomainIdentifier: "5"},
				EventServices: []ctapi.EventService{{ServiceID: 10, IsValid: true}, {ServiceID: 11, IsValid: true}}},
			{ID: 2, Name: "GD", StartDate: time.Date(2026, 12, 6, 11, 0, 0, 0, time.UTC), Calendar: &ctapi.DomainObject{DomainIdentifier: "6"},
				EventServices: []ctapi.EventService{{ServiceID: 20, IsValid: true}}},
		},
	}
	events := Build(data, predigt, Options{Location: time.UTC})
	if len(events) != 2 || len(events[0].Services) != 1 || events[0].Services[0].ServiceID != 10 || events[1].Services[0].ServiceID != 20 {
		t.Fatalf("events = %+v", events)
	}
}
