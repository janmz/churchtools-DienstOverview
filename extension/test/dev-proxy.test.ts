import { createServer as createHttpServer, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer, type ViteDevServer } from 'vite';
import { checkConnection, churchToolsDevProxy, DevSession, isLocalOrigin, readDevProxyEnv, redirectMessage, rejectReason } from '../dev-proxy';

describe('readDevProxyEnv', () => {
    it('reads instance and login, ignores mock mode and empty values', () => {
        expect(readDevProxyEnv({})).toBeNull();
        expect(readDevProxyEnv({ VITE_BASE_URL: 'https://example.church.tools', VITE_MOCK: '1' })).toBeNull();
        expect(readDevProxyEnv({ VITE_BASE_URL: 'https://example.church.tools/api/', CT_LOGIN_TOKEN: ' tok ', CT_PASSWORD: ' ' })).toEqual({
            baseUrl: 'https://example.church.tools',
            loginToken: 'tok',
            username: undefined,
            password: undefined,
        });
        expect(readDevProxyEnv({ VITE_BASE_URL: 'https://example.church.tools', CT_USERNAME: 'max', CT_PASSWORD: ' pw ' })?.password).toBe(' pw ');
    });

    it('rejects invalid URLs and plain http outside localhost', () => {
        expect(() => readDevProxyEnv({ VITE_BASE_URL: 'example' })).toThrow(/ungültig/);
        expect(() => readDevProxyEnv({ VITE_BASE_URL: 'http://example.church.tools' })).toThrow(/https/);
        expect(readDevProxyEnv({ VITE_BASE_URL: 'http://127.0.0.1:8080' })?.baseUrl).toBe('http://127.0.0.1:8080');
    });
});

describe('rejectReason', () => {
    it('allows reads from the dev server only', () => {
        expect(rejectReason('GET', { 'sec-fetch-site': 'same-origin' })).toBeNull();
        expect(rejectReason('GET', {})).toBeNull();
        expect(rejectReason('POST', {})?.status).toBe(405);
        expect(rejectReason('GET', { 'sec-fetch-site': 'cross-site' })?.status).toBe(403);
        expect(rejectReason('GET', { origin: 'https://evil.example' })?.status).toBe(403);
        expect(rejectReason('GET', { origin: 'http://localhost:5173' })).toBeNull();
        expect(isLocalOrigin('http://[::1]:5173')).toBe(true);
        expect(isLocalOrigin('nonsense')).toBe(false);
    });
});

describe('DevSession', () => {
    const env = { baseUrl: 'https://example.church.tools', username: 'max', password: 'pw' };

    it('logs in once and checks the session with whoami', async () => {
        const calls: string[] = [];
        const session = new DevSession(env, (url, init) => {
            calls.push(`${init?.method ?? 'GET'} ${url}`);
            if (url.endsWith('/api/login')) {
                return Promise.resolve(new Response('{}', { status: 200, headers: [['set-cookie', 'ChurchTools_x=abc; Path=/; Secure; HttpOnly']] }));
            }
            return Promise.resolve(new Response('{}', { status: 200 }));
        });
        await Promise.all([session.ensure(), session.ensure()]);
        await session.ensure();
        expect(calls).toEqual(['POST https://example.church.tools/api/login', 'GET https://example.church.tools/api/whoami']);
        expect(session.authHeaders()).toEqual({ cookie: 'ChurchTools_x=abc' });
        session.reset();
        expect(session.authHeaders()).toEqual({});
    });

    it('reports a login that does not yield a working session', async () => {
        const session = new DevSession(env, (url) =>
            Promise.resolve(url.endsWith('/api/login') ? new Response('{}', { status: 200 }) : new Response('', { status: 401 })),
        );
        await expect(session.ensure()).rejects.toThrow(/CT_LOGIN_TOKEN/);
        const denied = new DevSession(env, () => Promise.resolve(new Response('', { status: 400 })));
        await expect(denied.ensure()).rejects.toThrow(/HTTP 400/);
    });

    it('uses the login token without any login request', async () => {
        const session = new DevSession({ baseUrl: env.baseUrl, loginToken: 'tok' }, () => Promise.reject(new Error('no request expected')));
        await session.ensure();
        expect(session.authHeaders()).toEqual({ authorization: 'Login tok' });
    });
});

describe('redirectMessage and checkConnection', () => {
    const env = { baseUrl: 'https://unknown.church.tools', loginToken: 'tok' };

    it('only reports 3xx responses', () => {
        expect(redirectMessage(env.baseUrl, 200, undefined)).toBeNull();
        expect(redirectMessage(env.baseUrl, 302, 'https://find.church.tools/search?query=unknown')).toContain('→ https://find.church.tools)');
        expect(redirectMessage(env.baseUrl, 301, '/elsewhere')).toContain('→ https://unknown.church.tools)');
    });

    it('reports redirect, 401 and success of the start-up check', async () => {
        const answer = (res: Response) => new DevSession(env, () => Promise.resolve(res));
        const check = (res: Response) => checkConnection(env, answer(res), () => Promise.resolve(res));
        expect(await check(new Response('', { status: 302, headers: { location: 'https://find.church.tools/' } }))).toMatchObject({ ok: false });
        expect((await check(new Response('', { status: 401 }))).text).toMatch(/CT_LOGIN_TOKEN/);
        expect(await check(new Response(JSON.stringify({ data: { firstName: 'Max', lastName: 'Muster' } }), { status: 200 }))).toEqual({
            ok: true,
            text: 'Verbindung OK (angemeldet als Max Muster).',
        });
        const offline = await checkConnection(env, answer(new Response('')), () => Promise.reject(new Error('getaddrinfo ENOTFOUND')));
        expect(offline).toEqual({ ok: false, text: 'Keine Verbindung zu https://unknown.church.tools: getaddrinfo ENOTFOUND' });
    });
});

describe('dev proxy end to end', () => {
    let upstream: Server;
    let vite: ViteDevServer;
    let devUrl = '';
    const seen: IncomingHttpHeaders[] = [];

    beforeAll(async () => {
        // Fake ChurchTools: echoes the path and sets a cookie the browser must never see.
        upstream = createHttpServer((req, res) => {
            seen.push(req.headers);
            if (req.url === '/api/unknown-instance') {
                // What church.tools does for an unknown instance name.
                res.writeHead(302, { location: 'https://find.church.tools/search?query=x' });
                res.end('<html>moved</html>');
                return;
            }
            res.setHeader('set-cookie', 'ChurchTools_x=secret; Path=/');
            res.setHeader('content-type', 'application/json');
            res.end(JSON.stringify({ data: { path: req.url } }));
        });
        await new Promise<void>((resolve) => upstream.listen(0, '127.0.0.1', resolve));
        const target = `http://127.0.0.1:${(upstream.address() as AddressInfo).port}`;

        vite = await createServer({
            configFile: false,
            logLevel: 'silent',
            root: process.cwd(),
            server: { port: 0, host: '127.0.0.1' },
            plugins: [churchToolsDevProxy({ baseUrl: target, loginToken: 'tok' }, undefined, false)],
        });
        await vite.listen();
        devUrl = `http://127.0.0.1:${(vite.httpServer!.address() as AddressInfo).port}`;
    });

    afterAll(async () => {
        await vite?.close();
        await new Promise<void>((resolve) => upstream?.close(() => resolve()));
    });

    it('forwards reads with the token and strips browser credentials and cookies', async () => {
        const res = await fetch(`${devUrl}/api/servicegroups?limit=5`, {
            headers: { cookie: 'local=1', authorization: 'Basic x', origin: devUrl, referer: `${devUrl}/ccm/dienstoverview/` },
        });
        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ data: { path: '/api/servicegroups?limit=5' } });
        expect(res.headers.get('set-cookie')).toBeNull();
        const headers = seen.at(-1)!;
        expect(headers.authorization).toBe('Login tok');
        expect(headers.cookie).toBeUndefined();
        expect(headers.origin).toBeUndefined();
        expect(headers.referer).toBeUndefined();
    });

    it('turns an API redirect into a readable 502 instead of following it', async () => {
        const res = await fetch(`${devUrl}/api/unknown-instance`, { redirect: 'manual' });
        expect(res.status).toBe(502);
        expect(res.headers.get('location')).toBeNull();
        expect(await res.text()).toMatch(/leitet API-Anfragen weiter \(HTTP 302 → https:\/\/find\.church\.tools\).*VITE_BASE_URL/);
    });

    it('refuses writes and requests from other web pages', async () => {
        const before = seen.length;
        expect((await fetch(`${devUrl}/api/persons/1`, { method: 'PATCH', body: '{}' })).status).toBe(405);
        expect((await fetch(`${devUrl}/api/whoami`, { headers: { origin: 'https://evil.example' } })).status).toBe(403);
        expect(seen.length).toBe(before);
    });
});
