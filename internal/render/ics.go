package render

import (
	"fmt"
	"io"
	"net/url"
	"strings"
	"unicode/utf8"
)

// writeICS writes an iCalendar file (RFC 5545) with one VEVENT per event.
// The summary shows the number of open positions so calendar apps make
// them visible at a glance.
func writeICS(w io.Writer, r Report) error {
	host := "dienstoverview"
	if u, err := url.Parse(r.BaseURL); err == nil && u.Hostname() != "" {
		host = u.Hostname()
	}
	stamp := r.Generated.UTC().Format("20060102T150405Z")
	lines := []string{
		"BEGIN:VCALENDAR",
		"VERSION:2.0",
		"PRODID:-//VAYA Consulting//DienstOverview//DE",
		"CALSCALE:GREGORIAN",
		"METHOD:PUBLISH",
		"X-WR-CALNAME:" + icsText("Dienste "+r.Category),
	}
	for _, ev := range r.Events {
		summary := ev.Name + " (" + ev.Campus.Short + ")"
		if ev.Counts.Open > 0 {
			summary = fmt.Sprintf("%d offen – %s", ev.Counts.Open, summary)
		}
		var desc []string
		for _, svc := range ev.Services {
			parts := make([]string, len(svc.Slots))
			for i, slot := range svc.Slots {
				parts[i] = slotText(slot)
			}
			desc = append(desc, svc.Name+": "+strings.Join(parts, ", "))
		}
		lines = append(lines,
			"BEGIN:VEVENT",
			fmt.Sprintf("UID:dienstoverview-%d@%s", ev.EventID, host),
			"DTSTAMP:"+stamp,
			"DTSTART:"+ev.Start.UTC().Format("20060102T150405Z"),
			"DTEND:"+ev.End.UTC().Format("20060102T150405Z"),
			"SUMMARY:"+icsText(summary),
			"LOCATION:"+icsText(ev.Campus.Name),
			"DESCRIPTION:"+icsText(strings.Join(desc, "\n")),
		)
		if r.EventURL != nil {
			if link := r.EventURL(ev.EventID); link != "" {
				lines = append(lines, "URL:"+link)
			}
		}
		lines = append(lines, "END:VEVENT")
	}
	lines = append(lines, "END:VCALENDAR")
	for _, line := range lines {
		if _, err := io.WriteString(w, foldICSLine(line)+"\r\n"); err != nil {
			return err
		}
	}
	return nil
}

// icsText escapes a TEXT value: backslash, semicolon, comma and newlines
// (RFC 5545 section 3.3.11); other control characters are dropped.
func icsText(value string) string {
	var b strings.Builder
	for _, r := range value {
		switch {
		case r == '\\', r == ';', r == ',':
			b.WriteRune('\\')
			b.WriteRune(r)
		case r == '\n':
			b.WriteString(`\n`)
		case r == '\r':
			// part of a CRLF pair; the LF is escaped above
		case r < 0x20 || r == 0x7f:
			// control characters are not allowed in TEXT values
		default:
			b.WriteRune(r)
		}
	}
	return b.String()
}

// foldICSLine folds a content line after 75 octets without splitting UTF-8
// sequences; continuation lines start with a space.
func foldICSLine(line string) string {
	const limit = 75
	if len(line) <= limit {
		return line
	}
	var b strings.Builder
	width := 0
	lineLimit := limit
	for _, r := range line {
		size := utf8.RuneLen(r)
		if width+size > lineLimit {
			b.WriteString("\r\n ")
			width = 0
			lineLimit = limit - 1 // the leading space counts
		}
		b.WriteRune(r)
		width += size
	}
	return b.String()
}
