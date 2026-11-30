/**
 * Builds the service overview of one category (service groups or services
 * with the same first word) across all campuses. Same
 * rules as the Go package internal/overview, so the extension and the CLI
 * exports always agree on what counts as open.
 */
import {
    campusResolver,
    categoryServiceIds,
    displayName,
    domainId,
    slotDisplayName,
    slotState,
    type Calendar,
    type Campus,
    type CampusRef,
    type CtEvent,
    type Service,
    type ServiceCategory,
    type SlotState,
} from '@janmz/churchtools-utilities';

/** One position of a service in an event. */
export interface Slot {
    state: SlotState;
    /** Person or free-text name; empty for open slots or hidden names. */
    name: string;
    /** Assignment record in ChurchTools (target of an assignment). */
    requestId: number;
    /** Assigned person (0: open slot or free-text name). */
    personId: number;
}

export interface ServiceSlots {
    serviceId: number;
    name: string;
    slots: Slot[];
}

export interface Counts {
    open: number;
    requested: number;
    confirmed: number;
}

export interface EventOverview {
    eventId: number;
    name: string;
    start: Date;
    end: Date;
    campus: CampusRef;
    services: ServiceSlots[];
    counts: Counts;
}

/** Master data loaded once per session. */
export interface MasterData {
    services: Service[];
    calendars: Calendar[];
    campuses: Campus[];
}

export interface BuildOptions {
    /** Only these campus IDs (undefined: all; empty: none, filter "Keine"). */
    campusIds?: number[];
    /** Only events with at least one open slot. */
    onlyOpen?: boolean;
}

export const emptyCounts = (): Counts => ({ open: 0, requested: 0, confirmed: 0 });

/** Adds b to a (in place) and returns a. */
export function addCounts(a: Counts, b: Counts): Counts {
    a.open += b.open;
    a.requested += b.requested;
    a.confirmed += b.confirmed;
    return a;
}

/**
 * Returns the events with services of the category, sorted by start and
 * campus name. Events without such services are left out.
 */
export function buildOverview(events: CtEvent[], master: MasterData, category: ServiceCategory, options: BuildOptions = {}): EventOverview[] {
    const serviceIds = categoryServiceIds(category, master.services);
    const services = new Map(master.services.filter((s) => serviceIds.has(s.id)).map((s) => [s.id, s]));
    const resolve = campusResolver(master.calendars, master.campuses);
    const campusFilter = options.campusIds ? new Set(options.campusIds) : null;

    const result: EventOverview[] = [];
    for (const event of events) {
        if (event.isCanceled) {
            continue;
        }
        const campus = resolve(event);
        if (campusFilter && !campusFilter.has(campus.id)) {
            continue;
        }
        const byService = new Map<number, ServiceSlots>();
        const counts = emptyCounts();
        for (const record of event.eventServices ?? []) {
            const service = services.get(record.serviceId);
            const state = service ? slotState(record) : null;
            if (!service || !state) {
                continue;
            }
            let entry = byService.get(service.id);
            if (!entry) {
                entry = { serviceId: service.id, name: displayName(service), slots: [] };
                byService.set(service.id, entry);
            }
            const showName = state !== 'open' && !service.hidePersonName;
            entry.slots.push({ state, name: showName ? slotDisplayName(record) : '', requestId: record.id, personId: domainId(record.person) });
            counts[state]++;
        }
        if (byService.size === 0 || (options.onlyOpen && counts.open === 0)) {
            continue;
        }
        const sortedServices = [...byService.values()].sort((a, b) => {
            const diff = (services.get(a.serviceId)?.sortKey ?? 0) - (services.get(b.serviceId)?.sortKey ?? 0);
            return diff !== 0 ? diff : a.name.localeCompare(b.name, 'de');
        });
        result.push({
            eventId: event.id,
            name: event.name,
            start: new Date(event.startDate),
            end: new Date(event.endDate),
            campus,
            services: sortedServices,
            counts,
        });
    }
    return result.sort((a, b) => a.start.getTime() - b.start.getTime() || a.campus.name.localeCompare(b.campus.name, 'de'));
}

/** Sums the counts of the given events. */
export function totals(events: EventOverview[]): Counts {
    return events.reduce((sum, ev) => addCounts(sum, ev.counts), emptyCounts());
}

/** Campuses that occur in the category (for the filter), in display order. */
export function categoryCampuses(category: ServiceCategory, master: MasterData, events: EventOverview[]): CampusRef[] {
    const refs = new Map<number, CampusRef>();
    for (const ev of events) {
        refs.set(ev.campus.id, ev.campus);
    }
    for (const campus of master.campuses) {
        if (category.campusIds.includes(campus.id) && !refs.has(campus.id)) {
            refs.set(campus.id, { id: campus.id, name: displayName(campus), short: campus.shorty?.trim() || displayName(campus) });
        }
    }
    const order = new Map(master.campuses.map((c) => [c.id, c.sortKey ?? 0]));
    return [...refs.values()].sort((a, b) => (order.get(a.id) ?? 1e9) - (order.get(b.id) ?? 1e9) || a.name.localeCompare(b.name, 'de'));
}

/** Link to an event in ChurchTools service planning. */
export function eventUrl(baseUrl: string, eventId: number): string {
    return `${baseUrl.replace(/\/+$/, '')}/?q=churchservice&id=${eventId}`;
}
