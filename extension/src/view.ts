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
    startOfDay,
    type CampusRef,
    type ServiceCategory,
} from '@janmz/churchtools-utilities';
import { eventUrl, totals, type Counts, type EventOverview, type Slot } from './overview';

export type ViewMode = 'month' | 'list';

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
}

const STATE_LABEL: Record<Slot['state'], string> = { open: 'offen', requested: 'angefragt', confirmed: 'zugesagt' };

function slotChip(slot: Slot): string {
    const text = slot.state === 'open' ? 'OFFEN' : slot.name || 'besetzt';
    const title = slot.state === 'open' ? 'Offene Position' : `${slot.name || 'besetzt'} – ${STATE_LABEL[slot.state]}`;
    return `<span class="dov-slot dov-${slot.state}" title="${escapeHtml(title)}">${escapeHtml(text)}</span>`;
}

function countBadges(counts: Counts, withZero = false): string {
    const parts: string[] = [];
    if (counts.open || withZero) parts.push(`<span class="dov-pill dov-open">${counts.open} offen</span>`);
    if (counts.requested || withZero) parts.push(`<span class="dov-pill dov-requested">${counts.requested} angefragt</span>`);
    if (withZero) parts.push(`<span class="dov-pill dov-confirmed">${counts.confirmed} zugesagt</span>`);
    return parts.join('');
}

/** One event with all its service slots. */
export function renderEvent(ev: EventOverview, baseUrl: string): string {
    const services = ev.services
        .map((svc) => `<div class="dov-svc"><span class="dov-svc-name">${escapeHtml(svc.name)}</span><span class="dov-slots">${svc.slots.map(slotChip).join('')}</span></div>`)
        .join('');
    return `<article class="dov-event${ev.counts.open ? ' dov-has-open' : ''}">
<header class="dov-event-head">
<span class="dov-time">${escapeHtml(formatTime(ev.start))}</span>
<a class="dov-event-name" href="${escapeHtml(eventUrl(baseUrl, ev.eventId))}" target="_top">${escapeHtml(ev.name)}</a>
<span class="dov-campus" title="${escapeHtml(ev.campus.name)}">${escapeHtml(ev.campus.short)}</span>
${countBadges(ev.counts)}
</header>
${services}
</article>`;
}

/** Events grouped by local day. */
export function renderList(events: EventOverview[], baseUrl: string, emptyText: string): string {
    if (events.length === 0) {
        return `<p class="dov-empty">${escapeHtml(emptyText)}</p>`;
    }
    const days = new Map<string, EventOverview[]>();
    for (const ev of events) {
        const key = dayKey(ev.start);
        days.set(key, [...(days.get(key) ?? []), ev]);
    }
    return [...days.values()]
        .map((list) => `<section class="dov-day"><h3>${escapeHtml(formatDayLong(list[0]!.start))}</h3>${list.map((ev) => renderEvent(ev, baseUrl)).join('')}</section>`)
        .join('');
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
                .map((ev) => `<li class="${ev.counts.open ? 'dov-mini dov-mini-open' : 'dov-mini'}"><span class="dov-time">${escapeHtml(formatTime(ev.start))}</span> <span class="dov-campus">${escapeHtml(ev.campus.short)}</span> <span class="dov-mini-name">${escapeHtml(ev.name)}</span>${ev.counts.open ? ` <strong class="dov-mini-count">${ev.counts.open} offen</strong>` : ''}</li>`)
                .join('');
            const label = `${formatDayLong(day)}: ${list.length} Termine${counts.open ? `, ${counts.open} offen` : ''}`;
            return `<button type="button" class="${classes}" data-action="select-day" data-day="${key}" aria-label="${escapeHtml(label)}" aria-pressed="${key === state.selectedDay}">
<span class="dov-daynum">${day.getDate()}</span>${counts.open ? `<span class="dov-daycount">${counts.open}</span>` : ''}
<ul class="dov-minis">${items}</ul></button>`;
        })
        .join('');
    const selected = state.selectedDay ? byDay.get(state.selectedDay) ?? [] : [];
    const detail = state.selectedDay
        ? `<div class="dov-detail" aria-live="polite">${renderList(selected, baseUrl, 'An diesem Tag keine Termine mit Diensten dieser Auswahl.')}</div>`
        : `<p class="dov-hint">Tag anklicken, um die Dienste im Detail zu sehen.</p>`;
    return `<div class="dov-grid" role="grid">${head}${cells}</div>${detail}`;
}

/** Sections of the category list, in display order. */
const CATEGORY_GROUPS: { kind: ServiceCategory['kind']; label: string }[] = [
    { kind: 'group', label: 'Dienstgruppen' },
    { kind: 'service', label: 'Dienste' },
];

/** Toolbar with category, navigation, view and filters. */
export function renderToolbar(state: ViewState, categories: ServiceCategory[], campuses: CampusRef[]): string {
    const option = (c: ServiceCategory) => `<option value="${escapeHtml(c.key)}"${c.key === state.categoryKey ? ' selected' : ''}>${escapeHtml(c.name)}</option>`;
    // Two switchable kinds in one list: service groups, and services merged
    // by their first word ("Predigt A", "Predigt B" → "Predigt").
    const options = CATEGORY_GROUPS.map(({ kind, label }) => {
        const items = categories.filter((c) => c.kind === kind).map(option).join('');
        return items ? `<optgroup label="${label}">${items}</optgroup>` : '';
    }).join('');
    const campusChips = campuses
        .map((c) => {
            const active = !state.hiddenCampusIds.includes(c.id);
            return `<button type="button" class="dov-chip${active ? ' dov-chip-on' : ''}" data-action="toggle-campus" data-campus="${c.id}" aria-pressed="${active}" title="${escapeHtml(c.name)}">${escapeHtml(c.name)}</button>`;
        })
        .join('');
    return `<div class="dov-toolbar">
<label class="dov-field">Dienstgruppe oder Dienst
<select data-action="category">${options}</select></label>
<div class="dov-nav" role="group" aria-label="Monat">
<button type="button" data-action="prev" aria-label="Vorheriger Monat">‹</button>
<button type="button" data-action="today">Heute</button>
<button type="button" data-action="next" aria-label="Nächster Monat">›</button>
<strong class="dov-month">${escapeHtml(formatMonth(state.month))}</strong>
</div>
<div class="dov-views" role="group" aria-label="Ansicht">
<button type="button" data-action="view" data-view="month" aria-pressed="${state.view === 'month'}">Monat</button>
<button type="button" data-action="view" data-view="list" aria-pressed="${state.view === 'list'}">Liste</button>
</div>
<label class="dov-check"><input type="checkbox" data-action="only-open"${state.onlyOpen ? ' checked' : ''}> nur offene</label>
</div>
${campuses.length > 1 ? `<div class="dov-campuses" role="group" aria-label="Standorte">${campusChips}</div>` : ''}`;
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
export function describeLoadError(error: unknown, dev: boolean): LoadErrorText {
    const err = (typeof error === 'object' && error !== null ? error : {}) as {
        message?: unknown;
        status?: unknown;
        response?: { status?: unknown; data?: unknown };
    };
    const status = typeof err.response?.status === 'number' ? err.response.status : typeof err.status === 'number' ? err.status : 0;
    const body = typeof err.response?.data === 'string' ? err.response.data.trim().slice(0, 300) : '';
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
            hint: 'Für diese Ansicht sind Leserechte in der Dienstplanung nötig. Bitte bei der ChurchTools-Administration nachfragen.',
        };
    }
    return { message: body || `${original} (HTTP ${status}).`, hint: 'Erneut versuchen; besteht der Fehler weiter, die Meldung an die Administration weitergeben.' };
}

/** Legend explaining the colours. */
export function renderLegend(): string {
    return `<p class="dov-legend"><span class="dov-slot dov-open">OFFEN</span> unbesetzt
<span class="dov-slot dov-requested">Name</span> angefragt, nicht zugesagt
<span class="dov-slot dov-confirmed">Name</span> zugesagt</p>`;
}
