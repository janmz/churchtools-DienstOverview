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
 * Safety: only reading requests (GET/HEAD) are forwarded, requests from other
 * web pages (Origin / Sec-Fetch-Site) are refused, and the proxy refuses to
 * run when the dev server listens on anything but localhost.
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
}

/** Hosts the proxy accepts for the dev server and as browser origin. */
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

/**
 * Reads the proxy settings; null when no instance is configured or the mock
 * mode (VITE_MOCK=1) is active. Throws on an invalid VITE_BASE_URL.
 */
export function readDevProxyEnv(env: Record<string, string | undefined>): DevProxyEnv | null {
    const raw = (env.VITE_BASE_URL ?? '').trim();
    if (raw === '' || env.VITE_MOCK === '1') {
        return null;
    }
    let url: URL;
    try {
        url = new URL(raw);
    } catch {
        throw new Error(`VITE_BASE_URL ungültig: "${raw}"`);
    }
    const local = LOCAL_HOSTS.has(url.hostname);
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) {
        throw new Error(`VITE_BASE_URL muss https verwenden (http nur für localhost): "${raw}"`);
    }
    const value = (name: string) => {
        const v = env[name];
        return v !== undefined && v.trim() !== '' ? v : undefined;
    };
    return {
        baseUrl: url.origin + url.pathname.replace(/\/+$/, '').replace(/\/api$/, ''),
        loginToken: value('CT_LOGIN_TOKEN')?.trim(),
        username: value('CT_USERNAME')?.trim(),
        // Passwords are used verbatim (spaces may be part of them).
        password: value('CT_PASSWORD'),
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
 * Only reads are allowed, and only from this dev server (another web page
 * open in the browser must not use the proxy and its login).
 */
export function rejectReason(method: string, headers: IncomingHttpHeaders): { status: number; message: string } | null {
    if (method !== 'GET' && method !== 'HEAD') {
        return { status: 405, message: 'Der Entwicklungs-Proxy leitet nur lesende Anfragen (GET) weiter.' };
    }
    const site = headers['sec-fetch-site'];
    if (typeof site === 'string' && site !== 'same-origin' && site !== 'none') {
        return { status: 403, message: 'Anfragen anderer Webseiten werden nicht weitergeleitet.' };
    }
    const origin = headers.origin;
    if (typeof origin === 'string' && !isLocalOrigin(origin)) {
        return { status: 403, message: 'Anfragen anderer Webseiten werden nicht weitergeleitet.' };
    }
    return null;
}

/** Minimal fetch signature, replaceable in tests. */
export type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;

/**
 * The proxy's own ChurchTools session: a login token header, or a session
 * cookie from a username/password login (done lazily, once, and repeated
 * after a 401).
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
        const res = await this.fetchFn(`${this.env.baseUrl}/api/login`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({ username: this.env.username, password: this.env.password }),
            redirect: 'manual',
        });
        if (!res.ok) {
            throw new Error(`Anmeldung bei ChurchTools fehlgeschlagen (HTTP ${res.status}) – CT_USERNAME/CT_PASSWORD prüfen.`);
        }
        const cookie = res.headers
            .getSetCookie()
            .map((c) => c.split(';')[0]?.trim() ?? '')
            .filter((c) => c !== '')
            .join('; ');
        // The login only counts when the session really works (with two-factor
        // authentication ChurchTools waits for a code and the session is not usable).
        const check = cookie ? await this.fetchFn(`${this.env.baseUrl}/api/whoami`, { headers: { cookie, accept: 'application/json' }, redirect: 'manual' }) : null;
        if (!check?.ok) {
            throw new Error('Anmeldung bei ChurchTools nicht abgeschlossen (Zwei-Faktor-Anmeldung aktiv?) – dann CT_LOGIN_TOKEN verwenden.');
        }
        this.cookie = cookie;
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
    return `ChurchTools unter ${baseUrl} leitet API-Anfragen weiter (HTTP ${status} → ${target || '?'}). ` +
        'VITE_BASE_URL in extension/.env prüfen: genau die Adresse, unter der ChurchTools im Browser läuft; danach npm run dev neu starten.';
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
        });
        const redirect = redirectMessage(env.baseUrl, res.status, res.headers.get('location') ?? undefined);
        if (redirect) {
            return { ok: false, text: redirect };
        }
        if (res.status === 401) {
            return { ok: false, text: 'ChurchTools meldet „nicht angemeldet“ (HTTP 401) – CT_LOGIN_TOKEN bzw. CT_USERNAME/CT_PASSWORD prüfen.' };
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
        },
        configureServer(server) {
            // Runs before Vite's own proxy middleware.
            server.middlewares.use((req, res, next) => {
                const url = req.url ?? '';
                if (url !== '/api' && !url.startsWith('/api/') && !url.startsWith('/api?')) {
                    next();
                    return;
                }
                const reason = rejectReason(req.method ?? 'GET', req.headers);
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
            logger.info(
                `  DienstOverview: /api → ${env.baseUrl} (${hasLogin ? (env.loginToken ? 'Login-Token' : 'Benutzername/Passwort') : 'ohne Anmeldung'}, nur lesend)`,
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
