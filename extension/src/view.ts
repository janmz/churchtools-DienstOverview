/**
 * HTML rendering of the overview. All functions return strings built from
 * escaped values (escapeHtml); interaction is wired in main.ts through
 * data-action attributes (event delegation).
 */
import {
    dayKey,
    escapeHtml,
    formatDayLong,
    formatMonth,
    formatTime,
    monthGrid,
    servicePrefix,
    startOfDay,
    type CampusRef,
    type CandidateEntry,
    type ServiceCategory,
} from '@janmz/churchtools-utilities';
import { busyTooltip, type PlanCandidate } from './assign';
import { eventState, eventUrl, totals, type Counts, type EventOverview, type Slot, type YearRow } from './overview';

export type ViewMode = 'month' | 'list' | 'year';

/** UI state that determines what is shown. */
export interface ViewState {
    categoryKey: string;
    month: Date;
    view: ViewMode;
    onlyOpen: boolean;
    /** Hidden campus IDs (empty: all visible). */
    hiddenCampusIds: number[];
    /** Selected day (YYYY-MM-DD) in the month view, or null. */
    selectedDay: string | null;
    /** Event shown in the detail pane (planning), or null. */
    selectedEventId: number | null;
}

/**
 * IDs from the API as plain integers for HTML attributes. They are numbers by
 * type only; this keeps unexpected values (e.g. strings) out of the markup.
 */
const num = (value: unknown): string => {
    const n = Number(value);
    return Number.isSafeInteger(n) ? String(n) : '0';
};

/**
 * Tooltips of all controls, one text per function: elements that do the same
 * (e.g. every part of an event that opens it for planning) use the same text.
 */
export const TIPS = {
    planEvent: 'Termin unten zum Planen öffnen',
    selectDay: 'Termine dieses Tages anzeigen und den ersten unten zum Planen öffnen',
    openInChurchTools: 'Termin in ChurchTools öffnen',
    openInChurchToolsTab: 'Termin in ChurchTools öffnen (neuer Tab)',
    category: 'Wählen, welche Dienste angezeigt werden; gleichnamige Dienste aller Standorte werden zusammengefasst',
    prevMonth: 'Zum vorherigen Monat',
    prevYear: 'Zum vorherigen Jahr',
    currentMonth: 'Zum aktuellen Monat',
    currentYear: 'Zum aktuellen Jahr',
    nextMonth: 'Zum nächsten Monat',
    nextYear: 'Zum nächsten Jahr',
    view: 'Darstellung wählen: Monat, Liste oder Jahresplan',
    onlyOpen: 'Nur Termine mit offenen Positionen anzeigen',
    campusFilter: 'Standorte ein- oder ausblenden',
    campusAll: 'Alle Standorte einblenden',
    campusNone: 'Alle Standorte ausblenden',
    campusToggle: 'Diesen Standort ein- oder ausblenden',
    selectService: 'Dienst auswählen; rechts erscheinen die möglichen Personen',
    dropHere: 'Person von rechts auf diesen Platz ziehen – oder Person antippen und dann diesen Platz',
    assignHere: 'Ausgewählte Person auf diesen Platz einteilen (sie wird angefragt)',
    allCampuses: 'Auch Personen aus den Gruppen dieses Dienstes an anderen Standorten anbieten',
    pick: 'Auf einen Platz ziehen – oder antippen und dann den Platz wählen',
    splitter: 'Ziehen, um die Aufteilung zu ändern (Doppelklick: zurücksetzen)',
    retry: 'Daten erneut laden',
    dialogCancel: 'Nichts ändern',
    dialogReplace: 'Bisherige Person ersetzen; die neue Person wird angefragt',
} as const;

/**
 * ` title="…"` attribute for a tooltip: the action text (TIPS) first, details
 * such as a status on further lines.
 */
const tip = (text: string, ...details: string[]): string => ` title="${escapeHtml([text, ...details.filter(Boolean)].join('\n'))}"`;

const STATE_LABEL: Record<Slot['state'], string> = { open: 'offen', requested: 'angefragt, noch nicht zugesagt', confirmed: 'zugesagt' };

/** Status line of a slot for tooltips, e.g. "Person A: angefragt, noch nicht zugesagt". */
export function slotStatus(slot: Slot): string {
    return slot.state === 'open' ? 'Offene Position' : `${slot.name || 'besetzt'}: ${STATE_LABEL[slot.state]}`;
}

function slotChip(slot: Slot): string {
    const text = slot.state === 'open' ? 'OFFEN' : slot.name || 'besetzt';
    // The chip is part of the event block: a click opens the event for planning.
    return `<span class="dov-slot dov-${slot.state}"${tip(TIPS.planEvent, slotStatus(slot))}>${escapeHtml(text)}</span>`;
}

function countBadges(counts: Counts, withZero = false): string {
    const parts: string[] = [];
    if (counts.open || withZero) parts.push(`<span class="dov-pill dov-open">${counts.open} offen</span>`);
    if (counts.requested || withZero) parts.push(`<span class="dov-pill dov-requested">${counts.requested} angefragt</span>`);
    if (withZero) parts.push(`<span class="dov-pill dov-confirmed">${counts.confirmed} zugesagt</span>`);
    return parts.join('');
}

/**
 * One event with all its service slots. Clicking it (or its "Planen"
 * button) selects it for the detail pane; the name links into ChurchTools.
 */
export function renderEvent(ev: EventOverview, baseUrl: string, selectedEventId: number | null = null): string {
    const selected = ev.eventId === selectedEventId;
    const services = ev.services
        .map((svc) => `<div class="dov-svc"><span class="dov-svc-name">${escapeHtml(svc.name)}</span><span class="dov-slots">${svc.slots.map(slotChip).join('')}</span></div>`)
        .join('');
    return `<article class="dov-event${ev.counts.open ? ' dov-has-open' : ''}${selected ? ' dov-event-selected' : ''}" data-action="select-event" data-event="${num(ev.eventId)}"${tip(TIPS.planEvent)}>
<header class="dov-event-head">
<span class="dov-time">${escapeHtml(formatTime(ev.start))}</span>
<a class="dov-event-name" href="${escapeHtml(eventUrl(baseUrl, ev.eventId))}" target="_top" data-action="open-link"${tip(TIPS.openInChurchTools)}>${escapeHtml(ev.name)}</a>
<span class="dov-campus"${tip(TIPS.planEvent, ev.campus.name)}>${escapeHtml(ev.campus.short)}</span>
${countBadges(ev.counts)}
<button type="button" class="dov-plan" data-action="select-event" data-event="${num(ev.eventId)}" aria-pressed="${selected}"${tip(TIPS.planEvent)}>Planen</button>
</header>
${services}
</article>`;
}

/** Events grouped by local day. */
export function renderList(events: EventOverview[], baseUrl: string, emptyText: string, selectedEventId: number | null = null): string {
    if (events.length === 0) {
        return `<p class="dov-empty">${escapeHtml(emptyText)}</p>`;
    }
    const days = new Map<string, EventOverview[]>();
    for (const ev of events) {
        const key = dayKey(ev.start);
        days.set(key, [...(days.get(key) ?? []), ev]);
    }
    return [...days.values()]
        .map((list) => `<section class="dov-day"><h3>${escapeHtml(formatDayLong(list[0]!.start))}</h3>${list.map((ev) => renderEvent(ev, baseUrl, selectedEventId)).join('')}</section>`)
        .join('');
}

/** Persons of an event in the annual plan; open positions read "offen". */
function yearPersons(ev: EventOverview): string {
    const prefix = ev.services.length > 1;
    return ev.services
        .map((svc) => {
            const names = svc.slots
                .map((slot) => {
                    if (slot.state === 'open') return '<strong class="dov-yp-gap">offen</strong>';
                    const name = escapeHtml(slot.name || 'besetzt');
                    return slot.state === 'requested' ? `<span class="dov-yp-req"${tip(TIPS.planEvent, slotStatus(slot))}>${name}</span>` : name;
                })
                .join(', ');
            return `<span class="dov-yp-svc">${prefix ? `${escapeHtml(svc.name)}: ` : ''}${names}</span>`;
        })
        .join('');
}

const YEAR_DAY = new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' });

/**
 * Annual plan: one row per day on which any shown campus has an event, two
 * columns per campus (event name, assigned persons). Persons are red when a
 * position is open (the date too), yellow when someone has not confirmed.
 * Days without an event at a campus leave both cells empty and inert.
 * `upcomingKey` marks the row to scroll to (first day from today).
 */
export function renderYear(rows: YearRow[], campuses: CampusRef[], baseUrl: string, selectedEventId: number | null, emptyText: string, upcomingKey: string | null = null): string {
    if (rows.length === 0 || campuses.length === 0) {
        return `<p class="dov-empty">${escapeHtml(emptyText)}</p>`;
    }
    // Every second campus is tinted (class dov-yp-alt) to tell the column
    // pairs apart; rows alternate via CSS.
    const alt = (i: number) => (i % 2 === 1 ? ' dov-yp-alt' : '');
    const head = campuses.map((c, i) => `<th scope="colgroup" colspan="2" class="dov-yp-campus${alt(i)}" title="${escapeHtml(c.name)}">${escapeHtml(c.name)}</th>`).join('');
    const today = dayKey(startOfDay(new Date()));
    const body = rows
        .map((row) => {
            const cells = campuses
                .map((c, i) => {
                    const list = row.cells.get(c.id) ?? [];
                    if (list.length === 0) {
                        return `<td class="dov-yp-name${alt(i)}"></td><td class="dov-yp-persons${alt(i)}"></td>`;
                    }
                    const block = (ev: EventOverview, content: string, extra: string) =>
                        `<button type="button" class="dov-yp-ev${extra}${ev.eventId === selectedEventId ? ' dov-yp-selected' : ''}" data-action="select-event" data-event="${num(ev.eventId)}"${tip(TIPS.planEvent)}>${content}</button>`;
                    // Name block: the name opens the event in ChurchTools in a
                    // new tab; the rest of the block selects it for planning.
                    // (A link must not sit inside a button, so this is a div;
                    // the persons button next to it is the keyboard target.)
                    const names = list
                        .map((ev) => `<div class="dov-yp-ev${ev.eventId === selectedEventId ? ' dov-yp-selected' : ''}" data-action="select-event" data-event="${num(ev.eventId)}"${tip(TIPS.planEvent)}><span class="dov-time">${escapeHtml(formatTime(ev.start))}</span> <a class="dov-yp-link" href="${escapeHtml(eventUrl(baseUrl, ev.eventId))}" target="_blank" rel="noopener noreferrer" data-action="open-link"${tip(TIPS.openInChurchToolsTab)}>${escapeHtml(ev.name)}</a></div>`)
                        .join('');
                    const persons = list.map((ev) => block(ev, yearPersons(ev), ` dov-yp-${eventState(ev)}`)).join('');
                    // The cell takes the most urgent colour of its events, so
                    // it is filled completely even in taller rows.
                    const states = list.map(eventState);
                    const cellState = states.includes('open') ? 'open' : states.includes('requested') ? 'requested' : 'confirmed';
                    return `<td class="dov-yp-name${alt(i)}">${names}</td><td class="dov-yp-persons dov-yp-cell-${cellState}${alt(i)}">${persons}</td>`;
                })
                .join('');
            const classes = ['dov-yp-date', row.open ? 'dov-yp-date-open' : '', row.key === today ? 'dov-yp-today' : ''].filter(Boolean).join(' ');
            return `<tr data-day="${escapeHtml(row.key)}"${row.key === upcomingKey ? ' data-upcoming' : ''}><th scope="row" class="${classes}">${escapeHtml(YEAR_DAY.format(row.date))}${row.openCount ? `<span class="dov-yp-count" title="${row.openCount} offene ${row.openCount === 1 ? 'Position' : 'Positionen'}">${row.openCount}</span>` : ''}</th>${cells}</tr>`;
        })
        .join('');
    return `<div class="dov-year-wrap"><table class="dov-year"><thead><tr><th scope="col" class="dov-yp-date">Datum</th>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}

/** Month grid; each day shows its events compactly and is selectable. */
export function renderMonth(state: ViewState, events: EventOverview[], baseUrl: string): string {
    const byDay = new Map<string, EventOverview[]>();
    for (const ev of events) {
        const key = dayKey(ev.start);
        byDay.set(key, [...(byDay.get(key) ?? []), ev]);
    }
    const today = dayKey(startOfDay(new Date()));
    const month = state.month.getMonth();
    const head = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((d) => `<div class="dov-wd" role="columnheader">${d}</div>`).join('');
    const cells = monthGrid(state.month)
        .flat()
        .map((day) => {
            const key = dayKey(day);
            const list = byDay.get(key) ?? [];
            const counts = totals(list);
            const classes = [
                'dov-cell',
                day.getMonth() !== month ? 'dov-outside' : '',
                key === today ? 'dov-today' : '',
                counts.open ? 'dov-cell-open' : '',
                key === state.selectedDay ? 'dov-selected' : '',
            ].filter(Boolean).join(' ');
            const items = list
                // Clicking an event selects it for planning (and its day);
                // clicking elsewhere in the cell only selects the day.
                .map((ev) => `<li class="dov-mini${ev.counts.open ? ' dov-mini-open' : ''}${ev.eventId === state.selectedEventId ? ' dov-mini-selected' : ''}" data-action="select-event" data-event="${num(ev.eventId)}" data-day="${key}"${tip(TIPS.planEvent)}><span class="dov-time">${escapeHtml(formatTime(ev.start))}</span> <span class="dov-campus"${tip(TIPS.planEvent, ev.campus.name)}>${escapeHtml(ev.campus.short)}</span> <span class="dov-mini-name">${escapeHtml(ev.name)}</span>${ev.counts.open ? ` <strong class="dov-mini-count">${ev.counts.open} offen</strong>` : ''}</li>`)
                .join('');
            const label = `${formatDayLong(day)}: ${list.length} Termine${counts.open ? `, ${counts.open} offen` : ''}`;
            return `<button type="button" class="${classes}" data-action="select-day" data-day="${key}" aria-label="${escapeHtml(label)}" aria-pressed="${key === state.selectedDay}"${tip(TIPS.selectDay)}>
<span class="dov-daynum">${day.getDate()}</span>${counts.open ? `<span class="dov-daycount">${counts.open}</span>` : ''}
<ul class="dov-minis">${items}</ul></button>`;
        })
        .join('');
    const selected = state.selectedDay ? byDay.get(state.selectedDay) ?? [] : [];
    const detail = state.selectedDay
        ? `<div class="dov-detail" aria-live="polite">${renderList(selected, baseUrl, 'An diesem Tag keine Termine mit Diensten dieser Auswahl.', state.selectedEventId)}</div>`
        : `<p class="dov-hint">Tag anklicken, um die Dienste im Detail zu sehen.</p>`;
    return `<div class="dov-grid" role="grid">${head}${cells}</div>${detail}`;
}

/** Sections of the category list, in display order. */
const CATEGORY_GROUPS: { kind: ServiceCategory['kind']; label: string }[] = [
    { kind: 'group', label: 'Dienstgruppen' },
    { kind: 'service', label: 'Dienste' },
];

/** Toolbar with category, navigation, view and filters. */
export function renderToolbar(state: ViewState, categories: ServiceCategory[], campuses: CampusRef[], campusMenuOpen = false): string {
    const year = state.view === 'year';
    const option = (c: ServiceCategory) => `<option value="${escapeHtml(c.key)}"${c.key === state.categoryKey ? ' selected' : ''}>${escapeHtml(c.name)}</option>`;
    // The extension lists services merged by their first word ("Predigt A",
    // "Predigt B" → "Predigt"). Service groups appear only when passed; with
    // both kinds the list is split into sections.
    const kinds = CATEGORY_GROUPS.filter(({ kind }) => categories.some((c) => c.kind === kind));
    const options = kinds.length > 1
        ? kinds.map(({ kind, label }) => `<optgroup label="${label}">${categories.filter((c) => c.kind === kind).map(option).join('')}</optgroup>`).join('')
        : categories.map(option).join('');
    const fieldLabel = kinds.length === 1 && kinds[0]?.kind === 'service' ? 'Dienst' : 'Dienstgruppe oder Dienst';
    const view = (value: ViewMode, label: string) => `<option value="${value}"${state.view === value ? ' selected' : ''}>${label}</option>`;
    return `<div class="dov-toolbar">
<label class="dov-field"${tip(TIPS.category)}>${fieldLabel}
<select data-action="category">${options}</select></label>
<div class="dov-nav" role="group" aria-label="${year ? 'Jahr' : 'Monat'}">
<button type="button" data-action="prev" aria-label="${year ? TIPS.prevYear : TIPS.prevMonth}"${tip(year ? TIPS.prevYear : TIPS.prevMonth)}>‹</button>
<button type="button" data-action="today"${tip(year ? TIPS.currentYear : TIPS.currentMonth)}>Aktuell</button>
<button type="button" data-action="next" aria-label="${year ? TIPS.nextYear : TIPS.nextMonth}"${tip(year ? TIPS.nextYear : TIPS.nextMonth)}>›</button>
<strong class="dov-month">${escapeHtml(year ? String(state.month.getFullYear()) : formatMonth(state.month))}</strong>
</div>
<label class="dov-field dov-view-field"${tip(TIPS.view)}>Ansicht
<select data-action="view">${view('month', 'Monat')}${view('list', 'Liste')}${view('year', 'Jahresplan')}</select></label>
<label class="dov-check"${tip(TIPS.onlyOpen)}><input type="checkbox" data-action="only-open"${state.onlyOpen ? ' checked' : ''}> nur offene</label>
${campuses.length > 1 ? renderCampusFilter(state.hiddenCampusIds, campuses, campusMenuOpen) : ''}
</div>`;
}

/**
 * Campus filter as a drop-down like a spreadsheet filter: buttons "Alle" and
 * "Keine", then one checkbox per campus. Changes apply immediately; the menu
 * stays open (`open`) until clicked outside or closed with Escape.
 */
export function renderCampusFilter(hiddenCampusIds: number[], campuses: CampusRef[], open: boolean): string {
    const shown = campuses.filter((c) => !hiddenCampusIds.includes(c.id)).length;
    const label = shown === campuses.length ? 'Alle' : shown === 0 ? 'Keine' : `${shown} von ${campuses.length}`;
    const items = campuses
        .map((c) => {
            const checked = !hiddenCampusIds.includes(c.id);
            return `<li><label class="dov-check"${tip(TIPS.campusToggle)}><input type="checkbox" data-action="toggle-campus" data-campus="${num(c.id)}"${checked ? ' checked' : ''}> ${escapeHtml(c.name)}</label></li>`;
        })
        .join('');
    return `<details class="dov-filter${shown < campuses.length ? ' dov-filter-on' : ''}" data-part="campus-filter"${open ? ' open' : ''}>
<summary${tip(TIPS.campusFilter)}>Standorte: ${label}</summary>
<div class="dov-filter-menu" role="group" aria-label="Standorte">
<div class="dov-filter-all"><button type="button" data-action="campus-all"${tip(TIPS.campusAll)}>Alle</button><button type="button" data-action="campus-none"${tip(TIPS.campusNone)}>Keine</button></div>
<ul class="dov-filter-list">${items}</ul>
</div>
</details>`;
}

/** Summary of the visible month. */
export function renderSummary(events: EventOverview[]): string {
    return `<div class="dov-summary">${countBadges(totals(events), true)}<span class="dov-pill">${events.length} Termine</span></div>`;
}

/** User-facing description of a failed load: what happened and what to check. */
export interface LoadErrorText {
    message: string;
    hint: string;
}

/**
 * Describes a load error of the ChurchTools client (axios-style errors with
 * `response.status`/`response.data`). Only 403 points to missing rights; no
 * response at all means network trouble or a redirect to another address.
 * `dev` adds hints for `npm run dev` (extension/.env).
 */
export function describeLoadError(error: unknown, dev: boolean, writing = false): LoadErrorText {
    const err = (typeof error === 'object' && error !== null ? error : {}) as {
        message?: unknown;
        status?: unknown;
        response?: { status?: unknown; data?: unknown };
    };
    const status = typeof err.response?.status === 'number' ? err.response.status : typeof err.status === 'number' ? err.status : 0;
    const data = err.response?.data as { translatedMessage?: unknown; message?: unknown } | string | undefined;
    // Proxy messages are plain text; ChurchTools answers with JSON.
    const rawBody = typeof data === 'string' ? data : typeof data?.translatedMessage === 'string' ? data.translatedMessage : typeof data?.message === 'string' ? data.message : '';
    const body = rawBody.trim().slice(0, 300);
    const original = typeof err.message === 'string' ? err.message : String(error);
    if (status === 0) {
        return {
            message: `Keine Antwort von ChurchTools (${original}).`,
            hint: dev
                ? 'VITE_BASE_URL in extension/.env prüfen (Adresse, unter der ChurchTools im Browser läuft) und npm run dev neu starten; Meldungen im Terminal beachten.'
                : 'Verbindung prüfen und erneut versuchen.',
        };
    }
    if (status === 401) {
        return {
            message: 'Nicht angemeldet (HTTP 401).',
            hint: dev ? 'CT_LOGIN_TOKEN bzw. CT_USERNAME/CT_PASSWORD in extension/.env prüfen.' : 'Bitte in ChurchTools neu anmelden.',
        };
    }
    if (status === 403) {
        return {
            message: 'Keine Berechtigung (HTTP 403).',
            hint: writing
                ? 'Für das Einteilen sind Rechte zum Planen dieses Dienstes nötig. Bitte bei der ChurchTools-Administration nachfragen.'
                : 'Für diese Ansicht sind Leserechte in der Dienstplanung nötig. Bitte bei der ChurchTools-Administration nachfragen.',
        };
    }
    return { message: body || `${original} (HTTP ${status}).`, hint: 'Erneut versuchen; besteht der Fehler weiter, die Meldung an die Administration weitergeben.' };
}

/** Short message in the detail pane (result of an assignment). */
export interface StatusMessage {
    kind: 'info' | 'busy' | 'error';
    text: string;
}

/** Options of the detail pane. */
export interface DetailOptions {
    baseUrl: string;
    /** Service whose candidates are shown on the right (drop targets). */
    selectedServiceId: number | null;
    /** Candidate picked by click/tap (alternative to dragging). */
    pickedPersonId: number | null;
    status: StatusMessage | null;
}

/** "Gottesdienst, So 06.12.2026 10:00" – used in questions and messages. */
export function eventLabel(ev: EventOverview): string {
    return `${ev.name}, ${formatDayLong(ev.start)} ${formatTime(ev.start)}`;
}

/**
 * Detail pane of the selected event: every service with its slots. Slots
 * are drop targets (and click targets after picking a person); the slots of
 * the selected service are highlighted.
 */
export function renderEventDetail(ev: EventOverview | null, opts: DetailOptions): string {
    if (!ev) {
        return '<p class="dov-hint">Termin in der Liste oder im Kalender anklicken (oder „Planen“), um ihn hier zu planen.</p>';
    }
    const services = ev.services
        .map((svc) => {
            const active = svc.serviceId === opts.selectedServiceId;
            const slots = svc.slots
                .map((slot) => {
                    const text = slot.state === 'open' ? 'OFFEN' : slot.name || 'besetzt';
                    // Same function, same text as main.ts's 'slot' action: a
                    // slot of another service selects that service.
                    const title = !active ? TIPS.selectService : opts.pickedPersonId ? TIPS.assignHere : TIPS.dropHere;
                    return `<button type="button" class="dov-slot dov-${slot.state} dov-drop${active ? ' dov-drop-active' : ''}" data-action="slot" data-service="${num(svc.serviceId)}" data-request="${num(slot.requestId)}"${tip(title, slotStatus(slot))}>${escapeHtml(text)}</button>`;
                })
                .join('');
            return `<div class="dov-dsvc${active ? ' dov-dsvc-selected' : ''}">
<button type="button" class="dov-dsvc-name" data-action="select-service" data-service="${num(svc.serviceId)}" aria-pressed="${active}"${tip(TIPS.selectService)}>${escapeHtml(svc.name)}</button>
<span class="dov-slots">${slots}</span></div>`;
        })
        .join('');
    const status = opts.status ? `<p class="dov-status dov-status-${opts.status.kind}" role="status">${escapeHtml(opts.status.text)}</p>` : '<p class="dov-status" role="status"></p>';
    return `<header class="dov-detail-head">
<span class="dov-time">${escapeHtml(formatDayLong(ev.start))}, ${escapeHtml(formatTime(ev.start))}–${escapeHtml(formatTime(ev.end))}</span>
<a class="dov-event-name" href="${escapeHtml(eventUrl(opts.baseUrl, ev.eventId))}" target="_top"${tip(TIPS.openInChurchTools)}>${escapeHtml(ev.name)}</a>
<span class="dov-campus" title="${escapeHtml(ev.campus.name)}">${escapeHtml(ev.campus.short)}</span>
</header>
${status}
<div class="dov-dsvcs">${services || '<p class="dov-empty">Keine Dienste dieser Auswahl in diesem Termin.</p>'}</div>`;
}

/** What the candidate pane shows; `allCampuses`: option "alle Gemeinden". */
export type CandidatePane =
    | { state: 'none' }
    | { state: 'loading'; serviceName: string; allCampuses: boolean }
    | { state: 'error'; serviceName: string; message: string; allCampuses: boolean }
    | { state: 'ready'; serviceName: string; entries: PlanCandidate[]; pickedPersonId: number | null; allCampuses: boolean; note?: string };

/**
 * Name of a candidate as shown: in parentheses after an earlier decline (as
 * in ChurchTools), followed by the service groups (first word of the service
 * names) the person already serves in that day, e.g. "(Person B) (Ton)".
 */
export function candidateLabel(entry: Pick<CandidateEntry, 'name' | 'busyWith' | 'declined'>): string {
    const name = entry.declined ? `(${entry.name})` : entry.name;
    const groups = [...new Set(entry.busyWith.map(servicePrefix).filter(Boolean))];
    return groups.length ? `${name} (${groups.join(', ')})` : name;
}

/**
 * Persons who could do the selected service (absent persons and persons
 * already in the service are left out). Busy persons are grey with the
 * service group in parentheses; earlier declines in parentheses. With "alle
 * Gemeinden" persons of other campuses follow, marked with their campus.
 * Entries can be dragged onto a slot or picked by click.
 */
export function renderCandidates(pane: CandidatePane): string {
    if (pane.state === 'none') {
        return '<p class="dov-hint">Termin auswählen, um die verfügbaren Personen zu sehen.</p>';
    }
    const head = `<div class="dov-cands-top"><h3 class="dov-cands-head">Mögliche Personen: ${escapeHtml(pane.serviceName)}</h3>
<label class="dov-check dov-all-campuses"${tip(TIPS.allCampuses)}><input type="checkbox" data-action="all-campuses"${pane.allCampuses ? ' checked' : ''}> alle Gemeinden</label></div>`;
    if (pane.state === 'loading') {
        return `${head}<p class="dov-empty dov-searching" role="status" aria-busy="true">Verfügbare Personen werden gesucht …</p>`;
    }
    if (pane.state === 'error') {
        return `${head}<div class="dov-error" role="alert">${escapeHtml(pane.message)}</div>`;
    }
    const note = pane.note ? `<p class="dov-hint dov-note" role="note">${escapeHtml(pane.note)}</p>` : '';
    if (pane.entries.length === 0) {
        return `${head}${note}<p class="dov-empty">Keine Person verfügbar (abwesend, oder keine Gruppe mit diesem Dienst verbunden).</p>`;
    }
    const items = pane.entries
        .map((entry) => {
            const picked = entry.personId === pane.pickedPersonId;
            // Same action text for every candidate; details on further lines.
            const tooltip = [
                TIPS.pick,
                entry.campus ? `Aus ${entry.campus.name}` : '',
                entry.declined ? 'Hat für diesen Dienst schon einmal abgesagt' : '',
                busyTooltip(entry.busyWith),
            ].filter(Boolean).join('\n');
            const classes = ['dov-cand', entry.busyWith.length ? 'dov-busy' : '', entry.declined ? 'dov-declined' : '', entry.campus ? 'dov-foreign' : '', picked ? 'dov-picked' : ''].filter(Boolean).join(' ');
            const campus = entry.campus ? ` <span class="dov-campus">${escapeHtml(entry.campus.short)}</span>` : '';
            return `<li><button type="button" draggable="true" class="${classes}" data-action="pick" data-person="${num(entry.personId)}" aria-pressed="${picked}"${tip(tooltip)}>${escapeHtml(candidateLabel(entry))}${campus}</button></li>`;
        })
        .join('');
    return `${head}<p class="dov-hint">Auf einen Platz ziehen – oder antippen und dann den Platz wählen. Die Person wird angefragt.</p>${note}<ul class="dov-cands">${items}</ul>`;
}

/** Warning shown in `npm run dev`: assignments change the real instance. */
export function renderDevWarning(instanceUrl: string): string {
    return `<p class="dov-devwarn" role="note"><strong>Entwicklungsmodus:</strong> Einteilungen werden direkt in ${escapeHtml(instanceUrl)} gespeichert (Produktivdaten), und ChurchTools verschickt echte Anfragen.</p>`;
}

/** Legend explaining the colours. */
export function renderLegend(): string {
    return `<p class="dov-legend"><span class="dov-slot dov-open">OFFEN</span> unbesetzt
<span class="dov-slot dov-requested">Name</span> angefragt, nicht zugesagt
<span class="dov-slot dov-confirmed">Name</span> zugesagt</p>`;
}
