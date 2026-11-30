# DienstOverview

[Deutsch](README.de.md)

Overview of all services of one **service category** (e.g. "Technik") or one
**service** (e.g. "Predigt") across **all campuses** of a ChurchTools multisite
instance, with **open positions** clearly marked.

| Display | Meaning |
| --- | --- |
| **OFFEN** (red) | slot requested, nobody entered |
| name yellow, dashed | person asked, not confirmed yet |
| name grey | person confirmed |

The project has two parts that apply the same rules:

1. **ChurchTools extension** (`extension/`): month and list view inside
   ChurchTools. It runs with the session and permissions of the logged-in
   user – no server of its own, no credentials.
2. **Command line** `dienstoverview` (Go): exports as text, CSV, HTML or
   iCalendar, e.g. for notices, newsletters or scheduled tasks.

Shared code lives in the library [`../utilities`](../utilities)
(`github.com/janmz/churchtools-utilities`, Go and TypeScript), which is also used
by `churchtools-invite` and `churchtools-dup`.

## Categories, services and campuses

There are two ways to select (case, umlauts and punctuation are ignored):

- A **service category** combines all **service groups with the same name**.
  If every campus has a service group "Technik", they appear together.
- A **service** combines all **services with the same first word**, also from
  different service groups. This fits services named
  "<service> <campus tag>": "Predigt A" and "Predigt Standort B" appear
  together as "Predigt". A hyphen does not separate ("Predigt-A" stays
  "Predigt-A").
- The **campus** of an event comes from the event's calendar (`campusId`).
  Users without access to that calendar get the campus name from the event
  data; events without campus are shown as "Ohne Standort".
- Cancelled events and declined or superseded requests are not counted.
- Services with "hide person names" are shown without names.

## Installing the extension

Requires ChurchTools with extensions (Administration → Erweiterungen) and
Node.js 22.12 or newer to build.

```bash
cd ../utilities/ts && npm ci
cd ../../DienstOverview/extension && npm ci
cp .env.example .env          # check VITE_KEY=dienstoverview
npm run deploy                # checks, builds, writes releases/dienstoverview-<version>.zip
```

Upload the ZIP under **Administration → Erweiterungen → Erweiterung hochladen**
(key `dienstoverview`). The view is then available at
`https://<instance>/ccm/dienstoverview/`; who may see it is configured in
ChurchTools.

Usage: choose a service in the list "Dienst" (services of all campuses merged
by their first word, e.g. "Predigt"), switch months with ‹ › ("Aktuell" jumps
to the current month or year), pick the view "Monat", "Liste" or "Jahresplan"
in the list "Ansicht"; "nur offene" shows only events with open positions. The "Standorte" menu next to it filters like a
spreadsheet filter: one checkbox per campus plus "Alle" (default) and "Keine".
The event name opens ChurchTools service planning. Narrow screens (phones)
start in list view; their calendar only shows the open count per day, a tap on
a day lists its events below the calendar. The selection is stored in the browser
(settings only, no personal data).

**Annual plan ("Jahresplan"):** one row per day on which any campus has an
event of the selection, ‹ › switch years. Each campus has two columns: the
event and the assigned persons. Persons are red when a position is open (the
date then too, with the number of open positions in its corner), yellow when
someone has not confirmed yet. Days without an event at a campus stay empty
there. Rows alternate between no background and a light grey, campuses
between no background and a light blue. Campus names and the date column
stay visible while scrolling; the plan opens at today's date. The event name opens
the event in ChurchTools in a new tab; clicking next to it (time) or on the
persons shows it in the planning panes. The annual plan loads twelve
months at once, so the first load takes a little longer.

**Assigning services:** the screen is split – calendar or list on top, below
the selected event (left) and the possible persons (right). The divider starts
at two thirds for the overview and can be dragged (or moved with the arrow
keys; double-click resets it); toolbar and summary stay in place while the
list scrolls.

1. Click an event – in the list (or "Planen") or right in the calendar: its
   services and slots appear bottom left. Clicking an empty spot of a calendar
   day plans its first event (open positions first).
2. The service of the selected category is activated right away; after a
   short search ("Verfügbare Personen werden gesucht …") the right side shows
   the persons ChurchTools suggests for this service (members of the groups
   connected to it). Persons absent at the event or already in this service
   are left out. Persons who serve elsewhere that day are grey with the
   service group in parentheses, e.g. "Person B (Ton)"; the tooltip names the
   service. Persons who declined this service before are shown in
   parentheses, e.g. "(Person F)", as in ChurchTools. If an event has several
   services of the selection, click a service or slot to switch.
   The option "alle Gemeinden" (top right) adds persons of other campuses,
   marked with their campus: the active members of the groups connected to
   the same service (by its first word) at the other campuses, without those
   absent on that day. ChurchTools lists candidates only for services of the
   event itself, so these come from group memberships and absences; that also
   works on days without an event at the other campus. Services they do that
   day come from the loaded events. Assigning such a person works and
   ChurchTools sends the request – unless the service only allows its own
   groups ("onlyAssignFromGroups"); then a note says so.
3. Drag a person onto a slot – or tap it and then the slot (phones,
   keyboard). The person is **requested** (not yet confirmed); ChurchTools
   sends the request as usual.
4. If the slot is already taken (requested or confirmed), DienstOverview asks
   whether the person really should be replaced.

This needs the right to plan the service; without it ChurchTools answers
"forbidden" and only suggests the user themselves.

### Testing without installing (development)

The extension also runs locally in the browser, without uploading it to
ChurchTools and without admin rights:

```bash
VITE_MOCK=1 npm run dev       # sample data, no ChurchTools at all
npm run dev                   # real data through the dev proxy (see below)
```

Then open `http://localhost:5173/ccm/dienstoverview/`.

For real data, set in `extension/.env` (template `.env.example`):
`VITE_BASE_URL` (your instance) and **either** `CT_LOGIN_TOKEN` **or**
`CT_USERNAME`/`CT_PASSWORD` of your own account. The Vite server forwards
`/api` to the instance and logs in itself (`extension/dev-proxy.ts`):

- no CORS entry in ChurchTools needed; the view shows exactly what your own
  account may see;
- credentials stay in the Node process: `CT_*` are deliberately no `VITE_*`
  variables (those are inlined into the bundle), and the proxy never passes
  ChurchTools cookies to the browser;
- **Attention:** writes are forwarded too – assignments in development change
  the **production data** and send real requests to persons (warning in the
  terminal and at the top of the view);
- only requests of the dev page are forwarded: requests from other web pages
  are refused, writes need proof of origin (Origin/Sec-Fetch-Site); it runs on
  `localhost` only (do not start it with `--host`);
- with two-factor authentication use `CT_LOGIN_TOKEN`.

**Sub-instances** (central login at a main instance): `VITE_BASE_URL` is the
sub-instance holding the services – the address where the extension will run,
not the login page. Login tokens are valid only for the instance they were
created for. Without a token of the sub-instance, set `CT_USERNAME`/
`CT_PASSWORD` and `CT_MAIN_URL` (main instance): the proxy logs in at the main
instance and carries the session into the sub-instance via OAuth, like the
browser does (redirects only between these two addresses, via https). The Go
command line uses the same addresses as `base_url` and `main_url` in
`config.json`.

`.env` is excluded from Git; it holds credentials and belongs on your own
computer only.

## Command line

```bash
go build -o dienstoverview .        # needs ../utilities
dienstoverview setup init           # instance, login token/password, time zone, default category or service
dienstoverview setup test
dienstoverview list categories
dienstoverview list services        # services merged by their first word
dienstoverview list campuses
dienstoverview export -d Predigt -o predigt.html   # all "Predigt …" services of all campuses
dienstoverview export -k Technik
dienstoverview export -k Technik --months 2 -o technik.html
dienstoverview export -k Technik --only-open --no-names -o offen.html
dienstoverview export -k Musik --campus "Standort A" --campus "Standort B" -o musik.ics
```

| Option | Meaning |
| --- | --- |
| `-k, --category` | category (name, part of it, or ID of one of its groups); default `category` from the config |
| `-d, --service` | service (first word, part of it, or ID of one of its services); default `service` from the config; not together with `-k` |
| `--from`, `--to` | range (`YYYY-MM-DD` or `DD.MM.YYYY`); default today to today + `--months` |
| `--months` | range length without `--to` (1–12, default 3) |
| `--campus` | only these campuses (repeatable; `0` = without campus) |
| `--only-open` | only events with open positions |
| `--no-names` | no person names (for public notices) |
| `--format` | `text`, `csv`, `html`, `ics`; otherwise from the `-o` extension |
| `-o, --output` | output file (`-` = console); existing files only with `--force` |
| `--event-url` | link template (`{base}`, `{id}`; empty = no links) |

Config (`config.json`, template `config.example.json`): `base_url`, optional
`main_url` (central instance for sub-instances), `login_token` **or**
`username`/`password`, `timezone` (default `Europe/Berlin`), `category`
**or** `service` (default selection for `export`; options take precedence).
Credentials are encrypted machine-bound on first load (`janmz/sconfig`); the
file is restricted to the current user. `CT_BASE_URL`, `CT_MAIN_URL`,
`CT_LOGIN_TOKEN`, `CT_USERNAME`, `CT_PASSWORD`, `CT_TIMEZONE` override the file
and are never saved.

The command line **only reads** (assigning is done in the extension). Unlike
the other tools it never joins groups to obtain permissions; it shows exactly
what the configured user may see. It needs
read access to service planning (service groups, services, events) and ideally
to calendars.

## Privacy

Exports and the view contain names of volunteers. Export files are created
readable for the current user only; `*.csv`, `*.ics` and `*.html` in the project
folder are ignored by Git. Use `--no-names` for public notices.

## Notes

- The event link (`?q=churchservice&id=<eventId>`) follows the known pattern of
  ChurchTools service planning but is not officially documented; adjust it with
  `--event-url` if needed.
- Events are loaded with one extra day on both sides and filtered by local
  date, because ChurchTools evaluates date limits in the server's time zone.

## License

MIT with attribution, donationware – see [LICENSE](LICENSE). If the project
helps you, please consider a donation to CFI Kinderhilfe:
<https://cfi-kinderhilfe.de/?q=VAYADIENST>
