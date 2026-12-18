/**
 * DienstOverview – ChurchTools extension entry point.
 *
 * Shows all services of one category across campuses – service groups with
 * the same name, or services with the same first word ("Predigt A",
 * "Predigt B" → "Predigt") – in a month or list view and marks open positions.
 * The screen is split: the overview on top, below the selected event (left)
 * and the persons who could do the selected service (right). Dragging a
 * person onto a slot (or picking it and then the slot) assigns it as
 * "requested"; ChurchTools then asks the person.
 * Runs with the session and permissions of the logged-in ChurchTools user.
 */
import {
    addDays,
    addMonths,
    assignServiceRequest,
    buildServiceCategories,
    campusResolver,
    candidateEntries,
    categoryServiceIds,
    dayKey,
    displayName,
    endOfMonth,
    escapeHtml,
    initChurchTools,
    loadCalendars,
    loadCampuses,
    loadEventsWithServices,
    loadGroupCandidates,
    loadServiceCandidates,
    loadServiceGroups,
    loadServices,
    readPref,
    startOfDay,
    startOfMonth,
    writePref,
    type Absence,
    type CampusRef,
    type CandidateEntry,
    type CtClient,
    type CtEvent,
    type ServiceCategory,
    type ServiceGroup,
} from '@janmz/churchtools-utilities';
import { defaultServiceId, foreignGroups, hiddenNote, mergeCandidates, planAssignment, removeUnavailable, type PlanCandidate } from './assign';
import { buildOverview, buildYearRows, categoryCampuses, type EventOverview, type MasterData } from './overview';
import {
    describeLoadError,
    eventLabel,
    renderCandidates,
    renderDevWarning,
    renderEventDetail,
    renderLegend,
    renderList,
    renderMonth,
    renderSummary,
    renderToolbar,
    renderYear,
    TIPS,
    type CandidatePane,
    type StatusMessage,
    type ViewMode,
    type ViewState,
} from './view';
import { clampSplit, SPLIT_DEFAULT, SPLIT_MAX, SPLIT_MIN, SPLIT_STEP, splitFromPointer } from './split';
import './styles.css';

const PREF_KEY = `dienstoverview:${import.meta.env.VITE_KEY ?? 'dev'}:prefs`;
// Sample data only in `npm run dev`: a release build (npm run deploy) never
// contains it, even if extension/.env sets VITE_MOCK=1.
const MOCK = import.meta.env.DEV && import.meta.env.VITE_MOCK === '1';

/** Persisted preferences (no personal data). */
interface Prefs {
    categoryKey: string;
    view: ViewMode;
    onlyOpen: boolean;
    hiddenCampusIds: number[];
    /** Share of the overview in the split screen (missing in older prefs). */
    split?: number;
    /** Candidates of all campuses ("alle Gemeinden"; missing in older prefs). */
    allCampuses?: boolean;
}

const isPrefs = (value: unknown): value is Prefs => {
    const v = value as Partial<Prefs> | null;
    return !!v && typeof v.categoryKey === 'string' && (v.view === 'month' || v.view === 'list' || v.view === 'year') && typeof v.onlyOpen === 'boolean' && Array.isArray(v.hiddenCampusIds);
};

const root = document.querySelector<HTMLDivElement>('#app');
if (!root) {
    throw new Error('#app fehlt');
}
root.innerHTML = `<div class="dov">
<h2 class="dov-title">Dienstübersicht <small class="dov-version">v${escapeHtml(__APP_VERSION__)}</small></h2>
<div data-part="devwarn"></div>
<div class="dov-split" data-part="split">
<section class="dov-top" aria-label="Übersicht">
<div class="dov-top-head"><div data-part="toolbar"></div><div data-part="summary"></div></div>
<div class="dov-pane dov-top-body">
<div data-part="content" aria-busy="true"><p class="dov-empty">Lade Daten …</p></div>
<div data-part="legend">${renderLegend()}</div>
</div>
</section>
<div class="dov-splitter" data-part="splitter" role="separator" tabindex="0" aria-orientation="horizontal" aria-label="Aufteilung zwischen Übersicht und Planung" aria-valuemin="${SPLIT_MIN * 100}" aria-valuemax="${SPLIT_MAX * 100}" title="${escapeHtml(TIPS.splitter)}"></div>
<div class="dov-bottom">
<section class="dov-pane dov-details" data-part="details" aria-label="Termin planen" aria-live="polite"></section>
<aside class="dov-pane dov-candidates" data-part="candidates" aria-label="Mögliche Personen"></aside>
</div>
</div>
<dialog class="dov-dialog" data-part="dialog"><form method="dialog">
<p data-part="dialog-text"></p>
<div class="dov-dialog-actions"><button value="cancel" type="submit" title="${escapeHtml(TIPS.dialogCancel)}">Abbrechen</button><button value="ok" type="submit" class="dov-danger" title="${escapeHtml(TIPS.dialogReplace)}">Ersetzen</button></div>
</form></dialog>
</div>`;

const part = (name: string): HTMLElement => root.querySelector<HTMLElement>(`[data-part="${name}"]`)!;

let api: CtClient;
let baseUrl = '';
let master: MasterData = { services: [], calendars: [], campuses: [] };
let categories: ServiceCategory[] = [];
/** Events per month key (YYYY-MM), loaded on demand. */
const eventCache = new Map<string, Promise<CtEvent[]>>();
/** Incremented on every render; stale async results are discarded. */
let renderToken = 0;

/** Events of the current month and their overview (for the detail pane). */
let monthEvents: CtEvent[] = [];
let monthOverview: EventOverview[] = [];

/** Planning state (not persisted). */
let selectedServiceId: number | null = null;
let pickedPersonId: number | null = null;
let draggedPersonId: number | null = null;
let status: StatusMessage | null = null;
let saving = false;
/** Category and year the annual plan was last scrolled for (to today). */
let yearScrolled: string | null = null;
/** Campus filter menu open (survives re-rendering the toolbar). */
let campusMenuOpen = false;
/** Campuses of the current category (for "Keine"). */
let currentCampuses: CampusRef[] = [];
/** Candidate lists per "eventId:serviceId:own|all". */
const candidateCache = new Map<string, { state: 'loading' } | { state: 'ready'; entries: PlanCandidate[]; note?: string } | { state: 'error'; message: string }>();
/** Absences per "personId:YYYY-MM-DD" (option "alle Gemeinden"). */
const absenceCache = new Map<string, Promise<Absence[]>>();
/** Service groups (campus of a service) and the current selection. */
let serviceGroups: ServiceGroup[] = [];
let currentCategory: ServiceCategory | null = null;
const candidateKey = (eventId: number, serviceId: number | null): string => `${eventId}:${serviceId}:${allCampuses ? 'all' : 'own'}`;

const narrow = window.matchMedia('(max-width: 640px)');
const prefs = readPref<Prefs>(PREF_KEY, { categoryKey: '', view: narrow.matches ? 'list' : 'month', onlyOpen: false, hiddenCampusIds: [] }, isPrefs);
const state: ViewState = { ...prefs, month: startOfMonth(new Date()), selectedDay: null, selectedEventId: null };
/** Option "alle Gemeinden" in the candidate pane. */
let allCampuses = prefs.allCampuses === true;
let split = clampSplit(prefs.split);

function savePrefs(): void {
    writePref(PREF_KEY, { categoryKey: state.categoryKey, view: state.view, onlyOpen: state.onlyOpen, hiddenCampusIds: state.hiddenCampusIds, split, allCampuses } satisfies Prefs);
}

function monthKey(month: Date): string {
    return `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * Loads the events of a month. One extra day on both sides, because the
 * server interprets from/to in its own time zone; days are grouped locally.
 */
function eventsOfMonth(month: Date): Promise<CtEvent[]> {
    const key = monthKey(month);
    let pending = eventCache.get(key);
    if (!pending) {
        pending = loadEventsWithServices(api, addDays(startOfMonth(month), -1), addDays(endOfMonth(month), 1));
        pending.catch(() => eventCache.delete(key)); // allow a retry after errors
        eventCache.set(key, pending);
    }
    return pending;
}

/**
 * Loads the events of a calendar year (twelve cached month requests); events
 * near month borders come twice because of the extra days and are merged.
 */
async function eventsOfYear(year: number): Promise<CtEvent[]> {
    const months = await Promise.all(Array.from({ length: 12 }, (_, m) => eventsOfMonth(new Date(year, m, 1))));
    return [...new Map(months.flat().map((ev) => [ev.id, ev])).values()];
}

function showError(error: unknown): void {
    const { message, hint } = describeLoadError(error, import.meta.env.DEV);
    const content = part('content');
    content.setAttribute('aria-busy', 'false');
    content.innerHTML = `<div class="dov-error" role="alert"><strong>Fehler beim Laden.</strong> ${escapeHtml(message)}
<br>${escapeHtml(hint)}
<button type="button" data-action="retry" title="${escapeHtml(TIPS.retry)}">Erneut versuchen</button></div>`;
}

const serviceName = (serviceId: number): string => {
    const service = master.services.find((s) => s.id === serviceId);
    return service ? displayName(service) : `Dienst ${serviceId}`;
};

/** The selected event as shown in the overview (unfiltered), or null. */
function selectedEvent(): EventOverview | null {
    return monthOverview.find((ev) => ev.eventId === state.selectedEventId) ?? null;
}

/** Candidate pane of the selected service. */
function candidatePane(ev: EventOverview | null): CandidatePane {
    if (!ev || selectedServiceId === null) {
        return { state: 'none' };
    }
    const name = serviceName(selectedServiceId);
    const entry = candidateCache.get(candidateKey(ev.eventId, selectedServiceId));
    if (!entry || entry.state === 'loading') {
        return { state: 'loading', serviceName: name, allCampuses };
    }
    if (entry.state === 'error') {
        return { state: 'error', serviceName: name, message: entry.message, allCampuses };
    }
    return { state: 'ready', serviceName: name, entries: entry.entries, pickedPersonId, allCampuses, note: entry.note };
}

/** Renders the lower half (event details and candidates). */
function renderPlanning(): void {
    const ev = selectedEvent();
    if (ev && selectedServiceId !== null && !ev.services.some((s) => s.serviceId === selectedServiceId)) {
        selectedServiceId = null; // service not part of this event/selection
    }
    if (ev && selectedServiceId === null) {
        // The category has (normally) one service per event: activate it and
        // search the candidates in the background right away.
        selectedServiceId = defaultServiceId(ev);
        if (selectedServiceId !== null) loadCandidates(ev.eventId, selectedServiceId);
    }
    part('details').innerHTML = renderEventDetail(ev, { baseUrl, selectedServiceId, pickedPersonId, status });
    part('candidates').innerHTML = renderCandidates(candidatePane(ev));
}

/** Candidates of one service in one event, prepared for display. */
async function candidatesOf(eventId: number, serviceId: number): Promise<CandidateEntry[]> {
    const candidates = await loadServiceCandidates(api, eventId, serviceId);
    const records = monthEvents.find((e) => e.id === eventId)?.eventServices ?? [];
    return candidateEntries(candidates, records, serviceName, { eventId, serviceId });
}

/**
 * Members of the other campuses' groups for the same service, with absences
 * on the event's day ("alle Gemeinden"). Returns a note instead when
 * ChurchTools only allows the service's own groups.
 */
async function foreignCandidates(ev: EventOverview, serviceId: number): Promise<{ foreign: Array<{ campus: CampusRef; entries: CandidateEntry[] }>; note?: string }> {
    if (master.services.find((s) => s.id === serviceId)?.onlyAssignFromGroups) {
        return { foreign: [], note: 'Dieser Dienst erlaubt in ChurchTools nur Personen aus seinen eigenen Gruppen.' };
    }
    const targets = currentCategory ? foreignGroups(master.services, [...categoryServiceIds(currentCategory, master.services)], ev.campus.id, serviceGroups, master.campuses) : [];
    const foreign = await Promise.all(
        targets.map(async (t) => ({ campus: t.campus, entries: candidateEntries(await loadGroupCandidates(api, t.groupIds, ev.start, absenceCache), [], serviceName) })),
    );
    return { foreign };
}

/**
 * Loads (once) the candidates of the selected service and re-renders. With
 * "alle Gemeinden" the members of the same service's groups at other campuses
 * follow (from group memberships and absences, so it works on days without
 * an event there).
 */
function loadCandidates(eventId: number, serviceId: number): void {
    const key = candidateKey(eventId, serviceId);
    if (candidateCache.has(key)) {
        return;
    }
    candidateCache.set(key, { state: 'loading' });
    const ev = monthOverview.find((e) => e.eventId === eventId);
    Promise.all([candidatesOf(eventId, serviceId), allCampuses && ev ? foreignCandidates(ev, serviceId) : Promise.resolve({ foreign: [], note: undefined })])
        .then(([own, { foreign, note }]) => {
            const records = monthEvents.find((e) => e.id === eventId)?.eventServices ?? [];
            // Events of the day at all campuses: "Macht schon …" and the rules
            // who may not be offered (other campus, same category here).
            const day = ev ? dayKey(ev.start) : '';
            const resolve = campusResolver(master.calendars, master.campuses);
            const dayEvents = monthEvents
                .filter((e) => dayKey(new Date(e.startDate)) === day)
                .map((e) => ({ eventId: e.id, campus: resolve(e), canceled: e.isCanceled, records: e.eventServices ?? [] }));
            const dayRecords = dayEvents.flatMap((e) => e.records);
            const merged = mergeCandidates(own, foreign, records, dayRecords, serviceId, serviceName);
            const categoryIds = currentCategory ? categoryServiceIds(currentCategory, master.services) : new Set<number>();
            const { entries, hidden } = ev
                ? removeUnavailable(merged, { eventId, campusId: ev.campus.id, serviceId }, dayEvents, categoryIds, serviceName)
                : { entries: merged, hidden: [] };
            const notes = [note, hiddenNote(hidden)].filter(Boolean).join(' ');
            candidateCache.set(key, { state: 'ready', entries, note: notes || undefined });
        })
        .catch((error: unknown) => {
            const { message, hint } = describeLoadError(error, import.meta.env.DEV);
            candidateCache.set(key, { state: 'error', message: `${message} ${hint}` });
        })
        .finally(renderPlanning);
}

async function render(): Promise<void> {
    const token = ++renderToken;
    // Keys saved before 0.1.1 had no kind prefix; they meant service groups.
    const savedKey = state.categoryKey.includes(':') ? state.categoryKey : `group:${state.categoryKey}`;
    const category = categories.find((c) => c.key === savedKey) ?? categories[0];
    if (!category) {
        part('toolbar').innerHTML = '';
        part('content').innerHTML = '<p class="dov-empty">Keine Dienste sichtbar. Für diese Ansicht sind Leserechte in der Dienstplanung nötig.</p>';
        return;
    }
    state.categoryKey = category.key;
    currentCategory = category;
    const content = part('content');
    content.setAttribute('aria-busy', 'true');

    let events: CtEvent[];
    try {
        events = state.view === 'year' ? await eventsOfYear(state.month.getFullYear()) : await eventsOfMonth(state.month);
    } catch (error) {
        if (token === renderToken) showError(error);
        return;
    }
    if (token !== renderToken) {
        return; // a newer render started meanwhile
    }

    // Shown period: the month, or the whole year in the annual plan.
    const yearView = state.view === 'year';
    const first = yearView ? new Date(state.month.getFullYear(), 0, 1) : startOfMonth(state.month);
    const end = yearView ? new Date(state.month.getFullYear() + 1, 0, 1) : addDays(endOfMonth(state.month), 1);
    const inMonth = (d: Date) => d >= first && d < end;
    const all = buildOverview(events, master, category).filter((ev) => inMonth(ev.start));
    const campuses = categoryCampuses(category, master, all);
    const filtered = campuses.some((c) => state.hiddenCampusIds.includes(c.id));
    const visible = buildOverview(events, master, category, {
        onlyOpen: state.onlyOpen,
        campusIds: filtered ? campuses.map((c) => c.id).filter((id) => !state.hiddenCampusIds.includes(id)) : undefined,
    }).filter((ev) => inMonth(ev.start));
    monthEvents = events;
    monthOverview = all;
    currentCampuses = campuses;

    // Re-rendering replaces the filter menu: keep it open and keep the focus.
    const focused = document.activeElement instanceof HTMLElement && part('toolbar').contains(document.activeElement)
        ? (document.activeElement.dataset.campus ? `[data-campus="${document.activeElement.dataset.campus}"]` : document.activeElement.dataset.action ? `[data-action="${document.activeElement.dataset.action}"]` : null)
        : null;
    part('toolbar').innerHTML = renderToolbar(state, categories, campuses, campusMenuOpen);
    if (focused) part('toolbar').querySelector<HTMLElement>(focused)?.focus();
    part('summary').innerHTML = renderSummary(visible);
    const period = yearView ? 'in diesem Jahr' : 'in diesem Monat';
    const emptyText = state.onlyOpen ? `Keine offenen Positionen ${period}.` : `Keine Termine mit Diensten dieser Auswahl ${period}.`;
    if (yearView) {
        const shown = campuses.filter((c) => !state.hiddenCampusIds.includes(c.id));
        const rows = buildYearRows(visible, shown.map((c) => c.id));
        const today = dayKey(startOfDay(new Date()));
        const upcoming = rows.find((row) => row.key >= today)?.key ?? null;
        content.innerHTML = renderYear(rows, shown, baseUrl, state.selectedEventId, emptyText, upcoming);
        const yearKey = `${category.key}:${state.month.getFullYear()}`;
        if (yearKey !== yearScrolled) {
            yearScrolled = yearKey;
            scrollYearTo(upcoming);
        }
    } else {
        yearScrolled = null;
        content.innerHTML = state.view === 'month' ? renderMonth(state, visible, baseUrl) : renderList(visible, baseUrl, emptyText, state.selectedEventId);
    }
    content.setAttribute('aria-busy', 'false');
    renderPlanning();
}

/**
 * Scrolls the annual plan so that the row of `key` (first day from today)
 * sits right below the sticky campus header; without a key to the top.
 */
function scrollYearTo(key: string | null): void {
    const wrap = part('content').querySelector<HTMLElement>('.dov-year-wrap');
    if (!wrap) return;
    // Phones scroll the table itself, wide screens the overview pane.
    const scroller = getComputedStyle(wrap).overflowY === 'auto' ? wrap : wrap.closest<HTMLElement>('.dov-top-body');
    if (!scroller) return;
    const row = key ? wrap.querySelector<HTMLElement>(`tr[data-day="${key}"]`) : null;
    const headHeight = wrap.querySelector('thead')?.getBoundingClientRect().height ?? 0;
    scroller.scrollTop = row ? scroller.scrollTop + row.getBoundingClientRect().top - scroller.getBoundingClientRect().top - headHeight : 0;
}

function update(change: () => void): void {
    change();
    savePrefs();
    void render();
}

/** Clears the planning selection (other month, other category). */
function resetPlanning(): void {
    state.selectedEventId = null;
    selectedServiceId = null;
    pickedPersonId = null;
    status = null;
}

/** Clears the planning selection when its event's campus was filtered out. */
function resetPlanningIfHidden(): void {
    const ev = selectedEvent();
    if (ev && state.hiddenCampusIds.includes(ev.campus.id)) resetPlanning();
}

/** Shows the replace question; resolves true when confirmed. */
function confirmReplace(question: string): Promise<boolean> {
    const dialog = part('dialog') as HTMLDialogElement;
    if (typeof dialog.showModal !== 'function') {
        return Promise.resolve(window.confirm(question));
    }
    part('dialog-text').textContent = question;
    return new Promise((resolve) => {
        dialog.addEventListener('close', () => resolve(dialog.returnValue === 'ok'), { once: true });
        dialog.returnValue = '';
        dialog.showModal();
    });
}

/** Assigns a candidate to a slot of the selected service (after asking, if occupied). */
async function assign(requestId: number, personId: number): Promise<void> {
    const ev = selectedEvent();
    const service = ev?.services.find((s) => s.serviceId === selectedServiceId);
    const slot = service?.slots.find((s) => s.requestId === requestId);
    const entry = ev ? candidateCache.get(candidateKey(ev.eventId, selectedServiceId)) : undefined;
    const candidate = entry?.state === 'ready' ? entry.entries.find((e) => e.personId === personId) : undefined;
    if (!ev || !service || !slot || !candidate || saving) {
        return;
    }
    const plan = planAssignment(slot, candidate, service.name, eventLabel(ev));
    if (plan.kind === 'noop') {
        status = { kind: 'info', text: plan.message };
        renderPlanning();
        return;
    }
    if (plan.kind === 'confirm' && !(await confirmReplace(plan.question))) {
        return;
    }
    saving = true;
    status = { kind: 'busy', text: `Teile ${candidate.name} für ${service.name} ein …` };
    renderPlanning();
    let saved = false;
    try {
        await assignServiceRequest(api, ev.eventId, requestId, personId);
        saved = true;
        status = { kind: 'info', text: `${candidate.name} ist für ${service.name} eingeteilt und wird angefragt.` };
        pickedPersonId = null;
        // Reload the event's month (and the neighbours, whose extra days may
        // contain it) and the candidates of this event (busy hints change).
        for (const offset of [-1, 0, 1]) eventCache.delete(monthKey(addMonths(startOfMonth(ev.start), offset)));
        for (const key of [...candidateCache.keys()]) {
            if (key.startsWith(`${ev.eventId}:`)) candidateCache.delete(key);
        }
    } catch (error) {
        const { message, hint } = describeLoadError(error, import.meta.env.DEV, true);
        status = { kind: 'error', text: `Einteilen fehlgeschlagen: ${message} ${hint}` };
    } finally {
        saving = false;
        await render();
    }
    if (saved) {
        loadCandidates(ev.eventId, service.serviceId); // uses the reloaded events
    }
}

/**
 * Shows an event in the planning panes. `day` (from the month grid) also
 * marks its day in the calendar.
 */
function selectEvent(id: number, day?: string): void {
    const dayChanged = day !== undefined && day !== state.selectedDay;
    if (dayChanged) state.selectedDay = day;
    if (id !== state.selectedEventId) {
        state.selectedEventId = id;
        selectedServiceId = null;
        pickedPersonId = null;
        status = null;
        // On phones the planning panes follow the whole list: jump there.
        void render().then(() => {
            if (narrow.matches) part('details').scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
    } else if (dayChanged) {
        void render();
    }
}

function selectService(serviceId: number): void {
    const ev = selectedEvent();
    if (!ev) return;
    if (selectedServiceId !== serviceId) {
        selectedServiceId = serviceId;
        pickedPersonId = null;
    }
    loadCandidates(ev.eventId, serviceId);
    renderPlanning();
}

root.addEventListener('click', (event) => {
    const target = (event.target as HTMLElement).closest<HTMLElement>('[data-action]');
    if (!target || target.tagName === 'SELECT' || target.tagName === 'INPUT') {
        return;
    }
    switch (target.dataset.action) {
        case 'prev':
            update(() => { state.month = addMonths(state.month, state.view === 'year' ? -12 : -1); state.selectedDay = null; resetPlanning(); });
            break;
        case 'next':
            update(() => { state.month = addMonths(state.month, state.view === 'year' ? 12 : 1); state.selectedDay = null; resetPlanning(); });
            break;
        case 'today':
            update(() => { state.month = startOfMonth(new Date()); state.selectedDay = null; resetPlanning(); });
            break;
        case 'campus-all':
            update(() => { state.hiddenCampusIds = []; resetPlanningIfHidden(); });
            break;
        case 'campus-none':
            update(() => { state.hiddenCampusIds = currentCampuses.map((c) => c.id); resetPlanningIfHidden(); });
            break;
        case 'select-day': {
            const day = target.dataset.day ?? null;
            // Wide screens show the events in the grid and no day list below
            // it: a click on the day plans its first event (open ones first).
            const minis = narrow.matches ? [] : [...target.querySelectorAll<HTMLElement>('.dov-mini[data-event]')];
            const first = minis.find((m) => m.classList.contains('dov-mini-open')) ?? minis[0];
            if (first) {
                selectEvent(Number(first.dataset.event), day ?? undefined);
            } else {
                update(() => { state.selectedDay = state.selectedDay === day ? null : day; });
            }
            break;
        }
        case 'select-event':
            selectEvent(Number(target.dataset.event), target.dataset.day);
            break;
        case 'select-service':
            selectService(Number(target.dataset.service));
            break;
        case 'slot': {
            const serviceId = Number(target.dataset.service);
            if (serviceId === selectedServiceId && pickedPersonId !== null) {
                void assign(Number(target.dataset.request), pickedPersonId);
            } else {
                selectService(serviceId);
            }
            break;
        }
        case 'pick': {
            const id = Number(target.dataset.person);
            pickedPersonId = pickedPersonId === id ? null : id;
            renderPlanning();
            break;
        }
        case 'retry':
            void start();
            break;
        // 'open-link': the browser follows the link into ChurchTools.
    }
});

root.addEventListener('change', (event) => {
    const target = event.target as HTMLInputElement | HTMLSelectElement;
    if (target.dataset.action === 'all-campuses') {
        allCampuses = (target as HTMLInputElement).checked;
        pickedPersonId = null;
        savePrefs();
        const ev = selectedEvent();
        if (ev && selectedServiceId !== null) loadCandidates(ev.eventId, selectedServiceId);
        renderPlanning();
    } else if (target.dataset.action === 'view') {
        const value = target.value;
        update(() => { state.view = value === 'list' || value === 'year' ? value : 'month'; });
    } else if (target.dataset.action === 'category') {
        update(() => { state.categoryKey = target.value; state.hiddenCampusIds = []; resetPlanning(); });
    } else if (target.dataset.action === 'toggle-campus') {
        const id = Number(target.dataset.campus);
        update(() => {
            state.hiddenCampusIds = (target as HTMLInputElement).checked ? state.hiddenCampusIds.filter((c) => c !== id) : [...state.hiddenCampusIds, id];
            resetPlanningIfHidden();
        });
    } else if (target.dataset.action === 'only-open') {
        update(() => { state.onlyOpen = (target as HTMLInputElement).checked; });
    }
});

/* Drag & drop: candidates (right) onto slots of the selected service. */
const DRAG_TYPE = 'application/x-dienstoverview-person';
const dropTarget = (event: DragEvent): HTMLElement | null => (event.target as HTMLElement).closest<HTMLElement>('.dov-drop-active');

root.addEventListener('dragstart', (event) => {
    const source = (event.target as HTMLElement).closest<HTMLElement>('[data-action="pick"]');
    if (!source || !event.dataTransfer) return;
    draggedPersonId = Number(source.dataset.person);
    event.dataTransfer.setData(DRAG_TYPE, String(draggedPersonId));
    event.dataTransfer.setData('text/plain', source.textContent ?? '');
    event.dataTransfer.effectAllowed = 'copy';
    part('details').classList.add('dov-dragging');
});
root.addEventListener('dragend', () => {
    draggedPersonId = null;
    part('details').classList.remove('dov-dragging');
    root.querySelectorAll('.dov-drop-hover').forEach((el) => el.classList.remove('dov-drop-hover'));
});
root.addEventListener('dragover', (event) => {
    const slot = dropTarget(event);
    if (slot && draggedPersonId !== null) {
        event.preventDefault();
        if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
        slot.classList.add('dov-drop-hover');
    }
});
root.addEventListener('dragleave', (event) => {
    dropTarget(event)?.classList.remove('dov-drop-hover');
});
root.addEventListener('drop', (event) => {
    const slot = dropTarget(event);
    const personId = Number(event.dataTransfer?.getData(DRAG_TYPE) || draggedPersonId);
    if (!slot || !personId) return;
    event.preventDefault();
    slot.classList.remove('dov-drop-hover');
    void assign(Number(slot.dataset.request), personId);
});

/* Campus filter menu: stays open while ticking boxes, closes on a click
   outside or Escape (like a spreadsheet filter). "toggle" does not bubble. */
root.addEventListener('toggle', (event) => {
    const menu = event.target as HTMLElement;
    if (menu.dataset.part === 'campus-filter') campusMenuOpen = (menu as HTMLDetailsElement).open;
}, true);
document.addEventListener('pointerdown', (event) => {
    const menu = root.querySelector<HTMLDetailsElement>('[data-part="campus-filter"]');
    if (menu?.open && !menu.contains(event.target as Node)) {
        menu.open = false;
        campusMenuOpen = false;
    }
});
root.addEventListener('keydown', (event) => {
    const menu = (event.target as HTMLElement).closest<HTMLDetailsElement>('[data-part="campus-filter"]');
    if (event.key === 'Escape' && menu?.open) {
        menu.open = false;
        campusMenuOpen = false;
        menu.querySelector('summary')?.focus();
    }
});

/* Movable divider between overview and planning panes. */
function applySplit(): void {
    part('split').style.setProperty('--dov-split', String(split));
    part('splitter').setAttribute('aria-valuenow', String(Math.round(split * 100)));
}
function setSplit(ratio: number): void {
    split = clampSplit(ratio);
    applySplit();
}
const splitter = part('splitter');
splitter.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    splitter.setPointerCapture(event.pointerId);
    splitter.classList.add('dov-splitter-active');
});
splitter.addEventListener('pointermove', (event) => {
    if (!splitter.hasPointerCapture(event.pointerId)) return;
    const area = part('split').getBoundingClientRect();
    setSplit(splitFromPointer(event.clientY, area.top, area.height, splitter.offsetHeight));
});
const endDrag = (event: PointerEvent) => {
    if (!splitter.hasPointerCapture(event.pointerId)) return;
    splitter.releasePointerCapture(event.pointerId);
    splitter.classList.remove('dov-splitter-active');
    savePrefs();
};
splitter.addEventListener('pointerup', endDrag);
splitter.addEventListener('pointercancel', endDrag);
splitter.addEventListener('dblclick', () => { setSplit(SPLIT_DEFAULT); savePrefs(); });
splitter.addEventListener('keydown', (event) => {
    const step = { ArrowUp: -SPLIT_STEP, ArrowDown: SPLIT_STEP, Home: SPLIT_MIN - split, End: SPLIT_MAX - split }[event.key];
    if (step === undefined) return;
    event.preventDefault();
    setSplit(split + step);
    savePrefs();
});
applySplit();

async function start(): Promise<void> {
    try {
        if (MOCK) {
            // Development only: sample data, no ChurchTools needed.
            ({ mockClient: api } = await import('./mock'));
            baseUrl = 'https://example.church.tools';
        } else {
            // In `npm run dev` the dev server's proxy forwards /api and logs
            // in (extension/dev-proxy.ts); no credentials in client code.
            ({ api, baseUrl } = initChurchTools({
                mode: import.meta.env.MODE,
                // Only in development: a production build must not contain the
                // instance address from .env (inside ChurchTools it comes from
                // window.settings.base_url).
                devBaseUrl: import.meta.env.DEV ? import.meta.env.VITE_BASE_URL : undefined,
                devProxy: import.meta.env.DEV,
            }));
            if (import.meta.env.DEV) {
                part('devwarn').innerHTML = renderDevWarning(baseUrl);
            }
        }
        const [groups, services, campuses, calendars] = await Promise.all([
            loadServiceGroups(api),
            loadServices(api),
            loadCampuses(api),
            // Without calendar rights the campus comes from the event data.
            loadCalendars(api).catch(() => []),
        ]);
        master = { services, campuses, calendars };
        serviceGroups = groups;
        // Only services merged by their first word ("Predigt A" … → "Predigt");
        // a saved service-group choice falls back to the first service.
        categories = buildServiceCategories(services, groups);
        await render();
    } catch (error) {
        showError(error);
    }
}

void start();
