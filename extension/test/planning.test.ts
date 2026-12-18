import { describe, expect, it } from 'vitest';
import { busyTooltip, defaultServiceId, planAssignment } from '../src/assign';
import type { EventOverview, Slot } from '../src/overview';
import { candidateLabel, renderCandidates, renderEventDetail } from '../src/view';

const slot = (over: Partial<Slot>): Slot => ({ state: 'open', name: '', requestId: 55, personId: 0, ...over });
const candidate = { personId: 3, name: 'Person C' };

describe('planAssignment', () => {
    it('assigns open slots right away', () => {
        expect(planAssignment(slot({}), candidate, 'Predigt A', 'Gottesdienst')).toEqual({ kind: 'assign' });
    });

    it('asks before replacing a requested or confirmed person', () => {
        const requested = planAssignment(slot({ state: 'requested', name: 'Person A', personId: 1 }), candidate, 'Predigt A', 'Gottesdienst, So 06.12.2026 10:00');
        expect(requested.kind).toBe('confirm');
        expect(requested.kind === 'confirm' && requested.question).toBe(
            'Person A ist für Predigt A (Gottesdienst, So 06.12.2026 10:00) bereits angefragt (noch nicht zugesagt). Wirklich durch Person C ersetzen? Person C wird angefragt und muss noch zusagen.',
        );
        const confirmed = planAssignment(slot({ state: 'confirmed', name: '', personId: 1 }), candidate, 'Predigt A', 'Gottesdienst');
        expect(confirmed.kind === 'confirm' && confirmed.question).toContain('eine andere Person ist für Predigt A (Gottesdienst) bereits fest zugesagt');
    });

    it('does nothing when the person is already in the slot', () => {
        expect(planAssignment(slot({ state: 'confirmed', name: 'Person C', personId: 3 }), candidate, 'Predigt A', 'x').kind).toBe('noop');
    });

    it('activates the service of a selected event', () => {
        const svc = (serviceId: number, ...states: Slot['state'][]) => ({ serviceId, name: `D${serviceId}`, slots: states.map((state) => slot({ state })) });
        expect(defaultServiceId(null)).toBeNull();
        expect(defaultServiceId({ services: [] })).toBeNull();
        expect(defaultServiceId({ services: [svc(4, 'confirmed')] })).toBe(4);
        expect(defaultServiceId({ services: [svc(4, 'confirmed'), svc(5, 'requested', 'open')] })).toBe(5);
        expect(defaultServiceId({ services: [svc(4, 'confirmed'), svc(5, 'requested')] })).toBe(4);
    });

    it('describes busy persons', () => {
        expect(busyTooltip([])).toBe('');
        expect(busyTooltip(['Ton', 'Licht'])).toBe('Macht schon Ton, Licht am selben Tag');
    });
});

describe('planning panes', () => {
    const ev: EventOverview = {
        eventId: 7,
        name: 'Gottesdienst',
        start: new Date(2026, 11, 6, 10, 0),
        end: new Date(2026, 11, 6, 11, 30),
        campus: { id: 1, name: 'Standort A', short: 'A' },
        services: [
            { serviceId: 10, name: 'Predigt A', slots: [slot({ requestId: 55 }), slot({ requestId: 56, state: 'requested', name: 'Person <A>', personId: 1 })] },
            { serviceId: 11, name: 'Moderation A', slots: [slot({ requestId: 57 })] },
        ],
        counts: { open: 2, requested: 1, confirmed: 0 },
    };

    it('marks the slots of the selected service as drop targets', () => {
        const html = renderEventDetail(ev, { baseUrl: 'https://example.church.tools', selectedServiceId: 10, pickedPersonId: 3, status: { kind: 'info', text: 'ok <b>' } });
        expect(html).toContain('data-action="slot" data-service="10" data-request="55" title="Ausgewählte Person auf diesen Platz einteilen (sie wird angefragt)\nOffene Position"');
        expect(html).toContain('class="dov-slot dov-requested dov-drop dov-drop-active"');
        expect(html).toContain('Person &lt;A&gt;');
        expect(html).toContain('class="dov-slot dov-open dov-drop" data-action="slot" data-service="11"');
        expect(html).toContain('dov-status-info" role="status">ok &lt;b&gt;</p>');
        expect(renderEventDetail(null, { baseUrl: '', selectedServiceId: null, pickedPersonId: null, status: null })).toContain('Termin in der Liste');
    });

    it('writes only integer IDs into attributes', () => {
        const hostile = { ...ev, services: [{ serviceId: '1" onclick="x' as unknown as number, name: 'X', slots: [slot({ requestId: 2.5 })] }] };
        const html = renderEventDetail(hostile, { baseUrl: '', selectedServiceId: null, pickedPersonId: null, status: null });
        expect(html).toContain('data-service="0"');
        expect(html).toContain('data-request="0"');
        expect(html).not.toContain('onclick');
    });

    it('shows busy candidates grey with tooltip and marks the picked one', () => {
        const html = renderCandidates({
            state: 'ready',
            serviceName: 'Predigt A',
            pickedPersonId: 2,
            allCampuses: false,
            entries: [
                { personId: 2, name: 'Person B', busyWith: [], declined: false, score: 3 },
                { personId: 4, name: 'Person "D"', busyWith: ['Ton A'], declined: false, score: 9 },
                { personId: 5, name: 'Person E', busyWith: [], declined: true, score: 1 },
            ],
        });
        expect(html).toContain('draggable="true" class="dov-cand dov-picked" data-action="pick" data-person="2" aria-pressed="true" title="Auf einen Platz ziehen – oder antippen und dann den Platz wählen">Person B<');
        // Busy elsewhere: service group (first word) appended, full name in the tooltip.
        expect(html).toContain('class="dov-cand dov-busy" data-action="pick" data-person="4" aria-pressed="false" title="Auf einen Platz ziehen – oder antippen und dann den Platz wählen\nMacht schon Ton A am selben Tag">Person &quot;D&quot; (Ton)<');
        // Declined before: name in parentheses, as in ChurchTools.
        expect(html).toContain('class="dov-cand dov-declined" data-action="pick" data-person="5" aria-pressed="false" title="Auf einen Platz ziehen – oder antippen und dann den Platz wählen\nHat für diesen Dienst schon einmal abgesagt">(Person E)<');
        expect(renderCandidates({ state: 'ready', serviceName: 'X', pickedPersonId: null, entries: [], allCampuses: false })).toContain('Keine Person verfügbar');
        expect(renderCandidates({ state: 'none' })).toContain('Termin auswählen');
        expect(renderCandidates({ state: 'loading', serviceName: 'Predigt A', allCampuses: true })).toContain('role="status" aria-busy="true">Verfügbare Personen werden gesucht …</p>');
    });

    it('labels candidates with declines and other services of the day', () => {
        expect(candidateLabel({ name: 'Person A', busyWith: [], declined: false })).toBe('Person A');
        expect(candidateLabel({ name: 'Person A', busyWith: ['Ton A', 'Ton B', 'Licht: C'], declined: false })).toBe('Person A (Ton, Licht)');
        expect(candidateLabel({ name: 'Person A', busyWith: ['Moderation'], declined: true })).toBe('(Person A) (Moderation)');
    });
});
