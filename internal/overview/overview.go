// Package overview builds the service overview of one category across all
// campuses (Predigtorte): which events need which services, and which slots
// are open, requested or confirmed. The rules match the extension
// (extension/src/overview.ts) and the shared library (ctapi.EventService).
package overview

import (
	"sort"
	"strings"
	"time"

	"github.com/janmz/churchtools-utilities/ctapi"
	"github.com/janmz/churchtools-utilities/textnorm"
)

// NoCampusID marks events whose calendar has no campus.
const NoCampusID = 0

// NoCampusName is shown for events without campus.
const NoCampusName = "Ohne Standort"

// Category is what the user selects: all service groups with the same
// folded name, e.g. "Technik" of every campus.
type Category struct {
	Key       string
	Name      string
	GroupIDs  []int
	CampusIDs []int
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
		key := textnorm.FoldAlnum(name)
		pos, ok := index[key]
		if !ok {
			pos = len(result)
			index[key] = pos
			result = append(result, Category{Key: key, Name: name})
		}
		cat := &result[pos]
		cat.GroupIDs = append(cat.GroupIDs, group.ID)
		campusID := NoCampusID
		if group.CampusID != nil {
			campusID = *group.CampusID
		}
		if !containsInt(cat.CampusIDs, campusID) {
			cat.CampusIDs = append(cat.CampusIDs, campusID)
		}
	}
	return result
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
	groupIDs := map[int]bool{}
	for _, id := range category.GroupIDs {
		groupIDs[id] = true
	}
	for _, svc := range data.Services {
		if groupIDs[svc.ServiceGroupID] {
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
