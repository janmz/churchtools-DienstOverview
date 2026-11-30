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
