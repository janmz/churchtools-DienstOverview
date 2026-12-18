/**
 * Decides what happens when a person is dropped on a slot. Kept free of DOM
 * and API calls so the rules are testable:
 * - same person already in the slot → nothing to do,
 * - open slot → assign right away,
 * - slot with a person (requested or confirmed) → ask before replacing.
 * The assignment itself is always "requested": ChurchTools asks the person.
 */
import { displayName, domainId, type Campus, type CampusRef, type CandidateEntry, type EventService, type Service, type ServiceGroup } from '@janmz/churchtools-utilities';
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

/** Candidate as listed for planning; `campus` is set for persons of other campuses. */
export interface PlanCandidate extends CandidateEntry {
    campus?: CampusRef;
}

/** Groups whose members are offered for one other campus ("alle Gemeinden"). */
export interface ForeignGroups {
    campus: CampusRef;
    groupIds: number[];
}

/**
 * Candidate groups of the same service at other campuses (option "alle
 * Gemeinden"): the groups (`groupIds`) of the selection's services whose
 * service group belongs to another campus than the event, merged per campus.
 * ChurchTools lists candidates only for services of an event, so the members
 * of these groups are loaded directly (with their absences).
 */
export function foreignGroups(
    services: Service[],
    selectionServiceIds: number[],
    eventCampusId: number,
    serviceGroups: ServiceGroup[],
    campuses: Campus[],
): ForeignGroups[] {
    const groupById = new Map(serviceGroups.map((g) => [g.id, g]));
    const campusById = new Map(campuses.map((c) => [c.id, c]));
    const byCampus = new Map<number, ForeignGroups>();
    for (const service of services) {
        if (!selectionServiceIds.includes(service.id)) continue;
        const campusId = groupById.get(service.serviceGroupId)?.campusId ?? 0;
        const campus = campusById.get(campusId);
        if (!campus || campusId === eventCampusId) continue;
        const entry = byCampus.get(campusId) ?? { campus: { id: campus.id, name: displayName(campus), short: campus.shorty?.trim() || displayName(campus) }, groupIds: [] };
        for (const id of service.groupIds ?? []) {
            if (!entry.groupIds.includes(id)) entry.groupIds.push(id);
        }
        byCampus.set(campusId, entry);
    }
    return [...byCampus.values()].filter((e) => e.groupIds.length > 0);
}

/**
 * Adds the candidates of other campuses after the own ones: persons already
 * listed or already in the service of this event are skipped; services they
 * do that day (`dayRecords`: assignments of all loaded events of the day) are
 * added to `busyWith`, an earlier decline for this service in this event sets
 * `declined`. Free persons first, then by score and name.
 */
export function mergeCandidates(
    own: CandidateEntry[],
    foreign: Array<{ campus: CampusRef; entries: CandidateEntry[] }>,
    eventRecords: EventService[],
    dayRecords: EventService[],
    serviceId: number,
    serviceName: (serviceId: number) => string,
): PlanCandidate[] {
    const seen = new Set(own.map((e) => e.personId));
    const declinedHere = new Set<number>();
    for (const record of eventRecords) {
        const personId = domainId(record.person);
        if (personId <= 0 || record.serviceId !== serviceId) continue;
        if (record.isValid) seen.add(personId); // already in this service
        else if (!record.isAccepted) declinedHere.add(personId);
    }
    // Services of the day in all loaded events (all campuses).
    const busyHere = new Map<number, string[]>();
    for (const record of dayRecords) {
        const personId = domainId(record.person);
        if (!record.isValid || personId <= 0 || seen.has(personId)) continue;
        busyHere.set(personId, [...(busyHere.get(personId) ?? []), serviceName(record.serviceId)]);
    }
    const extra: PlanCandidate[] = [];
    for (const { campus, entries } of foreign) {
        for (const entry of entries) {
            if (seen.has(entry.personId)) continue;
            seen.add(entry.personId);
            // "declined" refers to this event's service, not the other campus's.
            const busyWith = [...new Set([...entry.busyWith, ...(busyHere.get(entry.personId) ?? [])])];
            extra.push({ ...entry, busyWith, declined: declinedHere.has(entry.personId), campus });
        }
    }
    extra.sort((a, b) => Number(a.busyWith.length > 0) - Number(b.busyWith.length > 0) || b.score - a.score || a.name.localeCompare(b.name, 'de'));
    return [...own, ...extra];
}

/** One event of the planned event's day (any campus) with its assignments. */
export interface DayEvent {
    eventId: number;
    campus: CampusRef;
    canceled: boolean;
    records: EventService[];
}

/** Candidate left out of the list, with the services that block them. */
export interface HiddenCandidate {
    personId: number;
    name: string;
    /** e.g. "Kaffee (Standort B)" or "Technik Licht (hier)". */
    reasons: string[];
}

/**
 * Removes candidates who cannot take the service:
 * - a service (requested or confirmed) at another campus on the same day –
 *   nobody can serve in two places at once;
 * - another service of the selected category (`categoryServiceIds`) in the
 *   same event – e.g. not both technical services of one service.
 * Other services at the same campus stay allowed (shown as "Macht schon …").
 * Canceled events do not count. Returns the remaining candidates and the
 * hidden ones (for a note).
 */
export function removeUnavailable(
    entries: PlanCandidate[],
    target: { eventId: number; campusId: number; serviceId: number },
    dayEvents: DayEvent[],
    categoryServiceIds: Set<number>,
    serviceName: (serviceId: number) => string,
): { entries: PlanCandidate[]; hidden: HiddenCandidate[] } {
    const blocked = new Map<number, string[]>();
    const block = (personId: number, reason: string): void => {
        const reasons = blocked.get(personId) ?? [];
        if (!reasons.includes(reason)) reasons.push(reason);
        blocked.set(personId, reasons);
    };
    for (const ev of dayEvents) {
        if (ev.canceled) continue;
        const otherCampus = ev.campus.id !== target.campusId;
        const sameEvent = ev.eventId === target.eventId;
        for (const record of ev.records) {
            const personId = domainId(record.person);
            if (!record.isValid || personId <= 0) continue;
            if (otherCampus) {
                block(personId, `${serviceName(record.serviceId)} (${ev.campus.short})`);
            } else if (sameEvent && record.serviceId !== target.serviceId && categoryServiceIds.has(record.serviceId)) {
                block(personId, `${serviceName(record.serviceId)} (hier)`);
            }
        }
    }
    const kept: PlanCandidate[] = [];
    const hidden: HiddenCandidate[] = [];
    for (const entry of entries) {
        const reasons = blocked.get(entry.personId);
        if (reasons) hidden.push({ personId: entry.personId, name: entry.name, reasons });
        else kept.push(entry);
    }
    return { entries: kept, hidden };
}

/** Note below the candidate list naming the hidden persons ('' if none). */
export function hiddenNote(hidden: HiddenCandidate[]): string {
    if (!hidden.length) return '';
    const list = hidden.map((h) => `${h.name}: ${h.reasons.join(', ')}`).join('; ');
    return `Nicht angeboten (Dienst an einem anderen Standort am selben Tag oder schon ein Dienst dieser Kategorie hier): ${list}.`;
}
