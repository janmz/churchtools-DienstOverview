# DienstOverview

[Deutsch](README.de.md)

## Contents

1. [Introduction](#1-introduction)
2. [Usage](#2-usage)
3. [Installation](#3-installation)
4. [Privacy](#4-privacy)
5. [Notes](#5-notes)
6. [License](#6-license)

---

## 1. Introduction

### What is it about?

A church with several campuses usually plans its services in ChurchTools
**separately per campus**: each campus has its own service groups such as
"Technik" (tech) or "Musik" (music) and its own services such as "Predigt A",
"Predigt B" (sermon). Anyone responsible across campuses – for all sermons or
all of the tech, say – has to look at each campus in ChurchTools one by one to
see where someone is still missing.

**DienstOverview** shows all of these services **together on one page** –
across all campuses – and highlights where help is still needed:

| Display | Meaning |
| --- | --- |
| **OFFEN** (red) | a slot is needed, but nobody is entered |
| name yellow, dashed | person was asked but has not confirmed yet |
| name grey | person has confirmed |

DienstOverview comes in two forms that follow the same rules:

1. **As a ChurchTools extension:** an additional page right inside ChurchTools
   with month, list and annual views. Here you can also **ask** people to
   serve (assign them).
2. **As a command-line program** `dienstoverview`: creates files (text,
   table/CSV, web page/HTML, calendar/iCal), e.g. for notices, newsletters or
   for importing into a calendar. It **only reads** and never changes anything
   in ChurchTools.

The user interface and the program's messages are in German.

### How are services combined?

You select either a **service category** or a **service**. Upper/lower case,
umlauts and punctuation are ignored when comparing.

- **Service category:** all **service groups with the same name** are
  combined. If every campus has a service group "Technik", they all appear
  together as "Technik".
- **Service:** all services with **the same first word** are combined, also
  from different service groups. "Predigt A" and "Predigt Standort B" thus
  appear together as "Predigt". A hyphen does not separate: "Predigt-A" stays
  "Predigt-A".
- **Campus of an event:** taken from the calendar the event is in. Events
  without a campus are shown as "Ohne Standort".
- Cancelled events as well as declined and replaced requests are not counted.
- Services with the ChurchTools setting "hide person names" are shown without
  names.

### Requirements

- A **ChurchTools instance** (e.g. `https://meine-gemeinde.church.tools`),
  ideally with several campuses (multisite). It also works with a single
  campus, but is less useful.
- A **ChurchTools account** that may **read** the service planning (service
  groups, services, events), ideally the calendars as well. DienstOverview
  always shows exactly what this account may see – nothing more.
- To **assign** people (extension only): permission to plan the service.
- For the **extension**: someone with **administrator rights** in ChurchTools
  has to upload it once.
- For the **command-line program**: a computer running Windows, macOS or
  Linux. A ready-made program is available for download; you do not need to
  build anything.

---

## 2. Usage

How to get and set up DienstOverview is described in
[chapter 3 Installation](#3-installation). This chapter describes how to use
it.

### 2.1 As a command-line program

The program has no window; you start it in a **terminal** ("Terminal" or
"PowerShell" on Windows, "Terminal" on macOS) and type commands. To open the
terminal right in the correct folder:

- **Windows:** open the folder containing `dienstoverview.exe` in Explorer,
  right-click an empty spot → **"Open in Terminal"**.
- **macOS:** right-click the folder in Finder → **"New Terminal at Folder"**
  (possibly under "Services").
- **Linux:** right-click in the file manager → "Open in Terminal".

The examples below say `dienstoverview`. Depending on your system, type:

| System | Command |
| --- | --- |
| Windows (PowerShell/Terminal) | `.\dienstoverview.exe` |
| macOS / Linux | `./dienstoverview` |

**One-time setup** (the program asks for everything step by step, see
[3.2](#32-set-up-the-command-line-program)):

```bash
dienstoverview setup init     # instance, login, time zone, default selection
dienstoverview setup test     # checks that login and read access work
```

**See what is available:**

```bash
dienstoverview list categories   # all service categories with their campuses
dienstoverview list services     # all services (by first word) with campuses
dienstoverview list campuses     # all campuses
```

**Create overviews** – a few examples:

```bash
# Show tech for the next 3 months right in the terminal
dienstoverview export -k Technik

# Save all sermons of all campuses as a web page
dienstoverview export -d Predigt -o predigt.html

# Tech for the next 2 months as a web page
dienstoverview export -k Technik --months 2 -o technik.html

# Only open slots, without names – e.g. for a public notice
dienstoverview export -k Technik --only-open --no-names -o offen.html

# Music of two campuses as a calendar file (to import into Outlook, Google etc.)
dienstoverview export -k Musik --campus "Standort A" --campus "Standort B" -o musik.ics
```

The file is then created in the same folder; open an `.html` file in the
browser by double-clicking it, a `.csv` file e.g. with Excel or LibreOffice.
An existing file is only overwritten with `--force`.

All options of `export`:

| Option | Meaning |
| --- | --- |
| `-k, --category` | service category (name, part of the name or ID of one of its service groups); without it, the setting from the setup applies |
| `-d, --service` | service (first word, part of it or ID of one of its services); not together with `-k` |
| `--from`, `--to` | period, e.g. `--from 01.03.2027 --to 31.05.2027` (also `2027-03-01`); default: from today |
| `--months` | length of the period when `--to` is missing (1–12, default 3) |
| `--campus` | only these campuses (repeatable; `0` = events without campus) |
| `--only-open` | only events with open slots |
| `--no-names` | no person names (for public notices) |
| `--format` | `text`, `csv`, `html` or `ics`; otherwise from the file extension of `-o` |
| `-o, --output` | name of the output file (`-` = show in the terminal) |
| `--force` | overwrite an existing output file |
| `--event-url` | template for the link to the event (`{base}`, `{id}`; empty = no links) |
| `-c, --config` | use a configuration file other than `config.json` |

`dienstoverview --help` or `dienstoverview export --help` shows this help in
the program itself.

### 2.2 As an extension in ChurchTools

After installation ([3.4](#34-install-the-extension-in-churchtools)) the view
is available at `https://<your-instance>/ccm/dienstoverview/` (e.g.
`https://meine-gemeinde.church.tools/ccm/dienstoverview/`). It uses your
normal ChurchTools login; no additional credentials are needed.

**Toolbar at the top:**

- **Dienst** (service): which services are shown (e.g. "Predigt" for all
  "Predigt …" services of all campuses).
- **‹ ›** moves one month (in the annual plan: one year) forward or back,
  **"Aktuell"** (current) jumps to today's month or year.
- **Ansicht** (view): "Monat" (calendar), "Liste" (list) or "Jahresplan"
  (annual plan).
- **nur offene** (open only): shows only events with free slots.
- **Standorte** (campuses): a checkbox per campus, plus "Alle" (all, the
  default) and "Keine" (none) – like a filter in a spreadsheet.

Clicking the **event name** opens the event in the ChurchTools service
planning. The browser remembers your selection (settings only, no personal
data).

On a **smartphone** the list view is the default. There the calendar shows
only the number of open slots per day; tapping a day lists its events below.

**Annual plan:** one row for every day on which any campus has a matching
event. Each campus has two columns: the event and the assigned people.

- People **red** = a slot is open (then the date is red too, with the number
  of open slots in the corner); **yellow** = someone has not confirmed yet.
- If a campus has no event on that day, its columns stay empty.
- Rows and campuses alternate in background colour for readability; campus
  names and the date column stay in place while scrolling.
- The plan opens at today's date. It loads twelve months at once, so the
  first load takes a little longer.
- The event name opens the event in ChurchTools in a new tab; clicking the
  time or the people shows the event in the planning area below.

**Assigning people:** the screen is split – calendar or list at the top, the
selected event at the bottom left, possible people at the bottom right. You
can move the divider with the mouse (or the arrow keys); a double-click resets
it.

1. **Select an event:** click it in the list (or "Planen") or in the
   calendar. Clicking an empty spot of a calendar day selects its first event
   (open ones first). The services and slots of the event appear at the
   bottom left.
2. **See suggestions:** after a short search ("Verfügbare Personen werden
   gesucht …") the right side shows the people ChurchTools suggests for this
   service (members of its groups).
   - People reported absent or already assigned to this service are left
     out.
   - People with another service at the same campus on the same day are
     **grey**, with the service group in brackets, e.g. "Person B (Kaffee)".
   - Not offered are people with a service at **another campus** on the same
     day (nobody can be in two places at once) and people who already have a
     service of the **selected category** in this event (e.g. not both sound
     and lights in one service). Someone making coffee can still preach at
     the same campus. The hidden people are listed with the reason below the
     list.
   - People who have declined this service before are shown in brackets as
     in ChurchTools, e.g. "(Person F)".
   - If an event has several matching services, click a service or slot to
     switch.
   - The **"alle Gemeinden"** checkbox (all campuses, top right) adds people
     from other campuses, marked with their abbreviation: members of the
     groups linked to the same service at the other campuses, without those
     absent on that day. If a service only allows people from its own groups,
     a notice appears when assigning.
3. **Assign:** drag a person onto a slot – or tap the person and then choose
   the slot (smartphone, keyboard). The person is **asked**; ChurchTools sends
   the request as usual.
4. If the slot is already taken, DienstOverview asks first whether the person
   should really be replaced.

Without planning permission for the service, ChurchTools reports
"Keine Berechtigung" (no permission) and only suggests yourself.

### 2.3 As a local extension for trying it out

The extension can also run **on your own computer** in the browser – without
uploading it to ChurchTools and without administrator rights. This is meant
for trying it out and for development. Setup: see
[3.3](#33-run-the-extension-locally).

There are two modes:

- **With sample data:** no ChurchTools at all, with made-up campuses and
  people. Ideal for getting to know it safely – assigning works too, but
  changes nothing.
- **With real data:** your computer logs in to ChurchTools with your account
  and shows exactly what this account may see. **Caution:** assignments in
  this mode change the **real data** in ChurchTools and send real requests to
  people. A notice in the terminal and at the top of the view reminds you of
  this.

After starting, open <http://localhost:5173/ccm/dienstoverview/> in the
browser. It works the same as in [2.2](#22-as-an-extension-in-churchtools).
To stop it, press <kbd>Ctrl</kbd>+<kbd>C</kbd> in the terminal.

---

## 3. Installation

### Overview and disk space

| Goal | What you need | Disk space (approx.) |
| --- | --- | --- |
| Use the command-line program | download the ready-made program ([3.1](#31-download)) | 20 MB |
| Install the extension in ChurchTools | download the ready-made extension ZIP ([3.4](#34-install-the-extension-in-churchtools)) | 0.1 MB (only for uploading) |
| Try the extension locally | source code + Node.js ([3.3](#33-run-the-extension-locally)) | 500 MB |
| Build the command-line program yourself | source code + Go ([3.5](#35-build-the-command-line-program-yourself-optional)) | 600 MB |

For normal use the ready-made downloads are enough – you do not need to build
anything.

### 3.1 Download

All ready-made files are on the project's GitHub page under **Releases**:
<https://github.com/janmz/churchtools-DienstOverview/releases>. For the latest
release, click the matching file under **"Assets"**:

| File | For |
| --- | --- |
| `dienstoverview-v<version>-windows-amd64.zip` | Windows (typical PCs) |
| `dienstoverview-v<version>-darwin-arm64.tar.gz` | Mac with Apple chip (M1 and newer) |
| `dienstoverview-v<version>-darwin-amd64.tar.gz` | Mac with Intel processor |
| `dienstoverview-v<version>-linux-amd64.tar.gz` | Linux (typical PCs) |
| `dienstoverview-v<version>-linux-arm64.tar.gz` | Linux on ARM, e.g. Raspberry Pi (64 bit) |
| `dienstoverview-<version>.zip` | the **ChurchTools extension** (do not unpack!) |
| `SHA256SUMS` | checksums to verify the downloads are intact |

**Unpack the command-line program:**

- **Windows:** right-click the ZIP file → **"Extract All…"** and choose a
  folder, e.g. in "Documents". It contains a folder with
  `dienstoverview.exe`, this guide, the license and the template
  `config.example.json`.
- **macOS:** double-clicking the `.tar.gz` file unpacks it into the Downloads
  folder. You can move the resulting folder wherever you like.
- **Linux:** right-click → "Extract Here" or in the terminal
  `tar -xzf dienstoverview-*.tar.gz`.

**Warnings on first start:** the program is not registered with Microsoft or
Apple, so the system warns on first start:

- **Windows** ("Windows protected your PC"): click **"More info"** →
  **"Run anyway"**.
- **macOS** ("cannot be opened"): in the terminal in the program folder, enter
  `xattr -d com.apple.quarantine dienstoverview` once.
- **Linux:** if "Permission denied" appears, enter `chmod +x dienstoverview`
  once.

### 3.2 Set up the command-line program

1. Open a terminal in the program folder (see
   [2.1](#21-as-a-command-line-program)).
2. Enter `dienstoverview setup init` (on Windows
   `.\dienstoverview.exe setup init`). The program asks in turn:
   - **ChurchTools instance:** the name or address, e.g. `meine-gemeinde` or
     `https://meine-gemeinde.church.tools`.
   - **Central instance:** only for churches whose login runs via a different
     ChurchTools address. The program usually suggests it itself; otherwise
     just press <kbd>Enter</kbd>.
   - **Login by token or password:** a **login token** is recommended (also
     works with two-factor authentication). You find it in ChurchTools in your
     own profile under **Security → Login token**. Alternatively user name
     (e-mail) and password. Your input is invisible while typing.
   - **Time zone:** <kbd>Enter</kbd> keeps `Europe/Berlin`.
   - **Default category or default service:** the program lists the
     available ones; the choice applies when you do not specify one for
     `export`.
3. `dienstoverview setup test` checks that everything works.

The settings are stored in the file `config.json` in the program folder. The
program always looks for it in the terminal's **current folder** – so start it
from the program folder or give the path with `-c`. Credentials are encrypted
on first load and only usable on this computer; the file is readable only by
your user account. Instead of `setup init` you can also create the file
yourself from `config.example.json`:

```json
{
  "base_url": "https://meine-gemeinde.church.tools",
  "login_token": "HIER_LOGIN_TOKEN_EINTRAGEN",
  "timezone": "Europe/Berlin",
  "category": "Technik"
}
```

Further possible entries: `main_url` (central instance), `username` and
`password` instead of `login_token`, `service` instead of `category`. For
scheduled tasks or servers the values can also come from environment
variables (`CT_BASE_URL`, `CT_MAIN_URL`, `CT_LOGIN_TOKEN`, `CT_USERNAME`,
`CT_PASSWORD`, `CT_TIMEZONE`); they take precedence over the file and are
never stored.

### 3.3 Run the extension locally

For this you need the **source code** and the program **Node.js**.

**Step 1 – install Node.js:** download the **"LTS"** version from
<https://nodejs.org> (at least 22.12) and install it with the default
settings. Check: open a new terminal and enter `node -v` – a version number
such as `v22.…` or `v24.…` must appear.

**Step 2 – download the source code:** DienstOverview needs a shared library
from a second project. Both must be **side by side in a common folder**, and
the library must be called **`utilities`**:

```text
ChurchTools/                  ← any folder, e.g. in "Documents"
├── churchtools-DienstOverview/
└── utilities/
```

Without Git (simplest way):

1. Create a folder, e.g. `ChurchTools` in "Documents".
2. Open <https://github.com/janmz/churchtools-DienstOverview> → green
   **"Code"** button → **"Download ZIP"**. Unpack the ZIP file into the new
   folder. (The resulting folder is called e.g.
   `churchtools-DienstOverview-main`; the name does not matter.)
3. Open <https://github.com/janmz/churchtools-utilities> → **"Code"** →
   **"Download ZIP"**, unpack it into the same folder as well and **rename the
   resulting folder to `utilities`**.

With Git (in the terminal, in the chosen folder):

```bash
git clone https://github.com/janmz/churchtools-DienstOverview.git
git clone https://github.com/janmz/churchtools-utilities.git utilities
```

**Step 3 – load the building blocks** (once, needs internet, takes a few
minutes). Open a terminal in the folder `utilities/ts` and enter:

```bash
npm ci
```

Then open a terminal in the folder `churchtools-DienstOverview/extension` and
enter `npm ci` there as well.

> **Messages about "vulnerabilities":** `npm ci` installs exactly the
> versions fixed in the project. If a vulnerability becomes known after they
> were fixed, npm reports it, regardless of the installed Node.js version.
> Please do **not** run `npm audit fix`: it changes `package-lock.json` on
> your computer only (later updates via `git pull` then fail) and may fetch
> unreviewed versions published only hours ago. The vulnerabilities almost
> always affect development tools only, not the extension in ChurchTools;
> the project checks this weekly and updates the versions in the repository.
> If you already ran `npm audit fix`, reset it with
> `git checkout -- package-lock.json` (in both folders) before the next
> `git pull`.

**Step 4 – settings:** in the folder `extension`, copy the file
`.env.example` and name the copy `.env`. (On Windows, Explorer may only show
files starting with a dot after **View → Show → Hidden items**.) Open `.env`
with a text editor (e.g. Notepad) and enter:

- **For sample data:** add a line `VITE_MOCK=1`. Nothing else.
- **For real data:**
  - `VITE_BASE_URL=` the address of your ChurchTools instance where the
    services are;
  - **either** `CT_LOGIN_TOKEN=` your login token (recommended, see
    [3.2](#32-set-up-the-command-line-program)) **or** `CT_USERNAME=` and
    `CT_PASSWORD=`;
  - only if the login runs via a different instance: `CT_MAIN_URL=` its
    address (then with user name/password, because a login token is only
    valid for the instance it was created for).

The `.env` file contains your credentials: do not pass it on, and delete it
after trying things out if you like.

**Step 5 – start:** open a terminal in the folder `extension` and enter:

```bash
npm run dev
```

Then open <http://localhost:5173/ccm/dienstoverview/> in the browser. Stop
with <kbd>Ctrl</kbd>+<kbd>C</kbd> in the terminal.

**Disk space:** Node.js approx. 100 MB, source code approx. 2 MB, the building
blocks loaded in step 3 approx. 200 MB (about 90 MB each in `utilities/ts` and
`extension`), npm cache approx. 100–200 MB – in total about **0.5 GB**.

### 3.4 Install the extension in ChurchTools

This requires **administrator rights** in ChurchTools.

1. Download the file `dienstoverview-<version>.zip` from the latest release
   ([3.1](#31-download)). **Do not unpack it** – ChurchTools expects the ZIP
   file.
2. In ChurchTools choose **Administration → Extensions → Upload extension**
   and upload the ZIP file. If asked for a key, enter `dienstoverview`.
3. In the ChurchTools permission settings, define who may see the extension.
4. Done: the view is available at
   `https://<your-instance>/ccm/dienstoverview/`.

For an **update**, simply upload the newer ZIP file the same way.

You can also build the extension yourself (e.g. after your own changes):
carry out steps 1–3 from [3.3](#33-run-the-extension-locally), then enter
`npm run deploy` in the folder `extension`. The ZIP file is then in
`extension/releases/` (older packages there are removed). Ready-made
packages are attached to every
[release](https://github.com/janmz/churchtools-DienstOverview/releases). Sample data (`VITE_MOCK=1`) only exists with
`npm run dev`, never in the package.

### 3.5 Build the command-line program yourself (optional)

Only needed if you want to change the source code or there is no ready-made
program for your system.

1. **Install Go:** download the installer for your system from
   <https://go.dev/dl/> (at least Go 1.25) and run it. Check: open a new
   terminal, enter `go version`.
2. **Download the source code:** as in [3.3](#33-run-the-extension-locally),
   step 2 (both projects side by side, library as `utilities`).
3. **Build:** open a terminal in the folder `churchtools-DienstOverview` and
   enter:

   ```bash
   go build -o dienstoverview.exe .    # Windows
   go build -o dienstoverview .        # macOS / Linux
   ```

   The first time, Go downloads required building blocks from the internet;
   this takes a while.
4. The program `dienstoverview(.exe)` is then in the same folder. Set it up
   as in [3.2](#32-set-up-the-command-line-program).

**Disk space:** Go approx. 250–300 MB, downloaded building blocks approx.
50–100 MB, compiler cache approx. 100–200 MB, source code approx. 2 MB,
finished program approx. 16 MB – in total about **0.5–0.6 GB**.

For developers: `bash scripts/ci.sh` (or `scripts/ci.ps1`) runs all checks
like the CI; see also [CONTRIBUTING.md](CONTRIBUTING.md) and
[TESTING.md](TESTING.md).

---

## 4. Privacy

- The view and exports contain **names of volunteers**. Export files are
  created readable only by your own user account. Only pass them on to people
  who are allowed to see them.
- For **public notices** use `--no-names`: the file then contains only events
  and open slots, no names.
- DienstOverview only shows what the logged-in account may see in ChurchTools
  anyway, and **does not join any groups** to gain more permissions.
- The **extension** uses the existing ChurchTools login and stores no
  credentials; in the browser it only remembers the view settings, no
  personal data.
- The **command-line program** stores credentials encrypted and bound to this
  computer in `config.json`.
- When **running the extension locally**, the credentials are in
  `extension/.env` unencrypted and stay on your computer; the browser never
  sees them. The local server can only be reached from your own computer.
- No data is sent to third parties – only between your computer or browser
  and your ChurchTools instance.

---

## 5. Notes

- **Links to events:** the link into the service planning
  (`?q=churchservice&id=<event id>`) follows the known ChurchTools pattern but
  is not officially documented there. If ChurchTools changes it, the
  command-line program can adapt it with `--event-url`.
- **Time zones:** ChurchTools evaluates date limits in the server's time zone.
  DienstOverview therefore loads one extra day on each side and filters by the
  local date itself – so no events at the edge of the period are missing.
- **Command line is read-only:** only the extension can assign people.
- **Sub-instances:** in ChurchTools networks with central login, `base_url` or
  `VITE_BASE_URL` is always the instance where the services are (the address
  the extension runs at), and `main_url` or `CT_MAIN_URL` the instance you log
  in at.
- **Report bugs / contribute:** see [CONTRIBUTING.md](CONTRIBUTING.md); please
  report security issues confidentially as described in
  [SECURITY.md](SECURITY.md).
- The shared code lives in the library
  [churchtools-utilities](https://github.com/janmz/churchtools-utilities)
  (Go and TypeScript).

---

## 6. License

MIT with attribution, donationware – see [LICENSE](LICENSE). If this project
helps you, CFI Kinderhilfe would appreciate a donation:
<https://cfi-kinderhilfe.de/?q=VAYADIENST>
