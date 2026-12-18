import { describe, expect, it } from 'vitest';
import { buildCategories, buildServiceCategories, type CtEvent, type EventService } from '@janmz/churchtools-utilities';
import { buildOverview, buildYearRows, categoryCampuses, eventUrl, totals, type MasterData } from '../src/overview';
import { describeLoadError, renderCampusFilter, renderEvent, renderMonth, renderToolbar, renderYear, TIPS, type ViewState } from '../src/view';
import { readProjectVersion } from '../vite.config';

const master: MasterData = {
    services: [
        { id: 10, name: 'Ton', serviceGroupId: 100, sortKey: 2 },
        { id: 11, name: 'Licht', serviceGroupId: 100, sortKey: 1 },
        { id: 12, name: 'Ton', serviceGroupId: 200, sortKey: 1, hidePersonName: true },
        { id: 13, name: 'Lobpreis', serviceGroupId: 300, sortKey: 1 },
    ],
    calendars: [
        { id: 5, name: 'GD Standort A', campusId: 1, sortKey: 0 },
        { id: 6, name: 'GD Standort Ü', campusId: 2, sortKey: 0 },
    ],
    campuses: [
        { id: 1, name: 'Standort A', shorty: 'A', sortKey: 1 },
        { id: 2, name: 'Standort Ü', sortKey: 2 },
    ],
};

const categories = buildCategories([
    { id: 100, name: 'Technik', campusId: 1, sortKey: 1 },
    { id: 200, name: 'Technik', campusId: 2, sortKey: 1 },
    { id: 300, name: 'Musik', campusId: null, sortKey: 2 },
]);
const technik = categories[0]!;

const slot = (serviceId: number, over: Partial<EventService> = {}): EventService => ({
    id: 0, serviceId, name: null, person: null, isValid: true, isAccepted: false, ...over,
});
const ev = (id: number, calendarId: number, start: string, services: EventService[], over: Partial<CtEvent> = {}): CtEvent => ({
    id, name: `GD ${id}`, startDate: start, endDate: start, isCanceled: false,
    calendar: { title: 'cal', domainIdentifier: String(calendarId) }, eventServices: services, ...over,
});

const events: CtEvent[] = [
    ev(1, 6, '2026-12-06T09:30:00Z', [slot(12, { person: { title: 'Bea', domainIdentifier: '8' }, isAccepted: true }), slot(12)]),
    ev(2, 5, '2026-12-06T09:30:00Z', [
        slot(10, { person: { title: 'Anna <b>', domainIdentifier: '7' } }),
        slot(11, { name: 'Gast', isAccepted: true }),
        slot(10, { isValid: false, person: { title: 'Alt', domainIdentifier: '9' }, isAccepted: true }),
        slot(13),
    ]),
    ev(3, 5, '2026-12-07T09:30:00Z', [slot(13)]),
    ev(4, 5, '2026-12-08T09:30:00Z', [slot(10)], { isCanceled: true }),
];

describe('buildOverview', () => {
    it('merges campuses, drops other categories, cancelled and invalid records', () => {
        const result = buildOverview(events, master, technik);
        expect(result.map((e) => e.eventId)).toEqual([2, 1]); // same start: Standort A before Standort Ü
        const [campusA, campusU] = result;
        expect(campusA!.services.map((s) => s.name)).toEqual(['Licht', 'Ton']);
        expect(campusA!.counts).toEqual({ open: 0, requested: 1, confirmed: 1 });
        expect(campusA!.campus).toEqual({ id: 1, name: 'Standort A', short: 'A' });
        // Hidden names stay hidden; record and person IDs are kept for planning.
        expect(campusU!.services[0]!.slots).toEqual([
            { state: 'confirmed', name: '', requestId: 0, personId: 8 },
            { state: 'open', name: '', requestId: 0, personId: 0 },
        ]);
        expect(totals(result)).toEqual({ open: 1, requested: 1, confirmed: 2 });
    });

    it('filters by campus and open positions', () => {
        expect(buildOverview(events, master, technik, { campusIds: [1] }).map((e) => e.eventId)).toEqual([2]);
        expect(buildOverview(events, master, technik, { campusIds: [] })).toEqual([]); // filter "Keine"
        expect(buildOverview(events, master, technik, { onlyOpen: true }).map((e) => e.eventId)).toEqual([1]);
    });

    it('lists the campuses of a category in campus order', () => {
        const result = buildOverview(events, master, technik);
        expect(categoryCampuses(technik, master, result).map((c) => c.name)).toEqual(['Standort A', 'Standort Ü']);
    });

    it('selects services by their first word across groups and campuses', () => {
        const predigtMaster: MasterData = {
            ...master,
            services: [
                { id: 50, name: 'Predigt A', serviceGroupId: 500, sortKey: 1 },
                { id: 51, name: 'Moderation A', serviceGroupId: 500, sortKey: 2 },
                { id: 60, name: 'Predigt Ü', serviceGroupId: 600, sortKey: 1 },
            ],
        };
        const groups = [
            { id: 500, name: 'Verkündigung A', campusId: 1, sortKey: 1 },
            { id: 600, name: 'Verkündigung Ü', campusId: 2, sortKey: 1 },
        ];
        const predigt = buildServiceCategories(predigtMaster.services, groups).find((c) => c.key === 'service:predigt')!;
        const result = buildOverview(
            [ev(7, 5, '2026-12-06T09:30:00Z', [slot(50), slot(51)]), ev(8, 6, '2026-12-06T11:00:00Z', [slot(60, { person: { title: 'Bea', domainIdentifier: '8' } })])],
            predigtMaster,
            predigt,
        );
        expect(result.map((e) => [e.eventId, e.services.map((s) => s.name)])).toEqual([[7, ['Predigt A']], [8, ['Predigt Ü']]]);
        expect(categoryCampuses(predigt, predigtMaster, result).map((c) => c.id)).toEqual([1, 2]);
    });
});

describe('describeLoadError', () => {
    it('points to rights only for 403 and to the address when there is no response', () => {
        const network = describeLoadError(new Error('Network Error'), true);
        expect(network.message).toBe('Keine Antwort von ChurchTools (Network Error).');
        expect(network.hint).toContain('VITE_BASE_URL');
        expect(describeLoadError(new Error('Network Error'), false).hint).not.toContain('VITE_BASE_URL');
        expect(describeLoadError({ message: 'x', response: { status: 403 } }, false).hint).toContain('Leserechte');
        expect(describeLoadError({ message: 'x', response: { status: 401 } }, true).hint).toContain('CT_LOGIN_TOKEN');
        expect(describeLoadError({ message: 'Request failed', response: { status: 502, data: ' Proxy-Meldung ' } }, true).message).toBe('Proxy-Meldung');
        expect(describeLoadError('kaputt', true).message).toBe('Keine Antwort von ChurchTools (kaputt).');
    });
});

describe('view', () => {
    const result = buildOverview(events, master, technik);
    const state: ViewState = { categoryKey: technik.key, month: new Date(2026, 11, 1), view: 'month', onlyOpen: false, hiddenCampusIds: [2], selectedDay: '2026-12-06', selectedEventId: null };

    it('escapes names and marks open slots', () => {
        const html = renderEvent(result[1]!, 'https://x.church.tools/');
        expect(html).toContain('dov-has-open');
        expect(html).toContain('<span class="dov-slot dov-open" title="Termin unten zum Planen öffnen\nOffene Position">OFFEN</span>');
        expect(html).toContain('href="https://x.church.tools/?q=churchservice&amp;id=1"');
        expect(renderEvent(result[0]!, 'https://x')).toContain('Anna &lt;b&gt;');
        expect(renderEvent(result[0]!, 'https://x')).not.toContain('<b>');
    });

    it('renders a full month grid with the selected day detail', () => {
        const html = renderMonth(state, result, 'https://x');
        expect(html.match(/data-action="select-day"/g)).toHaveLength(35);
        expect(html).toContain('data-day="2026-12-06" aria-label="So., 06.12.2026: 2 Termine, 1 offen" aria-pressed="true"');
        expect(html).toContain('dov-detail');
    });

    it('makes events in the month grid selectable for planning', () => {
        const html = renderMonth({ ...state, selectedEventId: 2 }, result, 'https://x');
        expect(html).toContain('class="dov-mini dov-mini-selected" data-action="select-event" data-event="2" data-day="2026-12-06" title="Termin unten zum Planen öffnen"');
        expect(html).toContain('data-action="select-event" data-event="1" data-day="2026-12-06"');
    });

    it('shows the campus filter as a drop-down after "nur offene"', () => {
        const campuses = categoryCampuses(technik, master, result);
        const html = renderToolbar(state, categories, campuses);
        expect(html.indexOf('data-action="only-open"')).toBeLessThan(html.indexOf('data-part="campus-filter"'));
        expect(html).toContain('<details class="dov-filter dov-filter-on" data-part="campus-filter">');
        expect(html).toContain('<summary title="Standorte ein- oder ausblenden">Standorte: 1 von 2</summary>');
        expect(html).toContain('data-action="campus-all" title="Alle Standorte einblenden">Alle</button><button type="button" data-action="campus-none" title="Alle Standorte ausblenden">Keine</button>');
        expect(html).toContain('data-campus="2"> Standort Ü</label>');
        expect(html).toContain('data-campus="1" checked> Standort A</label>');
        expect(renderToolbar(state, categories, campuses, true)).toContain('data-part="campus-filter" open>');
        const all = renderCampusFilter([], campuses, false);
        expect(all).toContain('<details class="dov-filter" data-part="campus-filter">');
        expect(all).toContain('<summary title="Standorte ein- oder ausblenden">Standorte: Alle</summary>');
        expect(renderCampusFilter([1, 2], campuses, false)).toContain('Standorte: Keine');
        expect(renderToolbar(state, categories, campuses.slice(0, 1))).not.toContain('campus-filter');
        // One kind only: plain list without sections.
        expect(html).toContain('<select data-action="category"><option value="group:technik" selected>Technik</option>');
        expect(html).not.toContain('<optgroup');
        const services = buildServiceCategories([{ id: 50, name: 'Predigt A', serviceGroupId: 100, sortKey: 1 }], []);
        const onlyServices = renderToolbar(state, services, []);
        expect(onlyServices).toContain('<label class="dov-field" title="Wählen, welche Dienste angezeigt werden; gleichnamige Dienste aller Standorte werden zusammengefasst">Dienst\n<select data-action="category"><option value="service:predigt">Predigt</option></select>');
        // Both kinds: sections.
        const withServices = renderToolbar(state, [...categories, ...services], []);
        expect(withServices).toContain('<optgroup label="Dienste"><option value="service:predigt">Predigt</option></optgroup>');
    });

    it('offers the view as a drop-down and "Aktuell" instead of "Heute"', () => {
        const html = renderToolbar({ ...state, view: 'year' }, categories, []);
        expect(html).toContain('<select data-action="view"><option value="month">Monat</option><option value="list">Liste</option><option value="year" selected>Jahresplan</option></select>');
        expect(html).toContain('data-action="today" title="Zum aktuellen Jahr">Aktuell</button>');
        expect(html).not.toContain('Heute');
    });

    it('gives every control a tooltip and the same text for the same function', () => {
        const campuses = categoryCampuses(technik, master, result);
        const html = [
            renderToolbar(state, categories, campuses),
            renderMonth({ ...state, selectedEventId: 2 }, result, 'https://x'),
            renderEvent(result[1]!, 'https://x'),
            renderYear(buildYearRows(result, [1, 2]), campuses, 'https://x', null, 'leer'),
        ].join('');
        // Every element that opens an event for planning: one text.
        const planTitles = [...html.matchAll(/<[^>]*data-action="select-event"[^>]*>/g)].map((m) => /title="([^"]*)"/.exec(m[0])?.[1]);
        expect(planTitles.length).toBeGreaterThan(5);
        expect(new Set(planTitles)).toEqual(new Set([TIPS.planEvent]));
        // Slot chips and campus badges inside an event block do the same;
        // their status or the full campus name follows on a second line.
        expect(html).toContain(`<span class="dov-slot dov-open" title="${TIPS.planEvent}\nOffene Position">OFFEN</span>`);
        const chipTitles = [...html.matchAll(/<span class="dov-(?:slot|campus)[^"]*" title="([^"]*)"/g)].map((m) => m[1]!.split('\n')[0]);
        expect(chipTitles.length).toBeGreaterThan(3);
        expect(new Set(chipTitles)).toEqual(new Set([TIPS.planEvent]));
        // Every button, select (via its label), checkbox (via its label) and link has a tooltip.
        for (const tag of html.match(/<(button|a|summary)\b[^>]*>/g) ?? []) {
            expect(tag).toMatch(/ title="[^"]+"/);
        }
        for (const label of html.match(/<label\b[^>]*>/g) ?? []) {
            expect(label).toMatch(/ title="[^"]+"/);
        }
    });
});

describe('helpers', () => {
    it('builds event links without double slashes', () => {
        expect(eventUrl('https://x.church.tools//', 5)).toBe('https://x.church.tools/?q=churchservice&id=5');
    });
    it('reads the project version from version.go', () => {
        expect(readProjectVersion()).toMatch(/^\d+\.\d+\.\d+\.\d+$/);
    });
});
