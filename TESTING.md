# Testing

## Automated

```bash
scripts/ci.sh                      # everything (Go + extension + docs/version)
go test ./...                      # Go only
go test ./internal/overview -run TestBuildAcrossCampuses -v
cd extension && npm test           # Vitest
```

- `internal/overview`: categories, campus resolution, slot states, filters,
  local-date range (Europe/Berlin vs. UTC).
- `internal/render`: text, CSV (BOM, formula escaping), HTML (escaping, open
  markers), iCalendar (escaping, line folding, CRLF).
- `cmd`: date range, category lookup and an end-to-end export against an
  `httptest` mock of ChurchTools (including 403 on `/calendars`).
- `extension/test`: overview rules (service groups and services), HTML
  rendering and escaping, version read from `version.go`; dev proxy as units
  and end to end through a real Vite server against a ChurchTools mock (token
  header, no browser cookies/origin, other pages refused, writes only from the
  dev page); assigning (`planning.test.ts`: question for taken slots, drop
  targets, grey persons with hint).

## Manual acceptance

1. `VITE_MOCK=1 npm run dev` in `extension/`: check month and list view at
   desktop width and at 375 px (all buttons reachable, no horizontal scrolling).
2. `npm run dev` with `extension/.env` (own account, see README): real data
   without installing; check selection by service group and by service.
   Try assigning with `VITE_MOCK=1` first (drag, tap, question) – with real
   data it changes production data and sends requests.
3. Against a test instance: `dienstoverview setup init`, `setup test`,
   `list categories`, `export -k <category> -o test.html`; compare open
   positions with ChurchTools service planning.
4. Upload `extension/releases/dienstoverview-<version>.zip` to a test instance
   and compare the view with the export for the same month.
