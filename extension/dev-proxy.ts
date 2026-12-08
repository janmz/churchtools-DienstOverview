/**
 * Development proxy for `npm run dev` (never part of the built extension).
 *
 * The browser only talks to the local Vite server; requests below /api are
 * forwarded to the ChurchTools instance in VITE_BASE_URL. The proxy logs in
 * itself, on the Node side, with CT_LOGIN_TOKEN or CT_USERNAME/CT_PASSWORD
 * from extension/.env. So
 * - no CORS entry in ChurchTools is needed (no admin rights required),
 * - credentials never reach the browser or the bundle (only VITE_* values
 *   are exposed to client code, and the proxy strips Set-Cookie),
 * - the view shows exactly what the configured user may see.
 *
 * Safety: writing requests are forwarded too and change the REAL instance
 * (assignments send real requests to persons) – the proxy warns about this
 * on start. Requests from other web pages (Origin / Sec-Fetch-Site) are
 * refused, writes need proof of coming from the dev page, and the proxy
 * refuses to run when the dev server listens on anything but localhost.
 */
import type { IncomingHttpHeaders } from 'node:http';
import type { Plugin, ProxyOptions } from 'vite';

/** Settings of the development proxy, read from extension/.env. */
export interface DevProxyEnv {
    /** ChurchTools instance, e.g. https://example.church.tools (no /api). */
    baseUrl: string;
    /** Login token of the user (sent as "Authorization: Login <token>"). */
    loginToken?: string;
    /** Username/password login when no token is given. */
    username?: string;
    password?: string;
    /**
     * Main (central) instance when baseUrl is a sub-instance: the password
     * login happens there and is carried into the sub-instance via OAuth,
     * like the browser does (and like the Go tools with main_url).
     */
    mainUrl?: string;
}

/** Hosts the proxy accepts for the dev server and as browser origin. */
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

/** https, or http for localhost (tests, local servers). */
function allowedScheme(url: URL): boolean {
    return url.protocol === 'https:' || (url.protocol === 'http:' && LOCAL_HOSTS.has(url.hostname));
}

/** Parses an instance URL (no /api, no trailing slash); throws with the variable name. */
function parseInstanceUrl(name: string, raw: string): string {
    let url: URL;
    try {
        url = new URL(raw);
    } catch {
        throw new Error(`${name} ungültig: "${raw}"`);
    }
    if (!allowedScheme(url)) {
        throw new Error(`${name} muss https verwenden (http nur für localhost): "${raw}"`);
    }
    return url.origin + url.pathname.replace(/\/+$/, '').replace(/\/api$/, '');
}

/**
 * Reads the proxy settings; null when no instance is configured or the mock
 * mode (VITE_MOCK=1) is active. Throws on an invalid VITE_BASE_URL or
 * CT_MAIN_URL.
 */
export function readDevProxyEnv(env: Record<string, string | undefined>): DevProxyEnv | null {
    const raw = (env.VITE_BASE_URL ?? '').trim();
    if (raw === '' || env.VITE_MOCK === '1') {
        return null;
    }
    const value = (name: string) => {
        const v = env[name];
        return v !== undefined && v.trim() !== '' ? v : undefined;
    };
    const baseUrl = parseInstanceUrl('VITE_BASE_URL', raw);
    const main = value('CT_MAIN_URL')?.trim();
    const mainUrl = main ? parseInstanceUrl('CT_MAIN_URL', main) : undefined;
    return {
        baseUrl,
        loginToken: value('CT_LOGIN_TOKEN')?.trim(),
        username: value('CT_USERNAME')?.trim(),
        // Passwords are used verbatim (spaces may be part of them).
        password: value('CT_PASSWORD'),
        mainUrl: mainUrl && mainUrl !== baseUrl ? mainUrl : undefined,
    };
}

/** True for http(s) origins on this computer (localhost, 127.0.0.1, ::1). */
export function isLocalOrigin(origin: string): boolean {
    try {
        return LOCAL_HOSTS.has(new URL(origin).hostname);
    } catch {
        return false;
    }
}

/**
 * Returns why a browser request must not be forwarded, or null when it may.
 * All methods are forwarded (writes change the real instance!), but only
 * requests of this dev server: another web page open in the browser must
 * not use the proxy and its login. Writing requests must prove where they
 * come from (Sec-Fetch-Site same-origin or a local Origin header), which
 * browsers always send for fetch/XHR writes.
 */
export function rejectReason(method: string, headers: IncomingHttpHeaders, serverPort: number): { status: number; message: string } | null {
    // DNS rebinding: a foreign host name pointing to 127.0.0.1 must not reach
    // the proxy, independent of Vite's own host check.
    if (!isOwnAddress(`http://${headers.host ?? ''}`, serverPort)) {
        return { status: 403, message: 'Unbekannter Host – der Entwicklungs-Proxy antwortet nur unter localhost mit seinem eigenen Port.' };
    }
    const foreign = { status: 403, message: 'Anfragen anderer Webseiten werden nicht weitergeleitet.' };
    const site = headers['sec-fetch-site'];
    if (typeof site === 'string' && site !== 'same-origin' && site !== 'none') {
        return foreign;
    }
    const origin = headers.origin;
    if (typeof origin === 'string' && !isOwnAddress(origin, serverPort)) {
        return foreign;
    }
    const reading = method === 'GET' || method === 'HEAD' || method === 'OPTIONS';
    if (!reading && (typeof origin !== 'string' || (typeof site === 'string' && site !== 'same-origin'))) {
        return { status: 403, message: 'Schreibzugriffe leitet der Entwicklungs-Proxy nur von der Seite des Entwicklungsservers weiter.' };
    }
    return null;
}

/**
 * True when `address` (an origin or "http://host:port") is this dev server:
 * a local host name and exactly the server's port. A page of another local
 * server (other port) is foreign.
 */
export function isOwnAddress(address: string, serverPort: number): boolean {
    try {
        const url = new URL(address);
        const port = url.port === '' ? (url.protocol === 'https:' ? 443 : 80) : Number(url.port);
        return (url.protocol === 'http:' || url.protocol === 'https:') && LOCAL_HOSTS.has(url.hostname) && port === serverPort;
    } catch {
        return false;
    }
}

/**
 * True for API paths the proxy may forward: below /api, without path
 * traversal (`..`, encoded dots or slashes, backslashes, empty segments) that
 * could reach pages outside the API with the proxy's login.
 */
export function isSafeApiPath(url: string): boolean {
    const path = url.split('?', 1)[0] ?? '';
    if (path !== '/api' && !path.startsWith('/api/')) {
        return false;
    }
    return !/\.\.|%2e|%2f|%5c|\\|\/\//i.test(path);
}

/** Minimal fetch signature, replaceable in tests. */
export type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;

/** Name=value pairs of Set-Cookie headers. */
function cookiePairs(res: Response): string[] {
    return res.headers
        .getSetCookie()
        .map((c) => c.split(';')[0]?.trim() ?? '')
        .filter((c) => c !== '' && !c.endsWith('='));
}

/** Small per-origin cookie store for the login (no paths, no expiry needed). */
class CookieJar {
    private readonly byOrigin = new Map<string, Map<string, string>>();

    add(origin: string, pairs: string[]): void {
        const jar = this.byOrigin.get(origin) ?? new Map<string, string>();
        for (const pair of pairs) {
            const eq = pair.indexOf('=');
            jar.set(pair.slice(0, eq), pair.slice(eq + 1));
        }
        this.byOrigin.set(origin, jar);
    }

    header(origin: string): string {
        return [...(this.byOrigin.get(origin) ?? new Map<string, string>())].map(([k, v]) => `${k}=${v}`).join('; ');
    }
}

/** Highest number of OAuth clients probed and redirects followed (as in the Go tools). */
const MAX_OAUTH_CLIENTS = 10;
const MAX_OAUTH_REDIRECTS = 15;
/** Time limit of each request the proxy makes itself (login, OAuth, check). */
const LOGIN_TIMEOUT_MS = 15_000;
const timeout = () => AbortSignal.timeout(LOGIN_TIMEOUT_MS);

/**
 * The proxy's own ChurchTools session: a login token header, or a session
 * cookie from a username/password login (done lazily, once, and repeated
 * after a 401). With mainUrl the password login runs at the main instance
 * and is carried into the sub-instance via its OAuth start login.
 */
export class DevSession {
    private cookie = '';
    private pending: Promise<void> | null = null;
    private readonly env: DevProxyEnv;
    private readonly fetchFn: FetchFn;

    constructor(env: DevProxyEnv, fetchFn: FetchFn = (input, init) => fetch(input, init)) {
        this.env = env;
        this.fetchFn = fetchFn;
    }

    /** Headers that authenticate a forwarded request. */
    authHeaders(): Record<string, string> {
        if (this.env.loginToken) {
            return { authorization: `Login ${this.env.loginToken}` };
        }
        return this.cookie ? { cookie: this.cookie } : {};
    }

    /** Logs in when needed (password login without a session yet). */
    async ensure(): Promise<void> {
        if (this.env.loginToken || this.cookie || !this.env.username || !this.env.password) {
            return;
        }
        this.pending ??= this.login().finally(() => {
            this.pending = null;
        });
        await this.pending;
    }

    /** Forgets the session (after a 401), so the next request logs in again. */
    reset(): void {
        this.cookie = '';
    }

    private async login(): Promise<void> {
        const jar = new CookieJar();
        const loginUrl = this.env.mainUrl ?? this.env.baseUrl;
        const res = await this.fetchFn(`${loginUrl}/api/login`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({ username: this.env.username, password: this.env.password }),
            redirect: 'manual',
            signal: timeout(),
        });
        if (!res.ok) {
            throw new Error(`Anmeldung bei ${loginUrl} fehlgeschlagen (HTTP ${res.status}) – CT_USERNAME/CT_PASSWORD prüfen.`);
        }
        jar.add(new URL(loginUrl).origin, cookiePairs(res));
        if (this.env.mainUrl) {
            await this.oauthIntoSubInstance(jar, this.env.mainUrl, this.env.baseUrl);
        }
        const cookie = jar.header(new URL(this.env.baseUrl).origin);
        // The login only counts when the session really works (with two-factor
        // authentication ChurchTools waits for a code and the session is not usable).
        const check = cookie ? await this.fetchFn(`${this.env.baseUrl}/api/whoami`, { headers: { cookie, accept: 'application/json' }, redirect: 'manual', signal: timeout() }) : null;
        if (!check?.ok) {
            throw new Error('Anmeldung bei ChurchTools nicht abgeschlossen (Zwei-Faktor-Anmeldung aktiv?) – dann CT_LOGIN_TOKEN verwenden.');
        }
        this.cookie = cookie;
    }

    /**
     * Carries the main-instance session into the sub-instance: finds the
     * sub-instance's OAuth start login (/oauthclients/<n>/startlogin, which
     * redirects to <main>/oauth/authorize) and follows the redirect chain.
     * Only the two instances are accepted as targets, and only via https, so
     * session cookies never go to another host.
     */
    private async oauthIntoSubInstance(jar: CookieJar, mainUrl: string, subUrl: string): Promise<void> {
        const main = new URL(mainUrl).origin;
        const sub = new URL(subUrl).origin;
        let next: URL | null = null;
        for (let id = 1; id <= MAX_OAUTH_CLIENTS && !next; id++) {
            const start = `${subUrl}/oauthclients/${id}/startlogin`;
            const res = await this.fetchFn(start, { headers: { cookie: jar.header(sub) }, redirect: 'manual', signal: timeout() }).catch(() => null);
            if (!res) {
                continue;
            }
            jar.add(sub, cookiePairs(res));
            const location = res.headers.get('location');
            if (res.status >= 300 && res.status < 400 && location) {
                const target = new URL(location, start);
                if (target.pathname.includes('/oauth/authorize')) {
                    if (target.origin !== main) {
                        throw new Error(`Die Nebeninstanz leitet die Anmeldung an ${target.origin} weiter, CT_MAIN_URL ist ${main} – CT_MAIN_URL prüfen.`);
                    }
                    next = target;
                }
            }
        }
        if (!next) {
            throw new Error(`OAuth-Anmeldung der Nebeninstanz ${sub} nicht gefunden – ist VITE_BASE_URL eine Nebeninstanz von ${main}?`);
        }
        for (let hop = 0; next && hop < MAX_OAUTH_REDIRECTS; hop++) {
            if (!allowedScheme(next) || (next.origin !== main && next.origin !== sub)) {
                throw new Error(`OAuth-Weiterleitung zu ${next.origin} abgelehnt (nur Haupt- und Nebeninstanz über https erlaubt).`);
            }
            const res: Response = await this.fetchFn(next.href, { headers: { cookie: jar.header(next.origin) }, redirect: 'manual', signal: timeout() });
            jar.add(next.origin, cookiePairs(res));
            const location = res.headers.get('location');
            next = res.status >= 300 && res.status < 400 && location ? new URL(location, next) : null;
        }
        if (next) {
            throw new Error('Zu viele OAuth-Weiterleitungen bei der Anmeldung an der Nebeninstanz.');
        }
    }
}

/**
 * Message for an API response that redirects (status 3xx), or null. The API
 * never redirects on a valid instance; a redirect means a wrong
 * VITE_BASE_URL (e.g. an unknown instance name → find.church.tools) and the
 * browser would otherwise fail with an opaque "Network Error".
 */
export function redirectMessage(baseUrl: string, status: number, location: string | undefined): string | null {
    if (status < 300 || status >= 400) {
        return null;
    }
    let target = location ?? '';
    try {
        target = new URL(target, baseUrl).origin;
    } catch {
        // keep the raw value
    }
    const prefix = `ChurchTools unter ${baseUrl} leitet API-Anfragen weiter (HTTP ${status} → ${target || '?'}). `;
    const restart = 'Danach npm run dev neu starten.';
    // ChurchTools sends unknown instance names to its "find your church" page.
    if (target === 'https://find.church.tools') {
        return prefix + 'Eine ChurchTools-Instanz mit diesem Namen gibt es nicht. VITE_BASE_URL in extension/.env ' +
            'prüfen: Instanzname so, wie er nach der Anmeldung im Browser in der Adresszeile steht ' +
            '(bei einer Nebeninstanz deren Adresse, die Hauptinstanz in CT_MAIN_URL). ' + restart;
    }
    return prefix + 'VITE_BASE_URL in extension/.env prüfen: genau die Adresse, unter der ChurchTools im Browser läuft. ' + restart;
}

/** Vite proxy options for /api with the session's credentials. */
export function proxyOptions(env: DevProxyEnv, session: DevSession): ProxyOptions {
    return {
        target: env.baseUrl,
        changeOrigin: true,
        secure: true,
        // Responses are passed on by the proxyRes handler below (to drop
        // cookies and to turn redirects into a readable error).
        selfHandleResponse: true,
        configure(proxy) {
            proxy.on('proxyReq', (proxyReq) => {
                // Nothing from the browser identifies the request: no local
                // cookies, no localhost origin; only the proxy's credentials.
                proxyReq.removeHeader('cookie');
                proxyReq.removeHeader('authorization');
                proxyReq.removeHeader('origin');
                proxyReq.removeHeader('referer');
                for (const [name, value] of Object.entries(session.authHeaders())) {
                    proxyReq.setHeader(name, value);
                }
            });
            proxy.on('proxyRes', (proxyRes, _req, res) => {
                const status = proxyRes.statusCode ?? 502;
                if (status === 401) {
                    session.reset();
                }
                const redirect = redirectMessage(env.baseUrl, status, proxyRes.headers.location);
                if (redirect) {
                    proxyRes.resume(); // discard the redirect page
                    res.writeHead(502, { 'content-type': 'text/plain; charset=utf-8' });
                    res.end(redirect);
                    return;
                }
                // The browser never receives ChurchTools session cookies.
                const headers: Record<string, string | string[]> = {};
                for (const [name, value] of Object.entries(proxyRes.headers)) {
                    if (value !== undefined && name !== 'set-cookie') {
                        headers[name] = value;
                    }
                }
                res.writeHead(status, headers);
                proxyRes.pipe(res);
            });
        },
    };
}

/**
 * Checks once that the instance answers the API with the configured login
 * and returns a line for the terminal (never throws).
 */
export async function checkConnection(env: DevProxyEnv, session: DevSession, fetchFn: FetchFn): Promise<{ ok: boolean; text: string }> {
    try {
        await session.ensure();
        const res = await fetchFn(`${env.baseUrl}/api/whoami`, {
            headers: { ...session.authHeaders(), accept: 'application/json' },
            redirect: 'manual',
            signal: timeout(),
        });
        const redirect = redirectMessage(env.baseUrl, res.status, res.headers.get('location') ?? undefined);
        if (redirect) {
            return { ok: false, text: redirect };
        }
        if (res.status === 401) {
            const hint = env.loginToken
                ? `Der Login-Token gilt nicht für ${env.baseUrl} (Tokens gelten je Instanz; bei einer Nebeninstanz deren Token verwenden oder ` +
                  'CT_LOGIN_TOKEN leeren und CT_USERNAME/CT_PASSWORD mit CT_MAIN_URL setzen).'
                : 'CT_USERNAME/CT_PASSWORD prüfen.';
            return { ok: false, text: `ChurchTools meldet „nicht angemeldet“ (HTTP 401). ${hint}` };
        }
        if (!res.ok) {
            return { ok: false, text: `ChurchTools antwortet auf /api/whoami mit HTTP ${res.status}.` };
        }
        const body = (await res.json().catch(() => null)) as { data?: { firstName?: string; lastName?: string } } | null;
        const name = [body?.data?.firstName, body?.data?.lastName].filter(Boolean).join(' ');
        return { ok: true, text: `Verbindung OK${name ? ` (angemeldet als ${name})` : ''}.` };
    } catch (error) {
        return { ok: false, text: `Keine Verbindung zu ${env.baseUrl}: ${error instanceof Error ? error.message : String(error)}` };
    }
}

/**
 * Vite plugin (dev server only): guards /api requests, logs in when needed
 * and forwards them to ChurchTools. `checkOnStart` tests the connection once
 * when the server starts and reports the result in the terminal.
 */
export function churchToolsDevProxy(env: DevProxyEnv, fetchFn: FetchFn = (input, init) => fetch(input, init), checkOnStart = true): Plugin {
    const session = new DevSession(env, fetchFn);
    return {
        name: 'dienstoverview-dev-proxy',
        apply: 'serve',
        config() {
            return { server: { proxy: { '/api': proxyOptions(env, session) } } };
        },
        configResolved(config) {
            const host = config.server.host;
            if (host === true || (typeof host === 'string' && !LOCAL_HOSTS.has(host))) {
                throw new Error('Der Entwicklungs-Proxy meldet sich mit deinen Zugangsdaten an und läuft deshalb nur auf localhost (kein --host).');
            }
            if (config.server.allowedHosts === true) {
                throw new Error('Der Entwicklungs-Proxy läuft nicht mit server.allowedHosts: true (Schutz gegen DNS-Rebinding).');
            }
        },
        configureServer(server) {
            // Runs before Vite's own proxy middleware.
            server.middlewares.use((req, res, next) => {
                const url = req.url ?? '';
                if (url !== '/api' && !url.startsWith('/api/') && !url.startsWith('/api?')) {
                    next();
                    return;
                }
                const reason = !isSafeApiPath(url)
                    ? { status: 400, message: 'Ungültiger API-Pfad.' }
                    : rejectReason(req.method ?? 'GET', req.headers, req.socket.localPort ?? 0);
                if (reason) {
                    res.statusCode = reason.status;
                    res.setHeader('content-type', 'text/plain; charset=utf-8');
                    res.end(reason.message);
                    return;
                }
                session.ensure().then(
                    () => next(),
                    (error: unknown) => {
                        res.statusCode = 502;
                        res.setHeader('content-type', 'text/plain; charset=utf-8');
                        res.end(error instanceof Error ? error.message : String(error));
                    },
                );
            });
            const hasLogin = Boolean(env.loginToken || (env.username && env.password));
            const logger = server.config.logger;
            const method = !hasLogin
                ? 'ohne Anmeldung'
                : env.loginToken
                  ? 'Login-Token'
                  : env.mainUrl
                    ? `Benutzername/Passwort über Hauptinstanz ${env.mainUrl}`
                    : 'Benutzername/Passwort';
            logger.info(`  DienstOverview: /api → ${env.baseUrl} (${method})`);
            logger.warn(
                `  DienstOverview: ACHTUNG – Schreibzugriffe (z. B. Einteilungen) gehen direkt in die Produktivdaten von ${env.baseUrl}; ChurchTools verschickt dabei echte Anfragen.`,
            );
            if (checkOnStart) {
                void checkConnection(env, session, fetchFn).then(({ ok, text }) => {
                    if (ok) {
                        logger.info(`  DienstOverview: ${text}`);
                    } else {
                        logger.warn(`  DienstOverview: ${text}`);
                    }
                });
            }
        },
    };
}
