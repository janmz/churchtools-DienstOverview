import { describe, expect, it } from 'vitest';
import type { CandidateEntry, EventService, Service } from '@janmz/churchtools-utilities';
import { foreignGroups, hiddenNote, mergeCandidates, removeUnavailable } from '../src/assign';
import { renderCandidates } from '../src/view';

const B = { id: 2, name: 'Standort B', short: 'B' };
const C = { id: 3, name: 'Standort C', short: 'C' };

const entry = (personId: number, over: Partial<CandidateEntry> = {}): CandidateEntry => ({ personId, name: `Person ${personId}`, busyWith: [], declined: false, score: 0, ...over });
const person = (id: number) => ({ title: `Person ${id}`, domainIdentifier: String(id) });
const record = (over: Partial<EventService>): EventService => ({ id: 1, serviceId: 10, name: null, person: null, isValid: true, isAccepted: false, ...over });
const names = new Map([[10, 'Predigt A'], [11, 'Moderation A'], [20, 'Predigt B'], [12, 'Ton A']]);
const serviceName = (id: number) => names.get(id) ?? `Dienst ${id}`;

describe('alle Gemeinden', () => {
    it('collects the groups of the same service at other campuses', () => {
        const service = (id: number, serviceGroupId: number, groupIds: number[] | null): Service => ({ id, name: `Predigt ${id}`, serviceGroupId, sortKey: 0, groupIds });
        const result = foreignGroups(
            [service(10, 100, [1]), service(20, 200, [2, 3]), service(21, 200, [3, 4]), service(30, 300, [5]), service(40, 400, null), service(99, 200, [9])],
            [10, 20, 21, 30, 40], // the selection "Predigt" (99 is another service)
            1, // event at campus A
            [
                { id: 100, name: 'Gottesdienst A', campusId: 1, sortKey: 0 },
                { id: 200, name: 'Gottesdienst B', campusId: 2, sortKey: 0 },
                { id: 300, name: 'Gottesdienst C', campusId: 3, sortKey: 0 },
                { id: 400, name: 'Gottesdienst D', campusId: 4, sortKey: 0 },
            ],
            [
                { id: 1, name: 'Standort A', shorty: 'A', sortKey: 1 },
                { id: 2, name: 'Standort B', shorty: 'B', sortKey: 2 },
                { id: 3, name: 'Standort C', sortKey: 3 },
                { id: 4, name: 'Standort D', shorty: 'D', sortKey: 4 },
            ],
        );
        expect(result).toEqual([
            { campus: B, groupIds: [2, 3, 4] }, // merged per campus, no duplicates
            { campus: { id: 3, name: 'Standort C', short: 'Standort C' }, groupIds: [5] },
            // campus D: service without groups → left out
        ]);
    });

    it('appends other campuses without duplicates or persons already in the service', () => {
        const merged = mergeCandidates(
            [entry(1, { score: 5 })],
            [
                { campus: B, entries: [entry(1), entry(2), entry(3, { score: 9 }), entry(4)] },
                { campus: C, entries: [entry(3), entry(5), entry(6)] },
            ],
            [
                record({ serviceId: 10, person: person(5) }), // already in this service here
                record({ serviceId: 10, person: person(3), isValid: false }), // declined this service here
            ],
            [
                record({ serviceId: 10, person: person(5) }),
                record({ serviceId: 11, person: person(6) }), // other service, same event
                record({ serviceId: 20, person: person(2) }), // preaches at campus B that day
                record({ serviceId: 12, person: person(4), isValid: false }), // invalid: not busy
            ],
            10,
            serviceName,
        );
        expect(merged.map((e) => [e.personId, e.campus?.short ?? '', e.busyWith, e.declined])).toEqual([
            [1, '', [], false], // own list first, unchanged
            [3, 'B', [], true], // free, highest score; declined here
            [4, 'B', [], false],
            [2, 'B', ['Predigt B'], false],
            [6, 'C', ['Moderation A'], false],
        ]);
    });

    it('shows the option top right, marks persons of other campuses and shows notes', () => {
        const html = renderCandidates({
            state: 'ready',
            serviceName: 'Predigt A',
            pickedPersonId: null,
            allCampuses: true,
            note: 'Nur eigene <Gruppen>',
            entries: [{ ...entry(7), campus: B }],
        });
        expect(html).toContain('<div class="dov-cands-top"><h3 class="dov-cands-head">Mögliche Personen: Predigt A</h3>');
        expect(html).toContain('<input type="checkbox" data-action="all-campuses" checked> alle Gemeinden</label></div>');
        expect(html).toContain('class="dov-cand dov-foreign" data-action="pick" data-person="7" aria-pressed="false" title="Auf einen Platz ziehen – oder antippen und dann den Platz wählen\nAus Standort B">Person 7 <span class="dov-campus">B</span></button>');
        expect(html).toContain('<p class="dov-hint dov-note" role="note">Nur eigene &lt;Gruppen&gt;</p>');
        expect(renderCandidates({ state: 'loading', serviceName: 'X', allCampuses: false })).toContain('data-action="all-campuses"> alle Gemeinden');
    });
});

describe('nicht verfügbare Personen', () => {
    const A = { id: 1, name: 'Standort A', short: 'A' };
    const day = (eventId: number, campus: typeof A, records: EventService[], canceled = false) => ({ eventId, campus, canceled, records });
    const techNames = new Map([[12, 'Ton A'], [13, 'Licht A'], [11, 'Moderation A'], [30, 'Kaffee B'], [31, 'Kaffee A']]);
    const techName = (id: number) => techNames.get(id) ?? `Dienst ${id}`;
    // Planning "Ton A" (12) in event 100 at campus A; category Technik = {12, 13}.
    const target = { eventId: 100, campusId: 1, serviceId: 12 };
    const technik = new Set([12, 13]);

    it('hides persons serving at another campus that day or in the same category here', () => {
        const { entries, hidden } = removeUnavailable(
            [1, 2, 3, 4, 5, 6, 7].map((id) => entry(id)),
            target,
            [
                day(100, A, [
                    record({ serviceId: 13, person: person(1) }), // Licht in the same service → same category
                    record({ serviceId: 11, person: person(2) }), // Moderation here → other category, allowed
                    record({ serviceId: 13, person: person(6), isValid: false }), // declined → not blocking
                ]),
                day(101, A, [record({ serviceId: 13, person: person(7) })]), // Licht in another event at A → allowed
                day(200, B, [
                    record({ serviceId: 30, person: person(3) }), // coffee at campus B → blocked
                    record({ serviceId: 30, person: person(1) }),
                ]),
                day(201, B, [record({ serviceId: 30, person: person(4) })], true), // canceled event → not blocking
                day(202, A, [record({ serviceId: 31, person: person(5) })]), // coffee at the same campus → allowed
            ],
            technik,
            techName,
        );
        expect(entries.map((e) => e.personId)).toEqual([2, 4, 5, 6, 7]);
        expect(hidden).toEqual([
            { personId: 1, name: 'Person 1', reasons: ['Licht A (hier)', 'Kaffee B (B)'] },
            { personId: 3, name: 'Person 3', reasons: ['Kaffee B (B)'] },
        ]);
        expect(hiddenNote(hidden)).toBe(
            'Nicht angeboten (Dienst an einem anderen Standort am selben Tag oder schon ein Dienst dieser Kategorie hier): ' +
                'Person 1: Licht A (hier), Kaffee B (B); Person 3: Kaffee B (B).',
        );
        expect(hiddenNote([])).toBe('');
    });

    it('keeps the person already in the planned service itself (replacing is decided elsewhere)', () => {
        const { entries } = removeUnavailable([entry(1)], target, [day(100, A, [record({ serviceId: 12, person: person(1) })])], technik, techName);
        expect(entries.map((e) => e.personId)).toEqual([1]);
    });
});
