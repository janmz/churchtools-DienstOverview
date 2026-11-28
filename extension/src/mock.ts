/**
 * Development-only sample data (VITE_MOCK=1): lets the interface be tried
 * and checked without a ChurchTools instance. Not part of production builds
 * (main.ts imports it only when VITE_MOCK is set at build time).
 */
import { addDays, dayKey, type CtEvent, type CtReader, type EventService, type QueryParams } from '@janmz/churchtools-utilities';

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
        { id: 1000 + c.id, name: 'Ton', serviceGroupId: 100 + c.id, sortKey: 1 },
        { id: 1100 + c.id, name: 'Licht', serviceGroupId: 100 + c.id, sortKey: 2 },
        { id: 1200 + c.id, name: 'Stream', serviceGroupId: 100 + c.id, sortKey: 3 },
        { id: 2000 + c.id, name: 'Lobpreisleitung', serviceGroupId: 200 + c.id, sortKey: 1 },
        { id: 4000 + c.id, name: `Predigt ${c.shorty}`, serviceGroupId: 400 + c.id, sortKey: 1 },
        { id: 4100 + c.id, name: `Moderation ${c.shorty}`, serviceGroupId: 400 + c.id, sortKey: 2 },
    ]),
    { id: 3000, name: 'Leitung', serviceGroupId: 300, sortKey: 1 },
];
const names = ['Person A', 'Person B', 'Person C', 'Person D', 'Person E', 'Person F', 'Person G'];

/** Deterministic pseudo-random number in [0, 1) for a seed. */
function rand(seed: number): number {
    const x = Math.sin(seed * 9301 + 49297) * 233280;
    return x - Math.floor(x);
}

function slots(eventId: number, serviceId: number, count: number): EventService[] {
    return Array.from({ length: count }, (_, i) => {
        const r = rand(eventId * 31 + serviceId * 7 + i);
        const person = r < 0.25 ? null : { title: names[Math.floor(r * 100) % names.length]!, domainIdentifier: String(Math.floor(r * 1000)) };
        return { id: eventId * 100 + i, serviceId, name: null, person, isValid: true, isAccepted: r > 0.45, index: i };
    });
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

/** Fake reader answering the endpoints DienstOverview uses. */
export const mockReader: CtReader = {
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
        return Promise.resolve(data[uri] as T);
    },
    getAllPages<T>(uri: string): Promise<T[]> {
        return this.get<T[]>(uri);
    },
};
