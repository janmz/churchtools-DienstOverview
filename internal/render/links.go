package render

import (
	"fmt"
	"strconv"
	"strings"
	"time"
)

// DefaultEventURLTemplate links to the event in ChurchTools service planning.
// {base} is the instance URL, {id} the event ID.
const DefaultEventURLTemplate = "{base}/?q=churchservice&id={id}"

// EventURLFunc returns a link builder for events of baseURL. template may
// contain {base} and {id}; an empty template disables links.
func EventURLFunc(baseURL, template string) func(int) string {
	if strings.TrimSpace(template) == "" {
		return nil
	}
	base := strings.TrimSuffix(baseURL, "/")
	return func(id int) string {
		link := strings.ReplaceAll(template, "{base}", base)
		return strings.ReplaceAll(link, "{id}", strconv.Itoa(id))
	}
}

// ParseDate parses a date given as YYYY-MM-DD or DD.MM.YYYY in loc.
func ParseDate(value string, loc *time.Location) (time.Time, error) {
	value = strings.TrimSpace(value)
	for _, layout := range []string{time.DateOnly, "02.01.2006"} {
		if t, err := time.ParseInLocation(layout, value, loc); err == nil {
			return t, nil
		}
	}
	return time.Time{}, fmt.Errorf("datum %q ungültig (erwartet JJJJ-MM-TT oder TT.MM.JJJJ)", value)
}
