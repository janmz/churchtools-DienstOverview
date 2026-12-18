import { describe, expect, it } from 'vitest';
import { buildYearRows, eventState, type EventOverview, type Slot } from '../src/overview';
import { renderYear } from '../src/view';

const A = { id: 1, name: 'Standort A', short: 'A' };
const B = { id: 2, name: 'Standort <B>', short: 'B' };
const C = { id: 3, name: 'Standort C', short: 'C' };

const slot = (state: Slot['state'], name = ''): Slot => ({ state, name, requestId: 1, personId: name ? 1 : 0 });
const counts = (slots: Slot[]) => ({
    open: slots.filter((s) => s.state === 'open').length,
    requested: slots.filter((s) => s.state === 'requested').length,
    confirmed: slots.filter((s) => s.state === 'confirmed').length,
});
const ev = (eventId: number, campus: typeof A, start: Date, slots: Slot[], services = [{ serviceId: 10, name: 'Predigt', slots }]): EventOverview => ({
    eventId,
    name: `Gottesdienst ${eventId}`,
    start,
    end: start,
    campus,
    services,
    counts: counts(services.flatMap((s) => s.slots)),
});

const events = [
    ev(1, A, new Date(2026, 0, 4, 10), [slot('confirmed', 'Person A')]),
    ev(2, B, new Date(2026, 0, 4, 11), [slot('open')]),
    ev(3, A, new Date(2026, 0, 11, 10), [slot('requested', 'Person B')]),
    ev(4, A, new Date(2026, 0, 11, 18), [slot('confirmed', 'Person C')]),
    ev(5, C, new Date(2026, 0, 18, 10), [slot('open')]),
];

describe('annual plan', () => {
    it('has one row per day with an event at a shown campus', () => {
        const rows = buildYearRows(events, [A.id, B.id]);
        expect(rows.map((r) => r.key)).toEqual(['2026-01-04', '2026-01-11']); // 18th: only campus C
        expect(rows[0]!.open).toBe(true);
        expect(rows[1]!.open).toBe(false);
        expect(rows.map((r) => r.openCount)).toEqual([1, 0]);
        expect(rows[1]!.cells.get(A.id)?.map((e) => e.eventId)).toEqual([3, 4]);
        expect(rows[1]!.cells.has(B.id)).toBe(false);
    });

    it('colours events: open red, unconfirmed yellow', () => {
        expect(events.map(eventState)).toEqual(['confirmed', 'open', 'requested', 'confirmed', 'open']);
    });

    it('renders campus columns, coloured persons and inert empty cells', () => {
        const rows = buildYearRows(events, [A.id, B.id]);
        const html = renderYear(rows, [A, B], 'https://example.church.tools', 3, 'leer', '2026-01-11');
        // Every second campus is tinted.
        expect(html).toContain('<th scope="colgroup" colspan="2" class="dov-yp-campus" title="Standort A">Standort A</th>');
        expect(html).toContain('<th scope="colgroup" colspan="2" class="dov-yp-campus dov-yp-alt" title="Standort &lt;B&gt;">Standort &lt;B&gt;</th>');
        // 4 Jan: campus B open → red persons cell and red date.
        expect(html).toMatch(/<tr data-day="2026-01-04"><th scope="row" class="dov-yp-date dov-yp-date-open">[^<]+<span class="dov-yp-count" title="1 offene Position">1<\/span><\/th>/);
        expect(html).toMatch(/<tr data-day="2026-01-11" data-upcoming><th scope="row" class="dov-yp-date">[^<]+<\/th>/); // no count without open positions
        expect(html).toContain('class="dov-yp-ev dov-yp-open" data-action="select-event" data-event="2"');
        expect(html).toContain('<strong class="dov-yp-gap">offen</strong>');
        expect(html).toContain('<td class="dov-yp-persons dov-yp-cell-open dov-yp-alt"><button'); // campus B
        expect(html).toContain('<td class="dov-yp-persons dov-yp-cell-requested"><button'); // 11 Jan: requested + confirmed
        // 11 Jan: requested person yellow, selected event marked, two events in one cell.
        expect(html).toMatch(/<tr data-day="2026-01-11" data-upcoming><th scope="row" class="dov-yp-date">/);
        expect(html).toContain('class="dov-yp-ev dov-yp-requested dov-yp-selected" data-action="select-event" data-event="3"');
        expect(html).toContain('<span class="dov-yp-req" title="Termin unten zum Planen öffnen\nPerson B: angefragt, noch nicht zugesagt">Person B</span>');
        expect(html.match(/data-event="4"/g)).toHaveLength(2); // name and persons cell
        // Event names open the event in ChurchTools in a new tab.
        expect(html).toContain('<div class="dov-yp-ev dov-yp-selected" data-action="select-event" data-event="3" title="Termin unten zum Planen öffnen"><span class="dov-time">10:00</span> <a class="dov-yp-link" href="https://example.church.tools/?q=churchservice&amp;id=3" target="_blank" rel="noopener noreferrer" data-action="open-link"');
        expect(html).not.toMatch(/<button[^>]*>(?:(?!<\/button>)[^])*<a /); // no link inside a button
        // Campus B has nothing on 11 Jan: empty, not selectable.
        const row11 = html.slice(html.indexOf('data-day="2026-01-11"'));
        expect(row11.endsWith('<td class="dov-yp-name dov-yp-alt"></td><td class="dov-yp-persons dov-yp-alt"></td></tr></tbody></table></div>')).toBe(true);
    });

    it('prefixes services when an event has several', () => {
        const multi = ev(6, A, new Date(2026, 1, 1, 10), [], [
            { serviceId: 10, name: 'Ton', slots: [slot('confirmed', 'Person D')] },
            { serviceId: 11, name: 'Licht', slots: [slot('open')] },
        ]);
        const html = renderYear(buildYearRows([multi], [A.id]), [A], 'https://example.church.tools', null, 'leer');
        expect(html).toContain('<span class="dov-yp-svc">Ton: Person D</span><span class="dov-yp-svc">Licht: <strong class="dov-yp-gap">offen</strong></span>');
        // Open positions of all campuses of the day are added up.
        const both = [multi, ev(7, B, new Date(2026, 1, 1, 11), [slot('open'), slot('open')])];
        expect(renderYear(buildYearRows(both, [A.id, B.id]), [A, B], 'https://example.church.tools', null, 'leer')).toContain('<span class="dov-yp-count" title="3 offene Positionen">3</span>');
    });

    it('shows the empty text without rows or campuses', () => {
        expect(renderYear([], [A], 'https://example.church.tools', null, 'Keine Termine')).toBe('<p class="dov-empty">Keine Termine</p>');
        expect(renderYear(buildYearRows(events, [A.id]), [], 'https://example.church.tools', null, 'Keine')).toContain('Keine');
    });
});
