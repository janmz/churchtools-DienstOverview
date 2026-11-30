/**
 * Decides what happens when a person is dropped on a slot. Kept free of DOM
 * and API calls so the rules are testable:
 * - same person already in the slot → nothing to do,
 * - open slot → assign right away,
 * - slot with a person (requested or confirmed) → ask before replacing.
 * The assignment itself is always "requested": ChurchTools asks the person.
 */
import type { EventOverview, Slot } from './overview';

/** Person to assign (from the candidate list). */
export interface AssignCandidate {
    personId: number;
    name: string;
}

export type AssignPlan =
    | { kind: 'noop'; message: string }
    | { kind: 'assign' }
    | { kind: 'confirm'; question: string };

const STATE_TEXT: Record<Exclude<Slot['state'], 'open'>, string> = {
    requested: 'angefragt (noch nicht zugesagt)',
    confirmed: 'fest zugesagt',
};

/**
 * Plans the assignment of `candidate` to `slot` of service `serviceName` in
 * the event described by `eventLabel` (e.g. "Gottesdienst, So 06.12. 10:00").
 */
export function planAssignment(slot: Slot, candidate: AssignCandidate, serviceName: string, eventLabel: string): AssignPlan {
    if (slot.personId > 0 && slot.personId === candidate.personId) {
        return { kind: 'noop', message: `${candidate.name} ist für ${serviceName} bereits eingetragen.` };
    }
    if (slot.state === 'open') {
        return { kind: 'assign' };
    }
    const current = slot.name || 'eine andere Person';
    return {
        kind: 'confirm',
        question:
            `${current} ist für ${serviceName} (${eventLabel}) bereits ${STATE_TEXT[slot.state]}. ` +
            `Wirklich durch ${candidate.name} ersetzen? ${candidate.name} wird angefragt und muss noch zusagen.`,
    };
}

/** Tooltip of a candidate who already serves that day. */
export function busyTooltip(busyWith: string[]): string {
    return busyWith.length ? `Macht schon ${busyWith.join(', ')} am selben Tag` : '';
}

/**
 * Service to activate when an event is selected: the selected category
 * normally has exactly one service per event. If an event has several, the
 * first one with an open slot wins, otherwise the first one. Null when the
 * event has no services of the selection.
 */
export function defaultServiceId(ev: Pick<EventOverview, 'services'> | null): number | null {
    const services = ev?.services ?? [];
    const service = services.find((s) => s.slots.some((slot) => slot.state === 'open')) ?? services[0];
    return service?.serviceId ?? null;
}
