/**
 * Development-only sample data (VITE_MOCK=1): lets the interface be tried
 * and checked without a ChurchTools instance. Not part of production builds
 * (main.ts imports it only when VITE_MOCK is set at build time).
 * Assignments are kept in memory until the page is reloaded.
 */
import { addDays, dayKey, type CtClient, type CtEvent, type EventService, type QueryParams, type ServiceCandidate } from '@janmz/churchtools-utilities';

const campuses = [
    { id: 1, name: 'Standort A', shorty: 'A', sortKey: 1 },
    { id: 2, name: 'Standort B', shorty: 'B', sortKey: 2 },
    { id: 3, name: 'Standort C', shorty: 'C', sortKey: 3 },
];
const calendars = campuses.map((c) => ({ id: 10 + c.id, name: `Gottesdienste ${c.name}`, campusId: c.id, sortKey: c.id }));
const groups = [
    ...campuses.map((c) => ({ id: 100 + c.id, name: 'Technik', campusId: c.id, sortKey: 1 })),
    ...campuses.map((c) => ({ id: 200 + c.id, name: 'Musik', campusId: c.id, sortKey: 2 })),
    // Services named "<Dienst> <Kennung>", merged by their first word.
    ...campuses.map((c) => ({ id: 400 + c.id, name: `Verkündigung ${c.shorty}`, campusId: c.id, sortKey: 4 })),
    { id: 300, name: 'Kindergottesdienst', campusId: null, sortKey: 3 },
];
const services = [
    ...campuses.flatMap((c) => [
        // groupIds: one sample group of helpers per campus (ID 50 + campus).
        { id: 1000 + c.id, name: 'Ton', serviceGroupId: 100 + c.id, sortKey: 1, groupIds: [50 + c.id] },
        { id: 1100 + c.id, name: 'Licht', serviceGroupId: 100 + c.id, sortKey: 2, groupIds: [50 + c.id] },
        { id: 1200 + c.id, name: 'Stream', serviceGroupId: 100 + c.id, sortKey: 3, groupIds: [50 + c.id] },
        { id: 2000 + c.id, name: 'Lobpreisleitung', serviceGroupId: 200 + c.id, sortKey: 1, groupIds: [50 + c.id] },
        { id: 4000 + c.id, name: `Predigt ${c.shorty}`, serviceGroupId: 400 + c.id, sortKey: 1, groupIds: [50 + c.id] },
        { id: 4100 + c.id, name: `Moderation ${c.shorty}`, serviceGroupId: 400 + c.id, sortKey: 2, groupIds: [50 + c.id] },
    ]),
    { id: 3000, name: 'Leitung', serviceGroupId: 300, sortKey: 1 },
];
/** Sample persons; their ID is the position + 1. */
const persons = ['Person A', 'Person B', 'Person C', 'Person D', 'Person E', 'Person F', 'Person G'];
const personRef = (id: number) => ({ title: persons[id - 1] ?? `Person ${id}`, domainIdentifier: String(id), domainType: 'person' });

/** Assignments made in this session: request ID → person ID (unconfirmed). */
const assigned = new Map<number, number>();

/** Deterministic pseudo-random number in [0, 1) for a seed. */
function rand(seed: number): number {
    const x = Math.sin(seed * 9301 + 49297) * 233280;
    return x - Math.floor(x);
}

function slots(eventId: number, serviceId: number, count: number): EventService[] {
    // One earlier request per service that the person declined (invalid,
    // not accepted); ChurchTools keeps such records.
    const declinedBy = ((eventId + serviceId) % persons.length) + 1;
    const declined: EventService = { id: eventId * 1_000_000 + serviceId * 10 + 9, serviceId, name: null, person: personRef(declinedBy), isValid: false, isAccepted: false, index: 0 };
    return [declined, ...Array.from({ length: count }, (_, i) => {
        const id = eventId * 1_000_000 + serviceId * 10 + i; // unique per event, service and slot
        const override = assigned.get(id);
        if (override !== undefined) {
            return { id, serviceId, name: null, person: personRef(override), isValid: true, isAccepted: false, index: i };
        }
        const r = rand(eventId * 31 + serviceId * 7 + i);
        const person = r < 0.25 ? null : personRef((Math.floor(r * 100) % persons.length) + 1);
        return { id, serviceId, name: null, person, isValid: true, isAccepted: r > 0.45, index: i };
    })];
}

function events(from: Date, to: Date): CtEvent[] {
    const result: CtEvent[] = [];
    for (let day = from; day <= to; day = addDays(day, 1)) {
        const weekday = day.getDay();
        if (weekday !== 0 && weekday !== 3) continue; // Sunday services, Wednesday evenings
        for (const campus of campuses) {
            if (weekday === 3 && campus.id !== 1) continue;
            const hour = weekday === 0 ? 9 + campus.id : 19;
            const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, campus.id === 2 ? 30 : 0);
            const id = Number(dayKey(day).replaceAll('-', '')) * 10 + campus.id;
            result.push({
                id,
                name: weekday === 0 ? 'Gottesdienst' : 'Lobpreisabend',
                startDate: start.toISOString(),
                endDate: new Date(start.getTime() + 90 * 60_000).toISOString(),
                isCanceled: false,
                calendar: { title: `Gottesdienste ${campus.name}`, domainIdentifier: String(10 + campus.id), domainAttributes: { campusName: campus.name } },
                eventServices: [
                    ...slots(id, 1000 + campus.id, 1),
                    ...slots(id, 1100 + campus.id, 1),
                    ...(campus.id === 1 ? slots(id, 1200 + campus.id, 2) : []),
                    ...slots(id, 2000 + campus.id, 1),
                    ...slots(id, 4000 + campus.id, 1),
                    ...(weekday === 0 ? slots(id, 4100 + campus.id, 1) : []),
                    ...(weekday === 0 ? slots(id, 3000, 2) : []),
                ],
            });
        }
    }
    return result;
}

/** Candidates: every sample person; one is absent, one serves elsewhere that day. */
function candidates(eventId: number, serviceId: number): ServiceCandidate[] {
    const absent = (Math.floor(rand(eventId + serviceId) * 100) % persons.length) + 1;
    const elsewhere = (absent % persons.length) + 1;
    // Each campus (last digit of the service ID) has its own members, so the
    // option "alle Gemeinden" adds persons; shared services offer everybody.
    const campus = serviceId === 3000 ? 0 : serviceId % 10;
    return persons.flatMap((_, index) => {
        const id = index + 1;
        if (campus !== 0 && (id + campus) % 3 === 0) return [];
        return [{
            person: personRef(id),
            absences: id === absent ? [{ id: 1 }] : [],
            servicesOnSameDay: id === elsewhere ? [{ eventService: { serviceId: 1001, serviceName: 'Ton', isValid: true } }] : [],
            score: Math.floor(rand(id * 13 + serviceId) * 20),
        }];
    });
}

/** Fake client answering the endpoints DienstOverview uses. */
export const mockClient: CtClient = {
    get<T>(uri: string, params?: QueryParams): Promise<T> {
        const data: Record<string, unknown> = {
            '/campuses': campuses,
            '/calendars': calendars,
            '/servicegroups': groups,
            '/services': services,
        };
        if (uri === '/events') {
            const parse = (v: unknown) => new Date(`${String(v)}T00:00:00`);
            return Promise.resolve(events(parse(params?.from), parse(params?.to)) as T);
        }
        // Members of the sample group of campus (ID - 50): same rule as the candidates.
        const group = /^\/groups\/(\d+)\/members$/.exec(uri);
        if (group) {
            const campus = Number(group[1]) - 50;
            const members = persons.map((_, i) => i + 1).filter((id) => (id + campus) % 3 !== 0);
            return Promise.resolve(members.map((id) => ({ personId: id, person: personRef(id), groupMemberStatus: 'active' })) as T);
        }
        // Person F is absent on every requested day.
        const absence = /^\/persons\/(\d+)\/absences$/.exec(uri);
        if (absence) {
            const day = String(params?.from_date ?? '');
            return Promise.resolve((absence[1] === '6' && day ? [{ startDate: day, endDate: day, startTime: null, endTime: null }] : []) as T);
        }
        const match = /^\/events\/(\d+)\/services\/(\d+)\/candidates$/.exec(uri);
        if (match) {
            return Promise.resolve(candidates(Number(match[1]), Number(match[2])) as T);
        }
        return Promise.resolve(data[uri] as T);
    },
    getAllPages<T>(uri: string): Promise<T[]> {
        return this.get<T[]>(uri);
    },
    put<T>(uri: string, data: Record<string, unknown>): Promise<T> {
        const match = /^\/events\/(\d+)\/servicerequests\/(\d+)$/.exec(uri);
        if (!match || typeof data.personId !== 'number') {
            return Promise.reject(new Error(`Mock: ${uri} wird nicht unterstützt`));
        }
        assigned.set(Number(match[2]), data.personId);
        return Promise.resolve({ id: Number(match[2]), personId: data.personId, isAccepted: false } as T);
    },
};
