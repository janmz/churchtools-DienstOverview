// Package overview builds the service overview of one category (service
// groups or services with the same first word) across all campuses (Predigtorte): which events need which services, and which slots
// are open, requested or confirmed. The rules match the extension
// (extension/src/overview.ts) and the shared library (ctapi.EventService).
package overview

import (
	"sort"
	"strings"
	"time"
	"unicode"

	"github.com/janmz/churchtools-utilities/ctapi"
	"github.com/janmz/churchtools-utilities/textnorm"
)

// NoCampusID marks events whose calendar has no campus.
const NoCampusID = 0

// NoCampusName is shown for events without campus.
const NoCampusName = "Ohne Standort"

// Kind of a category.
const (
	// KindGroup merges service groups with the same (folded) name.
	KindGroup = "group"
	// KindService merges services with the same first word, e.g.
	// "Predigt A" and "Predigt Standort B" → "Predigt".
	KindService = "service"
)

// Category is what the user selects, merged across campuses: service groups
// with the same name (KindGroup) or services with the same first word
// (KindService). Key carries the kind ("group:technik", "service:predigt"),
// like the extension (CATEGORY_KEY_PREFIX in the shared TS package).
type Category struct {
	Kind     string
	Key      string
	Name     string
	GroupIDs []int
	// ServiceIDs of a KindService category; empty for KindGroup (all
	// services of its groups).
	ServiceIDs []int
	CampusIDs  []int
}

// Categories merges service groups with equal (folded) names, ordered like
// ChurchTools: sortKey, then name of the first group of each category.
func Categories(groups []ctapi.ServiceGroup) []Category {
	sorted := append([]ctapi.ServiceGroup(nil), groups...)
	sort.SliceStable(sorted, func(i, j int) bool {
		if sorted[i].SortKey != sorted[j].SortKey {
			return sorted[i].SortKey < sorted[j].SortKey
		}
		return strings.ToLower(sorted[i].DisplayName()) < strings.ToLower(sorted[j].DisplayName())
	})
	var result []Category
	index := map[string]int{}
	for _, group := range sorted {
		name := strings.TrimSpace(group.DisplayName())
		key := KindGroup + ":" + textnorm.FoldAlnum(name)
		pos, ok := index[key]
		if !ok {
			pos = len(result)
			index[key] = pos
			result = append(result, Category{Kind: KindGroup, Key: key, Name: name})
		}
		cat := &result[pos]
		cat.GroupIDs = append(cat.GroupIDs, group.ID)
		cat.addCampus(groupCampus(group))
	}
	return result
}

// ServicePrefix returns the first word of a service name, the part shared by
// all campuses ("Predigt A" → "Predigt"); trailing punctuation is dropped.
func ServicePrefix(name string) string {
	fields := strings.Fields(name)
	if len(fields) == 0 {
		return ""
	}
	trimmed := strings.TrimRightFunc(fields[0], func(r rune) bool { return unicode.IsPunct(r) || unicode.IsSymbol(r) })
	if trimmed == "" {
		return fields[0]
	}
	return trimmed
}

// ServiceCategories merges services with the same (folded) first word,
// ordered by key. groups supply the campus of each service; services of
// groups the user cannot see are included but add no campus.
func ServiceCategories(services []ctapi.Service, groups []ctapi.ServiceGroup) []Category {
	groupByID := map[int]ctapi.ServiceGroup{}
	for _, g := range groups {
		groupByID[g.ID] = g
	}
	sorted := append([]ctapi.Service(nil), services...)
	sort.SliceStable(sorted, func(i, j int) bool {
		if sorted[i].SortKey != sorted[j].SortKey {
			return sorted[i].SortKey < sorted[j].SortKey
		}
		return strings.ToLower(sorted[i].DisplayName()) < strings.ToLower(sorted[j].DisplayName())
	})
	var result []Category
	index := map[string]int{}
	for _, svc := range sorted {
		name := ServicePrefix(svc.DisplayName())
		folded := textnorm.FoldAlnum(name)
		if folded == "" {
			continue
		}
		key := KindService + ":" + folded
		pos, ok := index[key]
		if !ok {
			pos = len(result)
			index[key] = pos
			result = append(result, Category{Kind: KindService, Key: key, Name: name})
		}
		cat := &result[pos]
		cat.ServiceIDs = append(cat.ServiceIDs, svc.ID)
		if !containsInt(cat.GroupIDs, svc.ServiceGroupID) {
			cat.GroupIDs = append(cat.GroupIDs, svc.ServiceGroupID)
		}
		if group, found := groupByID[svc.ServiceGroupID]; found {
			cat.addCampus(groupCampus(group))
		}
	}
	sort.SliceStable(result, func(i, j int) bool { return result[i].Key < result[j].Key })
	return result
}

// selects reports whether svc belongs to the category.
func (c Category) selects(svc ctapi.Service) bool {
	if c.Kind == KindService {
		return containsInt(c.ServiceIDs, svc.ID)
	}
	return containsInt(c.GroupIDs, svc.ServiceGroupID)
}

func (c *Category) addCampus(campusID int) {
	if !containsInt(c.CampusIDs, campusID) {
		c.CampusIDs = append(c.CampusIDs, campusID)
	}
}

func groupCampus(group ctapi.ServiceGroup) int {
	if group.CampusID != nil {
		return *group.CampusID
	}
	return NoCampusID
}

// CampusRef is the resolved campus of an event.
type CampusRef struct {
	ID    int
	Name  string
	Short string
}

// Slot is one position of a service in an event.
type Slot struct {
	State ctapi.SlotState
	// Name of the person (empty for open slots or when names are hidden).
	Name string
}

// ServiceSlots lists the slots of one service in one event.
type ServiceSlots struct {
	ServiceID int
	Name      string
	Slots     []Slot
}

// Counts sums slots by state.
type Counts struct {
	Open, Requested, Confirmed int
}

// Total is the number of slots.
func (c Counts) Total() int { return c.Open + c.Requested + c.Confirmed }

func (c *Counts) add(state ctapi.SlotState) {
	switch state {
	case ctapi.SlotOpen:
		c.Open++
	case ctapi.SlotRequested:
		c.Requested++
	case ctapi.SlotConfirmed:
		c.Confirmed++
	}
}

// EventOverview is one event with the services of the selected category.
type EventOverview struct {
	EventID  int
	Name     string
	Start    time.Time
	End      time.Time
	Campus   CampusRef
	Services []ServiceSlots
	Counts   Counts
}

// Data is everything loaded from ChurchTools for an overview.
type Data struct {
	Events    []ctapi.Event
	Services  []ctapi.Service
	Calendars []ctapi.Calendar
	Campuses  []ctapi.Campus
}

// Options filter the overview.
type Options struct {
	// CampusIDs limits the overview to these campuses (empty: all).
	CampusIDs []int
	// OnlyOpen keeps only events with at least one open slot.
	OnlyOpen bool
	// HideNames drops person names (e.g. for public notices).
	HideNames bool
	// From/To limit by local start date (inclusive); zero means no limit.
	From, To time.Time
	// Location for the date filter (default time.Local).
	Location *time.Location
}

// Build returns the overview of category, sorted by start time and campus.
// Events without a service of the category are left out.
func Build(data Data, category Category, opts Options) []EventOverview {
	loc := opts.Location
	if loc == nil {
		loc = time.Local
	}
	services := map[int]ctapi.Service{}
	for _, svc := range data.Services {
		if category.selects(svc) {
			services[svc.ID] = svc
		}
	}
	resolve := NewCampusResolver(data.Calendars, data.Campuses)

	var result []EventOverview
	for _, event := range data.Events {
		if event.IsCanceled || !inRange(event.StartDate.In(loc), opts.From, opts.To) {
			continue
		}
		campus := resolve(event)
		if len(opts.CampusIDs) > 0 && !containsInt(opts.CampusIDs, campus.ID) {
			continue
		}
		ov := EventOverview{EventID: event.ID, Name: event.Name, Start: event.StartDate, End: event.EndDate, Campus: campus}
		byService := map[int]int{}
		for _, record := range event.EventServices {
			svc, ok := services[record.ServiceID]
			if !ok {
				continue
			}
			state, valid := record.State()
			if !valid {
				continue
			}
			pos, seen := byService[svc.ID]
			if !seen {
				pos = len(ov.Services)
				byService[svc.ID] = pos
				ov.Services = append(ov.Services, ServiceSlots{ServiceID: svc.ID, Name: svc.DisplayName()})
			}
			slot := Slot{State: state}
			if state != ctapi.SlotOpen && !opts.HideNames && !svc.HidePersonName {
				slot.Name = record.DisplayName()
			}
			ov.Services[pos].Slots = append(ov.Services[pos].Slots, slot)
			ov.Counts.add(state)
		}
		if len(ov.Services) == 0 || (opts.OnlyOpen && ov.Counts.Open == 0) {
			continue
		}
		sortServices(ov.Services, services)
		result = append(result, ov)
	}
	sort.SliceStable(result, func(i, j int) bool {
		if !result[i].Start.Equal(result[j].Start) {
			return result[i].Start.Before(result[j].Start)
		}
		return result[i].Campus.Name < result[j].Campus.Name
	})
	return result
}

// Totals sums the counts of all events.
func Totals(events []EventOverview) Counts {
	var total Counts
	for _, ev := range events {
		total.Open += ev.Counts.Open
		total.Requested += ev.Counts.Requested
		total.Confirmed += ev.Counts.Confirmed
	}
	return total
}

// NewCampusResolver maps an event to its campus via the calendar's campusId;
// the calendar's campusName attribute is the fallback for calendars the user
// may not list.
func NewCampusResolver(calendars []ctapi.Calendar, campuses []ctapi.Campus) func(ctapi.Event) CampusRef {
	campusByID := map[int]ctapi.Campus{}
	campusByName := map[string]ctapi.Campus{}
	for _, c := range campuses {
		campusByID[c.ID] = c
		campusByName[textnorm.FoldAlnum(c.Name)] = c
	}
	campusByCalendar := map[int]int{}
	for _, cal := range calendars {
		id := NoCampusID
		if cal.CampusID != nil {
			id = *cal.CampusID
		}
		campusByCalendar[cal.ID] = id
	}
	none := CampusRef{ID: NoCampusID, Name: NoCampusName, Short: NoCampusName}
	toRef := func(c ctapi.Campus) CampusRef {
		short := c.Name
		if c.Shorty != nil && strings.TrimSpace(*c.Shorty) != "" {
			short = strings.TrimSpace(*c.Shorty)
		}
		return CampusRef{ID: c.ID, Name: c.Name, Short: short}
	}
	return func(event ctapi.Event) CampusRef {
		if id, ok := campusByCalendar[event.Calendar.ID()]; ok {
			if campus, found := campusByID[id]; found {
				return toRef(campus)
			}
			return none
		}
		if event.Calendar != nil {
			if name, ok := event.Calendar.DomainAttributes["campusName"].(string); ok && strings.TrimSpace(name) != "" {
				if campus, found := campusByName[textnorm.FoldAlnum(name)]; found {
					return toRef(campus)
				}
				name = strings.TrimSpace(name)
				return CampusRef{ID: NoCampusID, Name: name, Short: name}
			}
		}
		return none
	}
}

func sortServices(list []ServiceSlots, services map[int]ctapi.Service) {
	sort.SliceStable(list, func(i, j int) bool {
		a, b := services[list[i].ServiceID], services[list[j].ServiceID]
		if a.SortKey != b.SortKey {
			return a.SortKey < b.SortKey
		}
		return strings.ToLower(list[i].Name) < strings.ToLower(list[j].Name)
	})
}

func inRange(t, from, to time.Time) bool {
	day := time.Date(t.Year(), t.Month(), t.Day(), 0, 0, 0, 0, time.UTC)
	if !from.IsZero() && day.Before(time.Date(from.Year(), from.Month(), from.Day(), 0, 0, 0, 0, time.UTC)) {
		return false
	}
	if !to.IsZero() && day.After(time.Date(to.Year(), to.Month(), to.Day(), 0, 0, 0, 0, time.UTC)) {
		return false
	}
	return true
}

func containsInt(list []int, value int) bool {
	for _, v := range list {
		if v == value {
			return true
		}
	}
	return false
}
