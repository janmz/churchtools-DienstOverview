/**
 * DienstOverview – ChurchTools extension entry point.
 *
 * Shows all services of one category across campuses – service groups with
 * the same name, or services with the same first word ("Predigt A",
 * "Predigt B" → "Predigt") – in a month or list view and marks open positions.
 * Runs with the session and permissions of the logged-in ChurchTools user.
 */
import {
    addDays,
    addMonths,
    buildCategories,
    buildServiceCategories,
    endOfMonth,
    escapeHtml,
    initChurchTools,
    loadCalendars,
    loadCampuses,
    loadEventsWithServices,
    loadServiceGroups,
    loadServices,
    readPref,
    startOfMonth,
    writePref,
    type CtEvent,
    type CtReader,
    type ServiceCategory,
} from '@janmz/churchtools-utilities';
import { buildOverview, categoryCampuses, type MasterData } from './overview';
import { renderLegend, renderList, renderMonth, renderSummary, renderToolbar, type ViewMode, type ViewState } from './view';
import './styles.css';

const PREF_KEY = `dienstoverview:${import.meta.env.VITE_KEY ?? 'dev'}:prefs`;

/** Persisted preferences (no personal data). */
interface Prefs {
    categoryKey: string;
    view: ViewMode;
    onlyOpen: boolean;
    hiddenCampusIds: number[];
}

const isPrefs = (value: unknown): value is Prefs => {
    const v = value as Partial<Prefs> | null;
    return !!v && typeof v.categoryKey === 'string' && (v.view === 'month' || v.view === 'list') && typeof v.onlyOpen === 'boolean' && Array.isArray(v.hiddenCampusIds);
};

const root = document.querySelector<HTMLDivElement>('#app');
if (!root) {
    throw new Error('#app fehlt');
}
root.innerHTML = `<div class="dov">
<h2 class="dov-title">Dienstübersicht <small class="dov-version">v${escapeHtml(__APP_VERSION__)}</small></h2>
<div data-part="toolbar"></div><div data-part="summary"></div>
<div data-part="content" aria-busy="true"><p class="dov-empty">Lade Daten …</p></div>
<div data-part="legend">${renderLegend()}</div></div>`;

const part = (name: string): HTMLElement => root.querySelector<HTMLElement>(`[data-part="${name}"]`)!;

let api: CtReader;
let baseUrl = '';
let master: MasterData = { services: [], calendars: [], campuses: [] };
let categories: ServiceCategory[] = [];
/** Events per month key (YYYY-MM), loaded on demand. */
const eventCache = new Map<string, Promise<CtEvent[]>>();
/** Incremented on every render; stale async results are discarded. */
let renderToken = 0;

const narrow = window.matchMedia('(max-width: 640px)');
const prefs = readPref<Prefs>(PREF_KEY, { categoryKey: '', view: narrow.matches ? 'list' : 'month', onlyOpen: false, hiddenCampusIds: [] }, isPrefs);
const state: ViewState = { ...prefs, month: startOfMonth(new Date()), selectedDay: null };

function savePrefs(): void {
    writePref(PREF_KEY, { categoryKey: state.categoryKey, view: state.view, onlyOpen: state.onlyOpen, hiddenCampusIds: state.hiddenCampusIds } satisfies Prefs);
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

function showError(error: unknown): void {
    const message = error instanceof Error ? error.message : String(error);
    const content = part('content');
    content.setAttribute('aria-busy', 'false');
    content.innerHTML = `<div class="dov-error" role="alert"><strong>Fehler beim Laden.</strong> ${escapeHtml(message)}
<br>Fehlende Rechte für die Dienstplanung? Bitte bei der ChurchTools-Administration nachfragen.
<button type="button" data-action="retry">Erneut versuchen</button></div>`;
}

async function render(): Promise<void> {
    const token = ++renderToken;
    // Keys saved before 0.1.1 had no kind prefix; they meant service groups.
    const savedKey = state.categoryKey.includes(':') ? state.categoryKey : `group:${state.categoryKey}`;
    const category = categories.find((c) => c.key === savedKey) ?? categories[0];
    if (!category) {
        part('toolbar').innerHTML = '';
        part('content').innerHTML = '<p class="dov-empty">Keine Dienstgruppen sichtbar. Für diese Ansicht sind Leserechte in der Dienstplanung nötig.</p>';
        return;
    }
    state.categoryKey = category.key;
    const content = part('content');
    content.setAttribute('aria-busy', 'true');

    let events: CtEvent[];
    try {
        events = await eventsOfMonth(state.month);
    } catch (error) {
        if (token === renderToken) showError(error);
        return;
    }
    if (token !== renderToken) {
        return; // a newer render started meanwhile
    }

    const first = startOfMonth(state.month);
    const last = endOfMonth(state.month);
    const inMonth = (d: Date) => d >= first && d < addDays(last, 1);
    const all = buildOverview(events, master, category).filter((ev) => inMonth(ev.start));
    const campuses = categoryCampuses(category, master, all);
    const visible = buildOverview(events, master, category, {
        onlyOpen: state.onlyOpen,
        campusIds: campuses.map((c) => c.id).filter((id) => !state.hiddenCampusIds.includes(id)),
    }).filter((ev) => inMonth(ev.start));

    part('toolbar').innerHTML = renderToolbar(state, categories, campuses);
    part('summary').innerHTML = renderSummary(visible);
    const emptyText = state.onlyOpen ? 'Keine offenen Positionen in diesem Monat.' : 'Keine Termine mit Diensten dieser Auswahl in diesem Monat.';
    content.innerHTML = state.view === 'month' ? renderMonth(state, visible, baseUrl) : renderList(visible, baseUrl, emptyText);
    content.setAttribute('aria-busy', 'false');
}

function update(change: () => void): void {
    change();
    savePrefs();
    void render();
}

root.addEventListener('click', (event) => {
    const target = (event.target as HTMLElement).closest<HTMLElement>('[data-action]');
    if (!target || target.tagName === 'SELECT' || target.tagName === 'INPUT') {
        return;
    }
    switch (target.dataset.action) {
        case 'prev':
            update(() => { state.month = addMonths(state.month, -1); state.selectedDay = null; });
            break;
        case 'next':
            update(() => { state.month = addMonths(state.month, 1); state.selectedDay = null; });
            break;
        case 'today':
            update(() => { state.month = startOfMonth(new Date()); state.selectedDay = null; });
            break;
        case 'view':
            update(() => { state.view = target.dataset.view === 'list' ? 'list' : 'month'; });
            break;
        case 'toggle-campus': {
            const id = Number(target.dataset.campus);
            update(() => {
                state.hiddenCampusIds = state.hiddenCampusIds.includes(id) ? state.hiddenCampusIds.filter((c) => c !== id) : [...state.hiddenCampusIds, id];
            });
            break;
        }
        case 'select-day': {
            const day = target.dataset.day ?? null;
            update(() => { state.selectedDay = state.selectedDay === day ? null : day; });
            break;
        }
        case 'retry':
            void start();
            break;
    }
});

root.addEventListener('change', (event) => {
    const target = event.target as HTMLInputElement | HTMLSelectElement;
    if (target.dataset.action === 'category') {
        update(() => { state.categoryKey = target.value; state.hiddenCampusIds = []; });
    } else if (target.dataset.action === 'only-open') {
        update(() => { state.onlyOpen = (target as HTMLInputElement).checked; });
    }
});

async function start(): Promise<void> {
    try {
        if (import.meta.env.VITE_MOCK === '1') {
            // Development only: sample data, no ChurchTools needed.
            ({ mockReader: api } = await import('./mock'));
            baseUrl = 'https://beispiel.church.tools';
        } else {
            // In `npm run dev` the dev server's proxy forwards /api and logs
            // in (extension/dev-proxy.ts); no credentials in client code.
            ({ api, baseUrl } = initChurchTools({
                mode: import.meta.env.MODE,
                devBaseUrl: import.meta.env.VITE_BASE_URL,
                devProxy: import.meta.env.DEV,
            }));
        }
        const [groups, services, campuses, calendars] = await Promise.all([
            loadServiceGroups(api),
            loadServices(api),
            loadCampuses(api),
            // Without calendar rights the campus comes from the event data.
            loadCalendars(api).catch(() => []),
        ]);
        master = { services, campuses, calendars };
        categories = [...buildCategories(groups), ...buildServiceCategories(services, groups)];
        await render();
    } catch (error) {
        showError(error);
    }
}

void start();
